'use client';

import { useCallback } from 'react';
import { FabricImage, Rect, type Canvas, type FabricObject, type IText } from 'fabric';
import { getFontStyleSupport } from '@/components/studio/studioTypes';

function isNonUserObj(obj: FabricObject | null | undefined): boolean {
  if (!obj) return true;
  const t = obj as FabricObject & {
    isBleedGuide?: boolean;
    isShapeTemplateOverlay?: boolean;
    isStudioGuideOverlay?: boolean;
    isMockupBackdrop?: boolean;
  };
  return Boolean(
    t.isBleedGuide ||
      t.isShapeTemplateOverlay ||
      t.isStudioGuideOverlay ||
      t.isMockupBackdrop
  );
}

function isTextObj(obj: FabricObject | null | undefined): obj is IText {
  if (!obj || isNonUserObj(obj)) return false;
  return obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text';
}

/**
 * Shared canvas command helpers for object formatting, transforms,
 * layer ordering, and quick image actions.
 */
export function useCanvasCommands(params: {
  fabricRef: React.MutableRefObject<Canvas | null>;
  onMutated: () => void;
  onError?: (message: string) => void;
}) {
  const { fabricRef, onMutated, onError } = params;

  const toggleUnderline = useCallback(
    (next: boolean) => {
      const canvas = fabricRef.current;
      const active = canvas?.getActiveObject();
      if (!canvas || !isTextObj(active)) return;
      active.set('underline', next);
      canvas.requestRenderAll();
      onMutated();
    },
    [fabricRef, onMutated]
  );

  const toggleStrikethrough = useCallback(
    (next: boolean) => {
      const canvas = fabricRef.current;
      const active = canvas?.getActiveObject();
      if (!canvas || !isTextObj(active)) return;
      active.set('linethrough', next);
      canvas.requestRenderAll();
      onMutated();
    },
    [fabricRef, onMutated]
  );

  const setCharSpacing = useCallback(
    (nextSpacing: number) => {
      const canvas = fabricRef.current;
      const active = canvas?.getActiveObject();
      if (!canvas || !isTextObj(active)) return;
      active.set('charSpacing', Math.max(-100, Math.min(400, nextSpacing)));
      canvas.requestRenderAll();
      onMutated();
    },
    [fabricRef, onMutated]
  );

  const setOpacityPct = useCallback(
    (nextPct: number) => {
      const canvas = fabricRef.current;
      const active = canvas?.getActiveObject();
      if (!canvas || !active || isNonUserObj(active)) return;
      const clamped = Math.max(10, Math.min(100, nextPct));
      active.set('opacity', clamped / 100);
      canvas.requestRenderAll();
      onMutated();
    },
    [fabricRef, onMutated]
  );

  const rotateBy = useCallback(
    (deltaDeg: number): number | null => {
      const canvas = fabricRef.current;
      const active = canvas?.getActiveObject();
      if (!canvas || !active || isNonUserObj(active)) return null;
      const nextDeg =
        deltaDeg === 0
          ? 0
          : (((active.angle ?? 0) + deltaDeg) % 360 + 360) % 360;
      active.set('angle', nextDeg);
      active.setCoords();
      canvas.requestRenderAll();
      onMutated();
      return Math.round(nextDeg);
    },
    [fabricRef, onMutated]
  );

  const centerActive = useCallback(() => {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active || isNonUserObj(active)) return;
    canvas.centerObject(active);
    active.setCoords();
    canvas.requestRenderAll();
    onMutated();
  }, [fabricRef, onMutated]);

  const toggleQuickCrop = useCallback(() => {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active || active.type !== 'image') return;
    if (active.clipPath) {
      active.set('clipPath', undefined);
    } else {
      const w = active.width ?? 100;
      const h = active.height ?? 100;
      const side = Math.min(w, h);
      active.set(
        'clipPath',
        new Rect({
          left: -side / 2,
          top: -side / 2,
          width: side,
          height: side,
          originX: 'left',
          originY: 'top',
          rx: 12,
          ry: 12,
        })
      );
    }
    canvas.requestRenderAll();
    onMutated();
  }, [fabricRef, onMutated]);

  const quickRemoveBg = useCallback(
    (keepGuidesOnTop?: (canvas: Canvas) => void) => {
      const canvas = fabricRef.current;
      const active = canvas?.getActiveObject();
      if (!canvas || !active || active.type !== 'image') return;
      const imgObj = active as FabricImage;
      try {
        const el = imgObj.getElement() as HTMLImageElement | HTMLCanvasElement;
        const w = el.width || 0;
        const h = el.height || 0;
        if (!w || !h) return;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(el, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        const bgR = data[0];
        const bgG = data[1];
        const bgB = data[2];
        for (let i = 0; i < data.length; i += 4) {
          if (
            Math.abs(data[i] - bgR) < 28 &&
            Math.abs(data[i + 1] - bgG) < 28 &&
            Math.abs(data[i + 2] - bgB) < 28
          ) {
            data[i + 3] = 0;
          }
        }
        ctx.putImageData(imageData, 0, 0);
        const nextUrl = off.toDataURL('image/png');
        void FabricImage.fromURL(nextUrl).then((nextImg) => {
          nextImg.set({
            left: imgObj.left,
            top: imgObj.top,
            scaleX: imgObj.scaleX,
            scaleY: imgObj.scaleY,
            angle: imgObj.angle,
            opacity: imgObj.opacity,
          });
          canvas.remove(imgObj);
          canvas.add(nextImg);
          canvas.setActiveObject(nextImg);
          keepGuidesOnTop?.(canvas);
          canvas.requestRenderAll();
          onMutated();
        });
      } catch {
        onError?.('Cannot auto-remove background on cross-origin images.');
      }
    },
    [fabricRef, onError, onMutated]
  );

  return {
    getFontStyleSupport,
    toggleUnderline,
    toggleStrikethrough,
    setCharSpacing,
    setOpacityPct,
    rotateBy,
    centerActive,
    toggleQuickCrop,
    quickRemoveBg,
  };
}
