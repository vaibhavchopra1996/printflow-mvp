import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { sendOrderConfirmationEmail } from '@/lib/sendOrderConfirmationEmail';
import { createAdminClient } from '@/lib/supabase/server';
import type { Order } from '@/types/database';

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        status?: string;
        amount?: number;
      };
    };
  };
}

function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
  const providedBuffer = Buffer.from(signatureHeader, 'utf8');

  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
}

export async function POST(req: Request) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return NextResponse.json(
        { error: 'Missing RAZORPAY_WEBHOOK_SECRET environment variable.' },
        { status: 500 }
      );
    }

    const signatureHeader = req.headers.get('x-razorpay-signature');
    const rawBody = await req.text();

    if (!signatureHeader || !rawBody) {
      return NextResponse.json(
        { error: 'Missing Razorpay webhook signature or payload.' },
        { status: 400 }
      );
    }

    const isValid = verifyWebhookSignature(
      rawBody,
      signatureHeader,
      webhookSecret
    );

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid Razorpay webhook signature.' },
        { status: 400 }
      );
    }

    let eventPayload: RazorpayWebhookPayload;
    try {
      eventPayload = JSON.parse(rawBody) as RazorpayWebhookPayload;
    } catch {
      return NextResponse.json(
        { error: 'Malformed JSON webhook body.' },
        { status: 400 }
      );
    }

    const eventName = eventPayload.event ?? 'unknown';
    const paymentEntity = eventPayload.payload?.payment?.entity;
    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;

    if (
      eventName !== 'payment.captured' &&
      eventName !== 'payment.failed' &&
      eventName !== 'refund.created' &&
      eventName !== 'refund.processed'
    ) {
      return NextResponse.json({
        received: true,
        ignored_event: eventName,
      });
    }

    if (!razorpayOrderId || !razorpayPaymentId) {
      return NextResponse.json(
        { error: 'Missing payment order_id or payment id in webhook payload.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = createAdminClient();

    const { data: existingOrder, error: fetchError } = await supabaseAdmin
      .from('orders')
      .select('id, payment_status, order_status, razorpay_payment_id, total_amount')
      .eq('razorpay_order_id', razorpayOrderId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: fetchError.message },
        { status: 500 }
      );
    }

    if (!existingOrder) {
      return NextResponse.json({
        received: true,
        idempotent: false,
        status: 'order_not_found',
      });
    }

    if (eventName === 'payment.failed') {
      if (existingOrder.payment_status === 'paid') {
        return NextResponse.json({
          received: true,
          ignored: true,
          order_id: existingOrder.id,
          payment_status: 'paid',
        });
      }

      const { error: failError } = await supabaseAdmin
        .from('orders')
        .update({
          payment_status: 'failed',
          razorpay_payment_id: razorpayPaymentId,
        })
        .eq('id', existingOrder.id)
        .neq('payment_status', 'paid');

      if (failError) {
        return NextResponse.json({ error: failError.message }, { status: 500 });
      }

      return NextResponse.json({
        received: true,
        updated: true,
        order_id: existingOrder.id,
        payment_status: 'failed',
      });
    }

    if (eventName === 'refund.created' || eventName === 'refund.processed') {
      const { error: refundError } = await supabaseAdmin
        .from('orders')
        .update({ payment_status: 'refunded' })
        .eq('id', existingOrder.id);

      if (refundError) {
        // Gracefully acknowledge if DB CHECK constraint does not yet include 'refunded'
        return NextResponse.json({
          received: true,
          updated: false,
          event: eventName,
          order_id: existingOrder.id,
          note: refundError.message,
        });
      }

      return NextResponse.json({
        received: true,
        updated: true,
        event: eventName,
        order_id: existingOrder.id,
        payment_status: 'refunded',
      });
    }

    // payment.captured: verify paid amount matches stored order total
    const expectedAmountPaise = Math.max(
      100,
      Math.round(Number(existingOrder.total_amount) * 100)
    );
    if (
      typeof paymentEntity?.amount !== 'number' ||
      paymentEntity.amount !== expectedAmountPaise
    ) {
      return NextResponse.json(
        {
          error: 'Payment amount mismatch between webhook payload and order total.',
          expected_amount_paise: expectedAmountPaise,
          received_amount_paise: paymentEntity?.amount ?? null,
        },
        { status: 400 }
      );
    }

    const isAdvancedStatus =
      existingOrder.order_status === 'printing' ||
      existingOrder.order_status === 'dispatched' ||
      existingOrder.order_status === 'delivered';

    if (
      existingOrder.payment_status === 'paid' ||
      existingOrder.razorpay_payment_id === razorpayPaymentId ||
      isAdvancedStatus
    ) {
      return NextResponse.json({
        received: true,
        idempotent: true,
        order_id: existingOrder.id,
        payment_status: existingOrder.payment_status,
        order_status: existingOrder.order_status,
      });
    }

    const { data: transitionedOrder, error: updateError } = await supabaseAdmin
      .from('orders')
      .update({
        payment_status: 'paid',
        razorpay_payment_id: razorpayPaymentId,
      })
      .eq('id', existingOrder.id)
      .neq('payment_status', 'paid')
      .eq('order_status', 'received')
      .select('*')
      .maybeSingle();

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 500 }
      );
    }

    // Strictly non-blocking confirmation email only on the first pending -> paid transition.
    if (transitionedOrder) {
      try {
        await sendOrderConfirmationEmail(transitionedOrder as unknown as Order);
      } catch {
        // Never return HTTP 500 to Razorpay on email dispatch failures.
      }
    }

    return NextResponse.json({
      received: true,
      updated: Boolean(transitionedOrder),
      idempotent: !transitionedOrder,
      order_id: existingOrder.id,
      payment_status: 'paid',
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Webhook processing failed.',
      },
      { status: 500 }
    );
  }
}
