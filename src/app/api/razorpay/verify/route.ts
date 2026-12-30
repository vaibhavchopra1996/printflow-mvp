import crypto from 'crypto';
import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { z } from 'zod';
import { calculatePricing, roundCurrency, sortQuantitySlabs } from '@/lib/pricing';
import { sendOrderConfirmationEmail } from '@/lib/sendOrderConfirmationEmail';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import {
  createNullableOptionalArtworkUrlSchema,
  createOptionalArtworkUrlSchema,
  createRequiredArtworkUrlSchema,
} from '@/lib/urlOriginGuard';
import type { Order, OrderItem, ProductWithVariants } from '@/types/database';

const RequiredArtworkUrlSchema = createRequiredArtworkUrlSchema();
const OptionalArtworkUrlSchema = createOptionalArtworkUrlSchema();
const NullableOptionalArtworkUrlSchema = createNullableOptionalArtworkUrlSchema();

const ShippingAddressSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  phone: z.string().min(7, 'Valid phone number is required'),
  email: z.string().email().optional().or(z.literal('')),
  address_line1: z.string().min(4, 'Address line 1 is required'),
  address_line2: z.string().optional(),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  postal_code: z.string().min(4, 'Postal code is required'),
  country: z.string().min(2).default('India'),
});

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
});

const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  shipping_address: ShippingAddressSchema,
  items: z.array(CartItemSchema).min(1),
});

function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const generated = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuffer = Buffer.from(generated, 'utf8');
  const providedBuffer = Buffer.from(signature, 'utf8');

  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
}

export async function POST(request: Request) {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return NextResponse.json(
        { error: 'Missing RAZORPAY_KEY_SECRET environment variable.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const parsed = VerifyPaymentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid verification payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      shipping_address,
      items,
    } = parsed.data;

    const isSignatureValid = verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      keySecret
    );

    if (!isSignatureValid) {
      return NextResponse.json(
        { error: 'Razorpay payment signature verification failed.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = createAdminClient();
    const supabaseSession = createClient();
    const {
      data: { user },
    } = await supabaseSession.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required to verify payment.' },
        { status: 401 }
      );
    }

    const productIds = Array.from(new Set(items.map((item) => item.product_id)));
    const { data: productsData, error: productsError } = await supabaseAdmin
      .from('products')
      .select('*, product_variants(*)')
      .in('id', productIds)
      .eq('is_active', true);

    if (productsError || !productsData) {
      return NextResponse.json(
        { error: productsError?.message || 'Failed to resolve order items.' },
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

    for (const reqItem of items) {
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

      totalSubtotal = roundCurrency(totalSubtotal + pricing.subtotal);
      totalGst = roundCurrency(totalGst + pricing.gstAmount);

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
        design_file_url: reqItem.print_file_url ?? reqItem.design_file_url,
        print_file_url: reqItem.print_file_url ?? reqItem.design_file_url,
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
    const expectedAmountPaise = Math.max(100, Math.round(totalAmount * 100));

    const { data: pendingOrder, error: pendingFetchError } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('razorpay_order_id', razorpay_order_id)
      .maybeSingle();

    if (pendingFetchError) {
      return NextResponse.json(
        { error: pendingFetchError.message || 'Failed to look up order.' },
        { status: 500 }
      );
    }

    if (pendingOrder) {
      if (pendingOrder.user_id && pendingOrder.user_id !== user.id) {
        return NextResponse.json(
          { error: 'Forbidden: order belongs to another account.' },
          { status: 403 }
        );
      }

      if (pendingOrder.payment_status === 'paid') {
        // Webhook may mark the order paid before /api/razorpay/verify arrives.
        // Backfill real shipping details & prepress metadata if placeholder values remain,
        // without downgrading payment_status or order_status.
        const existingAddress = pendingOrder.shipping_address as
          | { address_line1?: string; postal_code?: string; city?: string }
          | null
          | undefined;
        const hasPlaceholderShipping =
          !existingAddress ||
          existingAddress.address_line1 === 'Pending Checkout' ||
          existingAddress.city === 'Pending' ||
          existingAddress.postal_code === '000000' ||
          pendingOrder.customer_phone === 'Pending';

        const pendingAmountPaise = Math.max(
          100,
          Math.round(Number(pendingOrder.total_amount) * 100)
        );
        if (hasPlaceholderShipping && pendingAmountPaise === expectedAmountPaise) {
          const { data: hydratedOrder, error: hydrateError } = await supabaseAdmin
            .from('orders')
            .update({
              customer_name: shipping_address.full_name,
              customer_phone: shipping_address.phone,
              shipping_address,
              items: verifiedItems,
              razorpay_payment_id:
                pendingOrder.razorpay_payment_id ?? razorpay_payment_id,
            })
            .eq('id', pendingOrder.id)
            .select('*')
            .single();

          if (!hydrateError && hydratedOrder) {
            return NextResponse.json(
              { order: hydratedOrder, idempotent: true, hydrated_shipping: true },
              { status: 200 }
            );
          }
        }

        // Idempotent: do not overwrite order_status if already paid / In Press / Dispatched.
        return NextResponse.json({ order: pendingOrder, idempotent: true }, { status: 200 });
      }

      const pendingAmountPaise = Math.max(
        100,
        Math.round(Number(pendingOrder.total_amount) * 100)
      );
      if (pendingAmountPaise !== expectedAmountPaise) {
        return NextResponse.json(
          {
            error:
              'Payment amount mismatch: verified cart total does not match the created Razorpay order.',
          },
          { status: 400 }
        );
      }
    }

    const orderNumber = `PF-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const canvasSnapshot = verifiedItems.some((item) => item.canvas_json)
      ? {
          items: verifiedItems.map((item) => ({
            product_id: item.product_id,
            variant_id: item.variant_id,
            canvas_json: item.canvas_json ?? null,
          })),
        }
      : null;

    let savedOrder: Order | null = null;
    let transitionedToPaid = false;

    if (pendingOrder) {
      // Atomic conditional transition prevents webhook-vs-verify status regression
      // and duplicate confirmation emails.
      const { data: updatedOrder, error: updateError } = await supabaseAdmin
        .from('orders')
        .update({
          user_id: user.id,
          customer_name: shipping_address.full_name,
          customer_phone: shipping_address.phone,
          shipping_address,
          items: verifiedItems,
          canvas_json: canvasSnapshot,
          subtotal: totalSubtotal,
          gst_amount: totalGst,
          total_amount: totalAmount,
          razorpay_payment_id,
          payment_status: 'paid',
          order_status: 'received',
        })
        .eq('id', pendingOrder.id)
        .neq('payment_status', 'paid')
        .eq('order_status', 'received')
        .select('*')
        .maybeSingle();

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message || 'Failed to update confirmed order.' },
          { status: 500 }
        );
      }

      if (updatedOrder) {
        savedOrder = updatedOrder as unknown as Order;
        transitionedToPaid = true;
      } else {
        // Concurrent webhook or earlier verify already transitioned this order.
        const { data: latestOrder, error: latestError } = await supabaseAdmin
          .from('orders')
          .select('*')
          .eq('id', pendingOrder.id)
          .single();

        if (latestError || !latestOrder) {
          return NextResponse.json(
            { error: latestError?.message || 'Failed to fetch existing order.' },
            { status: 500 }
          );
        }

        return NextResponse.json(
          { order: latestOrder, idempotent: true },
          { status: 200 }
        );
      }
    } else {
      // Fallback insert when no pending row exists: verify captured payment amount
      // directly against Razorpay before persisting a paid order.
      const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!keyId) {
        return NextResponse.json(
          { error: 'Missing NEXT_PUBLIC_RAZORPAY_KEY_ID environment variable.' },
          { status: 500 }
        );
      }

      const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const fetchedPayment = await razorpay.payments.fetch(razorpay_payment_id);
      const paidAmountPaise = Number(fetchedPayment.amount);
      const paidCurrency = String(fetchedPayment.currency ?? '');

      if (
        paidCurrency !== 'INR' ||
        paidAmountPaise !== expectedAmountPaise ||
        (fetchedPayment.order_id && fetchedPayment.order_id !== razorpay_order_id)
      ) {
        return NextResponse.json(
          {
            error:
              'Payment amount mismatch: Razorpay payment does not match server-computed order total.',
          },
          { status: 400 }
        );
      }

      const { data: insertedOrder, error: insertError } = await supabaseAdmin
        .from('orders')
        .insert({
          order_number: orderNumber,
          user_id: user.id,
          customer_name: shipping_address.full_name,
          customer_phone: shipping_address.phone,
          shipping_address,
          items: verifiedItems,
          canvas_json: canvasSnapshot,
          subtotal: totalSubtotal,
          gst_amount: totalGst,
          total_amount: totalAmount,
          razorpay_order_id,
          razorpay_payment_id,
          payment_status: 'paid',
          order_status: 'received',
        })
        .select('*')
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          const { data: existingOrder, error: existingError } =
            await supabaseAdmin
              .from('orders')
              .select('*')
              .eq('razorpay_order_id', razorpay_order_id)
              .maybeSingle();

          if (!existingError && existingOrder) {
            return NextResponse.json(
              { order: existingOrder, idempotent: true },
              { status: 200 }
            );
          }
        }
        return NextResponse.json(
          { error: insertError.message || 'Failed to save confirmed order.' },
          { status: 500 }
        );
      }

      savedOrder = insertedOrder as unknown as Order;
      transitionedToPaid = true;
    }

    if (!savedOrder) {
      return NextResponse.json(
        { error: 'Failed to save confirmed order.' },
        { status: 500 }
      );
    }

    // Strictly non-blocking confirmation email only on first transition to paid.
    if (transitionedToPaid) {
      try {
        await sendOrderConfirmationEmail(
          savedOrder,
          shipping_address.email || user.email || null
        );
      } catch {
        // Never block or fail payment verification on email errors.
      }
    }

    return NextResponse.json({ order: savedOrder }, { status: pendingOrder ? 200 : 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Payment verification failed.',
      },
      { status: 500 }
    );
  }
}
