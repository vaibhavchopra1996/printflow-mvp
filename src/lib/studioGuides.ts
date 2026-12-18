import {
  Circle,
  FabricImage,
  FabricText,
  Group,
  IText,
  Line,
  Path,
  Rect,
} from 'fabric';
import type { FabricObject } from 'fabric';
import {
  CALENDAR_2027_MONTHS,
  DIARY_MATERIAL_SWATCHES,
  computeMockupImprintBoxPx,
  getBrochureFoldGuideSpec,
  type BrochureFoldType,
  type BrochureSide,
  type DiaryMaterialColor,
  type DieCutShapeType,
  type EnvelopeSide,
  type MockupTransformState,
  type MonoCartonMode,
  type PxBox,
  type StudioMarginGeometry,
} from '@/config/studioPresets';

export type TaggedFabricObject = FabricObject & {
  isStudioOverlay?: boolean;
  isStructuralBackground?: boolean;
  isShapeOverlay?: boolean;
  isButterPaperTileGroup?: boolean;
  isMockupBackdrop?: boolean;
  isMockupImprintRect?: boolean;
  isMockupImprintLabel?: boolean;
  isDieCutTrace?: boolean;
  isStarterSubtitle?: boolean;
};

function tagOverlay<T extends FabricObject>(obj: T): T & TaggedFabricObject {
  const tagged = obj as T & TaggedFabricObject;
  tagged.set({
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
    hoverCursor: 'default',
    excludeFromExport: true,
  });
  tagged.isStudioOverlay = true;
  return tagged;
}

function tagStructural<T extends FabricObject>(obj: T): T & TaggedFabricObject {
  const tagged = obj as T & TaggedFabricObject;
  tagged.set({
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
    hoverCursor: 'default',
    excludeFromExport: false,
  });
  tagged.isStructuralBackground = true;
  return tagged;
}

export function buildMarginAndStructuralOverlays(params: {
  canvasWidthPx: number;
  canvasHeightPx: number;
  category?: string | null;
  geometry: StudioMarginGeometry;
  brochureFold?: BrochureFoldType;
  brochureSide?: BrochureSide;
  envelopeSide?: EnvelopeSide;
  calendarLeaf?: string; // 'Cover' | 'JANUARY 2027' .. 'DECEMBER 2027'
  catalogueIsSpread?: boolean;
  dieCutShape?: DieCutShapeType;
  monoCartonMode?: MonoCartonMode;
  variantDimensions?: string | null;
  mockupFaceRect?: PxBox | null;
  mockupTransform?: MockupTransformState | null;
}): TaggedFabricObject[] {
  const {
    canvasWidthPx,
    canvasHeightPx,
    category,
    geometry,
    brochureFold = 'bi-fold',
    brochureSide = 'outside',
    envelopeSide = 'front',
    calendarLeaf = 'JANUARY 2027',
    catalogueIsSpread = false,
    dieCutShape = 'none',
    monoCartonMode = 'mode-a',
    variantDimensions = null,
    mockupFaceRect = null,
    mockupTransform = null,
  } = params;

  const overlays: TaggedFabricObject[] = [];
  const { trimBoxPx, safeBoxPx, preset } = geometry;

  // Module 7: Mockup Imprint Box Overlays (Diary, Carry Bag, Mono Carton Mode A)
  const imprintBox = computeMockupImprintBoxPx({
    canvasWidthPx,
    canvasHeightPx,
    category,
    variantDimensions,
    monoCartonMode,
    mockupFaceRect,
    mockupTransform,
  });

  if (imprintBox) {
    const imprintRect = tagOverlay(
      new Rect({
        left: imprintBox.left,
        top: imprintBox.top,
        width: imprintBox.width,
        height: imprintBox.height,
        fill: 'rgba(56, 189, 248, 0.08)',
        stroke: '#38BDF8',
        strokeWidth: 2,
        strokeDashArray: [6, 4],
        rx: 4,
        ry: 4,
      })
    );
    imprintRect.isMockupImprintRect = true;
    const imprintLabelText =
      category === 'Diary'
        ? 'IMPRINT SAFE AREA (40×80 mm)'
        : category === 'Carry Bag'
        ? `CHEST IMPRINT BOX (${
            (variantDimensions ?? '').toLowerCase().includes('medium')
              ? '115×220 mm'
              : '45×170 mm'
          })`
        : 'MODE A · BOX SURFACE IMPRINT ZONE';
    const imprintLabel = tagOverlay(
      new FabricText(imprintLabelText, {
        left: imprintBox.left + imprintBox.width / 2,
        top: Math.max(12, imprintBox.top - 12),
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 10,
        fontWeight: 'bold',
        fill: '#0284C7',
        backgroundColor: 'rgba(255,255,255,0.92)',
      })
    );
    imprintLabel.isMockupImprintLabel = true;
    overlays.push(imprintRect, imprintLabel);
    return overlays;
  }

  // Module 7: Mono Carton Mode B (6-Panel Unfolded Die-Line Keyline)
  if (
    category === 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)' &&
    monoCartonMode === 'mode-b'
  ) {
    overlays.push(
      ...buildMonoCartonDieLineOverlays(canvasWidthPx, canvasHeightPx, geometry)
    );
    return overlays;
  }

  // Module 5: Die-Cut Shape Clip-Mask Overlays (Rounded, Square, Oval, Circle, Leaf)
  if (dieCutShape && dieCutShape !== 'none' && dieCutShape !== 'custom') {
    overlays.push(
      ...buildDieCutShapeMaskOverlays({
        canvasWidthPx,
        canvasHeightPx,
        trimBoxPx,
        safeBoxPx,
        shape: dieCutShape,
      })
    );
    return overlays;
  }

  // Hard Bound Book: Wrap-around bleed shaded perimeter + left-edge spine/binding safe margin
  if (category === 'Hard Bound Book') {
    const topBand = tagOverlay(
      new Rect({
        left: 0,
        top: 0,
        width: canvasWidthPx,
        height: trimBoxPx.top,
        fill: 'rgba(37, 99, 235, 0.08)',
      })
    );
    const bottomBand = tagOverlay(
      new Rect({
        left: 0,
        top: trimBoxPx.top + trimBoxPx.height,
        width: canvasWidthPx,
        height: Math.max(0, canvasHeightPx - (trimBoxPx.top + trimBoxPx.height)),
        fill: 'rgba(37, 99, 235, 0.08)',
      })
    );
    const leftBand = tagOverlay(
      new Rect({
        left: 0,
        top: trimBoxPx.top,
        width: trimBoxPx.left,
        height: trimBoxPx.height,
        fill: 'rgba(37, 99, 235, 0.08)',
      })
    );
    const rightBand = tagOverlay(
      new Rect({
        left: trimBoxPx.left + trimBoxPx.width,
        top: trimBoxPx.top,
        width: Math.max(0, canvasWidthPx - (trimBoxPx.left + trimBoxPx.width)),
        height: trimBoxPx.height,
        fill: 'rgba(37, 99, 235, 0.08)',
      })
    );
    overlays.push(topBand, bottomBand, leftBand, rightBand);

    // Highlighted left-edge spine/binding safe margin
    const spineWidth = Math.max(
      28,
      Math.round(trimBoxPx.width * 0.095)
    );
    const spineZone = tagOverlay(
      new Rect({
        left: trimBoxPx.left,
        top: trimBoxPx.top,
        width: spineWidth,
        height: trimBoxPx.height,
        fill: 'rgba(217, 119, 6, 0.14)',
        stroke: '#D97706',
        strokeWidth: 1.5,
        strokeDashArray: [6, 4],
      })
    );
    const spineLabel = tagOverlay(
      new FabricText('SPINE / BINDING SAFE MARGIN', {
        left: trimBoxPx.left + spineWidth / 2,
        top: trimBoxPx.top + trimBoxPx.height / 2,
        originX: 'center',
        originY: 'center',
        angle: -90,
        fontFamily: 'Inter',
        fontSize: Math.max(10, Math.min(13, Math.round(canvasHeightPx * 0.022))),
        fontWeight: 'bold',
        fill: '#B45309',
      })
    );
    const wrapBadge = tagOverlay(
      new FabricText('WRAP-AROUND BLEED', {
        left: trimBoxPx.left + 8,
        top: Math.max(2, trimBoxPx.top / 2),
        originX: 'left',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 10,
        fontWeight: 'bold',
        fill: '#1D4ED8',
      })
    );
    overlays.push(spineZone, spineLabel, wrapBadge);
  }

  // 1. Solid Blue Bleed / Trim Boundary (Module 3)
  const blueBleedBox = tagOverlay(
    new Rect({
      left: trimBoxPx.left,
      top: trimBoxPx.top,
      width: trimBoxPx.width,
      height: trimBoxPx.height,
      fill: 'transparent',
      stroke: '#2563EB',
      strokeWidth: 2,
    })
  );
  overlays.push(blueBleedBox);

  // 2. Green Dashed Safety Area (Module 3)
  const greenSafeBox = tagOverlay(
    new Rect({
      left: safeBoxPx.left,
      top: safeBoxPx.top,
      width: safeBoxPx.width,
      height: safeBoxPx.height,
      fill: 'transparent',
      stroke: '#16A34A',
      strokeWidth: 2,
      strokeDashArray: [8, 5],
    })
  );
  overlays.push(greenSafeBox);

  // Subtle preset indicator pill in top-left corner inside canvas
  const presetTag = tagOverlay(
    new FabricText(
      preset.bleedEqualsTrim
        ? `${preset.shortLabel}`
        : `${preset.shortLabel} · Blue: Trim · Green: Safe`,
      {
        left: Math.max(6, trimBoxPx.left + 6),
        top: Math.max(4, trimBoxPx.top - 13),
        fontFamily: 'Inter',
        fontSize: 10,
        fontWeight: 'bold',
        fill: '#1E40AF',
        backgroundColor: 'rgba(255,255,255,0.85)',
      }
    )
  );
  overlays.push(presetTag);

  // Module 6: Brochure Vertical Red Dashed Fold Lines + Panel Labels
  if (category === 'Brochure') {
    const foldSpec = getBrochureFoldGuideSpec(brochureFold, brochureSide);
    const panelCount = foldSpec.panelLabels.length;
    const panelWidth = trimBoxPx.width / panelCount;

    foldSpec.lineFractions.forEach((frac) => {
      const x = Math.round(trimBoxPx.left + trimBoxPx.width * frac);
      const foldLine = tagOverlay(
        new Line([x, 0, x, canvasHeightPx], {
          stroke: '#EF4444',
          strokeWidth: 2,
          strokeDashArray: [8, 6],
        })
      );
      overlays.push(foldLine);
    });

    foldSpec.panelLabels.forEach((label, idx) => {
      const centerX = trimBoxPx.left + panelWidth * idx + panelWidth / 2;
      const badge = tagOverlay(
        new FabricText(label.toUpperCase(), {
          left: centerX,
          top: safeBoxPx.top + 12,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: Math.max(10, Math.min(13, Math.round(canvasWidthPx * 0.012))),
          fontWeight: 'bold',
          fill: '#DC2626',
          backgroundColor: 'rgba(254, 242, 242, 0.92)',
        })
      );
      overlays.push(badge);
    });
  }

  // Module 8: Envelopes Front / Back indicator
  if (category === 'Envelopes') {
    const envBadge = tagOverlay(
      new FabricText(
        envelopeSide === 'front'
          ? 'ENVELOPE FRONT · RIGHT-SHIFTED SAFE ZONE'
          : 'ENVELOPE BACK · PLAIN RECTANGLE',
        {
          left: safeBoxPx.left + 8,
          top: safeBoxPx.top + 12,
          originX: 'left',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: 10,
          fontWeight: 'bold',
          fill: envelopeSide === 'front' ? '#15803D' : '#334155',
          backgroundColor: 'rgba(255,255,255,0.9)',
        }
      )
    );
    overlays.push(envBadge);
  }

  // Module 8: Table Calendar Top Wire-O Spiral Non-Printable Safe Zone
  if (category === 'Table Calendar') {
    const wireBandHeight = Math.max(30, Math.round(trimBoxPx.height * 0.12));
    const wireBand = tagOverlay(
      new Rect({
        left: trimBoxPx.left,
        top: trimBoxPx.top,
        width: trimBoxPx.width,
        height: wireBandHeight,
        fill: 'rgba(239, 68, 68, 0.12)',
        stroke: '#EF4444',
        strokeWidth: 1.5,
        strokeDashArray: [6, 4],
      })
    );
    overlays.push(wireBand);

    const ringCount = 9;
    const ringRadius = Math.max(4, Math.min(8, Math.round(wireBandHeight * 0.18)));
    for (let i = 1; i <= ringCount; i++) {
      const rx = trimBoxPx.left + (trimBoxPx.width * i) / (ringCount + 1);
      const ry = trimBoxPx.top + wireBandHeight * 0.42;
      overlays.push(
        tagOverlay(
          new Circle({
            left: rx,
            top: ry,
            originX: 'center',
            originY: 'center',
            radius: ringRadius,
            fill: 'rgba(255,255,255,0.85)',
            stroke: '#DC2626',
            strokeWidth: 1.5,
          })
        )
      );
    }

    overlays.push(
      tagOverlay(
        new FabricText('NON-PRINTABLE TOP WIRE-O SPIRAL SAFE ZONE', {
          left: trimBoxPx.left + trimBoxPx.width / 2,
          top: trimBoxPx.top + wireBandHeight - 10,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: 10,
          fontWeight: 'bold',
          fill: '#B91C1C',
          backgroundColor: 'rgba(255,255,255,0.85)',
        })
      )
    );
  }

  // Module 8: Wall Calendar Center Hanging Punch-Hole Marker
  if (category === 'Wall Calendar') {
    const isCover = calendarLeaf === 'Cover';
    const holeX = trimBoxPx.left + trimBoxPx.width / 2;
    const punchOffset = Math.max(18, Math.round(trimBoxPx.height * 0.045));
    const holeY = isCover
      ? trimBoxPx.top + trimBoxPx.height - punchOffset
      : trimBoxPx.top + punchOffset;
    const holeRadius = Math.max(7, Math.min(12, Math.round(Math.min(canvasWidthPx, canvasHeightPx) * 0.015)));

    overlays.push(
      tagOverlay(
        new Circle({
          left: holeX,
          top: holeY,
          originX: 'center',
          originY: 'center',
          radius: holeRadius,
          fill: 'rgba(239, 68, 68, 0.16)',
          stroke: '#DC2626',
          strokeWidth: 2,
          strokeDashArray: [4, 3],
        })
      ),
      tagOverlay(
        new Line([holeX - holeRadius - 5, holeY, holeX + holeRadius + 5, holeY], {
          stroke: '#DC2626',
          strokeWidth: 1.2,
        })
      ),
      tagOverlay(
        new Line([holeX, holeY - holeRadius - 5, holeX, holeY + holeRadius + 5], {
          stroke: '#DC2626',
          strokeWidth: 1.2,
        })
      ),
      tagOverlay(
        new FabricText(
          isCover
            ? 'HANGING PUNCH-HOLE (COVER BOTTOM-CENTER)'
            : 'HANGING PUNCH-HOLE (TOP-CENTER)',
          {
            left: holeX,
            top: isCover ? holeY - holeRadius - 12 : holeY + holeRadius + 12,
            originX: 'center',
            originY: 'center',
            fontFamily: 'Inter',
            fontSize: 10,
            fontWeight: 'bold',
            fill: '#DC2626',
            backgroundColor: 'rgba(255,255,255,0.9)',
          }
        )
      )
    );
  }

  // Module 4: Catalogue Center Spine Gutter Safe-Zone Guide on Spreads
  if (category === 'Catalogue' && catalogueIsSpread) {
    const centerX = trimBoxPx.left + trimBoxPx.width / 2;
    const gutterWidth = Math.max(24, Math.round(trimBoxPx.width * 0.045));
    overlays.push(
      tagOverlay(
        new Rect({
          left: centerX - gutterWidth / 2,
          top: trimBoxPx.top,
          width: gutterWidth,
          height: trimBoxPx.height,
          fill: 'rgba(245, 158, 11, 0.14)',
          stroke: '#D97706',
          strokeWidth: 1.2,
          strokeDashArray: [5, 4],
        })
      ),
      tagOverlay(
        new Line([centerX, 0, centerX, canvasHeightPx], {
          stroke: '#EF4444',
          strokeWidth: 1.8,
          strokeDashArray: [8, 5],
        })
      ),
      tagOverlay(
        new FabricText('CENTER SPINE GUTTER SAFE ZONE', {
          left: centerX,
          top: safeBoxPx.top + 14,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: 10,
          fontWeight: 'bold',
          fill: '#B45309',
          backgroundColor: 'rgba(255,255,255,0.9)',
        })
      )
    );
  }

  return overlays;
}

// ============================================================================
// MODULE 8: Locked Printed Structural Templates (Bill Book & Calendar 2027)
// ============================================================================

export function buildBillBookTableGroup(safeBox: PxBox): TaggedFabricObject {
  const objects: FabricObject[] = [];

  const gridLeft = safeBox.left + Math.round(safeBox.width * 0.02);
  const gridWidth = Math.round(safeBox.width * 0.96);
  const gridTop = safeBox.top + Math.round(safeBox.height * 0.22);
  const gridHeight = Math.round(safeBox.height * 0.64);

  // Outer table frame
  objects.push(
    new Rect({
      left: gridLeft,
      top: gridTop,
      width: gridWidth,
      height: gridHeight,
      fill: '#FFFFFF',
      stroke: '#334155',
      strokeWidth: 1.5,
    })
  );

  const headerH = Math.max(22, Math.round(gridHeight * 0.095));
  const totalH = Math.max(24, Math.round(gridHeight * 0.11));
  const sigH = Math.max(26, Math.round(gridHeight * 0.125));
  const bodyH = Math.max(40, gridHeight - headerH - totalH - sigH);
  const rowCount = 7;
  const rowH = bodyH / rowCount;

  // Header bar
  objects.push(
    new Rect({
      left: gridLeft,
      top: gridTop,
      width: gridWidth,
      height: headerH,
      fill: '#F1F5F9',
      stroke: '#334155',
      strokeWidth: 1.2,
    })
  );

  // Column proportions: S.No (10%), Description (44%), Qty (12%), Rate (15%), Amount (19%)
  const colFracs = [0.1, 0.44, 0.12, 0.15, 0.19];
  const colLabels = ['S.No.', 'Description', 'Qty', 'Rate', 'Amount'];
  let curX = gridLeft;
  const bodyBottomY = gridTop + headerH + bodyH;
  const labelFontSize = Math.max(9, Math.min(12, Math.round(gridWidth * 0.02)));

  colFracs.forEach((frac, idx) => {
    const colW = gridWidth * frac;
    if (idx > 0) {
      objects.push(
        new Line([curX, gridTop, curX, bodyBottomY], {
          stroke: '#64748B',
          strokeWidth: 1,
        })
      );
    }
    objects.push(
      new FabricText(colLabels[idx], {
        left: curX + colW / 2,
        top: gridTop + headerH / 2,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: labelFontSize,
        fontWeight: 'bold',
        fill: '#0F172A',
      })
    );
    curX += colW;
  });

  // Ruled body rows
  for (let r = 1; r < rowCount; r++) {
    const ry = gridTop + headerH + r * rowH;
    objects.push(
      new Line([gridLeft, ry, gridLeft + gridWidth, ry], {
        stroke: '#CBD5E1',
        strokeWidth: 0.9,
      })
    );
  }

  // Total row
  const totalTop = bodyBottomY;
  objects.push(
    new Rect({
      left: gridLeft,
      top: totalTop,
      width: gridWidth,
      height: totalH,
      fill: '#F8FAFC',
      stroke: '#334155',
      strokeWidth: 1.2,
    })
  );
  const amountColStart = gridLeft + gridWidth * (0.1 + 0.44 + 0.12 + 0.15);
  objects.push(
    new Line([amountColStart, totalTop, amountColStart, totalTop + totalH], {
      stroke: '#64748B',
      strokeWidth: 1,
    }),
    new FabricText('Total', {
      left: amountColStart - 10,
      top: totalTop + totalH / 2,
      originX: 'right',
      originY: 'center',
      fontFamily: 'Inter',
      fontSize: labelFontSize,
      fontWeight: 'bold',
      fill: '#0F172A',
    })
  );

  // Signature row
  const sigTop = totalTop + totalH;
  objects.push(
    new Rect({
      left: gridLeft,
      top: sigTop,
      width: gridWidth,
      height: sigH,
      fill: '#FFFFFF',
      stroke: '#334155',
      strokeWidth: 1.2,
    }),
    new FabricText('Customer Signature', {
      left: gridLeft + 12,
      top: sigTop + sigH - 8,
      originX: 'left',
      originY: 'bottom',
      fontFamily: 'Inter',
      fontSize: Math.max(8, labelFontSize - 1),
      fill: '#475569',
    }),
    new Line(
      [
        gridLeft + gridWidth - Math.max(90, gridWidth * 0.28),
        sigTop + sigH * 0.48,
        gridLeft + gridWidth - 12,
        sigTop + sigH * 0.48,
      ],
      {
        stroke: '#64748B',
        strokeWidth: 1,
      }
    ),
    new FabricText('Authorised Signature', {
      left: gridLeft + gridWidth - 12,
      top: sigTop + sigH - 8,
      originX: 'right',
      originY: 'bottom',
      fontFamily: 'Inter',
      fontSize: Math.max(8, labelFontSize - 1),
      fontWeight: 'bold',
      fill: '#0F172A',
    })
  );

  const group = new Group(objects);
  return tagStructural(group);
}

export function createBillBookStarterTexts(safeBox: PxBox): IText[] {
  const headerTitle = new IText('YOUR COMPANY NAME · BILL BOOK', {
    left: safeBox.left + safeBox.width / 2,
    top: safeBox.top + safeBox.height * 0.075,
    originX: 'center',
    originY: 'center',
    fontFamily: 'Inter',
    fontSize: Math.max(15, Math.round(safeBox.height * 0.036)),
    fontWeight: 'bold',
    fill: '#0F172A',
  });

  const headerSub = new IText('Address Line · Phone · GSTIN: 07XXXXX0000X1Z5', {
    left: safeBox.left + safeBox.width / 2,
    top: safeBox.top + safeBox.height * 0.145,
    originX: 'center',
    originY: 'center',
    fontFamily: 'Inter',
    fontSize: Math.max(10, Math.round(safeBox.height * 0.022)),
    fill: '#475569',
  });

  const footerText = new IText(
    'Terms & Conditions: Goods once sold will not be taken back. Thank you!',
    {
      left: safeBox.left + safeBox.width / 2,
      top: safeBox.top + safeBox.height * 0.935,
      originX: 'center',
      originY: 'center',
      fontFamily: 'Inter',
      fontSize: Math.max(10, Math.round(safeBox.height * 0.02)),
      fill: '#475569',
    }
  );

  return [headerTitle, headerSub, footerText];
}

export function computeCalendarRegions(params: {
  category: 'Table Calendar' | 'Wall Calendar';
  safeBox: PxBox;
  trimBox: PxBox;
  calendarLeaf: string;
}): {
  photoFrame: PxBox;
  gridBox: PxBox | null;
} {
  const { category, safeBox, trimBox, calendarLeaf } = params;
  const isCover = calendarLeaf === 'Cover';

  if (category === 'Table Calendar') {
    const topWirePad = Math.max(34, Math.round(trimBox.height * 0.13));
    const usableTop = Math.max(safeBox.top, trimBox.top + topWirePad + 6);
    const usableH = Math.max(40, safeBox.top + safeBox.height - usableTop - 6);

    if (isCover) {
      return {
        photoFrame: {
          left: safeBox.left + 8,
          top: usableTop,
          width: Math.max(40, safeBox.width - 16),
          height: usableH,
        },
        gridBox: null,
      };
    }

    if (safeBox.width >= safeBox.height) {
      // Side-by-side: photo/logo frame on left, 2027 date grid on right
      const frameW = Math.round((safeBox.width - 24) * 0.44);
      const gridW = Math.max(60, safeBox.width - 24 - frameW);
      return {
        photoFrame: {
          left: safeBox.left + 8,
          top: usableTop,
          width: frameW,
          height: usableH,
        },
        gridBox: {
          left: safeBox.left + 16 + frameW,
          top: usableTop,
          width: gridW,
          height: usableH,
        },
      };
    }

    // Portrait Table Calendar: top photo/logo frame, bottom 2027 date grid
    const frameH = Math.round(usableH * 0.44);
    const gridH = Math.max(60, usableH - frameH - 10);
    return {
      photoFrame: {
        left: safeBox.left + 8,
        top: usableTop,
        width: Math.max(40, safeBox.width - 16),
        height: frameH,
      },
      gridBox: {
        left: safeBox.left + 8,
        top: usableTop + frameH + 10,
        width: Math.max(40, safeBox.width - 16),
        height: gridH,
      },
    };
  }

  // Wall Calendar
  const punchPad = Math.max(36, Math.round(trimBox.height * 0.08));
  const usableTop = isCover ? safeBox.top + 8 : Math.max(safeBox.top, trimBox.top + punchPad);
  const usableBottom = isCover
    ? Math.min(safeBox.top + safeBox.height, trimBox.top + trimBox.height - punchPad)
    : safeBox.top + safeBox.height - 8;
  const usableH = Math.max(60, usableBottom - usableTop);

  if (isCover) {
    return {
      photoFrame: {
        left: safeBox.left + 8,
        top: usableTop,
        width: Math.max(40, safeBox.width - 16),
        height: usableH,
      },
      gridBox: null,
    };
  }

  const frameH = Math.round(usableH * 0.45);
  const gridH = Math.max(60, usableH - frameH - 10);
  return {
    photoFrame: {
      left: safeBox.left + 8,
      top: usableTop,
      width: Math.max(40, safeBox.width - 16),
      height: frameH,
    },
    gridBox: {
      left: safeBox.left + 8,
      top: usableTop + frameH + 10,
      width: Math.max(40, safeBox.width - 16),
      height: gridH,
    },
  };
}

export function buildCalendarStructuralGroup(params: {
  category: 'Table Calendar' | 'Wall Calendar';
  safeBox: PxBox;
  trimBox: PxBox;
  calendarLeaf: string;
}): TaggedFabricObject | null {
  const regions = computeCalendarRegions(params);
  const objects: FabricObject[] = [];

  // Subtle frame guide for editable photo/logo zone (printed frame border)
  objects.push(
    new Rect({
      left: regions.photoFrame.left,
      top: regions.photoFrame.top,
      width: regions.photoFrame.width,
      height: regions.photoFrame.height,
      fill: '#F8FAFC',
      stroke: '#CBD5E1',
      strokeWidth: 1.5,
      rx: 6,
      ry: 6,
    })
  );

  const monthData = CALENDAR_2027_MONTHS.find(
    (m) => m.label === params.calendarLeaf
  );

  if (monthData && regions.gridBox) {
    const g = regions.gridBox;
    objects.push(
      new Rect({
        left: g.left,
        top: g.top,
        width: g.width,
        height: g.height,
        fill: '#FFFFFF',
        stroke: '#E2E8F0',
        strokeWidth: 1.2,
        rx: 6,
        ry: 6,
      })
    );

    const titleH = Math.max(22, Math.round(g.height * 0.14));
    const weekH = Math.max(16, Math.round(g.height * 0.09));
    const legendH = Math.max(20, Math.round(g.height * 0.15));
    const bodyH = Math.max(40, g.height - titleH - weekH - legendH - 8);
    const colW = g.width / 7;
    const rowH = bodyH / 6;

    // Month header bar
    objects.push(
      new Rect({
        left: g.left,
        top: g.top,
        width: g.width,
        height: titleH,
        fill: '#1E293B',
        rx: 4,
        ry: 4,
      }),
      new FabricText(monthData.label, {
        left: g.left + g.width / 2,
        top: g.top + titleH / 2,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: Math.max(11, Math.min(18, Math.round(titleH * 0.55))),
        fontWeight: 'bold',
        fill: '#FFFFFF',
      })
    );

    // Weekday headers
    const weekdays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    weekdays.forEach((day, c) => {
      objects.push(
        new FabricText(day, {
          left: g.left + c * colW + colW / 2,
          top: g.top + titleH + weekH / 2,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: Math.max(8, Math.min(11, Math.round(weekH * 0.55))),
          fontWeight: 'bold',
          fill: c === 0 ? '#DC2626' : '#475569',
        })
      );
    });

    // Day cells
    const dayFontSize = Math.max(
      9,
      Math.min(14, Math.round(Math.min(colW, rowH) * 0.45))
    );
    for (let day = 1; day <= monthData.daysInMonth; day++) {
      const slot = monthData.startDayOfWeek + (day - 1);
      const col = slot % 7;
      const row = Math.floor(slot / 7);
      const cx = g.left + col * colW + colW / 2;
      const cy = g.top + titleH + weekH + row * rowH + rowH / 2;
      const holidayName = monthData.holidays[day];
      const isRed = col === 0 || Boolean(holidayName);

      if (holidayName) {
        objects.push(
          new Rect({
            left: g.left + col * colW + 2,
            top: g.top + titleH + weekH + row * rowH + 2,
            width: Math.max(8, colW - 4),
            height: Math.max(8, rowH - 4),
            fill: '#FEF2F2',
            stroke: '#FCA5A5',
            strokeWidth: 0.8,
            rx: 3,
            ry: 3,
          })
        );
      }

      objects.push(
        new FabricText(String(day), {
          left: cx,
          top: cy,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: dayFontSize,
          fontWeight: isRed ? 'bold' : 'normal',
          fill: isRed ? '#DC2626' : '#0F172A',
        })
      );
    }

    // Indian Holidays Legend footer inside grid
    const holidayEntries = Object.entries(monthData.holidays)
      .map(([d, name]) => `${d}: ${name}`)
      .join('  •  ');
    const legendText = holidayEntries
      ? `Indian Holidays: ${holidayEntries}`
      : '2027 Standard Monthly Grid (Sundays in Red)';

    objects.push(
      new FabricText(legendText, {
        left: g.left + 8,
        top: g.top + g.height - legendH / 2,
        originX: 'left',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: Math.max(7, Math.min(10, Math.round(legendH * 0.34))),
        fontWeight: 'bold',
        fill: '#B91C1C',
      })
    );
  }

  const group = new Group(objects);
  return tagStructural(group);
}

export function createCalendarStarterTexts(params: {
  category: 'Table Calendar' | 'Wall Calendar';
  safeBox: PxBox;
  trimBox: PxBox;
  calendarLeaf: string;
  productName: string;
}): IText[] {
  const regions = computeCalendarRegions(params);
  const f = regions.photoFrame;
  const isCover = params.calendarLeaf === 'Cover';

  const title = new IText(
    isCover ? `${params.productName} — 2027` : 'Your Brand / Photo Frame',
    {
      left: f.left + f.width / 2,
      top: f.top + f.height * 0.42,
      originX: 'center',
      originY: 'center',
      fontFamily: 'Inter',
      fontSize: Math.max(14, Math.round(Math.min(f.width, f.height) * 0.085)),
      fontWeight: 'bold',
      fill: '#0F172A',
    }
  );

  const subtitle = new IText(
    isCover
      ? 'Double-click to customize 2027 cover or upload logo'
      : `Upload photo or logo for ${params.calendarLeaf}`,
    {
      left: f.left + f.width / 2,
      top: f.top + f.height * 0.58,
      originX: 'center',
      originY: 'center',
      fontFamily: 'Inter',
      fontSize: Math.max(10, Math.round(Math.min(f.width, f.height) * 0.048)),
      fill: '#475569',
    }
  ) as IText & TaggedFabricObject;
  subtitle.isStarterSubtitle = true;

  return [title, subtitle];
}

// ============================================================================
// MODULE 5: Die-Cut Shape Masks & Alpha-Channel Cutline Tracer
// ============================================================================

function buildRoundedRectPathData(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string {
  const rad = Math.min(r, w / 2, h / 2);
  return [
    `M ${x + rad} ${y}`,
    `L ${x + w - rad} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + rad}`,
    `L ${x + w} ${y + h - rad}`,
    `Q ${x + w} ${y + h} ${x + w - rad} ${y + h}`,
    `L ${x + rad} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - rad}`,
    `L ${x} ${y + rad}`,
    `Q ${x} ${y} ${x + rad} ${y}`,
    'Z',
  ].join(' ');
}

function buildEllipsePathData(cx: number, cy: number, rx: number, ry: number): string {
  return [
    `M ${cx - rx} ${cy}`,
    `A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy}`,
    `A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy}`,
    'Z',
  ].join(' ');
}

function buildLeafPathData(x: number, y: number, w: number, h: number): string {
  const radBig = Math.min(w, h) * 0.48;
  const radSmall = Math.min(w, h) * 0.08;
  return [
    `M ${x + radBig} ${y}`,
    `L ${x + w - radSmall} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + radSmall}`,
    `L ${x + w} ${y + h - radBig}`,
    `Q ${x + w} ${y + h} ${x + w - radBig} ${y + h}`,
    `L ${x + radSmall} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - radSmall}`,
    `L ${x} ${y + radBig}`,
    `Q ${x} ${y} ${x + radBig} ${y}`,
    'Z',
  ].join(' ');
}

export function buildDieCutShapeMaskOverlays(params: {
  canvasWidthPx: number;
  canvasHeightPx: number;
  trimBoxPx: PxBox;
  safeBoxPx: PxBox;
  shape: DieCutShapeType;
}): TaggedFabricObject[] {
  const { canvasWidthPx, canvasHeightPx, trimBoxPx, safeBoxPx, shape } = params;
  const outer = `M 0 0 L ${canvasWidthPx} 0 L ${canvasWidthPx} ${canvasHeightPx} L 0 ${canvasHeightPx} Z`;

  let innerTrimPath = '';
  let innerSafePath = '';
  let shapeLabel = '';

  if (shape === 'circle') {
    const size = Math.min(trimBoxPx.width, trimBoxPx.height);
    const safeSize = Math.min(safeBoxPx.width, safeBoxPx.height);
    const cx = trimBoxPx.left + trimBoxPx.width / 2;
    const cy = trimBoxPx.top + trimBoxPx.height / 2;
    innerTrimPath = buildEllipsePathData(cx, cy, size / 2, size / 2);
    innerSafePath = buildEllipsePathData(cx, cy, safeSize / 2, safeSize / 2);
    shapeLabel = 'CIRCLE DIE-CUT · BLEED PRESERVED ON EXPORT';
  } else if (shape === 'oval') {
    const cx = trimBoxPx.left + trimBoxPx.width / 2;
    const cy = trimBoxPx.top + trimBoxPx.height / 2;
    innerTrimPath = buildEllipsePathData(
      cx,
      cy,
      trimBoxPx.width / 2,
      trimBoxPx.height / 2
    );
    innerSafePath = buildEllipsePathData(
      cx,
      cy,
      safeBoxPx.width / 2,
      safeBoxPx.height / 2
    );
    shapeLabel = 'OVAL DIE-CUT · BLEED PRESERVED ON EXPORT';
  } else if (shape === 'square') {
    const size = Math.min(trimBoxPx.width, trimBoxPx.height);
    const safeSize = Math.min(safeBoxPx.width, safeBoxPx.height);
    const left = trimBoxPx.left + (trimBoxPx.width - size) / 2;
    const top = trimBoxPx.top + (trimBoxPx.height - size) / 2;
    const sLeft = trimBoxPx.left + (trimBoxPx.width - safeSize) / 2;
    const sTop = trimBoxPx.top + (trimBoxPx.height - safeSize) / 2;
    innerTrimPath = buildRoundedRectPathData(left, top, size, size, 12);
    innerSafePath = buildRoundedRectPathData(sLeft, sTop, safeSize, safeSize, 8);
    shapeLabel = 'SQUARE DIE-CUT · BLEED PRESERVED ON EXPORT';
  } else if (shape === 'leaf') {
    innerTrimPath = buildLeafPathData(
      trimBoxPx.left,
      trimBoxPx.top,
      trimBoxPx.width,
      trimBoxPx.height
    );
    innerSafePath = buildLeafPathData(
      safeBoxPx.left,
      safeBoxPx.top,
      safeBoxPx.width,
      safeBoxPx.height
    );
    shapeLabel = 'LEAF DIE-CUT · BLEED PRESERVED ON EXPORT';
  } else {
    const radius = Math.max(18, Math.round(Math.min(trimBoxPx.width, trimBoxPx.height) * 0.08));
    const safeRadius = Math.max(10, radius - 6);
    innerTrimPath = buildRoundedRectPathData(
      trimBoxPx.left,
      trimBoxPx.top,
      trimBoxPx.width,
      trimBoxPx.height,
      radius
    );
    innerSafePath = buildRoundedRectPathData(
      safeBoxPx.left,
      safeBoxPx.top,
      safeBoxPx.width,
      safeBoxPx.height,
      safeRadius
    );
    shapeLabel = 'ROUNDED DIE-CUT · BLEED PRESERVED ON EXPORT';
  }

  const maskOverlay = tagOverlay(
    new Path(`${outer} ${innerTrimPath}`, {
      fill: 'rgba(248, 250, 252, 0.92)',
      fillRule: 'evenodd',
      strokeWidth: 0,
    })
  );

  const trimOutline = tagOverlay(
    new Path(innerTrimPath, {
      fill: 'transparent',
      stroke: '#2563EB',
      strokeWidth: 2,
    })
  );

  const safeOutline = tagOverlay(
    new Path(innerSafePath, {
      fill: 'transparent',
      stroke: '#16A34A',
      strokeWidth: 2,
      strokeDashArray: [8, 5],
    })
  );

  const badge = tagOverlay(
    new FabricText(shapeLabel, {
      left: canvasWidthPx / 2,
      top: Math.max(10, trimBoxPx.top - 10),
      originX: 'center',
      originY: 'center',
      fontFamily: 'Inter',
      fontSize: 10,
      fontWeight: 'bold',
      fill: '#1D4ED8',
      backgroundColor: 'rgba(255,255,255,0.92)',
    })
  );

  return [maskOverlay, trimOutline, safeOutline, badge];
}

export function traceAlphaContourCutline(params: {
  sourceImage: FabricImage;
  alphaThreshold: number;
  borderMm: number;
  pxPerMm: number;
  strokeColor?: string;
}): {
  cutlinePath: TaggedFabricObject | null;
  whiteBorderPath: TaggedFabricObject | null;
  hasTransparency: boolean;
} {
  const {
    sourceImage,
    alphaThreshold,
    borderMm,
    pxPerMm,
    strokeColor = '#EC4899',
  } = params;

  const element = sourceImage.getElement() as HTMLImageElement | HTMLCanvasElement | null;
  if (!element) {
    return { cutlinePath: null, whiteBorderPath: null, hasTransparency: false };
  }

  const natW = sourceImage.width || 100;
  const natH = sourceImage.height || 100;
  const maxGrid = 160;
  const gridScale = Math.min(maxGrid / natW, maxGrid / natH, 1);
  const w = Math.max(16, Math.round(natW * gridScale));
  const h = Math.max(16, Math.round(natH * gridScale));

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext('2d');
  if (!ctx) {
    return { cutlinePath: null, whiteBorderPath: null, hasTransparency: false };
  }

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(element, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h).data;

  let transparentCount = 0;
  let opaqueCount = 0;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = imgData[i * 4 + 3];
    if (a >= alphaThreshold) {
      mask[i] = 1;
      opaqueCount++;
    } else {
      transparentCount++;
    }
  }

  if (opaqueCount === 0 || transparentCount === 0) {
    const rect = sourceImage.getBoundingRect();
    const pad = Math.max(4, borderMm * pxPerMm);
    const d = buildRoundedRectPathData(
      rect.left - pad,
      rect.top - pad,
      rect.width + pad * 2,
      rect.height + pad * 2,
      Math.min(18, pad)
    );
    const cutline = tagOverlay(
      new Path(d, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 2,
        strokeDashArray: [6, 4],
      })
    );
    cutline.isDieCutTrace = true;
    return {
      cutlinePath: cutline,
      whiteBorderPath: null,
      hasTransparency: transparentCount > 0,
    };
  }

  const rect = sourceImage.getBoundingRect();
  const displayToGridX = w / Math.max(1, rect.width);
  const borderDisplayPx = Math.max(1, borderMm * pxPerMm);
  const radGrid = Math.max(1, Math.min(18, Math.round(borderDisplayPx * displayToGridX)));

  const pad = radGrid + 2;
  const gw = w + pad * 2;
  const gh = h + pad * 2;
  const dilated = new Uint8Array(gw * gh);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] === 0) continue;
      for (let dy = -radGrid; dy <= radGrid; dy++) {
        for (let dx = -radGrid; dx <= radGrid; dx++) {
          if (dx * dx + dy * dy <= radGrid * radGrid) {
            const nx = x + pad + dx;
            const ny = y + pad + dy;
            if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) {
              dilated[ny * gw + nx] = 1;
            }
          }
        }
      }
    }
  }

  let startX = -1;
  let startY = -1;
  outer: for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (dilated[y * gw + x] === 1) {
        startX = x;
        startY = y;
        break outer;
      }
    }
  }

  if (startX === -1) {
    return { cutlinePath: null, whiteBorderPath: null, hasTransparency: true };
  }

  const dirs = [
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
  ];

  const points: Array<[number, number]> = [];
  let cx = startX;
  let cy = startY;
  let backDir = 0;
  const maxSteps = gw * gh * 2;

  for (let step = 0; step < maxSteps; step++) {
    points.push([cx, cy]);
    let found = false;
    for (let k = 0; k < 8; k++) {
      const idx = (backDir + k) % 8;
      const nx = cx + dirs[idx][0];
      const ny = cy + dirs[idx][1];
      if (nx >= 0 && nx < gw && ny >= 0 && ny < gh && dilated[ny * gw + nx] === 1) {
        backDir = (idx + 5) % 8;
        cx = nx;
        cy = ny;
        found = true;
        break;
      }
    }
    if (!found || (cx === startX && cy === startY && step > 2)) {
      break;
    }
  }

  const stride = Math.max(1, Math.floor(points.length / 90));
  const pathCmds: string[] = [];
  for (let i = 0; i < points.length; i += stride) {
    const [gx, gy] = points[i];
    const px = rect.left + ((gx - pad) / w) * rect.width;
    const py = rect.top + ((gy - pad) / h) * rect.height;
    pathCmds.push(
      `${i === 0 ? 'M' : 'L'} ${Math.round(px * 10) / 10} ${
        Math.round(py * 10) / 10
      }`
    );
  }
  pathCmds.push('Z');
  const d = pathCmds.join(' ');

  const cutlinePath = tagOverlay(
    new Path(d, {
      fill: 'transparent',
      stroke: strokeColor,
      strokeWidth: 2.2,
      strokeDashArray: [6, 4],
    })
  );
  cutlinePath.isDieCutTrace = true;

  let whiteBorderPath: TaggedFabricObject | null = null;
  if (borderMm > 0) {
    const borderObj = new Path(d, {
      fill: '#FFFFFF',
      stroke: '#E2E8F0',
      strokeWidth: 1,
      selectable: false,
      evented: false,
      hasControls: false,
      hasBorders: false,
      hoverCursor: 'default',
      excludeFromExport: false,
    }) as TaggedFabricObject;
    borderObj.isStructuralBackground = true;
    borderObj.isDieCutTrace = true;
    whiteBorderPath = borderObj;
  }

  return {
    cutlinePath,
    whiteBorderPath,
    hasTransparency: true,
  };
}

// ============================================================================
// MODULE 7: Product Mockup Backdrops & 6-Panel Mono Carton Die-Line
// ============================================================================

export function buildMockupBackdropGroup(params: {
  canvasWidthPx: number;
  canvasHeightPx: number;
  category?: string | null;
  diaryColor?: DiaryMaterialColor;
  envelopeOrBagSide?: 'front' | 'back';
  monoCartonMode?: MonoCartonMode;
  includeTemplateInExport?: boolean;
  hasAdminTemplate?: boolean;
}): TaggedFabricObject | null {
  const {
    canvasWidthPx,
    canvasHeightPx,
    category,
    diaryColor = 'blue',
    envelopeOrBagSide = 'front',
    monoCartonMode = 'mode-a',
    includeTemplateInExport = true,
    hasAdminTemplate = false,
  } = params;

  // Priority invariant: never render generated vector backdrop when admin uploaded template_png_url
  if (hasAdminTemplate) {
    return null;
  }

  const objects: FabricObject[] = [];

  if (category === 'Diary') {
    const swatch =
      DIARY_MATERIAL_SWATCHES.find((s) => s.id === diaryColor) ??
      DIARY_MATERIAL_SWATCHES[0];
    const padX = Math.round(canvasWidthPx * 0.08);
    const padY = Math.round(canvasHeightPx * 0.06);
    const coverW = canvasWidthPx - padX * 2;
    const coverH = canvasHeightPx - padY * 2;
    const spineW = Math.max(24, Math.round(coverW * 0.08));

    objects.push(
      new Rect({
        left: 0,
        top: 0,
        width: canvasWidthPx,
        height: canvasHeightPx,
        fill: '#F1F5F9',
      }),
      new Rect({
        left: padX + 6,
        top: padY + 8,
        width: coverW,
        height: coverH,
        fill: 'rgba(15, 23, 42, 0.16)',
        rx: 14,
        ry: 14,
      }),
      new Rect({
        left: padX,
        top: padY,
        width: coverW,
        height: coverH,
        fill: swatch.baseHex,
        stroke: swatch.grainHex,
        strokeWidth: 2,
        rx: 14,
        ry: 14,
      }),
      new Rect({
        left: padX,
        top: padY,
        width: spineW,
        height: coverH,
        fill: swatch.spineHex,
        rx: 12,
        ry: 12,
      }),
      new Rect({
        left: padX + 10,
        top: padY + 10,
        width: coverW - 20,
        height: coverH - 20,
        fill: 'transparent',
        stroke: 'rgba(255,255,255,0.22)',
        strokeWidth: 1.5,
        strokeDashArray: [5, 4],
        rx: 10,
        ry: 10,
      }),
      new Rect({
        left: padX + coverW - Math.max(24, Math.round(coverW * 0.075)),
        top: padY,
        width: Math.max(12, Math.round(coverW * 0.032)),
        height: coverH,
        fill: swatch.bandHex,
        opacity: 0.88,
      }),
      new FabricText(`PU LEATHER COVER · ${swatch.label.toUpperCase()}`, {
        left: padX + coverW / 2,
        top: padY + coverH - 18,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 10,
        fontWeight: 'bold',
        fill: 'rgba(255,255,255,0.72)',
      })
    );
  } else if (category === 'Carry Bag') {
    const bagW = Math.min(
      Math.round(canvasWidthPx * 0.64),
      Math.round(canvasHeightPx * 0.78)
    );
    const bagH = Math.round(canvasHeightPx * 0.72);
    const bagLeft = Math.round((canvasWidthPx - bagW) / 2);
    const bagTop = Math.round(canvasHeightPx * 0.2);

    objects.push(
      new Rect({
        left: 0,
        top: 0,
        width: canvasWidthPx,
        height: canvasHeightPx,
        fill: '#F8FAFC',
      }),
      new Path(
        `M ${bagLeft + bagW * 0.32} ${bagTop + 10} C ${bagLeft + bagW * 0.32} ${
          bagTop - 85
        }, ${bagLeft + bagW * 0.68} ${bagTop - 85}, ${bagLeft + bagW * 0.68} ${
          bagTop + 10
        }`,
        {
          fill: 'transparent',
          stroke: '#92400E',
          strokeWidth: 7,
        }
      ),
      new Rect({
        left: bagLeft,
        top: bagTop,
        width: bagW,
        height: bagH,
        fill: '#F5EFE6',
        stroke: '#D6C7B2',
        strokeWidth: 2,
        rx: 6,
        ry: 6,
      }),
      new Rect({
        left: bagLeft,
        top: bagTop,
        width: bagW,
        height: Math.round(bagH * 0.08),
        fill: '#EADBC8',
        stroke: '#D6C7B2',
        strokeWidth: 1,
      }),
      new Line(
        [
          bagLeft,
          bagTop + bagH - Math.round(bagH * 0.1),
          bagLeft + bagW,
          bagTop + bagH - Math.round(bagH * 0.1),
        ],
        {
          stroke: '#D6C7B2',
          strokeWidth: 1.5,
          strokeDashArray: [6, 4],
        }
      ),
      new FabricText(
        `STANDING CARRY BAG · ${envelopeOrBagSide.toUpperCase()} VIEW`,
        {
          left: bagLeft + bagW / 2,
          top: bagTop + bagH - 16,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: 10,
          fontWeight: 'bold',
          fill: '#78716C',
        }
      )
    );
  } else if (
    category === 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)' &&
    monoCartonMode === 'mode-a'
  ) {
    const boxW = Math.round(canvasWidthPx * 0.76);
    const boxH = Math.round(canvasHeightPx * 0.74);
    const boxLeft = Math.round((canvasWidthPx - boxW) / 2);
    const boxTop = Math.round((canvasHeightPx - boxH) / 2);

    objects.push(
      new Rect({
        left: 0,
        top: 0,
        width: canvasWidthPx,
        height: canvasHeightPx,
        fill: '#F1F5F9',
      }),
      new Rect({
        left: boxLeft + 8,
        top: boxTop + 10,
        width: boxW,
        height: boxH,
        fill: 'rgba(15,23,42,0.12)',
        rx: 8,
        ry: 8,
      }),
      new Rect({
        left: boxLeft,
        top: boxTop,
        width: boxW,
        height: boxH,
        fill: '#E7D3B8',
        stroke: '#B48A5A',
        strokeWidth: 2,
        rx: 6,
        ry: 6,
      }),
      new Line(
        [
          boxLeft,
          boxTop + Math.round(boxH * 0.16),
          boxLeft + boxW,
          boxTop + Math.round(boxH * 0.16),
        ],
        {
          stroke: '#B48A5A',
          strokeWidth: 1.4,
          strokeDashArray: [6, 4],
        }
      ),
      new FabricText('MODE A · KRAFT / BOARD BOX SURFACE', {
        left: boxLeft + boxW / 2,
        top: boxTop + boxH - 18,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 10,
        fontWeight: 'bold',
        fill: '#78350F',
      })
    );
  } else {
    return null;
  }

  const group = new Group(objects, {
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
    lockScalingFlip: true,
    hoverCursor: 'default',
    excludeFromExport: !includeTemplateInExport,
    visible: true,
  }) as TaggedFabricObject;
  group.setControlsVisibility({
    mt: false,
    mb: false,
    ml: false,
    mr: false,
    mtr: false,
    tl: true,
    tr: true,
    bl: true,
    br: true,
  });
  group.set({
    originX: 'center',
    originY: 'center',
    left: canvasWidthPx / 2,
    top: canvasHeightPx / 2,
  });
  group.setCoords();
  group.isMockupBackdrop = true;
  return group;
}

export function buildMonoCartonDieLineOverlays(
  canvasWidthPx: number,
  canvasHeightPx: number,
  geometry: StudioMarginGeometry
): TaggedFabricObject[] {
  const overlays: TaggedFabricObject[] = [];
  const { trimBoxPx, safeBoxPx } = geometry;

  overlays.push(
    tagOverlay(
      new Rect({
        left: 2,
        top: 2,
        width: canvasWidthPx - 4,
        height: canvasHeightPx - 4,
        fill: 'transparent',
        stroke: '#EF4444',
        strokeWidth: 2,
      })
    )
  );

  const topFlapH = Math.round(trimBoxPx.height * 0.22);
  const bodyH = Math.round(trimBoxPx.height * 0.56);
  const bottomFlapH = trimBoxPx.height - topFlapH - bodyH;
  const glueW = Math.round(trimBoxPx.width * 0.06);
  const panelAreaW = trimBoxPx.width - glueW;
  const panelW = panelAreaW / 4;
  const bodyTop = trimBoxPx.top + topFlapH;
  const bodyBottom = bodyTop + bodyH;

  overlays.push(
    tagOverlay(
      new Rect({
        left: trimBoxPx.left,
        top: bodyTop + 8,
        width: glueW,
        height: bodyH - 16,
        fill: 'rgba(245, 158, 11, 0.08)',
        stroke: '#2563EB',
        strokeWidth: 1.5,
      })
    )
  );

  const panelNames = ['SIDE 1', 'FRONT PANEL', 'SIDE 2', 'BACK PANEL'];
  for (let i = 0; i < 4; i++) {
    const px = trimBoxPx.left + glueW + i * panelW;
    overlays.push(
      tagOverlay(
        new Rect({
          left: px,
          top: bodyTop,
          width: panelW,
          height: bodyH,
          fill: 'transparent',
          stroke: '#2563EB',
          strokeWidth: 1.8,
        })
      ),
      tagOverlay(
        new FabricText(panelNames[i], {
          left: px + panelW / 2,
          top: bodyTop + bodyH / 2,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: 10,
          fontWeight: 'bold',
          fill: '#1D4ED8',
          backgroundColor: 'rgba(255,255,255,0.85)',
        })
      )
    );

    if (i > 0) {
      overlays.push(
        tagOverlay(
          new Line([px, bodyTop, px, bodyBottom], {
            stroke: '#EF4444',
            strokeWidth: 1.5,
            strokeDashArray: [6, 4],
          })
        )
      );
    }
  }

  const frontLeft = trimBoxPx.left + glueW + panelW;
  overlays.push(
    tagOverlay(
      new Rect({
        left: frontLeft,
        top: trimBoxPx.top,
        width: panelW,
        height: topFlapH,
        fill: 'transparent',
        stroke: '#2563EB',
        strokeWidth: 1.8,
      })
    ),
    tagOverlay(
      new FabricText('TOP FLAP', {
        left: frontLeft + panelW / 2,
        top: trimBoxPx.top + topFlapH / 2,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 9,
        fontWeight: 'bold',
        fill: '#1D4ED8',
      })
    ),
    tagOverlay(
      new Rect({
        left: frontLeft,
        top: bodyBottom,
        width: panelW,
        height: bottomFlapH,
        fill: 'transparent',
        stroke: '#2563EB',
        strokeWidth: 1.8,
      })
    ),
    tagOverlay(
      new FabricText('BOTTOM FLAP', {
        left: frontLeft + panelW / 2,
        top: bodyBottom + bottomFlapH / 2,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 9,
        fontWeight: 'bold',
        fill: '#1D4ED8',
      })
    ),
    tagOverlay(
      new Line([frontLeft, bodyTop, frontLeft + panelW, bodyTop], {
        stroke: '#EF4444',
        strokeWidth: 1.5,
        strokeDashArray: [6, 4],
      })
    ),
    tagOverlay(
      new Line([frontLeft, bodyBottom, frontLeft + panelW, bodyBottom], {
        stroke: '#EF4444',
        strokeWidth: 1.5,
        strokeDashArray: [6, 4],
      })
    ),
    tagOverlay(
      new Rect({
        left: Math.max(frontLeft + 8, safeBoxPx.left),
        top: bodyTop + 10,
        width: Math.max(24, panelW - 16),
        height: Math.max(24, bodyH - 20),
        fill: 'transparent',
        stroke: '#16A34A',
        strokeWidth: 1.8,
        strokeDashArray: [6, 4],
      })
    ),
    tagOverlay(
      new FabricText('SAFE AREA · 6-PANEL DIE-LINE (RED: BLEED · BLUE: TRIM · DASHED: FOLD)', {
        left: canvasWidthPx / 2,
        top: 12,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 9,
        fontWeight: 'bold',
        fill: '#B91C1C',
        backgroundColor: 'rgba(255,255,255,0.92)',
      })
    )
  );

  return overlays;
}

