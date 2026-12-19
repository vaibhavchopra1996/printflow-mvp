'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Canvas,
  Circle as FabricCircle,
  FabricImage,
  FabricObject,
  Group,
  IText,
  Point,
  Polygon,
  Rect,
} from 'fabric';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  Box,
  CalendarDays,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Grid3X3,
  Hand,
  ImagePlus,
  Italic,
  Layers,
  Loader2,
  Lock,
  Minus,
  MousePointer2,
  Move,
  Palette,
  Plus,
  RotateCcw,
  Ruler,
  Scissors,
  Search,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  UploadCloud,
  X,
} from 'lucide-react';
import { checkCatalogueBindingRule } from '@/config/compatibilityMatrix';
import {
  getDefaultSchemaForCategory,
  type DesignTemplate,
  type TemplateTextField,
} from '@/config/designTemplates';
import type { PreflightReport } from '@/components/SmartPreviewModal';
import {
  DIARY_MATERIAL_SWATCHES,
  DIE_CUT_SHAPES,
  computeMockupImprintBoxPx,
  computeStudioMarginGeometry,
  createInitialStudioPages,
  getShapePreviewStyle,
  getStudioPageMode,
  inferInitialDieCutShape,
  isMockupStudioCategory,
  supportsDieCutShapeSelector,
  type BrochureFoldType,
  type BrochureSide,
  type DiaryMaterialColor,
  type DieCutShapeType,
  type EnvelopeSide,
  type MockupTransformState,
  type MonoCartonMode,
  type PxBox,
  type StudioPageSlot,
} from '@/config/studioPresets';
import {
  buildCalendarStructuralGroup,
  buildMarginAndStructuralOverlays,
  buildMockupBackdropGroup,
  createCalendarStarterTexts,
  traceAlphaContourCutline,
  type TaggedFabricObject,
} from '@/lib/studioGuides';
import { createClient } from '@/lib/supabase/client';
import { useCartStore } from '@/store/useCartStore';

export interface ExportedPageEntry {
  id: string;
  label: string;
  url: string;
  fileName: string;
  rawArtworkUrl?: string;
  rawArtworkFileName?: string;
  referenceProofUrl?: string;
  referenceProofFileName?: string;
}

export interface CanvasConfirmResult {
  designFileUrl: string;
  print_file_url: string;
  rawArtworkUrl?: string;
  rawArtworkFileName?: string;
  referenceProofUrl?: string;
  referenceProofFileName?: string;
  designFileName: string;
  previewThumbnailUrl: string;
  canvasJson: Record<string, unknown>;
  canvas_json: Record<string, unknown>;
  exportedPages?: ExportedPageEntry[];
  shapeMask?: DieCutShapeType;
  preflight?: PreflightReport;
}

interface CanvasEditorProps {
  canvasWidthPx: number;
  canvasHeightPx: number;
  productSlug: string;
  productName: string;
  productCategory?: string | null;
  variantDimensions?: string | null;
  variantLabel?: string | null;
  brochureFold?: BrochureFoldType;
  brochureSide?: BrochureSide;
  envelopeSide?: EnvelopeSide;
  onBrochureFoldChange?: (fold: BrochureFoldType) => void;
  onBrochureSideChange?: (side: BrochureSide) => void;
  onEnvelopeSideChange?: (side: EnvelopeSide) => void;
  onCarryBagBackChange?: (enabled: boolean) => void;
  onSwitchToUploadTab?: () => void;
  initialTemplate?: DesignTemplate | null;
  initialColorwayId?: string | null;
  initialShape?: string | null;
  include_template_in_export?: boolean;
  templatePngUrl?: string | null;
  initialCanvasJson?: Record<string, unknown> | null;
  onDesignConfirmed: (result: CanvasConfirmResult) => void;
  studioShellMode?: boolean;
  productSlot?: React.ReactNode;
  externalTriggerExportRef?: React.MutableRefObject<(() => Promise<void>) | null>;
  externalClearRef?: React.MutableRefObject<(() => void) | null>;
}

type StudioRailTab =
  | 'product'
  | 'text'
  | 'fonts'
  | 'uploads'
  | 'background'
  | 'guides'
  | null;

type FontCategory = 'Traditional' | 'Modern' | 'Script';

const CURATED_GOOGLE_FONTS: { name: string; category: FontCategory }[] = [
  { name: 'Inter', category: 'Modern' },
  { name: 'Playfair Display', category: 'Traditional' },
  { name: 'Merriweather', category: 'Traditional' },
  { name: 'Lora', category: 'Traditional' },
  { name: 'Oswald', category: 'Modern' },
  { name: 'Montserrat', category: 'Modern' },
  { name: 'Poppins', category: 'Modern' },
  { name: 'Bebas Neue', category: 'Modern' },
  { name: 'Dancing Script', category: 'Script' },
  { name: 'Pacifico', category: 'Script' },
  { name: 'Great Vibes', category: 'Script' },
  { name: 'Libre Baskerville', category: 'Traditional' },
  { name: 'Raleway', category: 'Modern' },
  { name: 'Roboto Slab', category: 'Traditional' },
  { name: 'Abril Fatface', category: 'Traditional' },
];

const loadedGoogleFonts = new Set<string>(['Inter']);

function loadGoogleFont(fontName: string, onLoaded?: () => void) {
  if (typeof document === 'undefined' || !fontName) return;
  if (loadedGoogleFonts.has(fontName)) {
    onLoaded?.();
    return;
  }
  const encoded = encodeURIComponent(fontName).replace(/%20/g, '+');
  const linkId = `pf-gfont-${encoded.toLowerCase()}`;
  if (!document.getElementById(linkId)) {
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,400;0,700;1,400&display=swap`;
    document.head.appendChild(link);
  }
  loadedGoogleFonts.add(fontName);
  if (typeof document.fonts !== 'undefined' && document.fonts.load) {
    document.fonts
      .load(`16px "${fontName}"`)
      .then(() => onLoaded?.())
      .catch(() => onLoaded?.());
  } else {
    onLoaded?.();
  }
}

const STUDIO_BG_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Warm Alabaster', hex: '#FAF9F6' },
  { name: 'Studio Gray', hex: '#F4F4F5' },
  { name: 'Obsidian', hex: '#090D16' },
  { name: 'Royal Navy', hex: '#1E3A8A' },
  { name: 'Soft Cream', hex: '#FEF3C7' },
  { name: 'Mint Wash', hex: '#ECFDF5' },
  { name: 'Blush', hex: '#FEE2E2' },
];

const FONT_FAMILIES = [
  'Inter',
  'Arial',
  'Helvetica',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Impact',
  'Verdana',
  'Trebuchet MS',
];

const QUICK_COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Black', hex: '#000000' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Gold', hex: '#D97706' },
  { name: 'Navy', hex: '#1E3A8A' },
];

const UPLOAD_TIMEOUT_MS = 20000;
const MAX_UPLOAD_RETRIES = 2;

const SERIALIZE_EXTRA_PROPS = [
  'excludeFromExport',
  'isShapeOverlay',
  'isStudioOverlay',
  'isStructuralBackground',
  'isMockupBackdrop',
  'isButterPaperTileGroup',
  'isDieCutTrace',
  'isStarterSubtitle',
  'schemaKey',
  'isPlaceholder',
  'isEdited',
  'naturalWidthPx',
  'imageLabel',
];

type SchemaBoundObject = TaggedFabricObject & {
  schemaKey?: string;
  isPlaceholder?: boolean;
  isEdited?: boolean;
  naturalWidthPx?: number;
  imageLabel?: string;
};

interface PrintableBounds {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

type ShapeOverlayObject = FabricImage & TaggedFabricObject;

function isNonUserCanvasObject(obj: FabricObject | null | undefined): boolean {
  if (!obj) return true;
  const tagged = obj as TaggedFabricObject;
  return Boolean(
    tagged.isShapeOverlay ||
      tagged.isStudioOverlay ||
      tagged.isStructuralBackground ||
      tagged.isMockupBackdrop
  );
}

function isTextObject(obj: FabricObject | null | undefined): obj is IText {
  return Boolean(
    obj &&
      (obj.type === 'i-text' || obj.type === 'text' || obj.type === 'textbox')
  );
}

function applyTouchControls(obj: FabricObject, lockUniform = false): void {
  obj.set({
    cornerSize: 14,
    touchCornerSize: 24,
    transparentCorners: false,
    cornerColor: '#2563EB',
    cornerStrokeColor: '#FFFFFF',
    borderColor: '#2563EB',
    ...(lockUniform ? { lockUniScaling: true, lockScalingFlip: true } : {}),
  });
  if (lockUniform) {
    obj.setControlsVisibility({
      mt: false,
      mb: false,
      ml: false,
      mr: false,
      mtr: true,
      tl: true,
      tr: true,
      bl: true,
      br: true,
    });
  }
}

function extractAdminFaceRectAt100(
  shapeImg: FabricImage,
  canvasWidthPx: number,
  canvasHeightPx: number,
  fitScale: number
): PxBox | null {
  const imgW = shapeImg.width || canvasWidthPx;
  const imgH = shapeImg.height || canvasHeightPx;
  const renderedW = imgW * fitScale;
  const renderedH = imgH * fitScale;
  const imgLeft = canvasWidthPx / 2 - renderedW / 2;
  const imgTop = canvasHeightPx / 2 - renderedH / 2;

  try {
    const el = shapeImg.getElement();
    if (!el) return null;
    const sampleMax = 160;
    const ratio = Math.min(sampleMax / imgW, sampleMax / imgH, 1);
    const sw = Math.max(8, Math.round(imgW * ratio));
    const sh = Math.max(8, Math.round(imgH * ratio));
    const offscreen = document.createElement('canvas');
    offscreen.width = sw;
    offscreen.height = sh;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(el, 0, 0, sw, sh);
    const { data } = ctx.getImageData(0, 0, sw, sh);

    const cornerOffsets = [
      0,
      (sw - 1) * 4,
      (sh - 1) * sw * 4,
      ((sh - 1) * sw + (sw - 1)) * 4,
    ];
    const hasTransparentCorners = cornerOffsets.some(
      (idx) => (data[idx + 3] ?? 255) < 24
    );
    const hasWhiteCorners =
      !hasTransparentCorners &&
      cornerOffsets.every(
        (idx) =>
          (data[idx] ?? 0) > 240 &&
          (data[idx + 1] ?? 0) > 240 &&
          (data[idx + 2] ?? 0) > 240
      );

    let minX = sw;
    let maxX = -1;
    let minY = sh;
    let maxY = -1;

    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        const isForeground = hasTransparentCorners
          ? a >= 24
          : hasWhiteCorners
          ? r < 240 || g < 240 || b < 240
          : true;
        if (isForeground) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return null;
    const minXNorm = minX / sw;
    const maxXNorm = (maxX + 1) / sw;
    const minYNorm = minY / sh;
    const maxYNorm = (maxY + 1) / sh;

    if (maxXNorm - minXNorm < 0.12 || maxYNorm - minYNorm < 0.12) {
      return null;
    }

    return {
      left: Math.round(imgLeft + minXNorm * renderedW),
      top: Math.round(imgTop + minYNorm * renderedH),
      width: Math.round((maxXNorm - minXNorm) * renderedW),
      height: Math.round((maxYNorm - minYNorm) * renderedH),
    };
  } catch {
    return {
      left: Math.round(imgLeft + renderedW * 0.1),
      top: Math.round(imgTop + renderedH * 0.06),
      width: Math.round(renderedW * 0.8),
      height: Math.round(renderedH * 0.88),
    };
  }
}

async function uploadBlobViaSignedUrl(params: {
  folder: 'studio' | 'uploads' | 'templates';
  productSlug: string;
  fileName: string;
  blob: Blob;
  contentType: string;
}): Promise<string> {
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(
        new Error(
          'Storage upload timed out after 20 seconds. Please check your connection and retry.'
        )
      );
    }, UPLOAD_TIMEOUT_MS);
  });

  const uploadTask = (async () => {
    const signedRes = await fetch('/api/storage/signed-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        folder: params.folder,
        productSlug: params.productSlug,
        fileName: params.fileName,
        fileSize: params.blob.size,
        contentType: params.contentType,
      }),
    });

    const signedData = await signedRes.json();
    if (!signedRes.ok || !signedData.path || !signedData.token) {
      throw new Error(
        signedData.error || 'Failed to obtain signed upload URL.'
      );
    }

    const supabase = createClient();
    const { error: uploadError } = await supabase.storage
      .from('print-designs')
      .uploadToSignedUrl(signedData.path, signedData.token, params.blob, {
        contentType: params.contentType,
      });

    if (uploadError) {
      throw uploadError;
    }

    return signedData.publicUrl as string;
  })();

  try {
    return await Promise.race([uploadTask, timeoutPromise]);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'Storage upload timed out after 20 seconds. Please check your connection and retry.'
      );
    }
    throw err;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

async function uploadBlobWithRetry(
  params: {
    folder: 'studio' | 'uploads' | 'templates';
    productSlug: string;
    fileName: string;
    blob: Blob;
    contentType: string;
  },
  onRetry?: (attempt: number) => void
): Promise<string> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
    try {
      if (attempt > 0) {
        onRetry?.(attempt);
      }
      return await uploadBlobViaSignedUrl(params);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient =
        msg.includes('timed out') ||
        msg.includes('network') ||
        msg.includes('fetch') ||
        msg.includes('abort');
      if (!isTransient || attempt === MAX_UPLOAD_RETRIES) {
        throw err;
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Upload failed after retries.');
}

const MIN_SCROLL_ZOOM = 0.75;
const MAX_SCROLL_ZOOM = 2.5;

function clampScrollZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.max(MIN_SCROLL_ZOOM, Math.min(MAX_SCROLL_ZOOM, value));
  const rounded = Math.round(clamped * 1000) / 1000;
  return Math.abs(rounded - 1) < 0.005 ? 1 : rounded;
}

/**
 * Manages CSS scroll-box zoom (pinch & Ctrl/Cmd+wheel), 2-finger pan, Space+drag,
 * and contextual Pan shield without mutating Fabric viewportTransform or object flags.
 */
function useCanvasScrollZoom(fabricRef: React.MutableRefObject<Canvas | null>) {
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

export default function CanvasEditor({
  canvasWidthPx,
  canvasHeightPx,
  productSlug,
  productName,
  productCategory = null,
  variantDimensions = null,
  variantLabel = null,
  brochureFold = 'bi-fold',
  brochureSide = 'outside',
  envelopeSide = 'front',
  onBrochureFoldChange,
  onBrochureSideChange,
  onEnvelopeSideChange,
  onCarryBagBackChange,
  onSwitchToUploadTab,
  initialTemplate = null,
  initialColorwayId = null,
  initialShape = null,
  include_template_in_export,
  templatePngUrl = null,
  initialCanvasJson = null,
  onDesignConfirmed,
  studioShellMode = false,
  productSlot,
  externalTriggerExportRef,
  externalClearRef,
}: CanvasEditorProps) {
  const makeItYoursDraft = useCartStore((s) => s.makeItYoursDraft);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const studioOverlaysRef = useRef<TaggedFabricObject[]>([]);
  const structuralBgRef = useRef<TaggedFabricObject[]>([]);
  const mockupBackdropRef = useRef<TaggedFabricObject | null>(null);
  const hoverHighlightRef = useRef<TaggedFabricObject | null>(null);
  const schemaObjectsMapRef = useRef<Record<string, IText>>({});
  const shapeOverlayRef = useRef<ShapeOverlayObject | null>(null);
  const butterSourceObjRef = useRef<FabricObject | null>(null);
  const uploadedPngForCutlineRef = useRef<FabricImage | null>(null);
  const shapeBaseScaleRef = useRef<number>(1);
  const adminFaceBoundsAt100Ref = useRef<PxBox | null>(null);
  const mockupTransformRef = useRef<MockupTransformState>({
    centerX: canvasWidthPx / 2,
    centerY: canvasHeightPx / 2,
    scaleRatio: 1,
  });
  const prevLiveMockupRef = useRef<{
    left: number;
    top: number;
    scale: number;
  } | null>(null);
  const {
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
  } = useCanvasScrollZoom(fabricRef);
  const showShapeGuideRef = useRef<boolean>(true);
  const showMarginGuidesRef = useRef<boolean>(true);
  const includeMockupProofRef = useRef<boolean>(include_template_in_export ?? true);
  const mockupScalePctRef = useRef<number>(100);
  const isEditingMockupRef = useRef<boolean>(false);
  const isInitializingRef = useRef<boolean>(false);
  const isRebuildingOverlaysRef = useRef<boolean>(false);
  const starterObjectsRef = useRef<IText[]>([]);
  const hasUserEditedRef = useRef<boolean>(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [hasSelection, setHasSelection] = useState(false);
  const [selectedIsText, setSelectedIsText] = useState(false);
  const [showShapeGuide, setShowShapeGuide] = useState(true);
  const [showMarginGuides, setShowMarginGuides] = useState(true);
  const [includeMockupProof, setIncludeMockupProof] = useState(
    include_template_in_export ?? true
  );
  const [shapeLoaded, setShapeLoaded] = useState(false);
  const [mockupScalePct, setMockupScalePct] = useState(100);
  const [isEditingMockup, setIsEditingMockup] = useState(false);
  const [textValue, setTextValue] = useState('');
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontSize, setFontSize] = useState(42);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [isLocked, setIsLocked] = useState(false);
  const [leftTab, setLeftTab] = useState<StudioRailTab>(null);
  const [mobilePagesOpen, setMobilePagesOpen] = useState(false);
  const [fontSearch, setFontSearch] = useState('');
  const [fontFilter, setFontFilter] = useState<'all' | 'project' | FontCategory>('all');
  const [textLayers, setTextLayers] = useState<
    { idx: number; text: string; fontFamily: string }[]
  >([]);
  const [projectFonts, setProjectFonts] = useState<string[]>(['Inter']);
  const [fillColor, setFillColor] = useState('#0f172a');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [objectCount, setObjectCount] = useState(0);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgressText, setExportProgressText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedUrl, setConfirmedUrl] = useState<string | null>(null);

  // Module 4: Multi-Side / Multi-Page State
  const pageMode = getStudioPageMode(productCategory);
  const [carryBagBackEnabled, setCarryBagBackEnabled] = useState(false);
  const [cataloguePageCount, setCataloguePageCount] = useState<number>(8);
  const [pages, setPages] = useState<StudioPageSlot[]>(() => {
    const savedPages = (initialCanvasJson as { pages?: StudioPageSlot[] } | null)?.pages;
    if (Array.isArray(savedPages) && savedPages.length > 0) {
      return savedPages;
    }
    const init = createInitialStudioPages({
      category: productCategory,
      carryBagBackEnabled: false,
      cataloguePageCount: 8,
    });
    return init;
  });
  const [activePageId, setActivePageId] = useState<string>(() => {
    const savedPages = (initialCanvasJson as { pages?: StudioPageSlot[] } | null)?.pages;
    if (Array.isArray(savedPages) && savedPages.length > 0) {
      return savedPages[0].id;
    }
    const init = createInitialStudioPages({
      category: productCategory,
      carryBagBackEnabled: false,
      cataloguePageCount: 8,
    });
    const jan = init.find((p) => p.calendarLeaf === 'JANUARY 2027');
    return jan ? jan.id : init[0].id;
  });

  const pagesRef = useRef<StudioPageSlot[]>(pages);
  pagesRef.current = pages;
  const activePageIdRef = useRef<string>(activePageId);
  activePageIdRef.current = activePageId;

  // Module 5: Die-Cut Shape & Cutline Tracer
  const [dieCutShape, setDieCutShape] = useState<DieCutShapeType>(() => {
    if (
      initialShape === 'rounded' ||
      initialShape === 'square' ||
      initialShape === 'oval' ||
      initialShape === 'circle' ||
      initialShape === 'leaf' ||
      initialShape === 'custom'
    ) {
      return initialShape;
    }
    if (
      initialTemplate?.shape_tag === 'rounded' ||
      initialTemplate?.shape_tag === 'square' ||
      initialTemplate?.shape_tag === 'oval' ||
      initialTemplate?.shape_tag === 'circle' ||
      initialTemplate?.shape_tag === 'leaf' ||
      initialTemplate?.shape_tag === 'custom'
    ) {
      return initialTemplate.shape_tag;
    }
    const saved = (initialCanvasJson as { shape_mask?: DieCutShapeType } | null)?.shape_mask;
    if (saved) return saved;
    return inferInitialDieCutShape({
      category: productCategory,
      productSlug,
      productName,
      variantDimensions,
    });
  });

  // Module 10: Schema-Hydrated Left Text Panel state
  const schemaFields: TemplateTextField[] = useMemo(() => {
    if (initialTemplate && Array.isArray(initialTemplate.text_schema) && initialTemplate.text_schema.length > 0) {
      return initialTemplate.text_schema;
    }
    return getDefaultSchemaForCategory(productCategory ?? '', productName);
  }, [initialTemplate, productCategory, productName]);

  const activeColorway = useMemo(() => {
    if (!initialTemplate || !Array.isArray(initialTemplate.colorways) || initialTemplate.colorways.length === 0) {
      return null;
    }
    return (
      initialTemplate.colorways.find((c) => c.id === initialColorwayId) ??
      initialTemplate.colorways[0]
    );
  }, [initialTemplate, initialColorwayId]);

  const [schemaValues, setSchemaValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    const fields =
      initialTemplate?.text_schema && initialTemplate.text_schema.length > 0
        ? initialTemplate.text_schema
        : getDefaultSchemaForCategory(productCategory ?? '', productName);
    fields.forEach((f) => {
      const miyVal =
        f.key === 'companyName'
          ? makeItYoursDraft?.companyName
          : f.key === 'tagline'
          ? makeItYoursDraft?.tagline
          : f.key === 'phone'
          ? makeItYoursDraft?.phone
          : '';
      initial[f.key] = (miyVal && miyVal.trim()) || f.defaultValue;
    });
    return initial;
  });

  // Module 11: Low-DPI Resolution Guard state
  const [dpiFindings, setDpiFindings] = useState<{
    low: Array<{ label: string; dpi: number }>;
    medium: Array<{ label: string; dpi: number }>;
  }>({ low: [], medium: [] });
  const [cutlineTabOpen, setCutlineTabOpen] = useState(false);
  const [hasUploadedPngForCutline, setHasUploadedPngForCutline] = useState(false);
  const [cutlineThreshold, setCutlineThreshold] = useState(128);
  const [cutlineBorderMm, setCutlineBorderMm] = useState(3);
  const [cutlineColor, setCutlineColor] = useState<'#EC4899' | '#06B6D4'>('#EC4899');

  // Module 7: Mockup Material Swatch & Mono Carton Mode
  const [diaryColor, setDiaryColor] = useState<DiaryMaterialColor>('blue');
  const [monoCartonMode, setMonoCartonMode] = useState<MonoCartonMode>('mode-a');
  const [diaryGraphicsOpen, setDiaryGraphicsOpen] = useState(false);

  // Module 8: Category-specific state
  const [calendarLeaf, setCalendarLeaf] = useState<string>('JANUARY 2027');

  // Module 9: Butter Paper tiling state
  const [tileMode, setTileMode] = useState<'single' | 'grid' | 'diagonal'>('single');
  const [tileScalePct, setTileScalePct] = useState<number>(60);
  const [tileSpacingPx, setTileSpacingPx] = useState<number>(40);
  const [tileRotationDeg, setTileRotationDeg] = useState<number>(0);

  const isBrochure = productCategory === 'Brochure';
  const isEnvelope = productCategory === 'Envelopes';
  const isCalendar =
    productCategory === 'Table Calendar' || productCategory === 'Wall Calendar';
  const isButterPaper = productCategory === 'Butter Paper';
  const isDiary = productCategory === 'Diary';
  const isCarryBag = productCategory === 'Carry Bag';
  const isMonoCarton =
    productCategory === 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)';
  const isCatalogue = productCategory === 'Catalogue';
  const isMockupMode = isMockupStudioCategory(productCategory, monoCartonMode);
  const showShapeSelector = supportsDieCutShapeSelector(productCategory);
  const showCutlineTab =
    productCategory === 'Stickers and Labels' ||
    productCategory === 'Sunboard 3mm and 5mm' ||
    dieCutShape === 'custom';
  const hasAdminTemplatePng = Boolean(templatePngUrl && templatePngUrl.trim().length > 0);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) ?? pages[0],
    [pages, activePageId]
  );

  const marginGeometry = useMemo(
    () =>
      computeStudioMarginGeometry({
        canvasWidthPx,
        canvasHeightPx,
        category: productCategory,
        productSlug,
        productName,
        variantDimensions,
        brochureFold,
        envelopeSide,
      }),
    [
      canvasWidthPx,
      canvasHeightPx,
      productCategory,
      productSlug,
      productName,
      variantDimensions,
      brochureFold,
      envelopeSide,
    ]
  );

  const marginGeometryRef = useRef(marginGeometry);
  marginGeometryRef.current = marginGeometry;

  useEffect(() => {
    if (typeof include_template_in_export === 'boolean') {
      includeMockupProofRef.current = include_template_in_export;
      setIncludeMockupProof(include_template_in_export);
    }
  }, [include_template_in_export]);

  function syncSelectionState(canvas: Canvas) {
    const active = canvas.getActiveObject();
    if (!active || isNonUserCanvasObject(active)) {
      setHasSelection(false);
      setSelectedIsText(false);
      setTextValue('');
      return;
    }

    if (isButterPaper && !(active as TaggedFabricObject).isButterPaperTileGroup) {
      butterSourceObjRef.current = active;
    }

    if (active.type === 'image') {
      uploadedPngForCutlineRef.current = active as FabricImage;
      setHasUploadedPngForCutline(true);
    }

    setHasSelection(true);
    setIsLocked(Boolean(active.lockMovementX && active.lockMovementY));
    if (typeof active.fill === 'string' && active.fill.startsWith('#')) {
      setFillColor(active.fill);
    }

    if (isTextObject(active)) {
      setSelectedIsText(true);
      setTextValue(active.text ?? '');
      setFontFamily(active.fontFamily ?? 'Inter');
      setFontSize(Math.round(active.fontSize ?? 42));
      setIsBold(active.fontWeight === 'bold' || active.fontWeight === 700);
      setIsItalic(active.fontStyle === 'italic');
      const align = active.textAlign;
      setTextAlign(
        align === 'center' || align === 'right' ? align : 'left'
      );
    } else {
      setSelectedIsText(false);
      setTextValue('');
    }
  }

  function getPrintableBounds(canvas?: Canvas | null): PrintableBounds {
    const imprintBox = computeMockupImprintBoxPx({
      canvasWidthPx,
      canvasHeightPx,
      category: productCategory,
      variantDimensions,
      monoCartonMode,
      mockupFaceRect: hasAdminTemplatePng ? adminFaceBoundsAt100Ref.current : null,
      mockupTransform: mockupTransformRef.current,
    });
    if (imprintBox) {
      return {
        left: imprintBox.left,
        top: imprintBox.top,
        width: imprintBox.width,
        height: imprintBox.height,
        right: imprintBox.left + imprintBox.width,
        bottom: imprintBox.top + imprintBox.height,
      };
    }

    const shapeOverlay = shapeOverlayRef.current;
    if (
      shapeOverlay &&
      shapeOverlay.visible !== false &&
      (!canvas || canvas.contains(shapeOverlay))
    ) {
      let faceRect: PxBox;
      if (hasAdminTemplatePng && adminFaceBoundsAt100Ref.current) {
        const baseFace = adminFaceBoundsAt100Ref.current;
        const { centerX, centerY, scaleRatio } = mockupTransformRef.current;
        const safeRatio = Math.max(0.25, scaleRatio);
        const baseCx = baseFace.left + baseFace.width / 2;
        const baseCy = baseFace.top + baseFace.height / 2;
        const nextW = Math.max(20, Math.round(baseFace.width * safeRatio));
        const nextH = Math.max(20, Math.round(baseFace.height * safeRatio));
        const nextCx = centerX + (baseCx - canvasWidthPx / 2) * safeRatio;
        const nextCy = centerY + (baseCy - canvasHeightPx / 2) * safeRatio;
        faceRect = {
          left: nextCx - nextW / 2,
          top: nextCy - nextH / 2,
          width: nextW,
          height: nextH,
        };
      } else {
        faceRect = shapeOverlay.getBoundingRect();
      }

      const isNotepadCategory = productCategory === 'Notepad';
      const padLeft = isNotepadCategory
        ? Math.max(12, faceRect.width * 0.15)
        : Math.max(8, faceRect.width * 0.06);
      const padRight = isNotepadCategory
        ? Math.max(8, faceRect.width * 0.05)
        : Math.max(8, faceRect.width * 0.06);
      const padY = isNotepadCategory
        ? Math.max(10, faceRect.height * 0.08)
        : Math.max(8, faceRect.height * 0.06);

      const left = Math.max(
        0,
        Math.min(canvasWidthPx - 20, faceRect.left + padLeft)
      );
      const top = Math.max(
        0,
        Math.min(canvasHeightPx - 20, faceRect.top + padY)
      );
      const right = Math.min(
        canvasWidthPx,
        Math.max(left + 20, faceRect.left + faceRect.width - padRight)
      );
      const bottom = Math.min(
        canvasHeightPx,
        Math.max(top + 20, faceRect.top + faceRect.height - padY)
      );

      return {
        left,
        top,
        width: right - left,
        height: bottom - top,
        right,
        bottom,
      };
    }

    const safe = marginGeometryRef.current.safeBoxPx;
    return {
      left: safe.left,
      top: safe.top,
      width: safe.width,
      height: safe.height,
      right: safe.left + safe.width,
      bottom: safe.top + safe.height,
    };
  }

  function getInteractiveClampBounds(canvas?: Canvas | null): PrintableBounds {
    const imprintBox = computeMockupImprintBoxPx({
      canvasWidthPx,
      canvasHeightPx,
      category: productCategory,
      variantDimensions,
      monoCartonMode,
      mockupFaceRect: hasAdminTemplatePng ? adminFaceBoundsAt100Ref.current : null,
      mockupTransform: mockupTransformRef.current,
    });
    if (imprintBox) {
      return {
        left: imprintBox.left,
        top: imprintBox.top,
        width: imprintBox.width,
        height: imprintBox.height,
        right: imprintBox.left + imprintBox.width,
        bottom: imprintBox.top + imprintBox.height,
      };
    }

    const shapeOverlay = shapeOverlayRef.current;
    if (
      shapeOverlay &&
      shapeOverlay.visible !== false &&
      (!canvas || canvas.contains(shapeOverlay))
    ) {
      return getPrintableBounds(canvas);
    }
    return {
      left: 0,
      top: 0,
      width: canvasWidthPx,
      height: canvasHeightPx,
      right: canvasWidthPx,
      bottom: canvasHeightPx,
    };
  }

  function clampObjectToBounds(obj: FabricObject, bounds: PrintableBounds) {
    obj.setCoords();
    let rect = obj.getBoundingRect();

    if (
      (rect.width > bounds.width || rect.height > bounds.height) &&
      rect.width > 0 &&
      rect.height > 0
    ) {
      const ratio = Math.min(
        bounds.width / rect.width,
        bounds.height / rect.height
      );
      obj.set({
        scaleX: (obj.scaleX ?? 1) * ratio,
        scaleY: (obj.scaleY ?? 1) * ratio,
      });
      obj.setCoords();
      rect = obj.getBoundingRect();
    }

    let dx = 0;
    let dy = 0;
    if (rect.left < bounds.left) {
      dx = bounds.left - rect.left;
    } else if (rect.left + rect.width > bounds.right) {
      dx = bounds.right - (rect.left + rect.width);
    }

    if (rect.top < bounds.top) {
      dy = bounds.top - rect.top;
    } else if (rect.top + rect.height > bounds.bottom) {
      dy = bounds.bottom - (rect.top + rect.height);
    }

    if (dx !== 0 || dy !== 0) {
      obj.set({
        left: (obj.left ?? 0) + dx,
        top: (obj.top ?? 0) + dy,
      });
      obj.setCoords();
    }
  }

  function clampAllUserObjectsToBounds(canvas: Canvas) {
    const bounds = getInteractiveClampBounds(canvas);
    canvas.getObjects().forEach((obj) => {
      if (!isNonUserCanvasObject(obj)) {
        clampObjectToBounds(obj, bounds);
      }
    });
  }

  function fitObjectInsideBounds(
    obj: FabricObject,
    bounds: PrintableBounds,
    maxWidthRatio = 0.8,
    maxHeightRatio = 0.8,
    centerYOffsetRatio = 0.5
  ) {
    obj.set({
      left: bounds.left + bounds.width / 2,
      top: bounds.top + bounds.height * centerYOffsetRatio,
      originX: 'center',
      originY: 'center',
    });
    obj.setCoords();

    const rect = obj.getBoundingRect();
    const maxW = bounds.width * maxWidthRatio;
    const maxH = bounds.height * maxHeightRatio;
    if (
      (rect.width > maxW || rect.height > maxH) &&
      rect.width > 0 &&
      rect.height > 0
    ) {
      const ratio = Math.min(maxW / rect.width, maxH / rect.height);
      if (isTextObject(obj)) {
        const nextFontSize = Math.max(
          10,
          Math.floor((obj.fontSize ?? 32) * ratio)
        );
        obj.set('fontSize', nextFontSize);
      } else {
        obj.set({
          scaleX: (obj.scaleX ?? 1) * ratio,
          scaleY: (obj.scaleY ?? 1) * ratio,
        });
      }
      obj.setCoords();
    }

    clampObjectToBounds(obj, bounds);
  }

  function getActiveMockupLayer(canvas?: Canvas | null): {
    obj: FabricObject;
    baseScale: number;
    kind: 'admin' | 'fallback';
  } | null {
    if (
      hasAdminTemplatePng &&
      shapeOverlayRef.current &&
      (!canvas || canvas.contains(shapeOverlayRef.current))
    ) {
      return {
        obj: shapeOverlayRef.current,
        baseScale: shapeBaseScaleRef.current || 1,
        kind: 'admin',
      };
    }
    if (
      !hasAdminTemplatePng &&
      mockupBackdropRef.current &&
      (!canvas || canvas.contains(mockupBackdropRef.current))
    ) {
      return {
        obj: mockupBackdropRef.current,
        baseScale: 1,
        kind: 'fallback',
      };
    }
    return null;
  }

  function syncMockupScaleFromOverlay(
    target: FabricObject,
    baseScale = shapeBaseScaleRef.current || 1
  ) {
    const safeBase = baseScale || 1;
    const avgScale =
      ((target.scaleX ?? safeBase) + (target.scaleY ?? safeBase)) / 2;
    const pct = Math.max(50, Math.min(300, Math.round((avgScale / safeBase) * 100)));
    setMockupScalePct(pct);
    mockupScalePctRef.current = pct;
    mockupTransformRef.current = {
      centerX: target.left ?? canvasWidthPx / 2,
      centerY: target.top ?? canvasHeightPx / 2,
      scaleRatio: safeBase > 0 ? avgScale / safeBase : 1,
    };
  }

  function syncImprintAndUsersWithMockup(
    canvas: Canvas,
    targetObj: FabricObject,
    baseScale: number,
    explicitPct?: number
  ) {
    const safeBase = baseScale || 1;
    const nextLeft = targetObj.left ?? canvasWidthPx / 2;
    const nextTop = targetObj.top ?? canvasHeightPx / 2;
    const nextScale =
      ((targetObj.scaleX ?? safeBase) + (targetObj.scaleY ?? safeBase)) / 2;
    const prev = prevLiveMockupRef.current ?? {
      left: canvasWidthPx / 2,
      top: canvasHeightPx / 2,
      scale: safeBase,
    };
    const scaleRatio = prev.scale > 0 ? nextScale / prev.scale : 1;

    mockupTransformRef.current = {
      centerX: nextLeft,
      centerY: nextTop,
      scaleRatio: nextScale / safeBase,
    };

    if (
      Math.abs(nextLeft - prev.left) > 0.01 ||
      Math.abs(nextTop - prev.top) > 0.01 ||
      Math.abs(scaleRatio - 1) > 0.0005
    ) {
      canvas.getObjects().forEach((obj) => {
        if (isNonUserCanvasObject(obj)) return;
        const center = obj.getCenterPoint();
        const relX = center.x - prev.left;
        const relY = center.y - prev.top;
        const newCx = nextLeft + relX * scaleRatio;
        const newCy = nextTop + relY * scaleRatio;
        obj.setPositionByOrigin(new Point(newCx, newCy), 'center', 'center');
        if (Math.abs(scaleRatio - 1) > 0.0005) {
          obj.set({
            scaleX: (obj.scaleX ?? 1) * scaleRatio,
            scaleY: (obj.scaleY ?? 1) * scaleRatio,
          });
        }
        obj.setCoords();
      });
    }

    const nextImprint = computeMockupImprintBoxPx({
      canvasWidthPx,
      canvasHeightPx,
      category: productCategory,
      variantDimensions,
      monoCartonMode,
      mockupFaceRect: hasAdminTemplatePng ? adminFaceBoundsAt100Ref.current : null,
      mockupTransform: mockupTransformRef.current,
    });
    if (nextImprint) {
      studioOverlaysRef.current.forEach((ov) => {
        if (ov.isMockupImprintRect) {
          ov.set({
            left: nextImprint.left,
            top: nextImprint.top,
            width: nextImprint.width,
            height: nextImprint.height,
            scaleX: 1,
            scaleY: 1,
          });
          ov.setCoords();
        } else if (ov.isMockupImprintLabel) {
          ov.set({
            left: nextImprint.left + nextImprint.width / 2,
            top: Math.max(12, nextImprint.top - 12),
          });
          ov.setCoords();
        }
      });
    }

    prevLiveMockupRef.current = {
      left: nextLeft,
      top: nextTop,
      scale: nextScale,
    };
    const nextPct =
      typeof explicitPct === 'number'
        ? explicitPct
        : Math.max(50, Math.min(300, Math.round((nextScale / safeBase) * 100)));
    setMockupScalePct(nextPct);
    mockupScalePctRef.current = nextPct;
  }

  const keepBleedGuideOnTop = useCallback((canvas: Canvas) => {
    // 1. Structural locked templates sit behind user objects
    structuralBgRef.current.forEach((bgObj) => {
      if (canvas.contains(bgObj)) {
        canvas.sendObjectToBack(bgObj);
      }
    });
    // 2. Fallback vector mockup backdrop sits at back only when no admin template_png_url exists
    if (mockupBackdropRef.current && canvas.contains(mockupBackdropRef.current)) {
      canvas.sendObjectToBack(mockupBackdropRef.current);
    }
    // 3. G6-5 invariant: Admin shape/mockup PNG sits at very bottom behind all layers
    const shapeOverlay = shapeOverlayRef.current;
    if (shapeOverlay && canvas.contains(shapeOverlay)) {
      canvas.sendObjectToBack(shapeOverlay);
    }
    // 4. Non-printing Studio overlays sit on top
    studioOverlaysRef.current.forEach((overlay) => {
      if (canvas.contains(overlay)) {
        canvas.bringObjectToFront(overlay);
      }
    });

    const userObjects = canvas
      .getObjects()
      .filter((obj) => !isNonUserCanvasObject(obj));
    setObjectCount(userObjects.length);
    const nextTextLayers: { idx: number; text: string; fontFamily: string }[] = [];
    const nextFonts = new Set<string>();
    userObjects.forEach((obj, idx) => {
      if (isTextObject(obj)) {
        const f = obj.fontFamily ?? 'Inter';
        nextTextLayers.push({
          idx,
          text: obj.text ?? '',
          fontFamily: f,
        });
        nextFonts.add(f);
      }
    });
    setTextLayers(nextTextLayers);
    if (nextFonts.size > 0) {
      setProjectFonts(Array.from(nextFonts));
    }
  }, []);

  function setMockupEditMode(enabled: boolean) {
    isEditingMockupRef.current = enabled;
    setIsEditingMockup(enabled);

    const canvas = fabricRef.current;
    const activeMockup = getActiveMockupLayer(canvas);
    if (!canvas || !activeMockup) return;
    const targetObj = activeMockup.obj;

    if (enabled) {
      prevLiveMockupRef.current = {
        left: targetObj.left ?? canvasWidthPx / 2,
        top: targetObj.top ?? canvasHeightPx / 2,
        scale:
          ((targetObj.scaleX ?? activeMockup.baseScale) +
            (targetObj.scaleY ?? activeMockup.baseScale)) /
          2,
      };
      applyTouchControls(targetObj, true);
      targetObj.set({
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockUniScaling: true,
        lockScalingFlip: true,
        hoverCursor: 'move',
        ...(activeMockup.kind === 'admin'
          ? {
              excludeFromExport: !(
                include_template_in_export ??
                (isMockupMode
                  ? includeMockupProofRef.current && showShapeGuideRef.current
                  : showShapeGuideRef.current)
              ),
            }
          : {
              excludeFromExport: !(
                include_template_in_export ?? includeMockupProofRef.current
              ),
            }),
      });
      targetObj.setCoords();
      canvas.sendObjectToBack(targetObj);
      canvas.setActiveObject(targetObj);
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
      return;
    }

    targetObj.set({
      selectable: false,
      evented: false,
      hasControls: false,
      hasBorders: false,
      lockUniScaling: true,
      lockScalingFlip: true,
      hoverCursor: 'default',
      ...(activeMockup.kind === 'admin'
        ? {
            excludeFromExport: !(
              include_template_in_export ??
              (isMockupMode
                ? includeMockupProofRef.current && showShapeGuideRef.current
                : showShapeGuideRef.current)
            ),
          }
        : {
            excludeFromExport: !(
              include_template_in_export ?? includeMockupProofRef.current
            ),
          }),
    });
    if (canvas.getActiveObject() === targetObj) {
      canvas.discardActiveObject();
    }
    targetObj.setCoords();
    clampAllUserObjectsToBounds(canvas);
    keepBleedGuideOnTop(canvas);
    syncMockupScaleFromOverlay(targetObj, activeMockup.baseScale);
    canvas.requestRenderAll();
  }

  const rebuildStudioOverlays = useCallback(
    (canvas: Canvas) => {
      isRebuildingOverlaysRef.current = true;
      try {
        canvas.getObjects().forEach((old) => {
          const tagged = old as TaggedFabricObject;
          if (tagged.isStudioOverlay && !tagged.isDieCutTrace) {
            canvas.remove(old);
          }
        });

        const existingCutTraces = studioOverlaysRef.current.filter(
          (o) => (o as TaggedFabricObject).isDieCutTrace && canvas.contains(o)
        );

        const overlays = buildMarginAndStructuralOverlays({
          canvasWidthPx,
          canvasHeightPx,
          category: productCategory,
          geometry: marginGeometry,
          brochureFold,
          brochureSide,
          envelopeSide,
          calendarLeaf,
          catalogueIsSpread: Boolean(activePage?.isSpread),
          dieCutShape,
          monoCartonMode,
          variantDimensions,
          mockupFaceRect: hasAdminTemplatePng
            ? adminFaceBoundsAt100Ref.current
            : null,
          mockupTransform: mockupTransformRef.current,
        });

        overlays.forEach((overlay) => {
          overlay.set('visible', showMarginGuidesRef.current);
          canvas.add(overlay);
        });

        studioOverlaysRef.current = [...overlays, ...existingCutTraces];
        keepBleedGuideOnTop(canvas);
        canvas.requestRenderAll();
      } finally {
        isRebuildingOverlaysRef.current = false;
      }
    },
    [
      activePage?.isSpread,
      brochureFold,
      brochureSide,
      calendarLeaf,
      canvasHeightPx,
      canvasWidthPx,
      dieCutShape,
      envelopeSide,
      hasAdminTemplatePng,
      keepBleedGuideOnTop,
      marginGeometry,
      monoCartonMode,
      productCategory,
      variantDimensions,
    ]
  );

  const rebuildStructuralAndMockupBackground = useCallback(
    (canvas: Canvas, leafOverride?: string) => {
      const effectiveLeaf = leafOverride ?? calendarLeaf;
      structuralBgRef.current.forEach((old) => {
        if (canvas.contains(old) && !(old as TaggedFabricObject).isDieCutTrace) {
          canvas.remove(old);
        }
      });
      const existingCutWhiteBorders = structuralBgRef.current.filter(
        (o) => (o as TaggedFabricObject).isDieCutTrace && canvas.contains(o)
      );

      if (mockupBackdropRef.current && canvas.contains(mockupBackdropRef.current)) {
        canvas.remove(mockupBackdropRef.current);
      }

      const backdrop = hasAdminTemplatePng
        ? null
        : buildMockupBackdropGroup({
            canvasWidthPx,
            canvasHeightPx,
            category: productCategory,
            diaryColor,
            envelopeOrBagSide: envelopeSide,
            monoCartonMode,
            includeTemplateInExport: includeMockupProofRef.current,
            hasAdminTemplate: hasAdminTemplatePng,
          });
      if (backdrop) {
        const currentTransform = mockupTransformRef.current;
        backdrop.set({
          left: currentTransform.centerX,
          top: currentTransform.centerY,
          originX: 'center',
          originY: 'center',
          scaleX: currentTransform.scaleRatio,
          scaleY: currentTransform.scaleRatio,
        });
        backdrop.setCoords();
        canvas.add(backdrop);
        mockupBackdropRef.current = backdrop;
        prevLiveMockupRef.current = {
          left: currentTransform.centerX,
          top: currentTransform.centerY,
          scale: currentTransform.scaleRatio,
        };
      } else {
        mockupBackdropRef.current = null;
      }

      const nextBg: TaggedFabricObject[] = [...existingCutWhiteBorders];
      if (
        productCategory === 'Table Calendar' ||
        productCategory === 'Wall Calendar'
      ) {
        const calGroup = buildCalendarStructuralGroup({
          category: productCategory,
          safeBox: marginGeometry.safeBoxPx,
          trimBox: marginGeometry.trimBoxPx,
          calendarLeaf: effectiveLeaf,
        });
        if (calGroup) nextBg.push(calGroup);
      }

      nextBg.forEach((item) => {
        if (!canvas.contains(item)) canvas.add(item);
      });
      structuralBgRef.current = nextBg;
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
    },
    [
      calendarLeaf,
      canvasHeightPx,
      canvasWidthPx,
      diaryColor,
      envelopeSide,
      hasAdminTemplatePng,
      keepBleedGuideOnTop,
      marginGeometry.safeBoxPx,
      marginGeometry.trimBoxPx,
      monoCartonMode,
      productCategory,
    ]
  );

  function evaluateCanvasDpiAndPreflight(canvas: Canvas): PreflightReport {
    const pxPerMm = Math.max(0.1, marginGeometryRef.current.pxPerMmX);
    const safeBox = marginGeometryRef.current.safeBoxPx;
    const lowDpiImages: Array<{ label: string; dpi: number }> = [];
    const mediumDpiImages: Array<{ label: string; dpi: number }> = [];
    let outOfSafeZoneCount = 0;

    canvas.getObjects().forEach((obj) => {
      if (isNonUserCanvasObject(obj)) return;
      const tagged = obj as SchemaBoundObject;
      if (tagged.isPlaceholder && !tagged.isEdited) return;

      // Safe-zone check (skip full-sheet Butter Paper tile groups)
      if (!tagged.isButterPaperTileGroup) {
        const rect = obj.getBoundingRect();
        if (
          rect.left < safeBox.left - 2 ||
          rect.top < safeBox.top - 2 ||
          rect.left + rect.width > safeBox.left + safeBox.width + 2 ||
          rect.top + rect.height > safeBox.top + safeBox.height + 2
        ) {
          outOfSafeZoneCount++;
        }
      }

      if (obj.type === 'image') {
        const imgObj = obj as FabricImage & SchemaBoundObject;
        const natW = imgObj.naturalWidthPx || imgObj.width || 0;
        const renderedW = imgObj.getScaledWidth();
        const renderedInches = renderedW / pxPerMm / 25.4;
        if (natW > 0 && renderedInches > 0) {
          const dpi = Math.round(natW / renderedInches);
          const label = imgObj.imageLabel || 'Uploaded Image';
          if (dpi < 150) {
            lowDpiImages.push({ label, dpi });
          } else if (dpi <= 250) {
            mediumDpiImages.push({ label, dpi });
          }
        }
      }
    });

    setDpiFindings({ low: lowDpiImages, medium: mediumDpiImages });

    const emptyRequiredFields = schemaFields
      .filter((f) => f.required && !(schemaValues[f.key] ?? '').trim())
      .map((f) => f.label);

    const bindingCheck = checkCatalogueBindingRule({
      category: productCategory,
      variantText: variantLabel,
      pageCount: cataloguePageCount,
    });

    return {
      emptyRequiredFields,
      outOfSafeZoneCount,
      lowDpiImages,
      mediumDpiImages,
      bindingWarning: bindingCheck.valid ? null : bindingCheck.warning ?? null,
    };
  }

  function handleSchemaFieldHover(key: string | null) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (hoverHighlightRef.current && canvas.contains(hoverHighlightRef.current)) {
      canvas.remove(hoverHighlightRef.current);
      hoverHighlightRef.current = null;
    }
    if (!key) {
      canvas.requestRenderAll();
      return;
    }
    const targetObj = schemaObjectsMapRef.current[key];
    if (!targetObj || !canvas.contains(targetObj)) {
      canvas.requestRenderAll();
      return;
    }
    targetObj.setCoords();
    const rect = targetObj.getBoundingRect();
    const highlight = new Rect({
      left: rect.left - 6,
      top: rect.top - 4,
      width: rect.width + 12,
      height: rect.height + 8,
      fill: 'rgba(6, 182, 212, 0.08)',
      stroke: '#06B6D4',
      strokeWidth: 2,
      strokeDashArray: [6, 4],
      rx: 4,
      ry: 4,
      selectable: false,
      evented: false,
      hoverCursor: 'default',
      excludeFromExport: true,
    }) as TaggedFabricObject;
    highlight.isStudioOverlay = true;
    hoverHighlightRef.current = highlight;
    canvas.add(highlight);
    canvas.bringObjectToFront(highlight);
    canvas.requestRenderAll();
  }

  function handleSchemaFieldChange(key: string, nextVal: string) {
    setSchemaValues((prev) => ({ ...prev, [key]: nextVal }));
    const canvas = fabricRef.current;
    if (!canvas) return;
    const obj = schemaObjectsMapRef.current[key] as (IText & SchemaBoundObject) | undefined;
    if (obj && canvas.contains(obj)) {
      hasUserEditedRef.current = true;
      obj.isEdited = true;
      obj.isPlaceholder = false;
      obj.isStarterSubtitle = false;
      obj.set('text', nextVal);
      obj.setCoords();
      clampObjectToBounds(obj, getInteractiveClampBounds(canvas));
      if (hoverHighlightRef.current && canvas.contains(hoverHighlightRef.current)) {
        const rect = obj.getBoundingRect();
        hoverHighlightRef.current.set({
          left: rect.left - 6,
          top: rect.top - 4,
          width: rect.width + 12,
          height: rect.height + 8,
        });
      }
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function addStarterObjectsForPage(
    canvas: Canvas,
    pageSlot: StudioPageSlot | undefined
  ) {
    isInitializingRef.current = true;
    try {
      const geom = marginGeometryRef.current;
      if (
        productCategory === 'Table Calendar' ||
        productCategory === 'Wall Calendar'
      ) {
        const leaf = pageSlot?.calendarLeaf ?? calendarLeaf;
        const texts = createCalendarStarterTexts({
          category: productCategory,
          safeBox: geom.safeBoxPx,
          trimBox: geom.trimBoxPx,
          calendarLeaf: leaf,
          productName,
        });
        texts.forEach((t, idx) => {
          applyTouchControls(t);
          const field = schemaFields[idx];
          if (field) {
            (t as IText & SchemaBoundObject).schemaKey = field.key;
            schemaObjectsMapRef.current[field.key] = t;
          }
        });
        starterObjectsRef.current = texts;
        canvas.add(...texts);
        return;
      }

      const bounds = getPrintableBounds(canvas);
      const isMockup = isMockupStudioCategory(productCategory, monoCartonMode);
      const isFrontOrMain =
        !pageSlot ||
        pageSlot.id === 'main' ||
        pageSlot.id === 'front' ||
        pageSlot.id === 'outside' ||
        pageSlot.id === 'front-cover' ||
        pageSlot.id === 'cover';

      if (initialTemplate && isFrontOrMain) {
        if (activeColorway && !isMockup) {
          canvas.backgroundColor = activeColorway.bgHex;
          setBgColor(activeColorway.bgHex);
        }
        const created: IText[] = [];
        const yOffsets = [0.34, 0.52, 0.7];
        schemaFields.forEach((field, idx) => {
          const val = (schemaValues[field.key] ?? field.defaultValue).trim();
          const hasCustomMiy = Boolean(
            (field.key === 'companyName' && makeItYoursDraft?.companyName?.trim()) ||
              (field.key === 'tagline' && makeItYoursDraft?.tagline?.trim()) ||
              (field.key === 'phone' && makeItYoursDraft?.phone?.trim())
          );
          const textObj = new IText(val || field.defaultValue, {
            left: bounds.left + bounds.width / 2,
            top: bounds.top + bounds.height * (yOffsets[idx] ?? 0.5),
            originX: 'center',
            originY: 'center',
            fontFamily: 'Inter',
            fontSize:
              idx === 0
                ? Math.max(18, Math.round(bounds.height * (isMockup ? 0.11 : 0.085)))
                : Math.max(12, Math.round(bounds.height * (isMockup ? 0.065 : 0.048))),
            fontWeight: idx === 0 ? 'bold' : 'normal',
            fill: isDiary
              ? '#FFFFFF'
              : activeColorway
              ? idx === 0
                ? activeColorway.primaryHex
                : activeColorway.textHex
              : '#0f172a',
          }) as IText & SchemaBoundObject;
          textObj.schemaKey = field.key;
          textObj.isPlaceholder = !field.required && !hasCustomMiy;
          textObj.isEdited = Boolean(field.required || hasCustomMiy);
          applyTouchControls(textObj, isCarryBag);
          fitObjectInsideBounds(
            textObj,
            bounds,
            0.84,
            idx === 0 ? 0.3 : 0.22,
            yOffsets[idx] ?? 0.5
          );
          schemaObjectsMapRef.current[field.key] = textObj;
          created.push(textObj);
        });
        starterObjectsRef.current = created;
        canvas.add(...created);
        return;
      }

      const titleText =
        pageSlot && !isFrontOrMain
          ? `${productName} (${pageSlot.label})`
          : schemaValues.companyName || productName;

      const starterTitle = new IText(titleText, {
        left: bounds.left + bounds.width / 2,
        top: bounds.top + bounds.height * 0.42,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: Math.max(16, Math.round(bounds.height * (isMockup ? 0.11 : 0.085))),
        fontWeight: 'bold',
        fill: isDiary ? '#FFFFFF' : '#0f172a',
      }) as IText & SchemaBoundObject;
      starterTitle.schemaKey = schemaFields[0]?.key ?? 'companyName';
      starterTitle.isPlaceholder = false;
      starterTitle.isEdited = true;
      applyTouchControls(starterTitle, isCarryBag);
      fitObjectInsideBounds(starterTitle, bounds, 0.85, 0.35, 0.42);
      if (starterTitle.schemaKey) {
        schemaObjectsMapRef.current[starterTitle.schemaKey] = starterTitle;
      }

      const starterSubtitle = new IText(
        isMockup
          ? 'Edit imprint text or upload logo'
          : 'Double-click to edit or add your logo',
        {
          left: bounds.left + bounds.width / 2,
          top: bounds.top + bounds.height * 0.58,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: Math.max(12, Math.round(bounds.height * (isMockup ? 0.065 : 0.048))),
          fill: isDiary ? '#E2E8F0' : '#475569',
        }
      ) as IText & SchemaBoundObject;
      starterSubtitle.isStarterSubtitle = true;
      starterSubtitle.schemaKey = schemaFields[1]?.key ?? 'tagline';
      starterSubtitle.isPlaceholder = true;
      starterSubtitle.isEdited = false;
      applyTouchControls(starterSubtitle, isCarryBag);
      fitObjectInsideBounds(starterSubtitle, bounds, 0.85, 0.25, 0.58);
      if (starterSubtitle.schemaKey) {
        schemaObjectsMapRef.current[starterSubtitle.schemaKey] = starterSubtitle;
      }

      starterObjectsRef.current = [starterTitle, starterSubtitle];
      canvas.add(starterTitle, starterSubtitle);
    } finally {
      isInitializingRef.current = false;
    }
  }

  function serializeUserObjectsToJson(canvas: Canvas): Record<string, unknown> {
    const serialized = canvas.toDatalessObject(SERIALIZE_EXTRA_PROPS) as {
      objects?: Array<{
        excludeFromExport?: boolean;
        isShapeOverlay?: boolean;
        isStudioOverlay?: boolean;
        isStructuralBackground?: boolean;
        isMockupBackdrop?: boolean;
      }>;
      [key: string]: unknown;
    };

    return {
      ...serialized,
      objects: Array.isArray(serialized.objects)
        ? serialized.objects.filter(
            (obj) =>
              !obj.excludeFromExport &&
              !obj.isShapeOverlay &&
              !obj.isStudioOverlay &&
              !obj.isStructuralBackground &&
              !obj.isMockupBackdrop
          )
        : [],
    };
  }

  function capturePageThumbnail(canvas: Canvas): string {
    const prevVisibilities = studioOverlaysRef.current.map((o) => o.visible);
    studioOverlaysRef.current.forEach((o) => o.set('visible', false));
    canvas.renderAll();
    const url = canvas.toDataURL({ format: 'png', multiplier: 0.16 });
    studioOverlaysRef.current.forEach((o, i) =>
      o.set('visible', prevVisibilities[i] ?? showMarginGuidesRef.current)
    );
    canvas.renderAll();
    return url;
  }

  async function loadPageOntoCanvas(
    canvas: Canvas,
    pageSlot: StudioPageSlot
  ): Promise<void> {
    isInitializingRef.current = true;
    try {
      canvas.discardActiveObject();
      // Remove current user objects
      const toRemove = canvas
        .getObjects()
        .filter((obj) => !isNonUserCanvasObject(obj));
      toRemove.forEach((obj) => canvas.remove(obj));

      if (
        pageSlot.fabricJson &&
        Array.isArray((pageSlot.fabricJson as { objects?: unknown[] }).objects)
      ) {
        const tempCanvas = new Canvas(document.createElement('canvas'), {
          width: canvasWidthPx,
          height: canvasHeightPx,
        });
        try {
          await tempCanvas.loadFromJSON(pageSlot.fabricJson);
          const loaded = tempCanvas.getObjects();
          for (const obj of loaded) {
            tempCanvas.remove(obj);
            if (!(obj as TaggedFabricObject).isButterPaperTileGroup) {
              applyTouchControls(obj, isCarryBag);
            } else {
              obj.set({ selectable: false, evented: false });
            }
            canvas.add(obj);
          }
          if (typeof pageSlot.fabricJson.background === 'string') {
            canvas.backgroundColor = pageSlot.fabricJson.background;
            setBgColor(pageSlot.fabricJson.background);
          }
        } finally {
          tempCanvas.dispose();
        }
      } else {
        addStarterObjectsForPage(canvas, pageSlot);
      }
    } finally {
      isInitializingRef.current = false;
    }

    const leafName = pageSlot.calendarLeaf ?? calendarLeaf;
    rebuildStructuralAndMockupBackground(canvas, leafName);
    rebuildStudioOverlays(canvas);
    clampAllUserObjectsToBounds(canvas);
    keepBleedGuideOnTop(canvas);
    canvas.renderAll();
  }

  async function handleSelectPage(nextPageId: string) {
    if (nextPageId === activePageIdRef.current) return;
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (isEditingMockupRef.current) setMockupEditMode(false);

    const currentId = activePageIdRef.current;
    const currentJson = serializeUserObjectsToJson(canvas);
    const thumb = capturePageThumbnail(canvas);

    const nextPages = pagesRef.current.map((p) =>
      p.id === currentId
        ? { ...p, fabricJson: currentJson, thumbnailDataUrl: thumb }
        : p
    );
    pagesRef.current = nextPages;
    setPages(nextPages);

    const targetPage = nextPages.find((p) => p.id === nextPageId);
    if (!targetPage) return;

    activePageIdRef.current = nextPageId;
    setActivePageId(nextPageId);

    // Synchronize category side/leaf state
    if (isEnvelope || isCarryBag) {
      onEnvelopeSideChange?.(nextPageId === 'back' ? 'back' : 'front');
    }
    if (isBrochure) {
      onBrochureSideChange?.(nextPageId === 'inside' ? 'inside' : 'outside');
    }
    if (isCalendar && targetPage.calendarLeaf) {
      setCalendarLeaf(targetPage.calendarLeaf);
    }

    await loadPageOntoCanvas(canvas, targetPage);
  }

  // Initialize Canvas once per product geometry/template
  useEffect(() => {
    const el = canvasElRef.current;
    const wrapper = wrapperRef.current;
    if (!el || !wrapper) return;

    const canvas = new Canvas(el, {
      width: canvasWidthPx,
      height: canvasHeightPx,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
      selection: true,
      uniformScaling: true,
    });

    fabricRef.current = canvas;
    studioOverlaysRef.current = [];
    structuralBgRef.current = [];
    mockupBackdropRef.current = null;
    butterSourceObjRef.current = null;
    uploadedPngForCutlineRef.current = null;

    let isCancelled = false;
    isEditingMockupRef.current = false;
    hasUserEditedRef.current = false;
    starterObjectsRef.current = [];
    setIsEditingMockup(false);
    setShapeLoaded(false);

    const loadShapeOverlay = async () => {
      if (!templatePngUrl) return;
      try {
        let shapeImg: ShapeOverlayObject;
        try {
          shapeImg = (await FabricImage.fromURL(templatePngUrl, {
            crossOrigin: 'anonymous',
          })) as ShapeOverlayObject;
        } catch {
          shapeImg = (await FabricImage.fromURL(
            templatePngUrl
          )) as ShapeOverlayObject;
        }
        if (isCancelled) return;
        const imgW = shapeImg.width || canvasWidthPx;
        const imgH = shapeImg.height || canvasHeightPx;
        const fitScale = Math.min(canvasWidthPx / imgW, canvasHeightPx / imgH);
        shapeBaseScaleRef.current = fitScale;
        const initialScale = fitScale * (mockupScalePctRef.current / 100);

        shapeImg.setControlsVisibility({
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
        shapeImg.set({
          left: canvasWidthPx / 2,
          top: canvasHeightPx / 2,
          originX: 'center',
          originY: 'center',
          scaleX: initialScale,
          scaleY: initialScale,
          selectable: false,
          evented: false,
          hasControls: false,
          hasBorders: false,
          lockUniScaling: true,
          lockScalingFlip: true,
          hoverCursor: 'default',
          excludeFromExport: !(
            include_template_in_export ??
            (isMockupMode
              ? includeMockupProofRef.current && showShapeGuideRef.current
              : showShapeGuideRef.current)
          ),
          visible: showShapeGuideRef.current,
        });
        shapeImg.isShapeOverlay = true;

        shapeOverlayRef.current = shapeImg;
        setShapeLoaded(true);
        canvas.add(shapeImg);
        shapeImg.setCoords();

        adminFaceBoundsAt100Ref.current = extractAdminFaceRectAt100(
          shapeImg,
          canvasWidthPx,
          canvasHeightPx,
          fitScale
        );
        mockupTransformRef.current = {
          centerX: shapeImg.left ?? canvasWidthPx / 2,
          centerY: shapeImg.top ?? canvasHeightPx / 2,
          scaleRatio: initialScale / fitScale,
        };
        prevLiveMockupRef.current = {
          left: shapeImg.left ?? canvasWidthPx / 2,
          top: shapeImg.top ?? canvasHeightPx / 2,
          scale: initialScale,
        };

        if (isMockupMode) {
          rebuildStudioOverlays(canvas);
        }

        const bounds = getPrintableBounds(canvas);
        if (!hasUserEditedRef.current && starterObjectsRef.current.length > 0) {
          starterObjectsRef.current.forEach((obj, idx) => {
            if (canvas.contains(obj)) {
              const yRatio =
                starterObjectsRef.current.length === 2
                  ? idx === 0
                    ? 0.42
                    : 0.58
                  : 0.25 + idx * 0.25;
              fitObjectInsideBounds(
                obj,
                bounds,
                productCategory === 'Notepad' ? 0.86 : 0.82,
                idx === 0 ? 0.34 : 0.24,
                yRatio
              );
            }
          });
        }
        clampAllUserObjectsToBounds(canvas);
        keepBleedGuideOnTop(canvas);
        canvas.renderAll();
      } catch {
        // Ignore shape overlay load error so editor remains usable
      }
    };

    const initializeGuidesAndBackground = () => {
      rebuildStructuralAndMockupBackground(canvas);
      rebuildStudioOverlays(canvas);
    };

    const activeSlot =
      pagesRef.current.find((p) => p.id === activePageIdRef.current) ??
      pagesRef.current[0];

    const jsonToLoad =
      activeSlot?.fabricJson ??
      (initialCanvasJson &&
      Array.isArray((initialCanvasJson as { objects?: unknown[] }).objects)
        ? initialCanvasJson
        : null);

    if (jsonToLoad && Array.isArray((jsonToLoad as { objects?: unknown[] }).objects)) {
      isInitializingRef.current = true;
      canvas
        .loadFromJSON(jsonToLoad)
        .then(() => {
          if (isCancelled) return;
          canvas.getObjects().forEach((obj) => {
            if (!isNonUserCanvasObject(obj)) {
              if (!(obj as TaggedFabricObject).isButterPaperTileGroup) {
                applyTouchControls(obj, isCarryBag);
              } else {
                obj.set({ selectable: false, evented: false });
              }
              if (obj.type === 'image') {
                uploadedPngForCutlineRef.current = obj as FabricImage;
                setHasUploadedPngForCutline(true);
              }
            }
          });
          if (typeof canvas.backgroundColor === 'string') {
            setBgColor(canvas.backgroundColor);
          }
          isInitializingRef.current = false;
          initializeGuidesAndBackground();
          canvas.renderAll();
          loadShapeOverlay();
        })
        .catch(() => {
          if (isCancelled) return;
          isInitializingRef.current = false;
          addStarterObjectsForPage(canvas, activeSlot);
          initializeGuidesAndBackground();
          canvas.renderAll();
          loadShapeOverlay();
        });
    } else {
      addStarterObjectsForPage(canvas, activeSlot);
      initializeGuidesAndBackground();
      canvas.renderAll();
      loadShapeOverlay();
      if (initialTemplate && makeItYoursDraft?.logoDataUrl) {
        void FabricImage.fromURL(makeItYoursDraft.logoDataUrl).then((logoImg) => {
          if (isCancelled) return;
          const bounds = getPrintableBounds(canvas);
          applyTouchControls(logoImg, isCarryBag);
          fitObjectInsideBounds(logoImg, bounds, 0.35, 0.35, 0.16);
          (logoImg as FabricImage & SchemaBoundObject).naturalWidthPx =
            logoImg.width || 0;
          (logoImg as FabricImage & SchemaBoundObject).imageLabel =
            'Make It Yours Logo';
          canvas.add(logoImg);
          keepBleedGuideOnTop(canvas);
          evaluateCanvasDpiAndPreflight(canvas);
          canvas.renderAll();
        });
      }
    }

    const updateResponsiveScale = () => {
      const horizontalPadding = window.innerWidth >= 640 ? 32 : 16;
      const availableWidth = Math.max(200, wrapper.clientWidth - horizontalPadding);
      const maxHeight = 620;
      const baseScale = Math.min(
        availableWidth / canvasWidthPx,
        maxHeight / canvasHeightPx,
        1.15
      );
      const displayWidth = Math.round(canvasWidthPx * baseScale);
      const displayHeight = Math.round(canvasHeightPx * baseScale);

      canvas.setDimensions(
        { width: `${displayWidth}px`, height: `${displayHeight}px` },
        { cssOnly: true }
      );
      updateBaseDisplaySize(displayWidth, displayHeight);
    };

    updateResponsiveScale();
    const resizeObserver = new ResizeObserver(updateResponsiveScale);
    resizeObserver.observe(wrapper);

    const handleSelection = () => syncSelectionState(canvas);
    const handleClearSelection = () => {
      setHasSelection(false);
      setSelectedIsText(false);
      setTextValue('');
    };
    const handleObjectMoving = (e: { target?: FabricObject }) => {
      if (isPinchingRef.current) return;
      const target = e.target;
      if (!target) return;
      const activeMockup = getActiveMockupLayer(canvas);
      if (activeMockup && target === activeMockup.obj) {
        syncImprintAndUsersWithMockup(canvas, target, activeMockup.baseScale);
        keepBleedGuideOnTop(canvas);
        return;
      }
      if (isNonUserCanvasObject(target)) return;
      hasUserEditedRef.current = true;
      clampObjectToBounds(target, getInteractiveClampBounds(canvas));
    };
    const handleObjectScaling = (e: { target?: FabricObject }) => {
      if (isPinchingRef.current) return;
      const target = e.target;
      if (!target) return;
      const activeMockup = getActiveMockupLayer(canvas);
      if (activeMockup && target === activeMockup.obj) {
        const baseScale = activeMockup.baseScale;
        const avgScale =
          ((target.scaleX ?? baseScale) + (target.scaleY ?? baseScale)) / 2;
        const clampedScale = Math.max(
          baseScale * 0.5,
          Math.min(baseScale * 3.0, avgScale)
        );
        target.set({
          scaleX: clampedScale,
          scaleY: clampedScale,
        });
        target.setCoords();

        const pct = Math.max(
          50,
          Math.min(300, Math.round((clampedScale / baseScale) * 100))
        );
        syncImprintAndUsersWithMockup(canvas, target, baseScale, pct);
        keepBleedGuideOnTop(canvas);
        return;
      }
      if (isNonUserCanvasObject(target)) return;
      hasUserEditedRef.current = true;
      clampObjectToBounds(target, getInteractiveClampBounds(canvas));
      syncSelectionState(canvas);
      evaluateCanvasDpiAndPreflight(canvas);
    };
    const handleTextChanged = () => {
      hasUserEditedRef.current = true;
      const active = canvas.getActiveObject();
      if (active && !isNonUserCanvasObject(active)) {
        const tagged = active as SchemaBoundObject;
        tagged.isStarterSubtitle = false;
        tagged.isEdited = true;
        tagged.isPlaceholder = false;
        if (tagged.schemaKey && isTextObject(active)) {
          setSchemaValues((prev) => ({
            ...prev,
            [tagged.schemaKey!]: active.text ?? '',
          }));
        }
        clampObjectToBounds(active, getInteractiveClampBounds(canvas));
      }
      syncSelectionState(canvas);
    };
    const handleModified = (e?: { target?: FabricObject }) => {
      if (isInitializingRef.current || isRebuildingOverlaysRef.current) return;
      const target = e?.target;
      const activeMockup = getActiveMockupLayer(canvas);
      const isMockupTarget = Boolean(
        activeMockup && target && target === activeMockup.obj
      );

      if (target && isNonUserCanvasObject(target) && !isMockupTarget) {
        return;
      }

      if (target && !isNonUserCanvasObject(target)) {
        hasUserEditedRef.current = true;
        clampObjectToBounds(target, getInteractiveClampBounds(canvas));
      }
      syncSelectionState(canvas);
      evaluateCanvasDpiAndPreflight(canvas);

      if (isMockupTarget && activeMockup) {
        syncImprintAndUsersWithMockup(
          canvas,
          activeMockup.obj,
          activeMockup.baseScale
        );
        clampAllUserObjectsToBounds(canvas);
        rebuildStudioOverlays(canvas);
      }
      keepBleedGuideOnTop(canvas);
    };

    canvas.on('selection:created', handleSelection);
    canvas.on('selection:updated', handleSelection);
    canvas.on('selection:cleared', handleClearSelection);
    canvas.on('text:changed', handleTextChanged);
    canvas.on('object:moving', handleObjectMoving);
    canvas.on('object:scaling', handleObjectScaling);
    canvas.on('object:added', handleModified);
    canvas.on('object:removed', handleModified);
    canvas.on('object:modified', handleModified);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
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

      const active = canvas.getActiveObject();
      if (!active || isNonUserCanvasObject(active)) return;
      if (isTextObject(active) && active.isEditing) return;

      e.preventDefault();
      canvas.remove(active);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      isCancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
      resizeObserver.disconnect();
      canvas.dispose();
      fabricRef.current = null;
      studioOverlaysRef.current = [];
      structuralBgRef.current = [];
      mockupBackdropRef.current = null;
      shapeOverlayRef.current = null;
      butterSourceObjRef.current = null;
      uploadedPngForCutlineRef.current = null;
      isEditingMockupRef.current = false;
      setIsEditingMockup(false);
      setShapeLoaded(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canvasHeightPx,
    canvasWidthPx,
    initialCanvasJson,
    productCategory,
    productName,
    templatePngUrl,
  ]);

  // Synchronize studio overlays when fold/side/shape/monoCartonMode/leaf change
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    rebuildStudioOverlays(canvas);
  }, [rebuildStudioOverlays]);

  // Synchronize structural background, mockup backdrop, and Wall Calendar starter subtitle
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    rebuildStructuralAndMockupBackground(canvas);

    if (productCategory === 'Table Calendar' || productCategory === 'Wall Calendar') {
      // Fix: dynamically update starter subtitle text to match the newly selected calendar leaf
      let updatedAny = false;
      canvas.getObjects().forEach((obj) => {
        const tagged = obj as TaggedFabricObject;
        if (
          isTextObject(obj) &&
          (tagged.isStarterSubtitle ||
            /^Upload photo or logo for /i.test(obj.text ?? ''))
        ) {
          obj.set(
            'text',
            calendarLeaf === 'Cover'
              ? 'Double-click to customize 2027 cover or upload logo'
              : `Upload photo or logo for ${calendarLeaf}`
          );
          obj.setCoords();
          updatedAny = true;
        }
      });
      if (updatedAny) {
        keepBleedGuideOnTop(canvas);
        canvas.requestRenderAll();
      }
    }
  }, [
    calendarLeaf,
    diaryColor,
    envelopeSide,
    keepBleedGuideOnTop,
    monoCartonMode,
    productCategory,
    rebuildStructuralAndMockupBackground,
  ]);

  // Synchronize Carry Bag optional Back page & Catalogue page count changes
  useEffect(() => {
    if (isCarryBag) {
      setPages((prev) => {
        const hasBack = prev.some((p) => p.id === 'back');
        if (carryBagBackEnabled && !hasBack) {
          return [
            ...prev,
            {
              id: 'back',
              label: 'Back (+₹50/10)',
              shortLabel: 'Back',
              kind: 'back',
              fabricJson: null,
            },
          ];
        }
        if (!carryBagBackEnabled && hasBack) {
          const filtered = prev.filter((p) => p.id !== 'back');
          if (activePageIdRef.current === 'back' && filtered[0]) {
            setActivePageId(filtered[0].id);
            activePageIdRef.current = filtered[0].id;
            onEnvelopeSideChange?.('front');
          }
          return filtered;
        }
        return prev;
      });
    }
  }, [carryBagBackEnabled, isCarryBag, onEnvelopeSideChange]);

  function handleCataloguePageCountChange(nextCount: number) {
    setCataloguePageCount(nextCount);
    const nextSlots = createInitialStudioPages({
      category: productCategory,
      cataloguePageCount: nextCount,
    });
    const merged = nextSlots.map((slot) => {
      const existing = pagesRef.current.find((p) => p.id === slot.id);
      return existing ? { ...slot, fabricJson: existing.fabricJson } : slot;
    });
    setPages(merged);
    if (!merged.some((p) => p.id === activePageIdRef.current) && merged[0]) {
      void handleSelectPage(merged[0].id);
    }
  }

  function handleToggleIncludeMockupProof() {
    const next = !includeMockupProof;
    setIncludeMockupProof(next);
    includeMockupProofRef.current = next;
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (mockupBackdropRef.current) {
      mockupBackdropRef.current.set({
        excludeFromExport: !next,
        visible: true,
      });
    }
    if (shapeOverlayRef.current && isMockupMode) {
      shapeOverlayRef.current.set({
        excludeFromExport: !(
          include_template_in_export ?? (next && showShapeGuideRef.current)
        ),
        visible: showShapeGuideRef.current,
      });
    }
    canvas.requestRenderAll();
  }

  function applyCutlinePreview(
    threshold = cutlineThreshold,
    borderMm = cutlineBorderMm,
    color = cutlineColor
  ) {
    const canvas = fabricRef.current;
    const imgObj = uploadedPngForCutlineRef.current;
    if (!canvas || !imgObj) return;

    // Remove previous cutline traces
    studioOverlaysRef.current = studioOverlaysRef.current.filter((o) => {
      if ((o as TaggedFabricObject).isDieCutTrace) {
        if (canvas.contains(o)) canvas.remove(o);
        return false;
      }
      return true;
    });
    structuralBgRef.current = structuralBgRef.current.filter((o) => {
      if ((o as TaggedFabricObject).isDieCutTrace) {
        if (canvas.contains(o)) canvas.remove(o);
        return false;
      }
      return true;
    });

    const { cutlinePath, whiteBorderPath } = traceAlphaContourCutline({
      sourceImage: imgObj,
      alphaThreshold: threshold,
      borderMm,
      pxPerMm: marginGeometryRef.current.pxPerMmX,
      strokeColor: color,
    });

    if (whiteBorderPath) {
      canvas.add(whiteBorderPath);
      structuralBgRef.current.push(whiteBorderPath);
    }
    if (cutlinePath) {
      canvas.add(cutlinePath);
      studioOverlaysRef.current.push(cutlinePath);
    }

    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
  }

  function handleAddText() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (isEditingMockupRef.current) {
      setMockupEditMode(false);
    }
    hasUserEditedRef.current = true;

    const bounds = getPrintableBounds(canvas);
    const text = new IText('New Print Text', {
      left: bounds.left + bounds.width / 2,
      top: bounds.top + bounds.height / 2,
      originX: 'center',
      originY: 'center',
      fontFamily,
      fontSize: Math.min(fontSize, Math.max(16, Math.round(bounds.height * 0.25))),
      fontWeight: isBold ? 'bold' : 'normal',
      fontStyle: isItalic ? 'italic' : 'normal',
      fill: isDiary && fillColor === '#0f172a' ? '#FFFFFF' : fillColor,
    });
    applyTouchControls(text, isCarryBag);
    fitObjectInsideBounds(text, bounds, 0.85, 0.8, 0.5);

    canvas.add(text);
    canvas.bringObjectToFront(text);
    canvas.setActiveObject(text);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
    syncSelectionState(canvas);
    setConfirmedUrl(null);
  }

  function handleAddQuickGraphic(shapeKind: 'circle' | 'rect' | 'star') {
    const canvas = fabricRef.current;
    if (!canvas) return;
    hasUserEditedRef.current = true;
    const bounds = getPrintableBounds(canvas);
    const size = Math.max(28, Math.round(Math.min(bounds.width, bounds.height) * 0.35));
    const graphicColor =
      isDiary && fillColor === '#0f172a' ? '#FBBF24' : fillColor;

    let obj: FabricObject;
    if (shapeKind === 'circle') {
      obj = new FabricCircle({
        radius: size / 2,
        fill: graphicColor,
      });
    } else if (shapeKind === 'rect') {
      obj = new Rect({
        width: size,
        height: Math.round(size * 0.72),
        rx: 8,
        ry: 8,
        fill: graphicColor,
      });
    } else {
      const rOuter = size / 2;
      const rInner = rOuter * 0.42;
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? rOuter : rInner;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      obj = new Polygon(pts, { fill: graphicColor });
    }

    applyTouchControls(obj, isCarryBag);
    fitObjectInsideBounds(obj, bounds, 0.55, 0.55, 0.5);
    canvas.add(obj);
    canvas.bringObjectToFront(obj);
    canvas.setActiveObject(obj);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
    syncSelectionState(canvas);
    setConfirmedUrl(null);
  }

  function handleTextContentChange(value: string) {
    setTextValue(value);
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (isTextObject(active)) {
      hasUserEditedRef.current = true;
      (active as TaggedFabricObject).isStarterSubtitle = false;
      active.set('text', value);
      clampObjectToBounds(active, getInteractiveClampBounds(canvas));
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleFontFamilyChange(nextFont: string) {
    setFontFamily(nextFont);
    const canvas = fabricRef.current;
    loadGoogleFont(nextFont, () => {
      const c = fabricRef.current;
      if (c) {
        c.requestRenderAll();
      }
    });
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (isTextObject(active)) {
      hasUserEditedRef.current = true;
      active.set('fontFamily', nextFont);
      clampObjectToBounds(active, getInteractiveClampBounds(canvas));
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleTextAlignChange(nextAlign: 'left' | 'center' | 'right') {
    setTextAlign(nextAlign);
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (isTextObject(active)) {
      hasUserEditedRef.current = true;
      active.set('textAlign', nextAlign);
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleToggleLock() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || isNonUserCanvasObject(active)) return;
    const nextLocked = !(active.lockMovementX && active.lockMovementY);
    active.set({
      lockMovementX: nextLocked,
      lockMovementY: nextLocked,
      lockScalingX: nextLocked,
      lockScalingY: nextLocked,
      lockRotation: nextLocked,
      hasControls: !nextLocked,
    });
    setIsLocked(nextLocked);
    canvas.requestRenderAll();
  }

  async function handleDuplicateSelected() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || isNonUserCanvasObject(active)) return;
    try {
      const cloned = await active.clone(SERIALIZE_EXTRA_PROPS);
      cloned.set({
        left: (active.left ?? 0) + 16,
        top: (active.top ?? 0) + 16,
        lockMovementX: false,
        lockMovementY: false,
        lockScalingX: false,
        lockScalingY: false,
        lockRotation: false,
        hasControls: true,
      });
      canvas.add(cloned);
      clampObjectToBounds(cloned, getInteractiveClampBounds(canvas));
      canvas.setActiveObject(cloned);
      keepBleedGuideOnTop(canvas);
      syncSelectionState(canvas);
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    } catch {
      // Ignore clone error
    }
  }

  function handleSelectTextLayer(layerIdx: number) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const userObjects = canvas
      .getObjects()
      .filter((obj) => !isNonUserCanvasObject(obj));
    const target = userObjects[layerIdx];
    if (!target || !isTextObject(target)) return;
    canvas.setActiveObject(target);
    syncSelectionState(canvas);
    canvas.requestRenderAll();
  }

  function handleUpdateTextLayer(layerIdx: number, value: string) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const userObjects = canvas
      .getObjects()
      .filter((obj) => !isNonUserCanvasObject(obj));
    const target = userObjects[layerIdx];
    if (!target || !isTextObject(target)) return;
    hasUserEditedRef.current = true;
    (target as TaggedFabricObject).isStarterSubtitle = false;
    target.set('text', value);
    if (canvas.getActiveObject() === target) {
      setTextValue(value);
    }
    clampObjectToBounds(target, getInteractiveClampBounds(canvas));
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
    setConfirmedUrl(null);
  }

  function handleDeleteTextLayer(layerIdx: number) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const userObjects = canvas
      .getObjects()
      .filter((obj) => !isNonUserCanvasObject(obj));
    const target = userObjects[layerIdx];
    if (!target) return;
    canvas.remove(target);
    if (canvas.getActiveObject() === target) {
      canvas.discardActiveObject();
      setHasSelection(false);
      setSelectedIsText(false);
      setTextValue('');
    }
    keepBleedGuideOnTop(canvas);
    evaluateCanvasDpiAndPreflight(canvas);
    canvas.requestRenderAll();
    setConfirmedUrl(null);
  }

  function handleFontSizeChange(nextSize: number) {
    const clamped = Math.max(10, Math.min(240, nextSize || 24));
    setFontSize(clamped);
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (isTextObject(active)) {
      hasUserEditedRef.current = true;
      active.set('fontSize', clamped);
      clampObjectToBounds(active, getInteractiveClampBounds(canvas));
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleToggleBold() {
    const next = !isBold;
    setIsBold(next);
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (isTextObject(active)) {
      hasUserEditedRef.current = true;
      active.set('fontWeight', next ? 'bold' : 'normal');
      clampObjectToBounds(active, getInteractiveClampBounds(canvas));
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleToggleItalic() {
    const next = !isItalic;
    setIsItalic(next);
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (isTextObject(active)) {
      active.set('fontStyle', next ? 'italic' : 'normal');
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleColorChange(nextColor: string) {
    setFillColor(nextColor);
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active && !isNonUserCanvasObject(active)) {
      active.set('fill', nextColor);
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleBackgroundChange(nextBg: string) {
    setBgColor(nextBg);
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.backgroundColor = nextBg;
    canvas.requestRenderAll();
    setConfirmedUrl(null);
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAllowedImage =
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.webp');

    if (!isAllowedImage) {
      setErrorMsg('Please select a PNG, JPG, or WebP logo/picture file.');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg('Logo/image file must be 25MB or smaller.');
      return;
    }

    const canvas = fabricRef.current;
    if (!canvas) return;
    if (isEditingMockupRef.current) {
      setMockupEditMode(false);
    }

    setErrorMsg(null);
    setIsUploadingLogo(true);

    try {
      const contentType = file.type || 'image/png';
      const logoFileName = `logo-${file.name}`;
      const publicUrl = await uploadBlobViaSignedUrl({
        folder: 'studio',
        productSlug,
        fileName: logoFileName,
        blob: file,
        contentType,
      });

      const img = await FabricImage.fromURL(publicUrl, {
        crossOrigin: 'anonymous',
      });
      hasUserEditedRef.current = true;
      const bounds = getPrintableBounds(canvas);
      const imgW = img.width || 200;
      const imgH = img.height || 200;
      const initialScale = Math.min(
        (bounds.width * 0.8) / imgW,
        (bounds.height * 0.8) / imgH,
        1
      );

      img.set({
        left: bounds.left + bounds.width / 2,
        top: bounds.top + bounds.height / 2,
        originX: 'center',
        originY: 'center',
        scaleX: initialScale,
        scaleY: initialScale,
      });
      applyTouchControls(img, isCarryBag);
      fitObjectInsideBounds(img, bounds, 0.8, 0.8, 0.5);

      const taggedImg = img as FabricImage & SchemaBoundObject;
      taggedImg.naturalWidthPx = img.width || 0;
      taggedImg.imageLabel = file.name;

      canvas.add(img);
      canvas.bringObjectToFront(img);
      canvas.setActiveObject(img);

      uploadedPngForCutlineRef.current = img;
      setHasUploadedPngForCutline(true);
      if (showCutlineTab && (cutlineTabOpen || dieCutShape === 'custom')) {
        applyCutlinePreview();
      }

      if (isButterPaper) {
        butterSourceObjRef.current = img;
        if (tileMode !== 'single') {
          applyButterPaperTilePattern(
            tileMode,
            tileScalePct,
            tileSpacingPx,
            tileRotationDeg,
            img
          );
        }
      }

      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
      syncSelectionState(canvas);
      evaluateCanvasDpiAndPreflight(canvas);
      setConfirmedUrl(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to upload and place image onto canvas. Please retry.'
      );
    } finally {
      setIsUploadingLogo(false);
    }
  }

  function handleDeleteSelected() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const activeObjects = canvas.getActiveObjects();
    if (activeObjects.length === 0) return;

    activeObjects.forEach((obj) => {
      if (!isNonUserCanvasObject(obj)) {
        if (obj === uploadedPngForCutlineRef.current) {
          uploadedPngForCutlineRef.current = null;
          setHasUploadedPngForCutline(false);
        }
        canvas.remove(obj);
      }
    });
    canvas.discardActiveObject();
    keepBleedGuideOnTop(canvas);
    evaluateCanvasDpiAndPreflight(canvas);
    canvas.requestRenderAll();
    setConfirmedUrl(null);
  }

  function handleBringForward() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || isNonUserCanvasObject(active)) return;
    canvas.bringObjectForward(active);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
  }

  function handleSendBackward() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || isNonUserCanvasObject(active)) return;
    const objects = canvas.getObjects();
    const activeIdx = objects.indexOf(active);
    let maxLockedBgIdx = shapeOverlayRef.current
      ? objects.indexOf(shapeOverlayRef.current)
      : -1;
    if (mockupBackdropRef.current) {
      const mIdx = objects.indexOf(mockupBackdropRef.current);
      if (mIdx > maxLockedBgIdx) maxLockedBgIdx = mIdx;
    }
    structuralBgRef.current.forEach((bgObj) => {
      const idx = objects.indexOf(bgObj);
      if (idx > maxLockedBgIdx) maxLockedBgIdx = idx;
    });
    if (maxLockedBgIdx !== -1 && activeIdx <= maxLockedBgIdx + 1) {
      return;
    }
    canvas.sendObjectBackwards(active);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
  }

  function handleClearCanvas() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const objects = [...canvas.getObjects()];
    objects.forEach((obj) => {
      if (!isNonUserCanvasObject(obj)) {
        canvas.remove(obj);
      }
    });
    butterSourceObjRef.current = null;
    uploadedPngForCutlineRef.current = null;
    setHasUploadedPngForCutline(false);
    setTileMode('single');
    canvas.discardActiveObject();
    canvas.backgroundColor = '#ffffff';
    setBgColor('#ffffff');
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
    setConfirmedUrl(null);
  }

  function handleToggleShapeGuide() {
    const next = !showShapeGuide;
    if (!next && isEditingMockupRef.current) {
      setMockupEditMode(false);
    }
    setShowShapeGuide(next);
    showShapeGuideRef.current = next;
    const canvas = fabricRef.current;
    const shapeOverlay = shapeOverlayRef.current;
    if (canvas && shapeOverlay) {
      shapeOverlay.set({
        visible: next,
        excludeFromExport: !(
          include_template_in_export ??
          (isMockupMode ? includeMockupProofRef.current && next : next)
        ),
      });
      if (next) {
        clampAllUserObjectsToBounds(canvas);
      }
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
    }
  }

  function handleToggleMarginGuides() {
    const next = !showMarginGuides;
    setShowMarginGuides(next);
    showMarginGuidesRef.current = next;
    const canvas = fabricRef.current;
    if (!canvas) return;
    studioOverlaysRef.current.forEach((overlay) => {
      overlay.set('visible', next);
    });
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
  }

  function handleMockupScaleChange(nextPct: number, recenter = false) {
    const clamped = Math.max(50, Math.min(300, nextPct));
    setMockupScalePct(clamped);
    mockupScalePctRef.current = clamped;

    const canvas = fabricRef.current;
    const activeMockup = getActiveMockupLayer(canvas);
    if (!canvas || !activeMockup) return;

    const targetObj = activeMockup.obj;
    if (!prevLiveMockupRef.current) {
      prevLiveMockupRef.current = {
        left: targetObj.left ?? canvasWidthPx / 2,
        top: targetObj.top ?? canvasHeightPx / 2,
        scale:
          ((targetObj.scaleX ?? activeMockup.baseScale) +
            (targetObj.scaleY ?? activeMockup.baseScale)) /
          2,
      };
    }

    const nextScale = activeMockup.baseScale * (clamped / 100);
    targetObj.set({
      ...(recenter
        ? { left: canvasWidthPx / 2, top: canvasHeightPx / 2 }
        : {}),
      originX: 'center',
      originY: 'center',
      scaleX: nextScale,
      scaleY: nextScale,
    });
    targetObj.setCoords();
    syncImprintAndUsersWithMockup(canvas, targetObj, activeMockup.baseScale, clamped);
    rebuildStudioOverlays(canvas);
    clampAllUserObjectsToBounds(canvas);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
  }

  function applyButterPaperTilePattern(
    mode: 'single' | 'grid' | 'diagonal',
    scalePct: number,
    spacingPx: number,
    rotationDeg: number,
    explicitSource?: FabricObject
  ) {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const fallbackSource =
      explicitSource ??
      butterSourceObjRef.current ??
      canvas
        .getObjects()
        .find(
          (o) =>
            !isNonUserCanvasObject(o) &&
            !(o as TaggedFabricObject).isButterPaperTileGroup
        ) ??
      null;

    if (!fallbackSource) {
      setErrorMsg(
        'Upload a logo or add text on the canvas first before generating a repeat pattern.'
      );
      return;
    }

    setErrorMsg(null);
    butterSourceObjRef.current = fallbackSource;

    canvas
      .getObjects()
      .filter((o) => (o as TaggedFabricObject).isButterPaperTileGroup)
      .forEach((oldGroup) => canvas.remove(oldGroup));

    if (mode === 'single') {
      const baseSize = Math.min(canvasWidthPx, canvasHeightPx) * 0.35;
      const naturalW = Math.max(1, fallbackSource.width || 120);
      const targetScale = (baseSize * (scalePct / 100)) / naturalW;
      fallbackSource.set({
        left: canvasWidthPx / 2,
        top: canvasHeightPx / 2,
        originX: 'center',
        originY: 'center',
        scaleX: targetScale,
        scaleY: targetScale,
        angle: rotationDeg,
        visible: true,
        selectable: true,
        evented: true,
      });
      applyTouchControls(fallbackSource);
      if (!canvas.contains(fallbackSource)) {
        canvas.add(fallbackSource);
      }
      fallbackSource.setCoords();
      canvas.setActiveObject(fallbackSource);
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
      setConfirmedUrl(null);
      return;
    }

    if (canvas.contains(fallbackSource)) {
      canvas.remove(fallbackSource);
    }
    canvas.discardActiveObject();

    const prevAngle = fallbackSource.angle ?? 0;
    const prevScaleX = fallbackSource.scaleX ?? 1;
    const prevScaleY = fallbackSource.scaleY ?? 1;
    fallbackSource.set({ angle: 0, scaleX: 1, scaleY: 1 });
    fallbackSource.setCoords();
    const tileCanvasEl = fallbackSource.toCanvasElement({ multiplier: 3 });
    fallbackSource.set({ angle: prevAngle, scaleX: prevScaleX, scaleY: prevScaleY });
    fallbackSource.setCoords();

    const baseTileW = Math.min(canvasWidthPx, canvasHeightPx) * 0.22;
    const aspect = tileCanvasEl.height / Math.max(1, tileCanvasEl.width);
    const tileW = Math.max(18, baseTileW * (scalePct / 100));
    const tileH = Math.max(18, tileW * aspect);
    const stepX = Math.max(24, tileW + spacingPx);
    const stepY = Math.max(24, tileH + spacingPx);

    const cols = Math.ceil(canvasWidthPx / stepX) + 2;
    const rows = Math.ceil(canvasHeightPx / stepY) + 2;
    const tiles: FabricImage[] = [];

    for (let r = -1; r < rows; r++) {
      const rowOffset =
        mode === 'diagonal' && Math.abs(r) % 2 === 1 ? stepX / 2 : 0;
      for (let c = -1; c < cols; c++) {
        const cx = c * stepX + rowOffset + stepX / 2;
        const cy = r * stepY + stepY / 2;
        const tileImg = new FabricImage(tileCanvasEl, {
          left: cx,
          top: cy,
          originX: 'center',
          originY: 'center',
          scaleX: tileW / Math.max(1, tileCanvasEl.width),
          scaleY: tileH / Math.max(1, tileCanvasEl.height),
          angle: rotationDeg,
        });
        tiles.push(tileImg);
      }
    }

    const tileGroup = new Group(tiles, {
      selectable: false,
      evented: false,
      hasControls: false,
      hasBorders: false,
      hoverCursor: 'default',
      excludeFromExport: false,
    }) as TaggedFabricObject;
    tileGroup.isButterPaperTileGroup = true;

    hasUserEditedRef.current = true;
    canvas.add(tileGroup);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
    setConfirmedUrl(null);
  }

  async function handleConfirmDesign() {
    const canvas = fabricRef.current;
    const shapeOverlay = shapeOverlayRef.current;
    if (!canvas) return;
    if (isEditingMockupRef.current) {
      setMockupEditMode(false);
    }

    const userObjects = canvas
      .getObjects()
      .filter((obj) => !isNonUserCanvasObject(obj));
    if (userObjects.length === 0) {
      setErrorMsg('Add at least one text element or logo before confirming.');
      return;
    }

    setErrorMsg(null);
    setIsExporting(true);

    // Save current active page before multi-page export
    const originalActiveId = activePageIdRef.current;
    const currentJson = serializeUserObjectsToJson(canvas);
    const currentThumb = capturePageThumbnail(canvas);
    let workingPages = pagesRef.current.map((p) =>
      p.id === originalActiveId
        ? { ...p, fabricJson: currentJson, thumbnailDataUrl: currentThumb }
        : p
    );
    pagesRef.current = workingPages;
    setPages(workingPages);

    const shouldDualExport = isMockupMode || hasAdminTemplatePng;
    const includeShapeInExport =
      include_template_in_export ??
      (isMockupMode
        ? includeMockupProofRef.current && showShapeGuideRef.current
        : showShapeGuideRef.current);
    const includeMockupInExport =
      include_template_in_export ?? includeMockupProofRef.current;
    const preflightReport = evaluateCanvasDpiAndPreflight(canvas);

    const exportedPages: ExportedPageEntry[] = [];
    const hiddenPlaceholders: Array<{ obj: FabricObject; prevVisible: boolean }> = [];
    const originalCanvasBg = canvas.backgroundColor;

    try {
      canvas.discardActiveObject();
      handleSchemaFieldHover(null);

      for (let i = 0; i < workingPages.length; i++) {
        const pageSlot = workingPages[i];
        const pageTag =
          workingPages.length > 1
            ? `page ${i + 1} of ${workingPages.length} (${pageSlot.label})`
            : '';

        if (workingPages.length > 1) {
          await loadPageOntoCanvas(canvas, pageSlot);
        }

        const pageBg = canvas.backgroundColor;

        // Hide all non-printing studio overlays & unedited placeholder objects (Module 11)
        studioOverlaysRef.current.forEach((overlay) => {
          overlay.set('visible', false);
        });
        canvas.getObjects().forEach((obj) => {
          const tagged = obj as SchemaBoundObject;
          if (tagged.isPlaceholder && !tagged.isEdited) {
            hiddenPlaceholders.push({ obj, prevVisible: obj.visible !== false });
            obj.set('visible', false);
          }
        });

        const ts = Date.now();
        const pageSuffix = workingPages.length > 1 ? `-${pageSlot.id}` : '';

        if (shouldDualExport) {
          // PASS 1: Raw Artwork ONLY (customer text/logos, no bag/diary/template backdrop, no guides)
          const rawProgress = pageTag
            ? `Exporting ${pageTag} — Raw Artwork...`
            : 'Exporting Raw Artwork 3x PNG...';
          setExportProgressText(rawProgress);

          if (shapeOverlay) {
            shapeOverlay.set({ excludeFromExport: true, visible: false });
          }
          if (mockupBackdropRef.current) {
            mockupBackdropRef.current.set({
              excludeFromExport: true,
              visible: false,
            });
          }
          if (
            isMockupMode &&
            (typeof pageBg !== 'string' ||
              pageBg.toLowerCase() === '#ffffff' ||
              pageBg.toLowerCase() === '#fff')
          ) {
            canvas.backgroundColor = '';
          }

          canvas.requestRenderAll();
          canvas.renderAll();

          const rawBlob = await canvas.toBlob({
            format: 'png',
            multiplier: 3,
            quality: 1,
            filter: (obj) => {
              const tagged = obj as SchemaBoundObject;
              if (obj.excludeFromExport || tagged.isStudioOverlay) return false;
              if (tagged.isPlaceholder && !tagged.isEdited) return false;
              if (obj === shapeOverlay || tagged.isShapeOverlay) return false;
              if (tagged.isMockupBackdrop) return false;
              return true;
            },
          });

          if (!rawBlob) {
            throw new Error(
              `Failed to generate Raw Artwork 3x PNG for ${pageSlot.label}.`
            );
          }

          const rawFileName = `${productSlug}${pageSuffix}-raw-artwork-${ts}.png`;
          const rawArtworkUrl = await uploadBlobWithRetry(
            {
              folder: 'studio',
              productSlug,
              fileName: rawFileName,
              blob: rawBlob,
              contentType: 'image/png',
            },
            (retryNum) => {
              setExportProgressText(
                `${rawProgress} (retry ${retryNum}/${MAX_UPLOAD_RETRIES})`
              );
            }
          );

          // PASS 2: Mockup Reference Proof (customer artwork merged with active admin PNG or fallback mockup, no guides)
          const proofProgress = pageTag
            ? `Exporting ${pageTag} — Mockup Proof...`
            : 'Exporting Mockup Reference Proof 3x PNG...';
          setExportProgressText(proofProgress);

          canvas.backgroundColor = pageBg;
          if (hasAdminTemplatePng && shapeOverlay) {
            shapeOverlay.set({ excludeFromExport: false, visible: true });
            canvas.sendObjectToBack(shapeOverlay);
          } else if (mockupBackdropRef.current) {
            mockupBackdropRef.current.set({
              excludeFromExport: false,
              visible: true,
            });
            canvas.sendObjectToBack(mockupBackdropRef.current);
          }

          canvas.requestRenderAll();
          canvas.renderAll();

          const proofBlob = await canvas.toBlob({
            format: 'png',
            multiplier: 3,
            quality: 1,
            filter: (obj) => {
              const tagged = obj as SchemaBoundObject;
              if (obj.excludeFromExport || tagged.isStudioOverlay) return false;
              if (tagged.isPlaceholder && !tagged.isEdited) return false;
              return true;
            },
          });

          if (!proofBlob) {
            throw new Error(
              `Failed to generate Mockup Reference Proof 3x PNG for ${pageSlot.label}.`
            );
          }

          const proofFileName = `${productSlug}${pageSuffix}-reference-proof-${ts}.png`;
          const referenceProofUrl = await uploadBlobWithRetry(
            {
              folder: 'studio',
              productSlug,
              fileName: proofFileName,
              blob: proofBlob,
              contentType: 'image/png',
            },
            (retryNum) => {
              setExportProgressText(
                `${proofProgress} (retry ${retryNum}/${MAX_UPLOAD_RETRIES})`
              );
            }
          );

          exportedPages.push({
            id: pageSlot.id,
            label: pageSlot.label,
            url: rawArtworkUrl,
            fileName: rawFileName,
            rawArtworkUrl,
            rawArtworkFileName: rawFileName,
            referenceProofUrl,
            referenceProofFileName: proofFileName,
          });

          workingPages = workingPages.map((p) =>
            p.id === pageSlot.id ? { ...p, exportedPngUrl: rawArtworkUrl } : p
          );
        } else {
          // Flat Print Categories: Single clean 3x PNG export per side/page
          const progressPrefix = pageTag
            ? `Exporting ${pageTag}...`
            : 'Exporting 3x PNG & Saving...';
          setExportProgressText(progressPrefix);

          if (shapeOverlay) {
            shapeOverlay.set({
              excludeFromExport: !includeShapeInExport,
              visible: includeShapeInExport,
            });
            if (includeShapeInExport) {
              canvas.sendObjectToBack(shapeOverlay);
            }
          }
          if (mockupBackdropRef.current) {
            mockupBackdropRef.current.set({
              excludeFromExport: !includeMockupInExport,
              visible: includeMockupInExport,
            });
          }

          canvas.requestRenderAll();
          canvas.renderAll();

          const blob = await canvas.toBlob({
            format: 'png',
            multiplier: 3,
            quality: 1,
            filter: (obj) => {
              const tagged = obj as SchemaBoundObject;
              if (obj.excludeFromExport || tagged.isStudioOverlay) return false;
              if (tagged.isPlaceholder && !tagged.isEdited) return false;
              if (obj === shapeOverlay && !includeShapeInExport) return false;
              if (tagged.isMockupBackdrop && !includeMockupInExport) return false;
              return true;
            },
          });

          if (!blob) {
            throw new Error(`Failed to generate 3x PNG export for ${pageSlot.label}.`);
          }

          const fileName =
            workingPages.length > 1
              ? `${productSlug}-${pageSlot.id}-${ts}.png`
              : `${productSlug}-studio-${ts}.png`;

          const publicUrl = await uploadBlobWithRetry(
            {
              folder: 'studio',
              productSlug,
              fileName,
              blob,
              contentType: 'image/png',
            },
            (retryNum) => {
              setExportProgressText(
                `${progressPrefix} (retry ${retryNum}/${MAX_UPLOAD_RETRIES})`
              );
            }
          );

          exportedPages.push({
            id: pageSlot.id,
            label: pageSlot.label,
            url: publicUrl,
            fileName,
          });

          workingPages = workingPages.map((p) =>
            p.id === pageSlot.id ? { ...p, exportedPngUrl: publicUrl } : p
          );
        }
      }

      setPages(workingPages);
      pagesRef.current = workingPages;

      const primaryExport = exportedPages[0];
      const primaryRawUrl = primaryExport.rawArtworkUrl ?? primaryExport.url;
      const primaryRawFileName =
        primaryExport.rawArtworkFileName ?? primaryExport.fileName;
      const primaryProofUrl = primaryExport.referenceProofUrl ?? primaryExport.url;
      const primaryProofFileName = primaryExport.referenceProofFileName;
      const primaryJson =
        workingPages[0]?.fabricJson ?? serializeUserObjectsToJson(canvas);
      const cleanCanvasJson: Record<string, unknown> = {
        ...primaryJson,
        pages: workingPages.map((p) => ({
          id: p.id,
          label: p.label,
          shortLabel: p.shortLabel,
          kind: p.kind,
          calendarLeaf: p.calendarLeaf,
          isSpread: p.isSpread,
          fabricJson: p.fabricJson,
          exportedPngUrl: p.exportedPngUrl,
        })),
        exported_pages: exportedPages,
        ...(shouldDualExport
          ? {
              raw_artwork_url: primaryRawUrl,
              raw_artwork_file_name: primaryRawFileName,
              reference_proof_url: primaryProofUrl,
              reference_proof_file_name: primaryProofFileName,
            }
          : {}),
        shape_mask: dieCutShape,
      };

      useCartStore.getState().setLatestStudioExport({
        product_slug: productSlug,
        print_file_url: primaryRawUrl,
        design_file_name: primaryRawFileName,
        canvas_json: cleanCanvasJson,
        updated_at: Date.now(),
      });

      setConfirmedUrl(primaryProofUrl);
      onDesignConfirmed({
        designFileUrl: primaryRawUrl,
        print_file_url: primaryRawUrl,
        ...(shouldDualExport
          ? {
              rawArtworkUrl: primaryRawUrl,
              rawArtworkFileName: primaryRawFileName,
              referenceProofUrl: primaryProofUrl,
              referenceProofFileName: primaryProofFileName,
            }
          : {}),
        designFileName: primaryRawFileName,
        previewThumbnailUrl: primaryProofUrl,
        canvasJson: cleanCanvasJson,
        canvas_json: cleanCanvasJson,
        exportedPages,
        shapeMask: dieCutShape,
        preflight: preflightReport,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to export and upload design. Please retry.'
      );
    } finally {
      canvas.backgroundColor = originalCanvasBg;
      hiddenPlaceholders.forEach(({ obj, prevVisible }) => {
        if (canvas.contains(obj)) obj.set('visible', prevVisible);
      });
      if (workingPages.length > 1) {
        const restorePage =
          workingPages.find((p) => p.id === originalActiveId) ?? workingPages[0];
        if (restorePage) {
          activePageIdRef.current = restorePage.id;
          setActivePageId(restorePage.id);
          await loadPageOntoCanvas(canvas, restorePage);
        }
      }

      studioOverlaysRef.current.forEach((overlay) => {
        overlay.set('visible', showMarginGuidesRef.current);
      });
      if (shapeOverlay) {
        shapeOverlay.set({
          visible: showShapeGuideRef.current,
          excludeFromExport: !(
            include_template_in_export ??
            (isMockupMode
              ? includeMockupProofRef.current && showShapeGuideRef.current
              : showShapeGuideRef.current)
          ),
        });
      }
      if (mockupBackdropRef.current) {
        mockupBackdropRef.current.set({
          visible: true,
          excludeFromExport: !(
            include_template_in_export ?? includeMockupProofRef.current
          ),
        });
      }
      keepBleedGuideOnTop(canvas);
      canvas.renderAll();
      setIsExporting(false);
      setExportProgressText(null);
    }
  }

  const showMinimalDiaryToolbar = isDiary || (isMonoCarton && monoCartonMode === 'mode-a');
  const previewShapeStyle = getShapePreviewStyle(dieCutShape);

  if (externalTriggerExportRef) {
    externalTriggerExportRef.current = handleConfirmDesign;
  }
  if (externalClearRef) {
    externalClearRef.current = handleClearCanvas;
  }

  const outerDimLabel = marginGeometry.trimWidthMm
    ? `${(marginGeometry.trimWidthMm / 10).toFixed(1)}cm × ${(marginGeometry.trimHeightMm / 10).toFixed(1)}cm`
    : variantDimensions || `${canvasWidthPx} × ${canvasHeightPx} px`;

  const filteredFonts = CURATED_GOOGLE_FONTS.filter((f) => {
    const matchesSearch = f.name
      .toLowerCase()
      .includes(fontSearch.trim().toLowerCase());
    if (!matchesSearch) return false;
    if (fontFilter === 'all') return true;
    if (fontFilter === 'project') {
      return projectFonts.some(
        (pf) => pf.toLowerCase() === f.name.toLowerCase()
      );
    }
    return f.category === fontFilter;
  });

  const activeDpiLabel =
    dpiFindings.low.length > 0
      ? { text: `${dpiFindings.low[0].dpi} DPI (Low)`, cls: 'bg-red-50 text-red-700 border-red-200' }
      : dpiFindings.medium.length > 0
      ? { text: `${dpiFindings.medium[0].dpi} DPI (Med)`, cls: 'bg-amber-50 text-amber-800 border-amber-200' }
      : { text: '300+ DPI OK', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };

  const RAIL_ITEMS: {
    id: Exclude<StudioRailTab, null>;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'product', label: 'Product', Icon: Box },
    { id: 'text', label: 'Text', Icon: Type },
    { id: 'fonts', label: 'Fonts', Icon: Sparkles },
    { id: 'uploads', label: 'Uploads', Icon: ImagePlus },
    { id: 'background', label: 'BG', Icon: Palette },
    { id: 'guides', label: 'Guides', Icon: SlidersHorizontal },
  ];

  if (studioShellMode) {
    return (
      <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-[#F4F4F5] lg:flex-row">
        {/* Shared Hidden Upload Input */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleLogoUpload}
          className="hidden"
        />

        {/* Desktop Left Icon Rail (w-20) */}
        <nav
          aria-label="Studio Tools Rail"
          className="relative z-40 hidden w-20 shrink-0 flex-col items-center gap-1 border-r border-zinc-200 bg-white py-2 lg:flex"
        >
          {RAIL_ITEMS.map(({ id, label, Icon }) => {
            const active = leftTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setLeftTab((prev) => (prev === id ? null : id))}
                className={`flex h-14 w-16 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Click-Outside Backdrop (Desktop Overlay & Mobile Bottom Sheet) */}
        {leftTab !== null && (
          <div
            aria-hidden="true"
            onClick={() => setLeftTab(null)}
            className="fixed inset-x-0 bottom-16 top-0 z-30 bg-zinc-900/25 backdrop-blur-[2px] lg:absolute lg:inset-0 lg:left-20 lg:z-20 lg:bg-zinc-900/10 lg:backdrop-blur-[1px]"
          />
        )}

        {/* Floating Overlay Drawer (Desktop absolute next to w-20 rail / Mobile Bottom Sheet) */}
        {leftTab !== null && (
          <aside
            aria-label={`${leftTab} drawer`}
            className="fixed inset-x-0 bottom-16 z-40 flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-zinc-200 bg-white shadow-2xl lg:absolute lg:bottom-3 lg:left-[88px] lg:right-auto lg:top-3 lg:z-30 lg:max-h-none lg:w-72 lg:rounded-2xl lg:border lg:border-zinc-200 lg:bg-white/95 lg:shadow-[8px_0_30px_-8px_rgba(9,13,22,0.16)] lg:backdrop-blur-md"
          >
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-200 px-4">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-800">
                {leftTab === 'background' ? 'Background' : leftTab}
              </span>
              <button
                type="button"
                onClick={() => setLeftTab(null)}
                aria-label="Close panel"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {leftTab === 'product' && productSlot}

              {leftTab === 'text' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={handleAddText}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLeftTab('fonts')}
                    className="inline-flex min-h-[40px] w-full items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                  >
                    <span>Font: {fontFamily}</span>
                    <span className="font-bold text-blue-700">Browse Fonts</span>
                  </button>

                  {schemaFields.length > 0 && (
                    <div className="space-y-2 border-t border-zinc-100 pt-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        Template Text Fields
                      </div>
                      {schemaFields.map((field) => (
                        <label
                          key={field.key}
                          onMouseEnter={() => handleSchemaFieldHover(field.key)}
                          onMouseLeave={() => handleSchemaFieldHover(null)}
                          className="block space-y-1 text-xs"
                        >
                          <span className="font-semibold text-zinc-700">
                            {field.label}
                          </span>
                          <input
                            type="text"
                            value={schemaValues[field.key] ?? ''}
                            onFocus={() => handleSchemaFieldHover(field.key)}
                            onBlur={() => handleSchemaFieldHover(null)}
                            onChange={(e) =>
                              handleSchemaFieldChange(field.key, e.target.value)
                            }
                            placeholder={field.defaultValue}
                            className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 focus-visible:border-blue-600 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          />
                        </label>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2 border-t border-zinc-100 pt-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Canvas Text Layers ({textLayers.length})
                    </div>
                    {textLayers.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        No text layers yet. Click &ldquo;Add text&rdquo; to start.
                      </p>
                    ) : (
                      textLayers.map((layer) => (
                        <div
                          key={layer.idx}
                          className="group flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-1.5 focus-within:border-blue-600 focus-within:bg-white"
                        >
                          <input
                            type="text"
                            value={layer.text}
                            onFocus={() => handleSelectTextLayer(layer.idx)}
                            onChange={(e) =>
                              handleUpdateTextLayer(layer.idx, e.target.value)
                            }
                            aria-label={`Text layer ${layer.idx + 1}`}
                            className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-xs font-medium text-zinc-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteTextLayer(layer.idx)}
                            aria-label={`Delete text layer ${layer.idx + 1}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {leftTab === 'fonts' && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={fontSearch}
                      onChange={(e) => setFontSearch(e.target.value)}
                      placeholder="Search fonts..."
                      aria-label="Search fonts"
                      className="min-h-[40px] w-full rounded-xl border border-zinc-300 bg-zinc-50 pl-8 pr-3 text-xs text-zinc-900 focus-visible:border-blue-600 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'project', label: 'In this project' },
                        { id: 'Traditional', label: 'Traditional' },
                        { id: 'Modern', label: 'Modern' },
                        { id: 'Script', label: 'Script' },
                      ] as const
                    ).map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        aria-pressed={fontFilter === pill.id}
                        onClick={() => setFontFilter(pill.id)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                          fontFilter === pill.id
                            ? 'border-blue-700 bg-blue-50 text-blue-700'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    {filteredFonts.length === 0 ? (
                      <p className="py-4 text-center text-xs text-zinc-500">
                        No matching fonts found.
                      </p>
                    ) : (
                      filteredFonts.map((f) => {
                        const isActiveFont =
                          fontFamily.toLowerCase() === f.name.toLowerCase();
                        return (
                          <button
                            key={f.name}
                            type="button"
                            aria-pressed={isActiveFont}
                            onClick={() => handleFontFamilyChange(f.name)}
                            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                              isActiveFont
                                ? 'border-blue-700 bg-blue-50 text-blue-800 ring-1 ring-blue-700'
                                : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50'
                            }`}
                          >
                            <span
                              className="text-sm font-medium"
                              style={{ fontFamily: `"${f.name}", sans-serif` }}
                            >
                              {f.name}
                            </span>
                            <span className="text-[10px] font-semibold text-zinc-400">
                              {f.category}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {leftTab === 'uploads' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    disabled={isUploadingLogo}
                    onClick={() => {
                      if (isEditingMockupRef.current) {
                        setMockupEditMode(false);
                      }
                      imageInputRef.current?.click();
                    }}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60"
                  >
                    {isUploadingLogo ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Uploading Image...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="h-4 w-4" />
                        <span>Upload Image / Logo</span>
                      </>
                    )}
                  </button>
                  <p className="text-[11px] leading-relaxed text-zinc-500">
                    Supports PNG, JPG, and WebP. Transparent PNGs recommended for
                    logos &amp; die-cut stickers.
                  </p>

                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
                    <div className="mb-1.5 font-bold text-zinc-800">
                      Print Resolution Status
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${activeDpiLabel.cls}`}
                    >
                      {activeDpiLabel.text}
                    </span>
                    {dpiFindings.low.map((item, idx) => (
                      <p key={`ld-${idx}`} className="mt-2 text-[11px] font-medium text-red-700">
                        Low DPI ({item.dpi}): {item.label}
                      </p>
                    ))}
                  </div>

                  {showCutlineTab && (
                    <button
                      type="button"
                      disabled={!hasUploadedPngForCutline}
                      onClick={() => {
                        const nextOpen = !cutlineTabOpen;
                        setCutlineTabOpen(nextOpen);
                        if (nextOpen) {
                          setDieCutShape('custom');
                          applyCutlinePreview();
                        }
                      }}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3 py-2 text-xs font-bold text-pink-700 disabled:opacity-45"
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      <span>Toggle Cutline Tracer</span>
                    </button>
                  )}
                </div>
              )}

              {leftTab === 'background' && (
                <div className="space-y-4">
                  {!showMinimalDiaryToolbar && (
                    <div>
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        Canvas Background
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {STUDIO_BG_SWATCHES.map((sw) => {
                          const active =
                            bgColor.toUpperCase() === sw.hex.toUpperCase();
                          return (
                            <button
                              key={sw.hex}
                              type="button"
                              title={sw.name}
                              aria-label={`Background ${sw.name}`}
                              aria-pressed={active}
                              onClick={() => handleBackgroundChange(sw.hex)}
                              className={`h-10 rounded-lg border transition ${
                                active
                                  ? 'ring-2 ring-blue-700 ring-offset-1'
                                  : 'border-zinc-300 hover:scale-105'
                              }`}
                              style={{ backgroundColor: sw.hex }}
                            />
                          );
                        })}
                      </div>
                      <label className="mt-3 flex min-h-[44px] items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-700">
                        <span>Custom Color</span>
                        <input
                          type="color"
                          value={bgColor}
                          onChange={(e) => handleBackgroundChange(e.target.value)}
                          className="h-7 w-10 cursor-pointer border-0 bg-transparent p-0"
                          aria-label="Custom Background Color"
                        />
                      </label>
                    </div>
                  )}

                  {isDiary && (
                    <div className="space-y-2 border-t border-zinc-100 pt-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        Diary Cover Color
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {DIARY_MATERIAL_SWATCHES.map((swatch) => (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => setDiaryColor(swatch.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                              diaryColor === swatch.id
                                ? 'border-blue-700 bg-blue-50 text-blue-800'
                                : 'border-zinc-200 bg-white text-zinc-700'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-zinc-300"
                              style={{ backgroundColor: swatch.baseHex }}
                            />
                            <span>{swatch.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {leftTab === 'guides' && (
                <div className="space-y-3">
                  {!isMockupMode && (
                    <button
                      type="button"
                      aria-pressed={showMarginGuides}
                      onClick={handleToggleMarginGuides}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        showMarginGuides
                          ? 'border-blue-700 bg-blue-50 text-blue-800'
                          : 'border-zinc-200 bg-white text-zinc-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Ruler className="h-4 w-4" />
                        Safety Area &amp; Bleed
                      </span>
                      <span>{showMarginGuides ? 'ON' : 'OFF'}</span>
                    </button>
                  )}

                  {hasAdminTemplatePng && (
                    <button
                      type="button"
                      aria-pressed={showShapeGuide}
                      onClick={handleToggleShapeGuide}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        showShapeGuide
                          ? 'border-blue-700 bg-blue-50 text-blue-800'
                          : 'border-zinc-200 bg-white text-zinc-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {showShapeGuide ? (
                          <Eye className="h-4 w-4" />
                        ) : (
                          <EyeOff className="h-4 w-4" />
                        )}
                        Shape Guide
                      </span>
                      <span>{showShapeGuide ? 'ON' : 'OFF'}</span>
                    </button>
                  )}

                  {((hasAdminTemplatePng && shapeLoaded && showShapeGuide) ||
                    (!hasAdminTemplatePng && isMockupMode)) && (
                    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                      <button
                        type="button"
                        aria-pressed={isEditingMockup}
                        onClick={() => setMockupEditMode(!isEditingMockup)}
                        className={`flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border text-xs font-bold transition ${
                          isEditingMockup
                            ? 'border-blue-700 bg-blue-700 text-white'
                            : 'border-blue-200 bg-white text-blue-700 hover:bg-blue-50'
                        }`}
                      >
                        <Move className="h-3.5 w-3.5" />
                        <span>Adjust Mockup</span>
                      </button>

                      <div>
                        <div className="flex items-center justify-between text-xs font-semibold text-zinc-700">
                          <span>Mockup Size</span>
                          <span className="tabular-nums font-bold">{mockupScalePct}%</span>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={300}
                          step={5}
                          value={mockupScalePct}
                          onChange={(e) =>
                            handleMockupScaleChange(parseInt(e.target.value, 10))
                          }
                          className="mt-2 w-full accent-blue-700"
                        />
                        <button
                          type="button"
                          onClick={() => handleMockupScaleChange(100, true)}
                          className="mt-2 w-full rounded-lg border border-zinc-200 bg-white py-1.5 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100"
                        >
                          Reset Mockup (100%)
                        </button>
                      </div>
                    </div>
                  )}

                  {isCarryBag && (
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs font-semibold text-zinc-800">
                      <input
                        type="checkbox"
                        checked={carryBagBackEnabled}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setCarryBagBackEnabled(next);
                          onCarryBagBackChange?.(next);
                        }}
                        className="h-4 w-4 rounded border-zinc-300 text-blue-700"
                      />
                      <span>Back Side Print (+&#8377;50 / 10 bags)</span>
                    </label>
                  )}

                  {isBrochure && (
                    <div className="space-y-2 border-t border-zinc-100 pt-3 text-xs">
                      <div className="font-bold text-zinc-700">Brochure Fold</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(['bi-fold', 'tri-fold', 'z-fold'] as BrochureFoldType[]).map(
                          (foldOpt) => (
                            <button
                              key={foldOpt}
                              type="button"
                              onClick={() => onBrochureFoldChange?.(foldOpt)}
                              className={`rounded-md border px-2.5 py-1 font-semibold capitalize ${
                                brochureFold === foldOpt
                                  ? 'border-red-500 bg-red-50 text-red-700'
                                  : 'border-zinc-200 bg-white text-zinc-600'
                              }`}
                            >
                              {foldOpt}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {isCatalogue && (
                    <div className="space-y-1.5 border-t border-zinc-100 pt-3 text-xs">
                      <label className="font-bold text-zinc-700">Catalogue Pages</label>
                      <select
                        value={cataloguePageCount}
                        onChange={(e) =>
                          handleCataloguePageCountChange(
                            parseInt(e.target.value, 10)
                          )
                        }
                        className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 font-semibold text-zinc-800"
                      >
                        {[8, 12, 16, 20, 24].map((cnt) => (
                          <option key={cnt} value={cnt}>
                            {cnt} Pages ({1 + Math.ceil((cnt - 2) / 2) + 1} Views)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Center Full-Height Canvas Desk */}
        <div
          ref={wrapperRef}
          className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#F4F4F5]"
        >
          {/* Top-right status pills: Safety Area & Bleed */}
          <div className="pointer-events-none absolute right-3 top-3 z-30 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-zinc-700 shadow-sm backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Safety Area
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-zinc-700 shadow-sm backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              Bleed
            </span>
          </div>

          {/* Desktop Top Contextual Formatting Toolbar (ONLY when object selected) */}
          {hasSelection && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-30 hidden justify-center px-4 lg:flex">
              <div
                role="toolbar"
                aria-label="Object formatting toolbar"
                className="pointer-events-auto inline-flex flex-wrap items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-sm"
              >
                {selectedIsText ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setLeftTab('fonts')}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-800 hover:bg-zinc-100"
                    >
                      {fontFamily}
                    </button>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => handleFontSizeChange(fontSize - 2)}
                        aria-label="Decrease font size"
                        className="rounded p-1 text-zinc-700 hover:bg-zinc-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[1.75rem] text-center text-xs font-bold tabular-nums text-zinc-900">
                        {fontSize}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleFontSizeChange(fontSize + 2)}
                        aria-label="Increase font size"
                        className="rounded p-1 text-zinc-700 hover:bg-zinc-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <label
                      title="Text Color"
                      className="inline-flex cursor-pointer items-center rounded-full border border-zinc-300 p-0.5"
                    >
                      <span
                        className="h-5 w-5 rounded-full"
                        style={{ backgroundColor: fillColor }}
                      />
                      <input
                        type="color"
                        value={fillColor}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="sr-only"
                        aria-label="Object Color"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleToggleBold}
                      aria-pressed={isBold}
                      aria-label="Bold"
                      className={`rounded-lg p-1.5 ${
                        isBold ? 'bg-blue-700 text-white' : 'text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <span className="h-4 w-px bg-zinc-200" />
                    <button
                      type="button"
                      onClick={() => handleTextAlignChange('left')}
                      aria-pressed={textAlign === 'left'}
                      aria-label="Align Left"
                      className={`rounded-lg p-1.5 ${
                        textAlign === 'left' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      <AlignLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTextAlignChange('center')}
                      aria-pressed={textAlign === 'center'}
                      aria-label="Align Center"
                      className={`rounded-lg p-1.5 ${
                        textAlign === 'center' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      <AlignCenter className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTextAlignChange('right')}
                      aria-pressed={textAlign === 'right'}
                      aria-label="Align Right"
                      className={`rounded-lg p-1.5 ${
                        textAlign === 'right' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      <AlignRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${activeDpiLabel.cls}`}
                  >
                    {activeDpiLabel.text}
                  </span>
                )}
                <span className="h-4 w-px bg-zinc-200" />
                <button
                  type="button"
                  onClick={handleBringForward}
                  aria-label="Bring Forward"
                  title="Bring Forward"
                  className="rounded-lg p-1.5 text-zinc-700 hover:bg-zinc-100"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleSendBackward}
                  aria-label="Send Backward"
                  title="Send Backward"
                  className="rounded-lg p-1.5 text-zinc-700 hover:bg-zinc-100"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  aria-label="Delete Selected"
                  title="Delete"
                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Scrollable CSS Zoom Viewport */}
          <div className="relative flex min-h-0 w-full flex-1 flex-col">
            <div
              ref={scrollViewportRef}
              data-testid="canvas-scroll-viewport"
              className="flex min-h-[340px] w-full max-w-full flex-1 overflow-auto overscroll-auto px-3 pb-16 pt-14 lg:min-h-0 lg:px-6"
            >
              <div
                ref={spacerRef}
                data-testid="canvas-zoom-spacer"
                style={
                  baseDisplaySize
                    ? {
                        margin: 'auto',
                        flex: 'none',
                        position: 'relative',
                        width: `${Math.round(baseDisplaySize.width * zoom)}px`,
                        height: `${Math.round(baseDisplaySize.height * zoom)}px`,
                      }
                    : {
                        margin: 'auto',
                        flex: 'none',
                        position: 'relative',
                      }
                }
              >
                <div
                  ref={stageRef}
                  data-testid="canvas-zoom-stage"
                  className="overflow-hidden rounded-lg bg-white shadow-md ring-1 ring-zinc-300"
                  style={
                    baseDisplaySize
                      ? {
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: `${baseDisplaySize.width}px`,
                          height: `${baseDisplaySize.height}px`,
                          transformOrigin: 'top left',
                          transform: `scale(${zoom})`,
                        }
                      : {
                          position: 'relative',
                        }
                  }
                >
                  <canvas ref={canvasElRef} />
                </div>

                {showShield && (
                  <div
                    data-testid="canvas-interaction-shield"
                    {...panShieldProps}
                    className={`absolute inset-0 z-30 touch-none select-none ${
                      isPinching
                        ? 'cursor-default'
                        : isPanningDrag
                        ? 'cursor-grabbing'
                        : isPanMode
                        ? 'cursor-grab'
                        : ''
                    }`}
                  />
                )}
              </div>
            </div>

            {/* Inline Floating Object Action Pill (Lock / Unlock | Duplicate | Delete) */}
            {hasSelection && (
              <div
                role="group"
                aria-label="Object quick actions"
                className="absolute bottom-14 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-zinc-200 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-sm lg:bottom-4"
              >
                <button
                  type="button"
                  onClick={handleToggleLock}
                  aria-pressed={isLocked}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    isLocked
                      ? 'bg-amber-100 text-amber-800'
                      : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  {isLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                  <span>{isLocked ? 'Unlock' : 'Lock'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDuplicateSelected()}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Duplicate</span>
                </button>
                <span className="h-4 w-px bg-zinc-200" />
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            )}

            {/* Outer Physical Dimension Callout */}
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 hidden rounded-full border border-zinc-200 bg-white/90 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-zinc-600 shadow-sm sm:inline-flex">
              {outerDimLabel}
            </div>

            {/* Always-Visible Pinned Zoom Pill (Preserved 2134660) */}
            <div
              role="group"
              aria-label="Zoom Navigation Controls"
              className="absolute bottom-3 right-3 z-40 inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-zinc-300 bg-white/95 px-2 py-1 shadow-md backdrop-blur-sm"
            >
              <button
                type="button"
                onClick={() => setPanToolActive(false)}
                aria-pressed={!panToolActive}
                title="Select mode: click and edit canvas objects"
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition ${
                  !panToolActive
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : 'text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <MousePointer2 className="h-3.5 w-3.5" />
                <span>Select</span>
              </button>
              <button
                type="button"
                onClick={() => setPanToolActive(true)}
                aria-pressed={panToolActive}
                title="Pan mode: drag to scroll across zoomed canvas"
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition ${
                  panToolActive
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span>Pan</span>
              </button>
              <span className="h-4 w-px bg-zinc-200" />
              <button
                type="button"
                onClick={resetZoom}
                title="Reset zoom to 100%"
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums transition hover:bg-zinc-100 ${
                  isZoomed ? 'text-zinc-800' : 'text-zinc-500'
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>{Math.round(zoom * 100)}% &middot; Reset</span>
              </button>
            </div>
          </div>

          {/* Floating Mobile Page/Side Switcher Pill (when pages.length > 1) */}
          {pages.length > 1 && (
            <div className="pointer-events-none fixed inset-x-0 bottom-[122px] z-20 flex justify-center px-3 lg:hidden">
              <button
                type="button"
                onClick={() => setMobilePagesOpen(true)}
                aria-label="Switch page or side"
                className="pointer-events-auto inline-flex min-h-[40px] items-center gap-2 rounded-full border border-zinc-200 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-zinc-900 shadow-lg backdrop-blur-sm"
              >
                <span className="max-w-[140px] truncate">
                  {activePage?.label ?? 'Side 1'}
                </span>
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-700 px-1.5 text-[11px] font-bold tabular-nums text-white">
                  {pages.length}
                </span>
              </button>
            </div>
          )}

          {/* Mobile Page Switcher Bottom Sheet */}
          {pages.length > 1 && mobilePagesOpen && (
            <div
              className="fixed inset-0 z-50 flex items-end bg-zinc-900/35 backdrop-blur-[2px] lg:hidden"
              onClick={() => setMobilePagesOpen(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Select page or side"
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-t-2xl border-t border-zinc-200 bg-white p-4 shadow-2xl"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                    Pages &amp; Sides ({pages.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobilePagesOpen(false)}
                    aria-label="Close page switcher"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-2">
                  {pages.map((slot, idx) => {
                    const isActive = slot.id === activePageId;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          void handleSelectPage(slot.id);
                          setMobilePagesOpen(false);
                        }}
                        className={`flex w-24 shrink-0 flex-col gap-1.5 rounded-xl border p-2 text-center transition ${
                          isActive
                            ? 'border-blue-700 bg-blue-50/70 ring-2 ring-blue-700'
                            : 'border-zinc-200 bg-zinc-50'
                        }`}
                      >
                        <div className="flex h-14 w-full items-center justify-center overflow-hidden rounded border border-zinc-200 bg-white">
                          {slot.thumbnailDataUrl ? (
                            <img
                              src={slot.thumbnailDataUrl}
                              alt={slot.label}
                              className="h-full w-full object-contain"
                              style={previewShapeStyle}
                            />
                          ) : (
                            <span className="text-xs font-semibold text-zinc-400">
                              {idx + 1}
                            </span>
                          )}
                        </div>
                        <span className="truncate text-[11px] font-bold text-zinc-800">
                          {slot.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Mobile Contextual Strip Above Bottom Dock */}
          {hasSelection && (
            <div className="flex items-center gap-2 overflow-x-auto border-t border-zinc-200 bg-white px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden">
              {QUICK_COLOR_SWATCHES.slice(0, 5).map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => handleColorChange(sw.hex)}
                  aria-label={`Color ${sw.name}`}
                  className="h-7 w-7 shrink-0 rounded-full border border-zinc-300"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
              {selectedIsText && (
                <>
                  <button
                    type="button"
                    onClick={() => handleFontSizeChange(fontSize - 2)}
                    className="min-h-[36px] shrink-0 rounded-lg border border-zinc-200 px-2.5 text-xs font-bold text-zinc-700"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFontSizeChange(fontSize + 2)}
                    className="min-h-[36px] shrink-0 rounded-lg border border-zinc-200 px-2.5 text-xs font-bold text-zinc-700"
                  >
                    A+
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleToggleLock}
                className="min-h-[36px] shrink-0 rounded-lg border border-zinc-200 px-2.5 text-xs font-bold text-zinc-700"
              >
                {isLocked ? 'Unlock' : 'Lock'}
              </button>
              <button
                type="button"
                onClick={() => void handleDuplicateSelected()}
                className="min-h-[36px] shrink-0 rounded-lg border border-zinc-200 px-2.5 text-xs font-bold text-zinc-700"
              >
                Duplicate
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="min-h-[36px] shrink-0 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-bold text-red-700"
              >
                Delete
              </button>
            </div>
          )}

          {/* Sleek Dark Mobile Bottom Dock (h-16 bg-[#090D16] text-white, 5 clean tabs) */}
          <nav
            aria-label="Mobile Studio Dock"
            className="relative z-40 flex h-16 shrink-0 items-center justify-between gap-1 border-t border-white/10 bg-[#090D16] px-2 text-white lg:hidden"
          >
            {(
              [
                { id: 'product', label: 'Product', Icon: Box },
                { id: 'text', label: 'Text', Icon: Type },
                { id: 'uploads', label: 'Uploads', Icon: ImagePlus },
                { id: 'background', label: 'BG', Icon: Palette },
                { id: 'guides', label: 'Guides', Icon: SlidersHorizontal },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = leftTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLeftTab((prev) => (prev === id ? null : id))}
                  className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'text-slate-300 active:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {errorMsg && (
            <div
              role="alert"
              className="absolute inset-x-4 top-14 z-40 mx-auto max-w-lg rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 shadow-lg"
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* Right Vertical Page Thumbnail Strip (w-24, Desktop when pages.length > 1) */}
        {pages.length > 1 && (
          <aside
            aria-label="Pages and Sides Switcher"
            className="hidden w-24 shrink-0 flex-col border-l border-zinc-200 bg-white lg:flex"
          >
            <div className="border-b border-zinc-100 px-2 py-2.5 text-center text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              {pages.length} Pages
            </div>
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2">
              {pages.map((slot, idx) => {
                const isActive = slot.id === activePageId;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => void handleSelectPage(slot.id)}
                    className={`flex flex-col gap-1 rounded-lg border p-1.5 text-center transition ${
                      isActive
                        ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                        : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex h-12 w-full items-center justify-center overflow-hidden rounded border border-zinc-200 bg-white">
                      {slot.thumbnailDataUrl ? (
                        <img
                          src={slot.thumbnailDataUrl}
                          alt={slot.label}
                          className="h-full w-full object-contain"
                          style={previewShapeStyle}
                        />
                      ) : (
                        <span className="text-[10px] font-semibold text-zinc-400">
                          {idx + 1}
                        </span>
                      )}
                    </div>
                    <span className="truncate text-[10px] font-bold text-zinc-700">
                      {slot.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-full space-y-4 overflow-x-hidden">
      {/* Toolbar */}
      <div className="flex w-full max-w-full flex-wrap items-center gap-2 overflow-x-hidden rounded-xl border border-slate-200 bg-slate-50 p-2.5 sm:p-3">
        <button
          type="button"
          onClick={handleAddText}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          <Type className="h-3.5 w-3.5" />
          <span>{showMinimalDiaryToolbar ? 'Text' : 'Add Text'}</span>
        </button>

        <button
          type="button"
          disabled={isUploadingLogo}
          onClick={() => {
            if (isEditingMockupRef.current) {
              setMockupEditMode(false);
            }
            imageInputRef.current?.click();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60"
        >
          {isUploadingLogo ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>Uploading Pic...</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
              <span>{showMinimalDiaryToolbar ? 'Uploads' : 'Upload Logo / Pic'}</span>
            </>
          )}
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleLogoUpload}
          className="hidden"
        />

        {showMinimalDiaryToolbar && (
          <button
            type="button"
            onClick={() => setDiaryGraphicsOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              diaryGraphicsOpen
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            <Shapes className="h-3.5 w-3.5 text-blue-600" />
            <span>Graphics</span>
          </button>
        )}

        {/* Quick-Tap Color Swatches + Native Picker */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
          <Palette className="h-3.5 w-3.5 text-slate-500" />
          {QUICK_COLOR_SWATCHES.map((swatch) => {
            const isActiveSwatch =
              fillColor.toUpperCase() === swatch.hex.toUpperCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                onClick={() => handleColorChange(swatch.hex)}
                title={swatch.name}
                aria-label={`Color ${swatch.name}`}
                className={`h-5 w-5 rounded-full border transition ${
                  isActiveSwatch
                    ? 'scale-110 ring-2 ring-blue-600 ring-offset-1'
                    : 'border-slate-300 hover:scale-105'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}
          <input
            type="color"
            value={fillColor}
            onChange={(e) => handleColorChange(e.target.value)}
            className="ml-0.5 h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
            aria-label="Custom Object Color"
          />
        </div>

        {/* Font Size Control */}
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700">
          <span className="text-[11px] font-semibold text-slate-500">Size</span>
          <button
            type="button"
            onClick={() => handleFontSizeChange(fontSize - 2)}
            disabled={!selectedIsText}
            className="rounded p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Decrease font size"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            type="number"
            min={10}
            max={240}
            value={fontSize}
            disabled={!selectedIsText}
            onChange={(e) => handleFontSizeChange(parseInt(e.target.value, 10))}
            className="w-12 rounded border border-slate-200 px-1 py-0.5 text-center text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:opacity-50"
            aria-label="Toolbar Font Size"
          />
          <button
            type="button"
            onClick={() => handleFontSizeChange(fontSize + 2)}
            disabled={!selectedIsText}
            className="rounded p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Increase font size"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>

        {/* Hide Background control in minimal Diary / Mode A Mockup toolbar */}
        {!showMinimalDiaryToolbar && (
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
            <span>Canvas BG</span>
            <input
              type="color"
              value={bgColor}
              onChange={(e) => handleBackgroundChange(e.target.value)}
              className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
              aria-label="Canvas Background Color"
            />
          </label>
        )}

        <button
          type="button"
          onClick={handleBringForward}
          disabled={!hasSelection}
          title="Bring Forward"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Forward</span>
        </button>

        <button
          type="button"
          onClick={handleSendBackward}
          disabled={!hasSelection}
          title="Send Backward"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Back</span>
        </button>

        <button
          type="button"
          onClick={handleDeleteSelected}
          disabled={!hasSelection}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete</span>
        </button>

        {!isMockupMode && (
          <button
            type="button"
            onClick={handleToggleMarginGuides}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              showMarginGuides
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Ruler className="h-3.5 w-3.5" />
            <span>{showMarginGuides ? 'Hide Bleed & Safe' : 'Show Bleed & Safe'}</span>
          </button>
        )}

        {isMockupMode && typeof include_template_in_export !== 'boolean' && (
          <button
            type="button"
            onClick={handleToggleIncludeMockupProof}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              includeMockupProof
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {includeMockupProof ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span>
              {includeMockupProof ? 'Export: Mockup Proof' : 'Export: Artwork Only'}
            </span>
          </button>
        )}

        {showCutlineTab && (
          <button
            type="button"
            disabled={!hasUploadedPngForCutline}
            onClick={() => {
              const nextOpen = !cutlineTabOpen;
              setCutlineTabOpen(nextOpen);
              if (nextOpen) {
                setDieCutShape('custom');
                applyCutlinePreview();
              }
            }}
            title={
              hasUploadedPngForCutline
                ? 'Trace PNG alpha-channel die-cut contour'
                : 'Upload a transparent PNG first to enable Cutline tracer'
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              cutlineTabOpen
                ? 'border-pink-600 bg-pink-50 text-pink-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45'
            }`}
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>Cutline</span>
          </button>
        )}

        {hasAdminTemplatePng && (
          <button
            type="button"
            onClick={handleToggleShapeGuide}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              showShapeGuide
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {showShapeGuide ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span>{showShapeGuide ? 'Hide Shape Guide' : 'Show Shape Guide'}</span>
          </button>
        )}

        {((hasAdminTemplatePng && shapeLoaded && showShapeGuide) ||
          (!hasAdminTemplatePng && isMockupMode)) && (
          <>
            <div className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-1 text-xs font-medium text-slate-700">
              <span className="text-[11px] font-semibold text-slate-500">
                Mockup Size
              </span>
              <button
                type="button"
                onClick={() => handleMockupScaleChange(mockupScalePct - 10)}
                disabled={mockupScalePct <= 50}
                className="rounded p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Decrease mockup size"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="min-w-[2.5rem] text-center text-xs font-bold tabular-nums text-slate-900">
                {mockupScalePct}%
              </span>
              <button
                type="button"
                onClick={() => handleMockupScaleChange(mockupScalePct + 10)}
                disabled={mockupScalePct >= 300}
                className="rounded p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Increase mockup size"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => handleMockupScaleChange(100, true)}
                className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                Reset
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMockupEditMode(!isEditingMockup)}
              aria-pressed={isEditingMockup}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                isEditingMockup
                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                  : 'border-blue-200 bg-white text-blue-700 hover:bg-blue-50'
              }`}
            >
              <Move className="h-3.5 w-3.5" />
              <span>Adjust Mockup</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={handleClearCanvas}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:ml-auto"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Module 7: Diary Graphics Quick Picker */}
      {showMinimalDiaryToolbar && diaryGraphicsOpen && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs">
          <span className="font-bold text-slate-700">Graphics:</span>
          <button
            type="button"
            onClick={() => handleAddQuickGraphic('circle')}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
          >
            + Circle Badge
          </button>
          <button
            type="button"
            onClick={() => handleAddQuickGraphic('rect')}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
          >
            + Crest Box
          </button>
          <button
            type="button"
            onClick={() => handleAddQuickGraphic('star')}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
          >
            + Star Emblem
          </button>
        </div>
      )}

      {/* Module 7: Diary Material Color Swatch Tab */}
      {isDiary && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold uppercase tracking-wider text-slate-600">
              Material Color:
            </span>
            {DIARY_MATERIAL_SWATCHES.map((swatch) => {
              const active = diaryColor === swatch.id;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => setDiaryColor(swatch.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition ${
                    active
                      ? 'border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/50 shadow-sm"
                    style={{ backgroundColor: swatch.baseHex }}
                  />
                  <span>{swatch.label}</span>
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Imprint clamped inside 40&times;80 mm light-blue zone
          </span>
        </div>
      )}

      {/* Module 7: Carry Bag Back Print Add-On & Lock Notice */}
      {isCarryBag && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={carryBagBackEnabled}
              onChange={(e) => {
                const next = e.target.checked;
                setCarryBagBackEnabled(next);
                onCarryBagBackChange?.(next);
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>Add Optional Back Side Print (+&#8377;50 / 10 bags)</span>
          </label>
          <span className="text-[11px] font-medium text-slate-600">
            Uniform corner scaling locked &middot; Clamped to chest print box
          </span>
        </div>
      )}

      {/* Module 7: Mono Carton Mode A vs Mode B Switcher */}
      {isMonoCarton && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold uppercase tracking-wider text-slate-600">
              Mono Carton Mode:
            </span>
            <button
              type="button"
              onClick={() => setMonoCartonMode('mode-a')}
              className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
                monoCartonMode === 'mode-a'
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Mode A: Box Surface Imprint
            </button>
            <button
              type="button"
              onClick={() => setMonoCartonMode('mode-b')}
              className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
                monoCartonMode === 'mode-b'
                  ? 'border-red-600 bg-red-50 text-red-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Mode B: 6-Panel Unfolded Die-Line
            </button>
          </div>
          {monoCartonMode === 'mode-b' && onSwitchToUploadTab && (
            <button
              type="button"
              onClick={onSwitchToUploadTab}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
            >
              <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
              <span>Upload .PDF / .CDR Die-Line</span>
            </button>
          )}
        </div>
      )}

      {/* Module 5: Die-Cut Shape Clip-Mask Selector */}
      {showShapeSelector && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-700">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            <span>Die-Cut Shape:</span>
          </div>
          {DIE_CUT_SHAPES.map((shapeOpt) => {
            const active = dieCutShape === shapeOpt.id;
            return (
              <button
                key={shapeOpt.id}
                type="button"
                onClick={() => {
                  setDieCutShape(shapeOpt.id);
                  if (shapeOpt.id === 'custom' && hasUploadedPngForCutline) {
                    setCutlineTabOpen(true);
                    applyCutlinePreview();
                  } else {
                    setCutlineTabOpen(false);
                  }
                }}
                className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {shapeOpt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Module 5: Cutline Alpha-Channel Contour Tracer Panel */}
      {showCutlineTab && cutlineTabOpen && hasUploadedPngForCutline && (
        <div className="space-y-3 rounded-xl border border-pink-200 bg-pink-50/50 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-pink-900">
              <Scissors className="h-4 w-4 text-pink-600" />
              <span>Alpha-Channel Cutline Tracer</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCutlineColor('#EC4899');
                  applyCutlinePreview(cutlineThreshold, cutlineBorderMm, '#EC4899');
                }}
                className={`rounded-md border px-2.5 py-1 font-bold ${
                  cutlineColor === '#EC4899'
                    ? 'border-pink-600 bg-pink-600 text-white'
                    : 'border-slate-200 bg-white text-pink-700'
                }`}
              >
                Magenta Cutline
              </button>
              <button
                type="button"
                onClick={() => {
                  setCutlineColor('#06B6D4');
                  applyCutlinePreview(cutlineThreshold, cutlineBorderMm, '#06B6D4');
                }}
                className={`rounded-md border px-2.5 py-1 font-bold ${
                  cutlineColor === '#06B6D4'
                    ? 'border-cyan-600 bg-cyan-600 text-white'
                    : 'border-slate-200 bg-white text-cyan-700'
                }`}
              >
                Cyan Cutline
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block rounded-lg border border-pink-100 bg-white px-3 py-2">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Alpha Threshold</span>
                <span className="tabular-nums text-pink-700">{cutlineThreshold}</span>
              </div>
              <input
                type="range"
                min={10}
                max={240}
                step={5}
                value={cutlineThreshold}
                onChange={(e) => {
                  const next = parseInt(e.target.value, 10);
                  setCutlineThreshold(next);
                  applyCutlinePreview(next, cutlineBorderMm, cutlineColor);
                }}
                className="mt-1.5 w-full accent-pink-600"
              />
            </label>
            <label className="block rounded-lg border border-pink-100 bg-white px-3 py-2">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>White Border Offset</span>
                <span className="tabular-nums text-pink-700">{cutlineBorderMm} mm</span>
              </div>
              <input
                type="range"
                min={0}
                max={6}
                step={0.5}
                value={cutlineBorderMm}
                onChange={(e) => {
                  const next = parseFloat(e.target.value);
                  setCutlineBorderMm(next);
                  applyCutlinePreview(cutlineThreshold, next, cutlineColor);
                }}
                className="mt-1.5 w-full accent-pink-600"
              />
            </label>
          </div>
        </div>
      )}

      {/* Module 4 & 6 & 8: Category Controls (Brochure Fold, Catalogue Page Count) */}
      {(isBrochure || isCatalogue) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
          {isBrochure && (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-red-500" />
                <span className="font-bold text-slate-700">Brochure Fold:</span>
                {(['bi-fold', 'tri-fold', 'z-fold'] as BrochureFoldType[]).map(
                  (foldOpt) => (
                    <button
                      key={foldOpt}
                      type="button"
                      onClick={() => onBrochureFoldChange?.(foldOpt)}
                      className={`rounded-md border px-2.5 py-1 font-semibold capitalize transition ${
                        brochureFold === foldOpt
                          ? 'border-red-500 bg-red-50 text-red-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {foldOpt}
                    </button>
                  )
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700">Spread:</span>
                {(['outside', 'inside'] as BrochureSide[]).map((sideOpt) => (
                  <button
                    key={sideOpt}
                    type="button"
                    onClick={() => void handleSelectPage(sideOpt)}
                    className={`rounded-md border px-2.5 py-1 font-semibold capitalize transition ${
                      brochureSide === sideOpt
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {sideOpt}
                  </button>
                ))}
              </div>
            </>
          )}

          {isCatalogue && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                <span className="font-bold text-slate-700">Catalogue Pages:</span>
                <select
                  value={cataloguePageCount}
                  onChange={(e) =>
                    handleCataloguePageCountChange(parseInt(e.target.value, 10))
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800"
                >
                  {[8, 12, 16, 20, 24].map((cnt) => (
                    <option key={cnt} value={cnt}>
                      {cnt} Pages ({1 + Math.ceil((cnt - 2) / 2) + 1} Views)
                    </option>
                  ))}
                </select>
              </div>
              {onSwitchToUploadTab && (
                <button
                  type="button"
                  onClick={onSwitchToUploadTab}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
                  <span>Direct .PDF/.CDR (25MB)</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Module 9: Butter Paper Repeat / Tile Pattern Panel */}
      {isButterPaper && (
        <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Grid3X3 className="h-4 w-4 text-indigo-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-950">
                Repeat / Tile Pattern (Butter Paper)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'single', label: 'Single Center', defaultRot: 0 },
                  { id: 'grid', label: 'Straight Grid Repeat', defaultRot: 0 },
                  {
                    id: 'diagonal',
                    label: 'Diagonal Step-and-Repeat',
                    defaultRot: -25,
                  },
                ] as const
              ).map((presetBtn) => (
                <button
                  key={presetBtn.id}
                  type="button"
                  onClick={() => {
                    const nextRot =
                      presetBtn.id === 'diagonal' && tileRotationDeg === 0
                        ? presetBtn.defaultRot
                        : presetBtn.id === 'grid' && tileMode === 'diagonal'
                        ? 0
                        : tileRotationDeg;
                    setTileMode(presetBtn.id);
                    setTileRotationDeg(nextRot);
                    applyButterPaperTilePattern(
                      presetBtn.id,
                      tileScalePct,
                      tileSpacingPx,
                      nextRot
                    );
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    tileMode === presetBtn.id
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-indigo-200 bg-white text-indigo-800 hover:bg-indigo-100/60'
                  }`}
                >
                  {presetBtn.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Logo Scale</span>
                <span className="tabular-nums text-indigo-700">{tileScalePct}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={150}
                step={5}
                value={tileScalePct}
                onChange={(e) => {
                  const next = parseInt(e.target.value, 10);
                  setTileScalePct(next);
                  applyButterPaperTilePattern(
                    tileMode,
                    next,
                    tileSpacingPx,
                    tileRotationDeg
                  );
                }}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>

            <label className="block rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Tile Spacing</span>
                <span className="tabular-nums text-indigo-700">{tileSpacingPx} px</span>
              </div>
              <input
                type="range"
                min={10}
                max={160}
                step={5}
                value={tileSpacingPx}
                onChange={(e) => {
                  const next = parseInt(e.target.value, 10);
                  setTileSpacingPx(next);
                  applyButterPaperTilePattern(
                    tileMode,
                    tileScalePct,
                    next,
                    tileRotationDeg
                  );
                }}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>

            <label className="block rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Rotation Angle</span>
                <span className="tabular-nums text-indigo-700">{tileRotationDeg}&deg;</span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={tileRotationDeg}
                onChange={(e) => {
                  const next = parseInt(e.target.value, 10);
                  setTileRotationDeg(next);
                  applyButterPaperTilePattern(
                    tileMode,
                    tileScalePct,
                    tileSpacingPx,
                    next
                  );
                }}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>
          </div>
        </div>
      )}

      {/* Selected Text Inspector */}
      {selectedIsText && (
        <div className="grid w-full max-w-full gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Edit Text
            </label>
            <input
              type="text"
              value={textValue}
              onChange={(e) => handleTextContentChange(e.target.value)}
              placeholder="Enter text..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Font Family
            </label>
            <select
              value={fontFamily}
              onChange={(e) => handleFontFamilyChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {FONT_FAMILIES.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Size (px)
            </label>
            <input
              type="number"
              min={10}
              max={240}
              value={fontSize}
              onChange={(e) => handleFontSizeChange(parseInt(e.target.value, 10))}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-1.5 sm:col-span-2">
            <button
              type="button"
              onClick={handleToggleBold}
              className={`flex-1 rounded-lg border px-2.5 py-2 text-xs font-bold ${
                isBold
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
              aria-label="Bold"
            >
              <Bold className="mx-auto h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleItalic}
              className={`flex-1 rounded-lg border px-2.5 py-2 text-xs font-bold ${
                isItalic
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
              aria-label="Italic"
            >
              <Italic className="mx-auto h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Module 11: Low-DPI Resolution Guard Banner */}
      {(dpiFindings.low.length > 0 || dpiFindings.medium.length > 0) && (
        <div className="space-y-1.5">
          {dpiFindings.low.map((item, idx) => (
            <div
              key={`low-dpi-${idx}`}
              className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-800"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              <span>
                Low Resolution ({item.dpi} DPI — Blurry Print Risk):{' '}
                {item.label}. Scale smaller or upload a higher-DPI image.
              </span>
            </div>
          ))}
          {dpiFindings.medium.map((item, idx) => (
            <div
              key={`med-dpi-${idx}`}
              className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Medium Quality ({item.dpi} DPI): {item.label}. 250+ DPI
                recommended for crisp output.
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Module 10 Left Schema Panel + Canvas Viewport + Module 4 Right Page Switcher */}
      <div className="flex flex-col gap-3 md:flex-row md:items-stretch">
        {/* Module 10: Schema-Hydrated Left Text Panel */}
        {schemaFields.length > 0 && (
          <aside
            aria-label="Template Text Fields"
            className="flex w-full shrink-0 flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm md:w-52"
          >
            <div className="border-b border-slate-100 pb-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Design Text Fields
              </div>
              <div className="text-[10px] text-slate-400">
                Hover to highlight on canvas
              </div>
            </div>
            {schemaFields.map((field) => (
              <label
                key={field.key}
                onMouseEnter={() => handleSchemaFieldHover(field.key)}
                onMouseLeave={() => handleSchemaFieldHover(null)}
                className="block space-y-1 text-xs"
              >
                <span className="flex items-center justify-between font-semibold text-slate-700">
                  <span>{field.label}</span>
                  {field.required && (
                    <span className="text-[10px] font-bold text-red-500">*</span>
                  )}
                </span>
                <input
                  type="text"
                  value={schemaValues[field.key] ?? ''}
                  onFocus={() => handleSchemaFieldHover(field.key)}
                  onBlur={() => handleSchemaFieldHover(null)}
                  onChange={(e) =>
                    handleSchemaFieldChange(field.key, e.target.value)
                  }
                  placeholder={field.defaultValue}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none"
                />
              </label>
            ))}
          </aside>
        )}

        <div
          ref={wrapperRef}
          className="flex min-w-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-slate-100/90 p-2 sm:p-4"
        >
          <div className="relative flex min-h-0 w-full flex-1 flex-col">
            <div
              ref={scrollViewportRef}
              data-testid="canvas-scroll-viewport"
              className="flex max-h-[660px] w-full max-w-full flex-1 overflow-auto overscroll-auto py-1"
            >
              <div
                ref={spacerRef}
                data-testid="canvas-zoom-spacer"
                style={
                  baseDisplaySize
                    ? {
                        margin: 'auto',
                        flex: 'none',
                        position: 'relative',
                        width: `${Math.round(baseDisplaySize.width * zoom)}px`,
                        height: `${Math.round(baseDisplaySize.height * zoom)}px`,
                      }
                    : {
                        margin: 'auto',
                        flex: 'none',
                        position: 'relative',
                      }
                }
              >
                <div
                  ref={stageRef}
                  data-testid="canvas-zoom-stage"
                  className="overflow-hidden rounded-lg bg-white shadow-md ring-1 ring-slate-300"
                  style={
                    baseDisplaySize
                      ? {
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: `${baseDisplaySize.width}px`,
                          height: `${baseDisplaySize.height}px`,
                          transformOrigin: 'top left',
                          transform: `scale(${zoom})`,
                        }
                      : {
                          position: 'relative',
                        }
                  }
                >
                  <canvas ref={canvasElRef} />
                </div>

                {showShield && (
                  <div
                    data-testid="canvas-interaction-shield"
                    {...panShieldProps}
                    className={`absolute inset-0 z-30 touch-none select-none ${
                      isPinching
                        ? 'cursor-default'
                        : isPanningDrag
                        ? 'cursor-grabbing'
                        : isPanMode
                        ? 'cursor-grab'
                        : ''
                    }`}
                  />
                )}
              </div>
            </div>

            <div
              role="group"
              aria-label="Zoom Navigation Controls"
              className="absolute bottom-3 right-3 z-40 inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-slate-300 bg-white/95 px-2 py-1 shadow-md backdrop-blur-sm"
            >
              <button
                type="button"
                onClick={() => setPanToolActive(false)}
                aria-pressed={!panToolActive}
                title="Select mode: click and edit canvas objects"
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition ${
                  !panToolActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <MousePointer2 className="h-3.5 w-3.5" />
                <span>Select</span>
              </button>
              <button
                type="button"
                onClick={() => setPanToolActive(true)}
                aria-pressed={panToolActive}
                title="Pan mode: drag to scroll across zoomed canvas"
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition ${
                  panToolActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span>Pan</span>
              </button>
              <span className="h-4 w-px bg-slate-200" />
              <button
                type="button"
                onClick={resetZoom}
                title="Reset zoom to 100%"
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums transition hover:bg-slate-100 ${
                  isZoomed ? 'text-slate-800' : 'text-slate-500'
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>{Math.round(zoom * 100)}% &middot; Reset</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex w-full flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-600">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {!isMockupMode ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-5 shrink-0 border-2 border-blue-600" />
                    <span>
                      Solid Blue:{' '}
                      {marginGeometry.preset.bleedEqualsTrim
                        ? 'Imprint Boundary (Bleed = Trim)'
                        : `Trim / Bleed (${marginGeometry.trimWidthMm} × ${marginGeometry.trimHeightMm} mm)`}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-5 shrink-0 border-2 border-dashed border-green-600" />
                    <span>Green Dashed: Safety Area</span>
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-5 shrink-0 border-2 border-dashed border-sky-400" />
                  <span>Light-Blue Box: Clamped Imprint Area</span>
                </span>
              )}
              {isBrochure && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-5 shrink-0 border-2 border-dashed border-red-500" />
                  <span>Red Dashed: Fold Lines ({brochureFold})</span>
                </span>
              )}
              <span>
                Export Resolution:{' '}
                <strong>
                  {canvasWidthPx * 3} &times; {canvasHeightPx * 3} px
                </strong>{' '}
                (3x)
              </span>
            </div>
          </div>
        </div>

        {/* Right-Side Vertical Page/Side Switcher */}
        {pages.length > 1 && (
          <aside
            aria-label="Pages and Sides Switcher"
            className="flex w-full shrink-0 flex-col rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm md:w-44"
          >
            <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <span className="inline-flex items-center gap-1">
                {isCalendar ? (
                  <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
                ) : (
                  <Layers className="h-3.5 w-3.5 text-blue-600" />
                )}
                <span>
                  {pageMode === 'calendar-13'
                    ? '13 Leaves'
                    : pageMode === 'cover-4'
                    ? '4 Covers'
                    : `${pages.length} Sides`}
                </span>
              </span>
              {pageMode === 'cover-4' && (
                <span className="text-[9px] font-medium normal-case text-slate-400">
                  Inner 100p fixed
                </span>
              )}
            </div>
            <div className="flex max-h-[560px] gap-2 overflow-x-auto md:flex-col md:overflow-x-hidden md:overflow-y-auto">
              {pages.map((slot, idx) => {
                const isActive = slot.id === activePageId;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => void handleSelectPage(slot.id)}
                    className={`flex shrink-0 flex-col gap-1 rounded-xl border p-2 text-left transition ${
                      isActive
                        ? 'border-blue-600 bg-blue-50/80 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-800">
                      <span className="truncate">
                        {idx + 1}. {slot.label}
                      </span>
                      {slot.exportedPngUrl && (
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" />
                      )}
                    </div>
                    <div className="flex h-11 w-24 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white md:w-full">
                      {slot.thumbnailDataUrl ? (
                        <img
                          src={slot.thumbnailDataUrl}
                          alt={slot.label}
                          className="h-full w-full object-contain"
                          style={previewShapeStyle}
                        />
                      ) : (
                        <span className="text-[10px] font-medium text-slate-400">
                          {isActive ? 'Editing...' : slot.shortLabel}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {confirmedUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <div className="flex items-center gap-3">
            <img
              src={confirmedUrl}
              alt="Exported 3x PNG Preview"
              className="h-12 w-12 shrink-0 rounded border border-emerald-200 bg-white object-contain"
              style={previewShapeStyle}
            />
            <div>
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  {pages.length > 1
                    ? `All ${pages.length} 3x Print-Ready PNGs saved to Supabase Storage!`
                    : '3x Print-Ready PNG saved to Supabase Storage!'}
                </span>
              </div>
              {dieCutShape !== 'none' && dieCutShape !== 'custom' && (
                <div className="text-xs text-emerald-700">
                  Visual preview masked to {dieCutShape}; exported PNG retains full bleed.
                </div>
              )}
            </div>
          </div>
          <a
            href={confirmedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-emerald-700 underline"
          >
            Preview Exported PNG
          </a>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-slate-500">
          {objectCount} {objectCount === 1 ? 'element' : 'elements'} on{' '}
          {pages.length > 1 ? activePage?.label ?? 'canvas' : 'canvas'}
        </span>
        <button
          type="button"
          onClick={handleConfirmDesign}
          disabled={isExporting || isUploadingLogo}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{exportProgressText ?? 'Exporting 3x PNG & Saving...'}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {pages.length > 1
                  ? `Confirm Design (Export ${pages.length} Pages 3x PNG)`
                  : 'Confirm Design (Export 3x PNG)'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
