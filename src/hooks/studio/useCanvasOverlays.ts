'use client';

import { useCallback, useRef } from 'react';
import type { Canvas, FabricObject } from 'fabric';
import type {
  BrochureFoldType,
  BrochureSide,
  DieCutShapeType,
  EnvelopeSide,
  StudioMarginGeometry,
} from '@/config/studioPresets';
import { buildMarginAndStructuralOverlays } from '@/lib/studioGuides';
import type { SchemaBoundObject } from '@/components/studio/studioTypes';

/**
 * Manages non-printing bleed/safe/fold/structural overlays with the
 * `isRebuildingOverlaysRef` recursion guard (commit 14e8e06) and
 * G6-5 `sendObjectToBack` locking for admin template_png_url mockups.
 */
export function useCanvasOverlays() {
  const studioOverlaysRef = useRef<FabricObject[]>([]);
  const shapeOverlayRef = useRef<FabricObject | null>(null);
  const mockupBackdropRef = useRef<FabricObject | null>(null);
  const isRebuildingOverlaysRef = useRef<boolean>(false);

  const lockMockupToBack = useCallback((canvas: Canvas, obj: FabricObject) => {
    const tagged = obj as SchemaBoundObject;
    tagged.isMockupBackdrop = true;
    obj.set({
      selectable: false,
      evented: false,
      excludeFromExport: true,
    });
    canvas.sendObjectToBack(obj);
  }, []);

  const keepGuidesOnTop = useCallback((canvas: Canvas) => {
    studioOverlaysRef.current.forEach((overlay) => {
      canvas.bringObjectToFront(overlay);
    });
    if (shapeOverlayRef.current) {
      canvas.bringObjectToFront(shapeOverlayRef.current);
    }
    if (mockupBackdropRef.current && canvas.contains(mockupBackdropRef.current)) {
      canvas.sendObjectToBack(mockupBackdropRef.current);
    }
  }, []);

  const rebuildMarginOverlays = useCallback(
    (params: {
      canvas: Canvas;
      geometry: StudioMarginGeometry;
      canvasWidthPx: number;
      canvasHeightPx: number;
      category?: string | null;
      brochureFold: BrochureFoldType;
      brochureSide: BrochureSide;
      envelopeSide: EnvelopeSide;
      dieCutShape: DieCutShapeType;
      visible: boolean;
    }) => {
      const {
        canvas,
        geometry,
        canvasWidthPx,
        canvasHeightPx,
        category,
        brochureFold,
        brochureSide,
        envelopeSide,
        dieCutShape,
        visible,
      } = params;

      if (isRebuildingOverlaysRef.current) return;
      isRebuildingOverlaysRef.current = true;
      try {
        studioOverlaysRef.current.forEach((overlay) => {
          if (canvas.contains(overlay)) {
            canvas.remove(overlay);
          }
        });
        const built = buildMarginAndStructuralOverlays({
          geometry,
          canvasWidthPx,
          canvasHeightPx,
          category: category ?? 'Visiting Card',
          brochureFold,
          brochureSide,
          envelopeSide,
          dieCutShape,
        });
        built.forEach((overlay: FabricObject) => {
          overlay.set('visible', visible);
          canvas.add(overlay);
        });
        studioOverlaysRef.current = built;
        keepGuidesOnTop(canvas);
      } finally {
        isRebuildingOverlaysRef.current = false;
      }
    },
    [keepGuidesOnTop]
  );

  return {
    studioOverlaysRef,
    shapeOverlayRef,
    mockupBackdropRef,
    isRebuildingOverlaysRef,
    lockMockupToBack,
    keepGuidesOnTop,
    rebuildMarginOverlays,
  };
}
