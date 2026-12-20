'use client';

import { useCallback, useRef, useState } from 'react';
import type { Canvas } from 'fabric';

const MAX_HISTORY_STEPS = 40;

/**
 * Snapshot-based Undo/Redo history stack for Fabric canvas.
 * Guards against re-entrant pushes while restoring state or rebuilding overlays.
 */
export function useCanvasHistory(params: {
  fabricRef: React.MutableRefObject<Canvas | null>;
  isInitializingRef: React.MutableRefObject<boolean>;
  isRebuildingOverlaysRef: React.MutableRefObject<boolean>;
  serialize: (canvas: Canvas) => Record<string, unknown>;
  restore: (canvas: Canvas, snapshot: Record<string, unknown>) => Promise<void>;
}) {
  const {
    fabricRef,
    isInitializingRef,
    isRebuildingOverlaysRef,
    serialize,
    restore,
  } = params;

  const undoStackRef = useRef<string[]>([]);
  const redoStackRef = useRef<string[]>([]);
  const isRestoringRef = useRef<boolean>(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncFlags = useCallback(() => {
    setCanUndo(undoStackRef.current.length > 1);
    setCanRedo(redoStackRef.current.length > 0);
  }, []);

  const pushSnapshot = useCallback(() => {
    if (
      isInitializingRef.current ||
      isRebuildingOverlaysRef.current ||
      isRestoringRef.current
    ) {
      return;
    }
    const canvas = fabricRef.current;
    if (!canvas) return;
    try {
      const json = JSON.stringify(serialize(canvas));
      const stack = undoStackRef.current;
      if (stack[stack.length - 1] === json) return;
      stack.push(json);
      if (stack.length > MAX_HISTORY_STEPS) {
        stack.shift();
      }
      redoStackRef.current = [];
      syncFlags();
    } catch {
      // Ignore transient serialization errors
    }
  }, [fabricRef, isInitializingRef, isRebuildingOverlaysRef, serialize, syncFlags]);

  const undo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || undoStackRef.current.length <= 1 || isRestoringRef.current) {
      return;
    }
    const current = undoStackRef.current.pop();
    const previous = undoStackRef.current[undoStackRef.current.length - 1];
    if (!previous) return;
    if (current) redoStackRef.current.push(current);

    isRestoringRef.current = true;
    try {
      await restore(canvas, JSON.parse(previous) as Record<string, unknown>);
    } finally {
      isRestoringRef.current = false;
      syncFlags();
    }
  }, [fabricRef, restore, syncFlags]);

  const redo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || redoStackRef.current.length === 0 || isRestoringRef.current) {
      return;
    }
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push(next);

    isRestoringRef.current = true;
    try {
      await restore(canvas, JSON.parse(next) as Record<string, unknown>);
    } finally {
      isRestoringRef.current = false;
      syncFlags();
    }
  }, [fabricRef, restore, syncFlags]);

  const clearHistory = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncFlags();
  }, [syncFlags]);

  return {
    canUndo,
    canRedo,
    isRestoringRef,
    pushSnapshot,
    undo,
    redo,
    clearHistory,
  };
}
