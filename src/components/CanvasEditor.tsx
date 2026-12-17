'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Canvas,
  FabricImage,
  FabricObject,
  IText,
  Rect,
} from 'fabric';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bold,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Italic,
  Loader2,
  Minus,
  Move,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Type,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCartStore } from '@/store/useCartStore';

export interface CanvasConfirmResult {
  designFileUrl: string;
  print_file_url: string;
  designFileName: string;
  previewThumbnailUrl: string;
  canvasJson: Record<string, unknown>;
  canvas_json: Record<string, unknown>;
}

interface CanvasEditorProps {
  canvasWidthPx: number;
  canvasHeightPx: number;
  productSlug: string;
  productName: string;
  templatePngUrl?: string | null;
  initialCanvasJson?: Record<string, unknown> | null;
  onDesignConfirmed: (result: CanvasConfirmResult) => void;
}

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

interface PrintableBounds {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

type ShapeOverlayObject = FabricImage & { isShapeOverlay?: boolean };

function isTextObject(obj: FabricObject | null | undefined): obj is IText {
  return Boolean(
    obj &&
      (obj.type === 'i-text' || obj.type === 'text' || obj.type === 'textbox')
  );
}

function applyTouchControls(obj: FabricObject): void {
  obj.set({
    cornerSize: 14,
    touchCornerSize: 24,
    transparentCorners: false,
    cornerColor: '#2563EB',
    cornerStrokeColor: '#FFFFFF',
    borderColor: '#2563EB',
  });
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

export default function CanvasEditor({
  canvasWidthPx,
  canvasHeightPx,
  productSlug,
  productName,
  templatePngUrl = null,
  initialCanvasJson = null,
  onDesignConfirmed,
}: CanvasEditorProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const bleedGuideRef = useRef<Rect | null>(null);
  const shapeOverlayRef = useRef<ShapeOverlayObject | null>(null);
  const shapeBaseScaleRef = useRef<number>(1);
  const showShapeGuideRef = useRef<boolean>(true);
  const mockupScalePctRef = useRef<number>(100);
  const isEditingMockupRef = useRef<boolean>(false);
  const starterObjectsRef = useRef<IText[]>([]);
  const hasUserEditedRef = useRef<boolean>(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [hasSelection, setHasSelection] = useState(false);
  const [selectedIsText, setSelectedIsText] = useState(false);
  const [showShapeGuide, setShowShapeGuide] = useState(true);
  const [shapeLoaded, setShapeLoaded] = useState(false);
  const [mockupScalePct, setMockupScalePct] = useState(100);
  const [isEditingMockup, setIsEditingMockup] = useState(false);
  const [textValue, setTextValue] = useState('');
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontSize, setFontSize] = useState(42);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [fillColor, setFillColor] = useState('#0f172a');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [objectCount, setObjectCount] = useState(0);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedUrl, setConfirmedUrl] = useState<string | null>(null);

  const bleedInset = Math.max(
    18,
    Math.round(Math.min(canvasWidthPx, canvasHeightPx) * 0.04)
  );

  function syncSelectionState(canvas: Canvas) {
    const active = canvas.getActiveObject();
    if (
      !active ||
      active === bleedGuideRef.current ||
      active === shapeOverlayRef.current
    ) {
      setHasSelection(false);
      setSelectedIsText(false);
      setTextValue('');
      return;
    }

    setHasSelection(true);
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
    } else {
      setSelectedIsText(false);
      setTextValue('');
    }
  }

  function getPrintableBounds(canvas?: Canvas | null): PrintableBounds {
    const shapeOverlay = shapeOverlayRef.current;
    if (
      shapeOverlay &&
      shapeOverlay.visible !== false &&
      (!canvas || canvas.contains(shapeOverlay))
    ) {
      const rect = shapeOverlay.getBoundingRect();
      const padX = Math.max(8, rect.width * 0.06);
      const padY = Math.max(8, rect.height * 0.06);
      const left = Math.max(0, Math.min(canvasWidthPx - 20, rect.left + padX));
      const top = Math.max(0, Math.min(canvasHeightPx - 20, rect.top + padY));
      const right = Math.min(
        canvasWidthPx,
        Math.max(left + 20, rect.left + rect.width - padX)
      );
      const bottom = Math.min(
        canvasHeightPx,
        Math.max(top + 20, rect.top + rect.height - padY)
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

    const left = bleedInset;
    const top = bleedInset;
    const width = Math.max(20, canvasWidthPx - bleedInset * 2);
    const height = Math.max(20, canvasHeightPx - bleedInset * 2);
    return {
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
    };
  }

  function syncBleedGuideToBounds(canvas: Canvas) {
    const guide = bleedGuideRef.current;
    if (!guide) return;
    const bounds = getPrintableBounds(canvas);
    guide.set({
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
      selectable: false,
      evented: false,
      hoverCursor: 'default',
      excludeFromExport: true,
    });
    guide.setCoords();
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
    const bounds = getPrintableBounds(canvas);
    canvas.getObjects().forEach((obj) => {
      if (obj !== bleedGuideRef.current && obj !== shapeOverlayRef.current) {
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

  function syncMockupScaleFromOverlay(shapeOverlay: FabricImage) {
    const baseScale = shapeBaseScaleRef.current || 1;
    const avgScale =
      ((shapeOverlay.scaleX ?? baseScale) + (shapeOverlay.scaleY ?? baseScale)) /
      2;
    const pct = Math.max(30, Math.min(150, Math.round((avgScale / baseScale) * 100)));
    setMockupScalePct(pct);
    mockupScalePctRef.current = pct;
  }

  function setMockupEditMode(enabled: boolean) {
    isEditingMockupRef.current = enabled;
    setIsEditingMockup(enabled);

    const canvas = fabricRef.current;
    const shapeOverlay = shapeOverlayRef.current;
    if (!canvas || !shapeOverlay) return;

    if (enabled) {
      applyTouchControls(shapeOverlay);
      shapeOverlay.setControlsVisibility({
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
      shapeOverlay.set({
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockUniScaling: true,
        lockScalingFlip: true,
        hoverCursor: 'move',
        excludeFromExport: !showShapeGuideRef.current,
      });
      shapeOverlay.setCoords();
      canvas.sendObjectToBack(shapeOverlay);
      canvas.setActiveObject(shapeOverlay);
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
      return;
    }

    shapeOverlay.set({
      selectable: false,
      evented: false,
      hasControls: false,
      hasBorders: false,
      lockUniScaling: true,
      lockScalingFlip: true,
      hoverCursor: 'default',
      excludeFromExport: !showShapeGuideRef.current,
    });
    if (canvas.getActiveObject() === shapeOverlay) {
      canvas.discardActiveObject();
    }
    shapeOverlay.setCoords();
    syncBleedGuideToBounds(canvas);
    clampAllUserObjectsToBounds(canvas);
    keepBleedGuideOnTop(canvas);
    syncMockupScaleFromOverlay(shapeOverlay);
    canvas.requestRenderAll();
  }

  function keepBleedGuideOnTop(canvas: Canvas) {
    const shapeOverlay = shapeOverlayRef.current;
    if (shapeOverlay) {
      canvas.sendObjectToBack(shapeOverlay);
    }
    const guide = bleedGuideRef.current;
    if (guide) {
      canvas.bringObjectToFront(guide);
    }
    const userObjects = canvas
      .getObjects()
      .filter(
        (obj) => obj !== bleedGuideRef.current && obj !== shapeOverlayRef.current
      );
    setObjectCount(userObjects.length);
  }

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

    const bleedGuide = new Rect({
      left: bleedInset,
      top: bleedInset,
      width: Math.max(20, canvasWidthPx - bleedInset * 2),
      height: Math.max(20, canvasHeightPx - bleedInset * 2),
      fill: 'transparent',
      stroke: '#ef4444',
      strokeWidth: 2,
      strokeDashArray: [10, 6],
      selectable: false,
      evented: false,
      hoverCursor: 'default',
      excludeFromExport: true,
    });
    bleedGuideRef.current = bleedGuide;
    canvas.add(bleedGuide);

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
          excludeFromExport: !showShapeGuideRef.current,
          visible: showShapeGuideRef.current,
        });
        shapeImg.isShapeOverlay = true;

        shapeOverlayRef.current = shapeImg;
        setShapeLoaded(true);
        canvas.add(shapeImg);
        shapeImg.setCoords();
        syncBleedGuideToBounds(canvas);

        const bounds = getPrintableBounds(canvas);
        if (!hasUserEditedRef.current && starterObjectsRef.current.length === 2) {
          const [titleObj, subtitleObj] = starterObjectsRef.current;
          if (canvas.contains(titleObj)) {
            fitObjectInsideBounds(titleObj, bounds, 0.8, 0.35, 0.42);
          }
          if (canvas.contains(subtitleObj)) {
            fitObjectInsideBounds(subtitleObj, bounds, 0.8, 0.25, 0.58);
          }
        }
        clampAllUserObjectsToBounds(canvas);
        keepBleedGuideOnTop(canvas);
        canvas.renderAll();
      } catch {
        // Ignore shape overlay load error so editor remains usable
      }
    };

    const addDefaultStarterText = () => {
      const bounds = getPrintableBounds(canvas);
      const starterTitle = new IText(productName, {
        left: bounds.left + bounds.width / 2,
        top: bounds.top + bounds.height * 0.42,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: Math.max(24, Math.round(bounds.height * 0.085)),
        fontWeight: 'bold',
        fill: '#0f172a',
      });
      applyTouchControls(starterTitle);
      fitObjectInsideBounds(starterTitle, bounds, 0.8, 0.35, 0.42);

      const starterSubtitle = new IText(
        'Double-click to edit or add your logo',
        {
          left: bounds.left + bounds.width / 2,
          top: bounds.top + bounds.height * 0.58,
          originX: 'center',
          originY: 'center',
          fontFamily: 'Inter',
          fontSize: Math.max(16, Math.round(bounds.height * 0.048)),
          fill: '#475569',
        }
      );
      applyTouchControls(starterSubtitle);
      fitObjectInsideBounds(starterSubtitle, bounds, 0.8, 0.25, 0.58);

      starterObjectsRef.current = [starterTitle, starterSubtitle];
      canvas.add(starterTitle, starterSubtitle);
    };

    if (
      initialCanvasJson &&
      Array.isArray((initialCanvasJson as { objects?: unknown[] }).objects)
    ) {
      canvas
        .loadFromJSON(initialCanvasJson)
        .then(() => {
          if (isCancelled) return;
          canvas.getObjects().forEach((obj) => {
            if (obj !== bleedGuideRef.current && obj !== shapeOverlayRef.current) {
              applyTouchControls(obj);
            }
          });
          if (!canvas.contains(bleedGuide)) {
            canvas.add(bleedGuide);
          }
          if (typeof canvas.backgroundColor === 'string') {
            setBgColor(canvas.backgroundColor);
          }
          keepBleedGuideOnTop(canvas);
          canvas.renderAll();
          loadShapeOverlay();
        })
        .catch(() => {
          if (isCancelled) return;
          addDefaultStarterText();
          keepBleedGuideOnTop(canvas);
          canvas.renderAll();
          loadShapeOverlay();
        });
    } else {
      addDefaultStarterText();
      keepBleedGuideOnTop(canvas);
      canvas.renderAll();
      loadShapeOverlay();
    }

    const updateResponsiveScale = () => {
      const availableWidth = Math.max(200, wrapper.clientWidth - 16);
      const maxHeight = 520;
      const scale = Math.min(
        availableWidth / canvasWidthPx,
        maxHeight / canvasHeightPx,
        1
      );
      const displayWidth = Math.round(canvasWidthPx * scale);
      const displayHeight = Math.round(canvasHeightPx * scale);

      canvas.setDimensions(
        { width: `${displayWidth}px`, height: `${displayHeight}px` },
        { cssOnly: true }
      );
      canvas.calcOffset();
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
      const target = e.target;
      if (!target || target === bleedGuideRef.current) return;
      if (target === shapeOverlayRef.current) {
        syncBleedGuideToBounds(canvas);
        clampAllUserObjectsToBounds(canvas);
        keepBleedGuideOnTop(canvas);
        return;
      }
      hasUserEditedRef.current = true;
      clampObjectToBounds(target, getPrintableBounds(canvas));
    };
    const handleObjectScaling = (e: { target?: FabricObject }) => {
      const target = e.target;
      if (!target || target === bleedGuideRef.current) return;
      if (target === shapeOverlayRef.current) {
        const baseScale = shapeBaseScaleRef.current || 1;
        const avgScale =
          ((target.scaleX ?? baseScale) + (target.scaleY ?? baseScale)) / 2;
        const clampedScale = Math.max(
          baseScale * 0.3,
          Math.min(baseScale * 1.5, avgScale)
        );
        target.set({
          scaleX: clampedScale,
          scaleY: clampedScale,
        });
        target.setCoords();

        const pct = Math.max(
          30,
          Math.min(150, Math.round((clampedScale / baseScale) * 100))
        );
        setMockupScalePct(pct);
        mockupScalePctRef.current = pct;

        syncBleedGuideToBounds(canvas);
        clampAllUserObjectsToBounds(canvas);
        keepBleedGuideOnTop(canvas);
        return;
      }
      hasUserEditedRef.current = true;
      clampObjectToBounds(target, getPrintableBounds(canvas));
      syncSelectionState(canvas);
    };
    const handleTextChanged = () => {
      hasUserEditedRef.current = true;
      const active = canvas.getActiveObject();
      if (
        active &&
        active !== bleedGuideRef.current &&
        active !== shapeOverlayRef.current
      ) {
        clampObjectToBounds(active, getPrintableBounds(canvas));
      }
      syncSelectionState(canvas);
    };
    const handleModified = (e?: { target?: FabricObject }) => {
      if (
        e?.target &&
        e.target !== bleedGuideRef.current &&
        e.target !== shapeOverlayRef.current
      ) {
        hasUserEditedRef.current = true;
        clampObjectToBounds(e.target, getPrintableBounds(canvas));
      }
      syncSelectionState(canvas);
      if (isEditingMockupRef.current && shapeOverlayRef.current) {
        syncMockupScaleFromOverlay(shapeOverlayRef.current);
        syncBleedGuideToBounds(canvas);
        clampAllUserObjectsToBounds(canvas);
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
      if (
        !active ||
        active === bleedGuideRef.current ||
        active === shapeOverlayRef.current
      )
        return;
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
      bleedGuideRef.current = null;
      shapeOverlayRef.current = null;
      isEditingMockupRef.current = false;
      setIsEditingMockup(false);
      setShapeLoaded(false);
    };
  }, [
    bleedInset,
    canvasHeightPx,
    canvasWidthPx,
    initialCanvasJson,
    productName,
    templatePngUrl,
  ]);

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
      fontSize,
      fontWeight: isBold ? 'bold' : 'normal',
      fontStyle: isItalic ? 'italic' : 'normal',
      fill: fillColor,
    });
    applyTouchControls(text);
    fitObjectInsideBounds(text, bounds, 0.8, 0.8, 0.5);

    canvas.add(text);
    canvas.bringObjectToFront(text);
    canvas.setActiveObject(text);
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
      active.set('text', value);
      clampObjectToBounds(active, getPrintableBounds(canvas));
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
  }

  function handleFontFamilyChange(nextFont: string) {
    setFontFamily(nextFont);
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (isTextObject(active)) {
      hasUserEditedRef.current = true;
      active.set('fontFamily', nextFont);
      clampObjectToBounds(active, getPrintableBounds(canvas));
      canvas.requestRenderAll();
      setConfirmedUrl(null);
    }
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
      clampObjectToBounds(active, getPrintableBounds(canvas));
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
      clampObjectToBounds(active, getPrintableBounds(canvas));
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
    if (
      active &&
      active !== bleedGuideRef.current &&
      active !== shapeOverlayRef.current
    ) {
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
      applyTouchControls(img);
      fitObjectInsideBounds(img, bounds, 0.8, 0.8, 0.5);

      canvas.add(img);
      canvas.bringObjectToFront(img);
      canvas.setActiveObject(img);
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
      syncSelectionState(canvas);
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
      if (obj !== bleedGuideRef.current && obj !== shapeOverlayRef.current) {
        canvas.remove(obj);
      }
    });
    canvas.discardActiveObject();
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
    setConfirmedUrl(null);
  }

  function handleBringForward() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (
      !active ||
      active === bleedGuideRef.current ||
      active === shapeOverlayRef.current
    )
      return;
    canvas.bringObjectForward(active);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
  }

  function handleSendBackward() {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (
      !active ||
      active === bleedGuideRef.current ||
      active === shapeOverlayRef.current
    )
      return;
    const objects = canvas.getObjects();
    const activeIdx = objects.indexOf(active);
    const shapeIdx = shapeOverlayRef.current
      ? objects.indexOf(shapeOverlayRef.current)
      : -1;
    if (shapeIdx !== -1 && activeIdx <= shapeIdx + 1) {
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
      if (obj !== bleedGuideRef.current && obj !== shapeOverlayRef.current) {
        canvas.remove(obj);
      }
    });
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
        excludeFromExport: !next,
      });
      syncBleedGuideToBounds(canvas);
      if (next) {
        clampAllUserObjectsToBounds(canvas);
      }
      keepBleedGuideOnTop(canvas);
      canvas.requestRenderAll();
    }
  }

  function handleMockupScaleChange(nextPct: number, recenter = false) {
    const clamped = Math.max(30, Math.min(150, nextPct));
    setMockupScalePct(clamped);
    mockupScalePctRef.current = clamped;

    const canvas = fabricRef.current;
    const shapeOverlay = shapeOverlayRef.current;
    if (!canvas || !shapeOverlay) return;

    const nextScale = shapeBaseScaleRef.current * (clamped / 100);
    shapeOverlay.set({
      ...(recenter
        ? { left: canvasWidthPx / 2, top: canvasHeightPx / 2 }
        : {}),
      originX: 'center',
      originY: 'center',
      scaleX: nextScale,
      scaleY: nextScale,
    });
    shapeOverlay.setCoords();
    syncBleedGuideToBounds(canvas);
    clampAllUserObjectsToBounds(canvas);
    keepBleedGuideOnTop(canvas);
    canvas.requestRenderAll();
  }

  async function handleConfirmDesign() {
    const canvas = fabricRef.current;
    const guide = bleedGuideRef.current;
    const shapeOverlay = shapeOverlayRef.current;
    if (!canvas) return;
    if (isEditingMockupRef.current) {
      setMockupEditMode(false);
    }

    const userObjects = canvas
      .getObjects()
      .filter(
        (obj) => obj !== bleedGuideRef.current && obj !== shapeOverlayRef.current
      );
    if (userObjects.length === 0) {
      setErrorMsg('Add at least one text element or logo before confirming.');
      return;
    }

    setErrorMsg(null);
    setIsExporting(true);

    try {
      const includeMockupInExport = showShapeGuideRef.current;
      canvas.discardActiveObject();
      if (guide) {
        guide.set('visible', false);
      }
      if (shapeOverlay) {
        shapeOverlay.set({
          excludeFromExport: !includeMockupInExport,
          visible: includeMockupInExport,
        });
        if (includeMockupInExport) {
          canvas.sendObjectToBack(shapeOverlay);
        }
      }
      canvas.requestRenderAll();
      canvas.renderAll();

      const blob = await canvas.toBlob({
        format: 'png',
        multiplier: 3,
        quality: 1,
        filter: (obj) =>
          !obj.excludeFromExport &&
          obj !== guide &&
          (includeMockupInExport || obj !== shapeOverlay),
      });

      if (!blob) {
        throw new Error('Failed to generate 3x PNG export from canvas.');
      }

      const fileName = `${productSlug}-studio-${Date.now()}.png`;
      const publicUrl = await uploadBlobViaSignedUrl({
        folder: 'studio',
        productSlug,
        fileName,
        blob,
        contentType: 'image/png',
      });

      const serialized = canvas.toDatalessObject([
        'excludeFromExport',
        'isShapeOverlay',
      ]) as {
        objects?: Array<{
          excludeFromExport?: boolean;
          isShapeOverlay?: boolean;
        }>;
        [key: string]: unknown;
      };
      const cleanCanvasJson: Record<string, unknown> = {
        ...serialized,
        objects: Array.isArray(serialized.objects)
          ? serialized.objects.filter(
              (obj) => !obj.excludeFromExport && !obj.isShapeOverlay
            )
          : [],
      };

      useCartStore.getState().setLatestStudioExport({
        product_slug: productSlug,
        print_file_url: publicUrl,
        design_file_name: fileName,
        canvas_json: cleanCanvasJson,
        updated_at: Date.now(),
      });

      setConfirmedUrl(publicUrl);
      onDesignConfirmed({
        designFileUrl: publicUrl,
        print_file_url: publicUrl,
        designFileName: fileName,
        previewThumbnailUrl: publicUrl,
        canvasJson: cleanCanvasJson,
        canvas_json: cleanCanvasJson,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to export and upload design. Please retry.'
      );
    } finally {
      if (guide) {
        guide.set('visible', true);
      }
      if (shapeOverlay) {
        shapeOverlay.set({
          visible: showShapeGuideRef.current,
          excludeFromExport: !showShapeGuideRef.current,
        });
      }
      keepBleedGuideOnTop(canvas);
      canvas.renderAll();
      setIsExporting(false);
    }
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
          <span>Add Text</span>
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
              <span>Upload Logo / Pic</span>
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

        {templatePngUrl && (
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

        {templatePngUrl && shapeLoaded && showShapeGuide && (
          <>
            <div className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-1 text-xs font-medium text-slate-700">
              <span className="text-[11px] font-semibold text-slate-500">
                Mockup Size
              </span>
              <button
                type="button"
                onClick={() => handleMockupScaleChange(mockupScalePct - 10)}
                disabled={mockupScalePct <= 30}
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
                disabled={mockupScalePct >= 150}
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
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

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

      {/* Canvas Viewport */}
      <div
        ref={wrapperRef}
        className="flex w-full max-w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100/90 p-2 sm:p-4"
      >
        <div className="flex w-full max-w-full justify-center overflow-hidden rounded-lg border border-slate-300 bg-white shadow-md [&_.canvas-container]:!max-w-full [&_.canvas-container]:!h-auto [&_canvas]:!max-w-full [&_canvas]:!h-auto">
          <canvas ref={canvasElRef} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 px-2 text-center text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-5 shrink-0 border-2 border-dashed border-red-500" />
            {templatePngUrl && shapeLoaded
              ? showShapeGuide
                ? 'Red dashed Safe-Zone excluded; visible template/mockup is included in 3x PNG (click Hide Shape Guide to export artwork only).'
                : 'Red dashed Safe-Zone & hidden mockup excluded; exporting customer text/logo only.'
              : 'Red dashed Safe-Zone / Bleed guide (excluded from final print PNG)'}
          </span>
          <span>
            Export Resolution:{' '}
            <strong>
              {canvasWidthPx * 3} &times; {canvasHeightPx * 3} px
            </strong>{' '}
            (3x)
          </span>
        </div>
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
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span className="font-semibold">
              3x Print-Ready PNG saved to Supabase Storage!
            </span>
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
          {objectCount} {objectCount === 1 ? 'element' : 'elements'} on canvas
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
              <span>Exporting 3x PNG &amp; Saving...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Confirm Design (Export 3x PNG)</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
