import { pressName, supportEmail } from '@/config/branding';
import type { Order } from '@/types/database';

export interface EmailDispatchResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

function formatInrPlain(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Strictly non-blocking order confirmation email helper.
 * - No-ops gracefully if `RESEND_API_KEY` is unset.
 * - Wrapped in try/catch with a 10s AbortController timeout so email errors
 *   never fail payment verification or return HTTP 500 to Razorpay.
 * - Callers MUST invoke this only on the first `pending` -> `paid` transition.
 */
export async function sendOrderConfirmationEmail(
  order: Order,
  recipientEmailOverride?: string | null
): Promise<EmailDispatchResult> {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return { sent: false, skipped: true };
    }

    const toEmail = (
      recipientEmailOverride ||
      order.shipping_address?.email ||
      ''
    ).trim();

    if (!toEmail || !toEmail.includes('@')) {
      return { sent: false, skipped: true };
    }

    const fromAddress =
      process.env.RESEND_FROM_EMAIL?.trim() || `${pressName} <${supportEmail}>`;

    const itemsRowsHtml = (order.items ?? [])
      .map(
        (item) => `
          <tr>
            <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">
              <strong>${escapeHtml(item.product_name)}</strong><br/>
              <span style="font-size:12px;color:#64748b;">${escapeHtml(item.variant_label)}</span>
            </td>
            <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;font-size:13px;text-align:right;color:#0f172a;">${item.quantity}</td>
            <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;font-size:13px;text-align:right;color:#0f172a;">${escapeHtml(formatInrPlain(Number(item.line_total)))}</td>
          </tr>
        `
      )
      .join('');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="margin:0 0 8px;color:#1d4ed8;">${escapeHtml(pressName)} — Order Confirmed</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#334155;">
          Thank you, <strong>${escapeHtml(order.customer_name || 'Customer')}</strong>! Your payment has been confirmed and your print job is now queued for production.
        </p>
        <p style="margin:0 0 16px;font-size:13px;color:#475569;">
          <strong>Order ID:</strong> ${escapeHtml(order.order_number)}<br/>
          <strong>Payment ID:</strong> ${escapeHtml(order.razorpay_payment_id || 'Confirmed')}
        </p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          <thead>
            <tr>
              <th style="text-align:left;padding:6px 0;border-bottom:2px solid #0f172a;font-size:12px;">Item</th>
              <th style="text-align:right;padding:6px 0;border-bottom:2px solid #0f172a;font-size:12px;">Qty</th>
              <th style="text-align:right;padding:6px 0;border-bottom:2px solid #0f172a;font-size:12px;">Amount</th>
            </tr>
          </thead>
          <tbody>${itemsRowsHtml}</tbody>
        </table>
        <p style="margin:0;font-size:14px;text-align:right;color:#0f172a;">
          Subtotal: ${escapeHtml(formatInrPlain(Number(order.subtotal)))}<br/>
          GST (18%): ${escapeHtml(formatInrPlain(Number(order.gst_amount)))}<br/>
          <strong>Grand Total: ${escapeHtml(formatInrPlain(Number(order.total_amount)))}</strong>
        </p>
        <p style="margin:20px 0 0;font-size:12px;color:#64748b;">
          You can track live press status and download your GST invoice from your Orders page.
        </p>
      </div>
    `;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          from: fromAddress,
          to: [toEmail],
          subject: `Order Confirmed — ${order.order_number} | ${pressName}`,
          html,
        }),
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        return {
          sent: false,
          error: `Resend HTTP ${response.status}: ${text.slice(0, 200)}`,
        };
      }

      return { sent: true };
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'Email dispatch failed.',
    };
  }
}
