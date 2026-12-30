import crypto from 'crypto';
import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { z } from 'zod';
import { calculatePricing, roundCurrency, sortQuantitySlabs } from '@/lib/pricing';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import {
  createNullableOptionalArtworkUrlSchema,
  createOptionalArtworkUrlSchema,
  createRequiredArtworkUrlSchema,
} from '@/lib/urlOriginGuard';
import type { OrderItem, ProductWithVariants } from '@/types/database';

const PRICE_TOLERANCE = 0.01;

const RequiredArtworkUrlSchema = createRequiredArtworkUrlSchema();
const OptionalArtworkUrlSchema = createOptionalArtworkUrlSchema();
const NullableOptionalArtworkUrlSchema = createNullableOptionalArtworkUrlSchema();

const ExportedPageSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  url: RequiredArtworkUrlSchema,
  fileName: z.string().optional(),
  rawArtworkUrl: OptionalArtworkUrlSchema,
  rawArtworkFileName: z.string().optional(),
  referenceProofUrl: OptionalArtworkUrlSchema,
  referenceProofFileName: z.string().optional(),
});

const CartItemSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().min(1),
  quantity: z.number().int().min(1).max(100000),
  design_file_url: RequiredArtworkUrlSchema,
  print_file_url: OptionalArtworkUrlSchema,
  print_pdf_url: NullableOptionalArtworkUrlSchema,
  raw_artwork_url: NullableOptionalArtworkUrlSchema,
  raw_artwork_file_name: z.string().nullable().optional(),
  reference_proof_url: NullableOptionalArtworkUrlSchema,
  reference_proof_file_name: z.string().nullable().optional(),
  exported_pages: z.array(ExportedPageSchema).nullable().optional(),
  manual_prepress_review: z.boolean().optional(),
  preflight_warnings: z.array(z.string()).nullable().optional(),
  shape_mask: z.string().nullable().optional(),
  design_file_name: z.string().min(1),
  design_source: z.enum(['studio', 'upload']),
  preview_thumbnail_url: z.string().nullable().optional(),
  canvas_json: z.record(z.unknown()).nullable().optional(),
  unit_rate: z.number().nonnegative().optional(),
  line_total: z.number().nonnegative().optional(),
});

const CreateOrderRequestSchema = z.object({
  items: z.array(CartItemSchema).min(1, 'Cart cannot be empty'),
  client_subtotal: z.number().nonnegative().optional(),
  client_gst_amount: z.number().nonnegative().optional(),
  client_total_amount: z.number().nonnegative().optional(),
  expected_total: z.number().nonnegative().optional(),
});

function amountsDiffer(a: number, b: number): boolean {
  return Math.abs(roundCurrency(a) - roundCurrency(b)) > PRICE_TOLERANCE;
}

export async function POST(request: Request) {
  try {
    const supabaseSession = createClient();
    const {
      data: { user },
    } = await supabaseSession.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required to create an order.' },
        { status: 401 }
      );
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          error:
            'Razorpay server credentials (NEXT_PUBLIC_RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured.',
        },
        { status: 500 }
      );
    }

    const body = await request.json();
    const parsed = CreateOrderRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid cart payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabaseAdmin = createAdminClient();
    const productIds = Array.from(
      new Set(parsed.data.items.map((item) => item.product_id))
    );

    const { data: productsData, error: productsError } = await supabaseAdmin
      .from('products')
      .select('*, product_variants(*)')
      .in('id', productIds)
      .eq('is_active', true);

    if (productsError || !productsData) {
      return NextResponse.json(
        { error: productsError?.message || 'Failed to validate products.' },
        { status: 500 }
      );
    }

    const productMap = new Map<string, ProductWithVariants>();
    for (const prod of productsData as unknown as ProductWithVariants[]) {
      productMap.set(prod.id, prod);
    }

    let totalSubtotal = 0;
    let totalGst = 0;
    const verifiedItems: OrderItem[] = [];

    for (const reqItem of parsed.data.items) {
      const product = productMap.get(reqItem.product_id);
      if (!product) {
        return NextResponse.json(
          { error: `Product ${reqItem.product_id} is unavailable.` },
          { status: 400 }
        );
      }

      const variant =
        reqItem.variant_id === 'default'
          ? null
          : product.product_variants.find((v) => v.id === reqItem.variant_id) ??
            null;

      if (
        reqItem.variant_id !== 'default' &&
        (!variant || !variant.is_available)
      ) {
        return NextResponse.json(
          {
            error: `Selected variant for ${product.name} is no longer available.`,
          },
          { status: 400 }
        );
      }

      const minSlabQty = sortQuantitySlabs(product.quantity_slabs)[0]?.qty ?? 1;
      if (reqItem.quantity < minSlabQty || reqItem.quantity > 100000) {
        return NextResponse.json(
          {
            error: `Quantity for ${product.name} must be between ${minSlabQty} and 100000.`,
          },
          { status: 400 }
        );
      }

      const pricing = calculatePricing({
        baseUnitPrice: Number(product.base_unit_price),
        variant,
        slabs: product.quantity_slabs,
        quantity: reqItem.quantity,
      });

      if (
        typeof reqItem.unit_rate === 'number' &&
        amountsDiffer(reqItem.unit_rate, pricing.unitRate)
      ) {
        return NextResponse.json(
          {
            error: `Tampered unit rate detected for ${product.name}.`,
            expected_unit_rate: pricing.unitRate,
            received_unit_rate: reqItem.unit_rate,
          },
          { status: 400 }
        );
      }

      if (
        typeof reqItem.line_total === 'number' &&
        amountsDiffer(reqItem.line_total, pricing.subtotal)
      ) {
        return NextResponse.json(
          {
            error: `Tampered line total detected for ${product.name}.`,
            expected_line_total: pricing.subtotal,
            received_line_total: reqItem.line_total,
          },
          { status: 400 }
        );
      }

      totalSubtotal = roundCurrency(totalSubtotal + pricing.subtotal);
      totalGst = roundCurrency(totalGst + pricing.gstAmount);

      const printFileUrl = reqItem.print_file_url ?? reqItem.design_file_url;

      verifiedItems.push({
        product_id: product.id,
        product_slug: product.slug,
        product_name: product.name,
        variant_id: variant?.id ?? 'default',
        variant_label: variant
          ? `${variant.paper_gsm} · ${variant.finish}${
              variant.dimensions ? ` (${variant.dimensions})` : ''
            }`
          : 'Standard Specification',
        paper_gsm: variant?.paper_gsm ?? 'Standard',
        finish: variant?.finish ?? 'Standard',
        dimensions: variant?.dimensions ?? null,
        quantity: pricing.quantity,
        unit_rate: pricing.unitRate,
        line_total: pricing.subtotal,
        design_file_url: printFileUrl,
        print_file_url: printFileUrl,
        print_pdf_url: reqItem.print_pdf_url ?? undefined,
        raw_artwork_url: reqItem.raw_artwork_url ?? undefined,
        raw_artwork_file_name: reqItem.raw_artwork_file_name ?? undefined,
        reference_proof_url: reqItem.reference_proof_url ?? undefined,
        reference_proof_file_name: reqItem.reference_proof_file_name ?? undefined,
        exported_pages: reqItem.exported_pages ?? undefined,
        manual_prepress_review: reqItem.manual_prepress_review ?? undefined,
        preflight_warnings: reqItem.preflight_warnings ?? undefined,
        shape_mask: reqItem.shape_mask ?? null,
        design_file_name: reqItem.design_file_name,
        design_source: reqItem.design_source,
        preview_thumbnail_url: reqItem.preview_thumbnail_url ?? null,
        canvas_json: reqItem.canvas_json ?? null,
      });
    }

    const totalAmount = roundCurrency(totalSubtotal + totalGst);

    if (
      typeof parsed.data.client_subtotal === 'number' &&
      amountsDiffer(parsed.data.client_subtotal, totalSubtotal)
    ) {
      return NextResponse.json(
        {
          error: 'Tampered subtotal detected: client subtotal does not match server calculation.',
          expected_subtotal: totalSubtotal,
          received_subtotal: parsed.data.client_subtotal,
        },
        { status: 400 }
      );
    }

    if (
      typeof parsed.data.client_gst_amount === 'number' &&
      amountsDiffer(parsed.data.client_gst_amount, totalGst)
    ) {
      return NextResponse.json(
        {
          error: 'Tampered GST amount detected: client GST does not match 18% server calculation.',
          expected_gst_amount: totalGst,
          received_gst_amount: parsed.data.client_gst_amount,
        },
        { status: 400 }
      );
    }

    const clientTotal =
      parsed.data.client_total_amount ?? parsed.data.expected_total;
    if (typeof clientTotal === 'number' && amountsDiffer(clientTotal, totalAmount)) {
      return NextResponse.json(
        {
          error: 'Tampered total amount detected: client total does not match authoritative server pricing.',
          expected_total_amount: totalAmount,
          received_total_amount: clientTotal,
        },
        { status: 400 }
      );
    }

    const amountPaise = Math.max(100, Math.round(totalAmount * 100));

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const receipt = `pf_rcpt_${Date.now()}`;
    const rzpOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
    });

    const pendingOrderNumber = `PF-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const { error: pendingInsertError } = await supabaseAdmin
      .from('orders')
      .insert({
        order_number: pendingOrderNumber,
        user_id: user.id,
        customer_name:
          (typeof user.user_metadata?.full_name === 'string' &&
            user.user_metadata.full_name.trim()) ||
          user.email ||
          'Pending Checkout',
        customer_phone:
          (typeof user.user_metadata?.phone === 'string' &&
            user.user_metadata.phone.trim()) ||
          'Pending',
        shipping_address: {
          full_name:
            (typeof user.user_metadata?.full_name === 'string' &&
              user.user_metadata.full_name.trim()) ||
            user.email ||
            'Pending Checkout',
          phone:
            (typeof user.user_metadata?.phone === 'string' &&
              user.user_metadata.phone.trim()) ||
            'Pending',
          email: user.email ?? '',
          address_line1: 'Pending Checkout',
          city: 'Pending',
          state: 'Pending',
          postal_code: '000000',
          country: 'India',
        },
        items: verifiedItems,
        subtotal: totalSubtotal,
        gst_amount: totalGst,
        total_amount: totalAmount,
        razorpay_order_id: rzpOrder.id,
        payment_status: 'pending',
        order_status: 'received',
      });

    if (pendingInsertError) {
      return NextResponse.json(
        {
          error:
            pendingInsertError.message || 'Failed to persist pending order.',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId,
      serverSummary: {
        subtotal: totalSubtotal,
        gstAmount: totalGst,
        totalAmount,
        items: verifiedItems,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to create Razorpay order.',
      },
      { status: 500 }
    );
  }
}
