import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  MARGIN_PRESETS,
  type EdgeMarginsMm,
  type MarginPresetId,
} from '@/config/studioPresets';

const MM_TO_PT = 2.83465;

export interface PrintPdfPageInput {
  pngBytes: Uint8Array;
  label: string;
}

export interface ExportPrintPdfParams {
  pages: PrintPdfPageInput[];
  productName: string;
  trimWidthMm: number;
  trimHeightMm: number;
  marginPreset: MarginPresetId;
  bleedMm?: EdgeMarginsMm;
}

export interface ExportPrintPdfResult {
  bytes: Uint8Array;
  blob: Blob;
  pageCount: number;
  pageWidthMm: number;
  pageHeightMm: number;
}

/**
 * Generates a single print-ready, multi-page PDF using pdf-lib.
 * - Page size = Trim + Bleed + Crop-Mark Margin (+5 mm around bleed on presets A–D).
 * - Embeds clean RGB PNG centered inside the bleed box (no studio guides/handles).
 * - Draws hairline corner crop/trim marks (0.25 pt, #000000) outside the bleed edge.
 * - Places subtle 6.5 pt muted metadata outside the trim/crop area.
 */
export async function exportPrintPdf(
  params: ExportPrintPdfParams
): Promise<ExportPrintPdfResult> {
  const {
    pages,
    productName,
    trimWidthMm,
    trimHeightMm,
    marginPreset,
  } = params;

  if (!pages.length) {
    throw new Error('Cannot generate print-ready PDF with zero pages.');
  }

  const presetConfig = MARGIN_PRESETS[marginPreset] ?? MARGIN_PRESETS.A;
  const bleed: EdgeMarginsMm = params.bleedMm ?? presetConfig.bleedMm;
  const cropMarginMm = marginPreset === 'E' ? 0 : 5;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${productName} — Print-Ready PDF`);
  pdfDoc.setCreator('PrintFlow Studio');
  pdfDoc.setProducer('pdf-lib');

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const black = rgb(0, 0, 0);
  const mutedGray = rgb(0.42, 0.45, 0.5);

  const cropThicknessPt = 0.25;
  const markGapPt = 0.75 * MM_TO_PT;
  const markLenPt = 3.5 * MM_TO_PT;

  let firstPageWidthMm = trimWidthMm + bleed.left + bleed.right + cropMarginMm * 2;
  let firstPageHeightMm = trimHeightMm + bleed.top + bleed.bottom + cropMarginMm * 2;

  for (let i = 0; i < pages.length; i++) {
    const entry = pages[i];
    const embeddedPng = await pdfDoc.embedPng(entry.pngBytes);

    const imgWidth = Math.max(1, embeddedPng.width);
    const imgHeight = Math.max(1, embeddedPng.height);
    const imgAspect = imgWidth / imgHeight;

    const baseBleedW = trimWidthMm + bleed.left + bleed.right;
    const baseBleedH = trimHeightMm + bleed.top + bleed.bottom;
    const baseAspect = baseBleedW / Math.max(1, baseBleedH);
    const aspectMismatch = Math.max(imgAspect / baseAspect, baseAspect / imgAspect);

    let effectiveTrimW = trimWidthMm;
    let effectiveTrimH = trimHeightMm;

    // When the exported artwork's aspect ratio strongly disagrees with the default
    // preset orientation (e.g., wide Carry Bag imprint vs portrait box, or 1:1 square
    // Butter Paper / Hard Bound Book vs A3/A4), adapt the trim box orientation/ratio
    // while keeping the longer physical dimension so full-bleed artwork fits cleanly.
    if (aspectMismatch > 1.2) {
      const maxTrimMm = Math.max(trimWidthMm, trimHeightMm);
      if (imgAspect >= 1) {
        effectiveTrimW = Math.round(maxTrimMm * 100) / 100;
        effectiveTrimH = Math.round((maxTrimMm / imgAspect) * 100) / 100;
      } else {
        effectiveTrimH = Math.round(maxTrimMm * 100) / 100;
        effectiveTrimW = Math.round(maxTrimMm * imgAspect * 100) / 100;
      }
    }

    const bleedWidthMm = effectiveTrimW + bleed.left + bleed.right;
    const bleedHeightMm = effectiveTrimH + bleed.top + bleed.bottom;
    const pageWidthMm = bleedWidthMm + cropMarginMm * 2;
    const pageHeightMm = bleedHeightMm + cropMarginMm * 2;

    if (i === 0) {
      firstPageWidthMm = pageWidthMm;
      firstPageHeightMm = pageHeightMm;
    }

    const pageWidthPt = pageWidthMm * MM_TO_PT;
    const pageHeightPt = pageHeightMm * MM_TO_PT;

    const bleedX = cropMarginMm * MM_TO_PT;
    const bleedY = cropMarginMm * MM_TO_PT;
    const bleedW = bleedWidthMm * MM_TO_PT;
    const bleedH = bleedHeightMm * MM_TO_PT;

    const trimLeftPt = (cropMarginMm + bleed.left) * MM_TO_PT;
    const trimRightPt = (cropMarginMm + bleed.left + effectiveTrimW) * MM_TO_PT;
    const trimBottomPt = (cropMarginMm + bleed.bottom) * MM_TO_PT;
    const trimTopPt = (cropMarginMm + bleed.bottom + effectiveTrimH) * MM_TO_PT;

    const page = pdfDoc.addPage([pageWidthPt, pageHeightPt]);

    // Aspect-ratio-locked contain scaling centered inside the bleed box (zero distortion ever)
    const imgScale = Math.min(bleedW / imgWidth, bleedH / imgHeight);
    const drawWidth = imgWidth * imgScale;
    const drawHeight = imgHeight * imgScale;
    const drawX = bleedX + (bleedW - drawWidth) / 2;
    const drawY = bleedY + (bleedH - drawHeight) / 2;

    page.drawImage(embeddedPng, {
      x: drawX,
      y: drawY,
      width: drawWidth,
      height: drawHeight,
    });

    // Draw corner crop/trim marks outside the bleed edge (Presets A–D)
    if (cropMarginMm > 0) {
      const bleedLeftEdge = bleedX;
      const bleedRightEdge = bleedX + bleedW;
      const bleedBottomEdge = bleedY;
      const bleedTopEdge = bleedY + bleedH;

      // Bottom-left trim corner
      page.drawLine({
        start: { x: bleedLeftEdge - markGapPt - markLenPt, y: trimBottomPt },
        end: { x: bleedLeftEdge - markGapPt, y: trimBottomPt },
        thickness: cropThicknessPt,
        color: black,
      });
      page.drawLine({
        start: { x: trimLeftPt, y: bleedBottomEdge - markGapPt - markLenPt },
        end: { x: trimLeftPt, y: bleedBottomEdge - markGapPt },
        thickness: cropThicknessPt,
        color: black,
      });

      // Bottom-right trim corner
      page.drawLine({
        start: { x: bleedRightEdge + markGapPt, y: trimBottomPt },
        end: { x: bleedRightEdge + markGapPt + markLenPt, y: trimBottomPt },
        thickness: cropThicknessPt,
        color: black,
      });
      page.drawLine({
        start: { x: trimRightPt, y: bleedBottomEdge - markGapPt - markLenPt },
        end: { x: trimRightPt, y: bleedBottomEdge - markGapPt },
        thickness: cropThicknessPt,
        color: black,
      });

      // Top-left trim corner
      page.drawLine({
        start: { x: bleedLeftEdge - markGapPt - markLenPt, y: trimTopPt },
        end: { x: bleedLeftEdge - markGapPt, y: trimTopPt },
        thickness: cropThicknessPt,
        color: black,
      });
      page.drawLine({
        start: { x: trimLeftPt, y: bleedTopEdge + markGapPt },
        end: { x: trimLeftPt, y: bleedTopEdge + markGapPt + markLenPt },
        thickness: cropThicknessPt,
        color: black,
      });

      // Top-right trim corner
      page.drawLine({
        start: { x: bleedRightEdge + markGapPt, y: trimTopPt },
        end: { x: bleedRightEdge + markGapPt + markLenPt, y: trimTopPt },
        thickness: cropThicknessPt,
        color: black,
      });
      page.drawLine({
        start: { x: trimRightPt, y: bleedTopEdge + markGapPt },
        end: { x: trimRightPt, y: bleedTopEdge + markGapPt + markLenPt },
        thickness: cropThicknessPt,
        color: black,
      });

      // Subtle metadata line outside the trim/crop area
      const metaText = `${productName} | Page ${i + 1}/${pages.length} (${entry.label}) | Trim: ${effectiveTrimW}x${effectiveTrimH} mm | Preset ${marginPreset} | sRGB -> RIP CMYK`;
      const fontSize = Math.min(6.5, Math.max(5, pageWidthPt / 110));
      const textWidth = font.widthOfTextAtSize(metaText, fontSize);
      const maxUsableWidth = Math.max(20, pageWidthPt - 12);
      const finalFontSize =
        textWidth > maxUsableWidth
          ? Math.max(4.5, (fontSize * maxUsableWidth) / textWidth)
          : fontSize;
      const finalTextWidth = font.widthOfTextAtSize(metaText, finalFontSize);

      page.drawText(metaText, {
        x: Math.max(4, (pageWidthPt - finalTextWidth) / 2),
        y: Math.max(3, bleedBottomEdge * 0.25),
        size: finalFontSize,
        font,
        color: mutedGray,
      });
    }
  }

  const bytes = await pdfDoc.save();
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });

  return {
    bytes,
    blob,
    pageCount: pages.length,
    pageWidthMm: firstPageWidthMm,
    pageHeightMm: firstPageHeightMm,
  };
}
