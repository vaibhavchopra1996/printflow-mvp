import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  address as sellerAddress,
  phone as sellerPhone,
  pressName as sellerName,
  supportEmail as sellerEmail,
} from '@/config/branding';
import type { Order } from '@/types/database';

/**
 * Seller tax metadata placeholders (AUDIT-14).
 * Do NOT hardcode fake GSTIN or HSN numbers — swap with official values
 * supplied by the client before live GST filing.
 */
const SELLER_GSTIN_PLACEHOLDER: string = 'TBD';
const SELLER_STATE_PLACEHOLDER: string = 'TBD';
const DEFAULT_HSN_SAC_PLACEHOLDER: string = 'TBD';

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const PAGE_MARGIN = 44;

function formatPdfInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  // Standard Helvetica WinAnsi encoding does not support the Unicode Rupee symbol (₹).
  return `Rs. ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const next = `${current} ${words[i]}`;
    if (next.length <= maxChars) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function sanitizePdfText(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
}

function isIntraState(customerState: string | null | undefined): boolean {
  const normalizedCustomer = (customerState ?? '').trim().toLowerCase();
  if (!normalizedCustomer) return false;

  // When seller state is configured (not TBD), compare directly.
  if (SELLER_STATE_PLACEHOLDER !== 'TBD') {
    return normalizedCustomer === SELLER_STATE_PLACEHOLDER.trim().toLowerCase();
  }

  // Infer seller state from branding.address if it specifies Delhi.
  const addrLower = sellerAddress.toLowerCase();
  if (addrLower.includes('delhi')) {
    return normalizedCustomer === 'delhi' || normalizedCustomer === 'new delhi';
  }

  return false;
}

/**
 * Generates an A4 GST Tax Invoice PDF using `pdf-lib`.
 * Seller Name, Address, Phone, and Email are read directly from `src/config/branding.ts`.
 * GSTIN, Seller State, and HSN/SAC use explicit `TBD` placeholders until client onboarding.
 */
export async function generateGstInvoicePdfBytes(order: Order): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const slate900 = rgb(0.06, 0.09, 0.16);
  const slate600 = rgb(0.28, 0.34, 0.42);
  const slate400 = rgb(0.58, 0.64, 0.72);
  const borderLight = rgb(0.86, 0.89, 0.92);
  const bgSoft = rgb(0.96, 0.97, 0.98);
  const blue700 = rgb(0.11, 0.31, 0.85);

  let page = pdfDoc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
  let y = A4_HEIGHT_PT - PAGE_MARGIN;
  const contentWidth = A4_WIDTH_PT - PAGE_MARGIN * 2;

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    opts?: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb> }
  ) => {
    page.drawText(sanitizePdfText(text), {
      x,
      y: yPos,
      size: opts?.size ?? 9.5,
      font: opts?.bold ? fontBold : fontRegular,
      color: opts?.color ?? slate900,
    });
  };

  const drawRightText = (
    text: string,
    rightX: number,
    yPos: number,
    opts?: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb> }
  ) => {
    const clean = sanitizePdfText(text);
    const size = opts?.size ?? 9.5;
    const font = opts?.bold ? fontBold : fontRegular;
    const width = font.widthOfTextAtSize(clean, size);
    page.drawText(clean, {
      x: rightX - width,
      y: yPos,
      size,
      font,
      color: opts?.color ?? slate900,
    });
  };

  // Header Banner
  drawText(sellerName, PAGE_MARGIN, y, { size: 20, bold: true, color: blue700 });
  drawRightText('TAX INVOICE', A4_WIDTH_PT - PAGE_MARGIN, y + 2, {
    size: 16,
    bold: true,
    color: slate900,
  });
  y -= 18;

  const sellerAddrLines = wrapText(sellerAddress, 54);
  for (const line of sellerAddrLines) {
    drawText(line, PAGE_MARGIN, y, { size: 8.5, color: slate600 });
    y -= 12;
  }
  drawText(
    `Phone: ${sellerPhone}  |  Email: ${sellerEmail}`,
    PAGE_MARGIN,
    y,
    { size: 8.5, color: slate600 }
  );
  y -= 12;
  drawText(
    `GSTIN: ${SELLER_GSTIN_PLACEHOLDER}  |  State: ${SELLER_STATE_PLACEHOLDER}`,
    PAGE_MARGIN,
    y,
    { size: 8.5, bold: true, color: slate900 }
  );

  // Invoice meta on the right side
  const invoiceDateStr = new Date(order.created_at).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  let metaY = A4_HEIGHT_PT - PAGE_MARGIN - 18;
  drawRightText(`Order ID: ${order.order_number}`, A4_WIDTH_PT - PAGE_MARGIN, metaY, {
    size: 9,
    bold: true,
  });
  metaY -= 13;
  drawRightText(`Invoice Date: ${invoiceDateStr}`, A4_WIDTH_PT - PAGE_MARGIN, metaY, {
    size: 8.5,
    color: slate600,
  });
  metaY -= 13;
  drawRightText(
    `Payment ID: ${order.razorpay_payment_id || 'Pending'}`,
    A4_WIDTH_PT - PAGE_MARGIN,
    metaY,
    { size: 8.5, color: slate600 }
  );
  metaY -= 13;
  drawRightText(
    `Payment Status: ${(order.payment_status || 'pending').toUpperCase()}`,
    A4_WIDTH_PT - PAGE_MARGIN,
    metaY,
    { size: 8.5, bold: true, color: blue700 }
  );

  y = Math.min(y, metaY) - 18;
  page.drawLine({
    start: { x: PAGE_MARGIN, y },
    end: { x: A4_WIDTH_PT - PAGE_MARGIN, y },
    thickness: 1,
    color: borderLight,
  });
  y -= 20;

  // Bill To / Shipping Address Box
  const addr = order.shipping_address;
  page.drawRectangle({
    x: PAGE_MARGIN,
    y: y - 68,
    width: contentWidth,
    height: 76,
    color: bgSoft,
    borderColor: borderLight,
    borderWidth: 0.75,
  });
  drawText('BILL TO / SHIPPING ADDRESS', PAGE_MARGIN + 12, y - 6, {
    size: 7.5,
    bold: true,
    color: slate600,
  });
  drawText(
    addr?.full_name || order.customer_name || 'Customer',
    PAGE_MARGIN + 12,
    y - 21,
    { size: 10, bold: true }
  );
  const addressLine = [addr?.address_line1, addr?.address_line2]
    .filter(Boolean)
    .join(', ');
  drawText(addressLine || 'Address not provided', PAGE_MARGIN + 12, y - 35, {
    size: 8.5,
    color: slate600,
  });
  drawText(
    `${addr?.city || ''}, ${addr?.state || ''} - ${addr?.postal_code || ''}, ${addr?.country || 'India'}`,
    PAGE_MARGIN + 12,
    y - 48,
    { size: 8.5, color: slate600 }
  );
  drawText(
    `Phone: ${addr?.phone || order.customer_phone || 'N/A'}${addr?.email ? `  |  Email: ${addr.email}` : ''}`,
    PAGE_MARGIN + 12,
    y - 61,
    { size: 8.5, color: slate600 }
  );

  y -= 92;

  // Itemized Table Header
  const colItem = PAGE_MARGIN + 8;
  const colHsn = PAGE_MARGIN + 235;
  const colQty = PAGE_MARGIN + 315;
  const colRate = PAGE_MARGIN + 395;
  const colTotalRight = A4_WIDTH_PT - PAGE_MARGIN - 8;

  const drawTableHeader = () => {
    page.drawRectangle({
      x: PAGE_MARGIN,
      y: y - 16,
      width: contentWidth,
      height: 24,
      color: slate900,
    });
    drawText('ITEM & SPECIFICATION', colItem, y - 8, {
      size: 7.5,
      bold: true,
      color: rgb(1, 1, 1),
    });
    drawText('HSN/SAC', colHsn, y - 8, {
      size: 7.5,
      bold: true,
      color: rgb(1, 1, 1),
    });
    drawRightText('QTY', colQty, y - 8, {
      size: 7.5,
      bold: true,
      color: rgb(1, 1, 1),
    });
    drawRightText('UNIT RATE', colRate, y - 8, {
      size: 7.5,
      bold: true,
      color: rgb(1, 1, 1),
    });
    drawRightText('TAXABLE AMOUNT', colTotalRight, y - 8, {
      size: 7.5,
      bold: true,
      color: rgb(1, 1, 1),
    });
    y -= 28;
  };

  drawTableHeader();

  for (const item of order.items ?? []) {
    const titleLines = wrapText(item.product_name || 'Print Item', 40);
    const variantLines = wrapText(item.variant_label || '', 44);
    const rowHeight = Math.max(32, (titleLines.length + variantLines.length) * 11 + 12);

    if (y - rowHeight < 150) {
      page = pdfDoc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
      y = A4_HEIGHT_PT - PAGE_MARGIN;
      drawTableHeader();
    }

    let rowY = y;
    for (const line of titleLines) {
      drawText(line, colItem, rowY, { size: 9, bold: true });
      rowY -= 11;
    }
    for (const line of variantLines) {
      drawText(line, colItem, rowY, { size: 7.5, color: slate600 });
      rowY -= 10;
    }

    drawText(DEFAULT_HSN_SAC_PLACEHOLDER, colHsn, y, {
      size: 8.5,
      color: slate600,
    });
    drawRightText(String(item.quantity), colQty, y, { size: 8.5 });
    drawRightText(formatPdfInr(Number(item.unit_rate)), colRate, y, { size: 8.5 });
    drawRightText(formatPdfInr(Number(item.line_total)), colTotalRight, y, {
      size: 8.5,
      bold: true,
    });

    y -= rowHeight;
    page.drawLine({
      start: { x: PAGE_MARGIN, y: y + 6 },
      end: { x: A4_WIDTH_PT - PAGE_MARGIN, y: y + 6 },
      thickness: 0.5,
      color: borderLight,
    });
  }

  // Totals & GST Split Block
  y -= 10;
  const subtotal = Number(order.subtotal ?? 0);
  const gstAmount = Number(order.gst_amount ?? 0);
  const grandTotal = Number(order.total_amount ?? subtotal + gstAmount);
  const intraState = isIntraState(addr?.state);

  const summaryX = A4_WIDTH_PT - PAGE_MARGIN - 230;
  const summaryWidth = 230;

  const drawSummaryRow = (label: string, value: string, bold = false) => {
    drawText(label, summaryX + 8, y, {
      size: bold ? 10 : 8.5,
      bold,
      color: bold ? slate900 : slate600,
    });
    drawRightText(value, A4_WIDTH_PT - PAGE_MARGIN - 8, y, {
      size: bold ? 10 : 8.5,
      bold,
      color: slate900,
    });
    y -= 16;
  };

  drawSummaryRow('Taxable Subtotal', formatPdfInr(subtotal));

  if (intraState) {
    const cgst = Math.round((gstAmount / 2) * 100) / 100;
    const sgst = Math.round((gstAmount - cgst) * 100) / 100;
    drawSummaryRow('CGST (9%)', formatPdfInr(cgst));
    drawSummaryRow('SGST (9%)', formatPdfInr(sgst));
  } else {
    drawSummaryRow('IGST (18%)', formatPdfInr(gstAmount));
  }

  // Extra vertical breathing room so the Grand Total box top border clears the previous tax line.
  y -= 10;

  page.drawRectangle({
    x: summaryX,
    y: y - 8,
    width: summaryWidth,
    height: 24,
    color: bgSoft,
    borderColor: borderLight,
    borderWidth: 0.75,
  });
  drawText('GRAND TOTAL (INR)', summaryX + 8, y, {
    size: 9.5,
    bold: true,
    color: slate900,
  });
  drawRightText(formatPdfInr(grandTotal), A4_WIDTH_PT - PAGE_MARGIN - 8, y, {
    size: 10,
    bold: true,
    color: blue700,
  });

  // Footer
  const footerY = 54;
  page.drawLine({
    start: { x: PAGE_MARGIN, y: footerY + 14 },
    end: { x: A4_WIDTH_PT - PAGE_MARGIN, y: footerY + 14 },
    thickness: 0.5,
    color: borderLight,
  });
  drawText(
    'This is a computer-generated GST tax invoice placeholder. Replace GSTIN / HSN/SAC TBD values upon final press onboarding.',
    PAGE_MARGIN,
    footerY,
    { size: 7.5, color: slate400 }
  );
  drawRightText(sellerName, A4_WIDTH_PT - PAGE_MARGIN, footerY, {
    size: 7.5,
    bold: true,
    color: slate600,
  });

  return pdfDoc.save();
}

/**
 * Browser helper to trigger download of the generated GST Invoice PDF.
 */
export async function downloadGstInvoicePdf(order: Order): Promise<void> {
  const bytes = await generateGstInvoicePdfBytes(order);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `GST-Invoice-${order.order_number}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
