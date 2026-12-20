'use client';

import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Canvas } from 'fabric';

export const MIN_SCROLL_ZOOM = 0.75;
export const MAX_SCROLL_ZOOM = 2.5;

export function clampScrollZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.max(MIN_SCROLL_ZOOM, Math.min(MAX_SCROLL_ZOOM, value));
  const rounded = Math.round(clamped * 1000) / 1000;
  return Math.abs(rounded - 1) < 0.005 ? 1 : rounded;
}

/**
 * Manages CSS scroll-box zoom (pinch & Ctrl/Cmd+wheel), 2-finger pan, Space+drag,
 * and contextual Pan shield without mutating Fabric viewportTransform or object flags.
 * Moved verbatim from commit 4e42947.
 */
export function useCanvasScrollZoom(fabricRef: React.MutableRefObject<Canvas | null>) {
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const spacerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const baseDisplaySizeRef = useRef<{ width: number; height: number } | null>(null);
  const zoomRef = useRef<number>(1);
  const isPinchingRef = useRef<boolean>(false);
  const pinchStateRef = useRef<{
    lastDist: number;
    lastMidX: number;
    lastMidY: number;
  } | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
  } | null>(null);
  const calcOffsetRafRef = useRef<number | null>(null);

  const [baseDisplaySize, setBaseDisplaySize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [isPinching, setIsPinching] = useState<boolean>(false);
  const [panToolActive, setPanToolActive] = useState<boolean>(false);
  const [isSpacePanning, setIsSpacePanning] = useState<boolean>(false);
  const [isPanningDrag, setIsPanningDrag] = useState<boolean>(false);

  const scheduleCalcOffset = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.calcOffset();
    if (calcOffsetRafRef.current !== null) {
      cancelAnimationFrame(calcOffsetRafRef.current);
    }
    calcOffsetRafRef.current = requestAnimationFrame(() => {
      calcOffsetRafRef.current = null;
      fabricRef.current?.calcOffset();
    });
  }, [fabricRef]);

  const updateBaseDisplaySize = useCallback(
    (width: number, height: number) => {
      const prev = baseDisplaySizeRef.current;
      if (prev && prev.width === width && prev.height === height) {
        scheduleCalcOffset();
        return;
      }
      baseDisplaySizeRef.current = { width, height };
      setBaseDisplaySize({ width, height });
      scheduleCalcOffset();
    },
    [scheduleCalcOffset]
  );

  const applyAnchoredZoom = useCallback(
    (
      rawNextZoom: number,
      focalClientX?: number,
      focalClientY?: number,
      prevFocalClientX?: number,
      prevFocalClientY?: number
    ) => {
      const nextZoom = clampScrollZoom(rawNextZoom);
      const prevZoom = zoomRef.current;
      const viewport = scrollViewportRef.current;
      const spacer = spacerRef.current;
      const stage = stageRef.current;
      const baseSize = baseDisplaySizeRef.current;

      if (viewport && spacer && stage && baseSize) {
        const viewportRect = viewport.getBoundingClientRect();
        const spacerRect = spacer.getBoundingClientRect();
        const targetClientX =
          focalClientX ?? viewportRect.left + viewportRect.width / 2;
        const targetClientY =
          focalClientY ?? viewportRect.top + viewportRect.height / 2;
        const anchorPrevX = prevFocalClientX ?? targetClientX;
        const anchorPrevY = prevFocalClientY ?? targetClientY;

        const baseX = (anchorPrevX - spacerRect.left) / prevZoom;
        const baseY = (anchorPrevY - spacerRect.top) / prevZoom;

        const newSpacerW = Math.round(baseSize.width * nextZoom);
        const newSpacerH = Math.round(baseSize.height * nextZoom);

        spacer.style.width = `${newSpacerW}px`;
        spacer.style.height = `${newSpacerH}px`;
        stage.style.transform = `scale(${nextZoom})`;

        const marginLeft = Math.max(0, (viewport.clientWidth - newSpacerW) / 2);
        const marginTop = Math.max(0, (viewport.clientHeight - newSpacerH) / 2);
        const viewX = targetClientX - viewportRect.left;
        const viewY = targetClientY - viewportRect.top;

        viewport.scrollLeft = Math.max(0, marginLeft + baseX * nextZoom - viewX);
        viewport.scrollTop = Math.max(0, marginTop + baseY * nextZoom - viewY);
      }

      zoomRef.current = nextZoom;
      setZoom(nextZoom);
      if (nextZoom === 1) {
        setPanToolActive(false);
      }
      scheduleCalcOffset();
    },
    [scheduleCalcOffset]
  );

  const resetZoom = useCallback(() => {
    const viewport = scrollViewportRef.current;
    const spacer = spacerRef.current;
    const stage = stageRef.current;
    const baseSize = baseDisplaySizeRef.current;

    if (spacer && baseSize) {
      spacer.style.width = `${baseSize.width}px`;
      spacer.style.height = `${baseSize.height}px`;
    }
    if (stage) {
      stage.style.transform = 'scale(1)';
    }
    if (viewport) {
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
    }

    zoomRef.current = 1;
    setZoom(1);
    setPanToolActive(false);
    scheduleCalcOffset();
  }, [scheduleCalcOffset]);

  useEffect(() => {
    const viewport = scrollViewportRef.current;
    if (!viewport) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (!e.touches || e.touches.length !== 2) return;
      e.preventDefault();
      e.stopPropagation();
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.max(
        1,
        Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY)
      );
      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;
      pinchStateRef.current = { lastDist: dist, lastMidX: midX, lastMidY: midY };
      isPinchingRef.current = true;
      setIsPinching(true);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!e.touches || e.touches.length !== 2) return;
      e.preventDefault();
      e.stopPropagation();
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.max(
        1,
        Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY)
      );
      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;
      if (!pinchStateRef.current) {
        pinchStateRef.current = { lastDist: dist, lastMidX: midX, lastMidY: midY };
        isPinchingRef.current = true;
        setIsPinching(true);
        return;
      }
      const scaleFactor = dist / pinchStateRef.current.lastDist;
      const nextZoom = zoomRef.current * scaleFactor;
      applyAnchoredZoom(
        nextZoom,
        midX,
        midY,
        pinchStateRef.current.lastMidX,
        pinchStateRef.current.lastMidY
      );
      pinchStateRef.current = { lastDist: dist, lastMidX: midX, lastMidY: midY };
    };

    const handleTouchEndOrCancel = (e: TouchEvent) => {
      const touchCount = e.touches?.length ?? 0;
      if (touchCount < 2) {
        pinchStateRef.current = null;
      }
      if (touchCount === 0 && isPinchingRef.current) {
        isPinchingRef.current = false;
        setIsPinching(false);
        setZoom(zoomRef.current);
        scheduleCalcOffset();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      const clampedDelta = Math.max(-120, Math.min(120, e.deltaY));
      const zoomFactor = Math.exp(-clampedDelta * 0.003);
      applyAnchoredZoom(zoomRef.current * zoomFactor, e.clientX, e.clientY);
    };

    const handleScroll = () => {
      scheduleCalcOffset();
    };

    viewport.addEventListener('touchstart', handleTouchStart, { passive: false });
    viewport.addEventListener('touchmove', handleTouchMove, { passive: false });
    viewport.addEventListener('touchend', handleTouchEndOrCancel, { passive: true });
    viewport.addEventListener('touchcancel', handleTouchEndOrCancel, { passive: true });
    viewport.addEventListener('wheel', handleWheel, { passive: false });
    viewport.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      viewport.removeEventListener('touchstart', handleTouchStart);
      viewport.removeEventListener('touchmove', handleTouchMove);
      viewport.removeEventListener('touchend', handleTouchEndOrCancel);
      viewport.removeEventListener('touchcancel', handleTouchEndOrCancel);
      viewport.removeEventListener('wheel', handleWheel);
      viewport.removeEventListener('scroll', handleScroll);
    };
  }, [applyAnchoredZoom, scheduleCalcOffset]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const activeObj = fabricRef.current?.getActiveObject() as
        | { isEditing?: boolean }
        | null
        | undefined;
      if (activeObj?.isEditing === true) return;

      e.preventDefault();
      setIsSpacePanning(true);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        setIsSpacePanning(false);
      }
    };

    const handleWindowBlur = () => {
      setIsSpacePanning(false);
      panDragRef.current = null;
      setIsPanningDrag(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      if (calcOffsetRafRef.current !== null) {
        cancelAnimationFrame(calcOffsetRafRef.current);
      }
    };
  }, [fabricRef]);

  const isZoomed = Math.round(zoom * 100) !== 100;
  const isPanMode = panToolActive || isSpacePanning;
  const showShield = isPinching || isPanMode;

  const panShieldProps: React.HTMLAttributes<HTMLDivElement> = {
    onPointerDown: (e) => {
      if (!isPanMode || isPinchingRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const viewport = scrollViewportRef.current;
      if (!viewport) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startScrollLeft: viewport.scrollLeft,
        startScrollTop: viewport.scrollTop,
      };
      setIsPanningDrag(true);
    },
    onPointerMove: (e) => {
      const drag = panDragRef.current;
      const viewport = scrollViewportRef.current;
      if (!drag || !viewport || drag.pointerId !== e.pointerId) return;
      e.preventDefault();
      viewport.scrollLeft = drag.startScrollLeft - (e.clientX - drag.startX);
      viewport.scrollTop = drag.startScrollTop - (e.clientY - drag.startY);
    },
    onPointerUp: (e) => {
      const drag = panDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      panDragRef.current = null;
      setIsPanningDrag(false);
      scheduleCalcOffset();
    },
    onPointerCancel: (e) => {
      const drag = panDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      panDragRef.current = null;
      setIsPanningDrag(false);
      scheduleCalcOffset();
    },
  };

  return {
    scrollViewportRef,
    spacerRef,
    stageRef,
    baseDisplaySize,
    zoom,
    isZoomed,
    isPinching,
    isPinchingRef,
    isPanMode,
    isPanningDrag,
    panToolActive,
    setPanToolActive,
    showShield,
    updateBaseDisplaySize,
    resetZoom,
    panShieldProps,
  };
}
