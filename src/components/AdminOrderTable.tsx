'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import { downloadGstInvoicePdf } from '@/lib/generateGstInvoicePdf';
import { formatINR } from '@/lib/pricing';
import { fetchSignedReadUrls, resolveStorageDisplayUrl } from '@/lib/storageUrls';
import { inferTrimDimensionsMm } from '@/config/studioPresets';
import { createClient } from '@/lib/supabase/client';
import type { Order, OrderStatus } from '@/types/database';

interface AdminOrderTableProps {
  initialOrders: Order[];
  onOrderUpdated?: () => void;
}

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'received', label: 'Received' },
  { value: 'printing', label: 'Printing' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'delivered', label: 'Delivered' },
];

const STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  received: 'bg-slate-100 text-slate-800 border-slate-200',
  printing: 'bg-amber-100 text-amber-900 border-amber-200',
  dispatched: 'bg-blue-100 text-blue-900 border-blue-200',
  delivered: 'bg-emerald-100 text-emerald-900 border-emerald-200',
};

export default function AdminOrderTable({
  initialOrders,
  onOrderUpdated,
}: AdminOrderTableProps) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [signedUrlMap, setSignedUrlMap] = useState<Record<string, string>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [invoiceLoadingId, setInvoiceLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    let active = true;
    const allPaths: Array<string | null | undefined> = [];
    for (const o of orders) {
      for (const it of o.items ?? []) {
        allPaths.push(
          it.design_file_url,
          it.print_file_url,
          it.print_pdf_url,
          it.raw_artwork_url,
          it.reference_proof_url,
          it.preview_thumbnail_url
        );
        if (Array.isArray(it.exported_pages)) {
          for (const pg of it.exported_pages) {
            allPaths.push(pg.url, pg.rawArtworkUrl, pg.referenceProofUrl);
          }
        }
      }
    }
    void fetchSignedReadUrls(allPaths).then((map) => {
      if (active) setSignedUrlMap(map);
    });
    return () => {
      active = false;
    };
  }, [orders]);

  async function handleDownloadInvoice(order: Order) {
    setInvoiceLoadingId(order.id);
    setErrorMsg(null);
    try {
      await downloadGstInvoicePdf(order);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to generate GST invoice PDF.'
      );
    } finally {
      setInvoiceLoadingId(null);
    }
  }

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setErrorMsg(null);
    setUpdatingOrderId(orderId);

    const previousOrders = orders;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, order_status: nextStatus } : o
      )
    );

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('orders')
        .update({ order_status: nextStatus })
        .eq('id', orderId);

      if (error) {
        throw error;
      }

      onOrderUpdated?.();
    } catch (err) {
      setOrders(previousOrders);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to update order status.'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function handleDownloadPrintFile(
    url: string,
    fileName: string,
    key: string
  ) {
    const resolvedUrl = resolveStorageDisplayUrl(url, signedUrlMap) ?? url;
    setDownloadingKey(key);
    try {
      const response = await fetch(resolvedUrl);
      if (!response.ok) {
        throw new Error('Direct fetch failed');
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      const anchor = document.createElement('a');
      anchor.href = resolvedUrl;
      anchor.download = fileName;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } finally {
      setDownloadingKey(null);
    }
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        No customer orders in the print queue yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3.5">Order</th>
                <th className="px-4 py-3.5">Customer &amp; Shipping</th>
                <th className="px-4 py-3.5">Print Items &amp; Files</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Press Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => (
                <tr key={order.id} className="align-top hover:bg-slate-50/50">
                  <td className="whitespace-nowrap px-4 py-4">
                    <div className="font-mono text-xs font-bold text-slate-900">
                      {order.order_number}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {new Date(order.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <span
                      className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        order.payment_status === 'paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {order.payment_status}
                    </span>
                    {order.payment_status === 'paid' && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => void handleDownloadInvoice(order)}
                          disabled={invoiceLoadingId === order.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60"
                        >
                          {invoiceLoadingId === order.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <FileText className="h-3 w-3 text-blue-600" />
                          )}
                          <span>Download GST Invoice</span>
                        </button>
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-4">
                    <div className="font-semibold text-slate-900">
                      {order.customer_name}
                    </div>
                    <div className="text-xs text-slate-600">
                      {order.customer_phone}
                    </div>
                    <div className="mt-1 max-w-xs text-xs text-slate-500">
                      {order.shipping_address.city}, {order.shipping_address.state}{' '}
                      - {order.shipping_address.postal_code}
                    </div>
                  </td>

                  <td className="px-4 py-4">
                    <div className="space-y-2.5">
                      {order.items.map((item, idx) => {
                        const lowerName = item.design_file_name.toLowerCase();
                        const isCdr = lowerName.endsWith('.cdr');
                        const isPdf = lowerName.endsWith('.pdf');
                        const dlKey = `${order.id}-${idx}`;
                        const canvasMeta = (item.canvas_json ?? null) as {
                          print_pdf_url?: string;
                          trim_width_mm?: number;
                          trim_height_mm?: number;
                          margin_preset?: string;
                          bleed_included?: boolean;
                          effective_dpi?: number;
                          export_was_capped?: boolean;
                          preflight_warnings?: string[];
                          raw_artwork_url?: string;
                          raw_artwork_file_name?: string;
                          reference_proof_url?: string;
                          reference_proof_file_name?: string;
                          exported_pages?: Array<{
                            id: string;
                            label: string;
                            url: string;
                            fileName?: string;
                            rawArtworkUrl?: string;
                            rawArtworkFileName?: string;
                            referenceProofUrl?: string;
                            referenceProofFileName?: string;
                          }>;
                        } | null;

                        const printPdfUrl =
                          item.print_pdf_url ?? canvasMeta?.print_pdf_url ?? null;
                        const inferredTrim = inferTrimDimensionsMm({
                          category: item.product_name,
                          productSlug: item.product_slug,
                          variantDimensions: item.dimensions,
                        });
                        const trimW = canvasMeta?.trim_width_mm ?? inferredTrim.widthMm;
                        const trimH = canvasMeta?.trim_height_mm ?? inferredTrim.heightMm;
                        const bleedIncluded =
                          canvasMeta?.bleed_included ?? canvasMeta?.margin_preset !== 'E';
                        const effectiveDpi =
                          typeof canvasMeta?.effective_dpi === 'number' &&
                          Number.isFinite(canvasMeta.effective_dpi)
                            ? Math.round(canvasMeta.effective_dpi)
                            : null;
                        const exportWasCapped = Boolean(canvasMeta?.export_was_capped);
                        const preflightWarnings =
                          item.preflight_warnings ?? canvasMeta?.preflight_warnings ?? [];
                        const needsManualPrepress =
                          Boolean(item.manual_prepress_review) || isCdr;

                        const exportedPages =
                          item.exported_pages ?? canvasMeta?.exported_pages ?? [];
                        const firstPage = exportedPages[0];
                        const rawUrl =
                          item.raw_artwork_url ??
                          canvasMeta?.raw_artwork_url ??
                          firstPage?.rawArtworkUrl ??
                          null;
                        const rawFileName =
                          item.raw_artwork_file_name ??
                          canvasMeta?.raw_artwork_file_name ??
                          firstPage?.rawArtworkFileName ??
                          item.design_file_name;
                        const proofUrl =
                          item.reference_proof_url ??
                          canvasMeta?.reference_proof_url ??
                          firstPage?.referenceProofUrl ??
                          null;
                        const proofFileName =
                          item.reference_proof_file_name ??
                          canvasMeta?.reference_proof_file_name ??
                          firstPage?.referenceProofFileName ??
                          `${item.product_slug}-reference-proof.png`;
                        const hasDualFiles = Boolean(rawUrl && proofUrl);

                        return (
                          <div
                            key={dlKey}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900">
                                {item.product_name} ({item.quantity} pcs)
                              </div>
                              {/* AUDIT-12: Press Operator Job Ticket Metadata */}
                              <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-700">
                                <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">
                                  Trim: {trimW}×{trimH} mm
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 ring-1 ${
                                    bleedIncluded
                                      ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                                      : 'bg-slate-100 text-slate-600 ring-slate-200'
                                  }`}
                                >
                                  {bleedIncluded ? 'Bleed Included' : 'Bleed = Trim'}
                                </span>
                                <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">
                                  {item.paper_gsm}
                                </span>
                                <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">
                                  {item.finish}
                                </span>
                                <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">
                                  {exportedPages.length === 2
                                    ? 'Duplex (Front + Back)'
                                    : exportedPages.length > 2
                                    ? `Multi-page (${exportedPages.length} pages)`
                                    : 'Single-sided'}
                                </span>
                                {effectiveDpi !== null && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 ring-1 ${
                                      effectiveDpi < 300 || exportWasCapped
                                        ? 'bg-amber-50 text-amber-800 ring-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                                    }`}
                                  >
                                    {effectiveDpi} DPI
                                    {exportWasCapped ? ' (Capped)' : ''}
                                  </span>
                                )}
                                {needsManualPrepress && (
                                  <span className="rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-800 ring-1 ring-rose-200">
                                    Manual Prepress Review
                                  </span>
                                )}
                              </div>
                              {preflightWarnings.length > 0 && (
                                <div className="mt-1 flex flex-wrap items-center gap-1 rounded bg-amber-50 px-1.5 py-1 text-[10px] font-semibold text-amber-900 ring-1 ring-amber-200">
                                  <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
                                  <span>{preflightWarnings.join(' · ')}</span>
                                </div>
                              )}
                              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                                {isCdr ? (
                                  <FileCode2 className="h-3.5 w-3.5 text-amber-600" />
                                ) : isPdf ? (
                                  <FileText className="h-3.5 w-3.5 text-blue-600" />
                                ) : (
                                  <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
                                )}
                                <span className="max-w-[180px] truncate font-medium">
                                  {item.design_file_name}
                                </span>
                              </div>
                              {exportedPages.length > 1 && (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {exportedPages.map((pg, pgIdx) => {
                                    const pgRawUrl = pg.rawArtworkUrl ?? pg.url;
                                    const pgProofUrl = pg.referenceProofUrl;
                                    if (pgRawUrl && pgProofUrl) {
                                      return (
                                        <span
                                          key={`${dlKey}-${pg.id}`}
                                          className="inline-flex flex-wrap items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px]"
                                        >
                                          <span className="font-bold text-slate-700">
                                            {pgIdx + 1}. {pg.label}:
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleDownloadPrintFile(
                                                pgRawUrl,
                                                pg.rawArtworkFileName ||
                                                  pg.fileName ||
                                                  `${item.product_slug}-${pg.id}-raw-artwork.png`,
                                                `${dlKey}-${pg.id}-raw`
                                              )
                                            }
                                            className="font-semibold text-blue-700 hover:underline"
                                          >
                                            Raw Artwork
                                          </button>
                                          <span className="text-slate-300">|</span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleDownloadPrintFile(
                                                pgProofUrl,
                                                pg.referenceProofFileName ||
                                                  `${item.product_slug}-${pg.id}-reference-proof.png`,
                                                `${dlKey}-${pg.id}-proof`
                                              )
                                            }
                                            className="font-semibold text-emerald-700 hover:underline"
                                          >
                                            Reference Proof
                                          </button>
                                        </span>
                                      );
                                    }

                                    return (
                                      <button
                                        key={`${dlKey}-${pg.id}`}
                                        type="button"
                                        onClick={() =>
                                          handleDownloadPrintFile(
                                            pg.url,
                                            pg.fileName ||
                                              `${item.product_slug}-${pg.id}.png`,
                                            `${dlKey}-${pg.id}`
                                          )
                                        }
                                        className="rounded border border-blue-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-50"
                                      >
                                        {pgIdx + 1}. {pg.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {printPdfUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDownloadPrintFile(
                                      printPdfUrl,
                                      `${item.product_slug}-print-ready.pdf`,
                                      `${dlKey}-pdf`
                                    )
                                  }
                                  disabled={downloadingKey === `${dlKey}-pdf`}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                                >
                                  {downloadingKey === `${dlKey}-pdf` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <FileText className="h-3.5 w-3.5" />
                                  )}
                                  <span>Download Print-Ready PDF</span>
                                </button>
                              )}
                              {hasDualFiles && rawUrl && proofUrl ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDownloadPrintFile(
                                        rawUrl,
                                        rawFileName,
                                        `${dlKey}-raw`
                                      )
                                    }
                                    disabled={downloadingKey === `${dlKey}-raw`}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600 disabled:opacity-60"
                                  >
                                    {downloadingKey === `${dlKey}-raw` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Download className="h-3.5 w-3.5" />
                                    )}
                                    <span>Download Raw Artwork</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDownloadPrintFile(
                                        proofUrl,
                                        proofFileName,
                                        `${dlKey}-proof`
                                      )
                                    }
                                    disabled={downloadingKey === `${dlKey}-proof`}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                                  >
                                    {downloadingKey === `${dlKey}-proof` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Download className="h-3.5 w-3.5" />
                                    )}
                                    <span>Download Reference Proof</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDownloadPrintFile(
                                      item.design_file_url,
                                      item.design_file_name,
                                      dlKey
                                    )
                                  }
                                  disabled={downloadingKey === dlKey}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600 disabled:opacity-60"
                                >
                                  {downloadingKey === dlKey ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Download className="h-3.5 w-3.5" />
                                  )}
                                  <span>Download Print File</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4">
                    <div className="font-extrabold text-slate-900">
                      {formatINR(Number(order.total_amount))}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      GST: {formatINR(Number(order.gst_amount))}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4">
                    <div className="flex items-center gap-2">
                      <select
                        value={order.order_status}
                        disabled={updatingOrderId === order.id}
                        onChange={(e) =>
                          handleStatusChange(
                            order.id,
                            e.target.value as OrderStatus
                          )
                        }
                        aria-label={`Order status for ${order.order_number}`}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold focus:outline-none ${
                          STATUS_BADGE_STYLES[order.order_status]
                        }`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {updatingOrderId === order.id && (
                        <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
