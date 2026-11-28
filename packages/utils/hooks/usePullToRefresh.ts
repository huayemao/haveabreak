import { useCallback, useEffect, useRef, useState } from "react";

const AXIS_LOCK_DEADZONE = 8;
const CLICK_SUPPRESS_THRESHOLD = 8;

export interface UsePullToRefreshOptions {
  onRefresh: () => void | Promise<void>;
  threshold?: number;
  maxPull?: number;
  minRefreshDurationMs?: number;
  disabled?: boolean;
}

export function usePullToRefresh<T extends HTMLElement = HTMLDivElement>({
  onRefresh,
  threshold = 72,
  maxPull = 140,
  minRefreshDurationMs = 420,
  disabled = false,
}: UsePullToRefreshOptions) {
  const containerRef = useRef<T | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  const refreshingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const axisRef = useRef<"undecided" | "vertical" | "horizontal">("undecided");
  const pullDistanceRef = useRef(0);
  const suppressNextClickRef = useRef(false);

  const triggerRefresh = useCallback(async () => {
    if (refreshingRef.current || disabled) return;
    refreshingRef.current = true;
    setIsRefreshing(true);

    const startedAt = Date.now();
    try {
      await onRefreshRef.current();
    } finally {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, minRefreshDurationMs - elapsed);
      window.setTimeout(() => {
        setIsRefreshing(false);
        refreshingRef.current = false;
      }, remaining);
    }
  }, [disabled, minRefreshDurationMs]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || disabled) return;

    const resetGesture = () => {
      pointerIdRef.current = null;
      axisRef.current = "undecided";
      pullDistanceRef.current = 0;
      setPullDistance(0);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (refreshingRef.current) return;
      if (!e.isPrimary) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, a, input, select, textarea, [role="menuitem"], [data-no-pull]',
        )
      ) {
        return;
      }

      pointerIdRef.current = e.pointerId;
      startXRef.current = e.clientX;
      startYRef.current = e.clientY;
      axisRef.current = "undecided";
      pullDistanceRef.current = 0;
      suppressNextClickRef.current = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointerIdRef.current === null || e.pointerId !== pointerIdRef.current) {
        return;
      }
      if (refreshingRef.current) {
        resetGesture();
        return;
      }

      const dx = e.clientX - startXRef.current;
      const dy = e.clientY - startYRef.current;

      if (axisRef.current === "undecided") {
        if (Math.hypot(dx, dy) < AXIS_LOCK_DEADZONE) {
          return;
        }
        if (dy > 0 && Math.abs(dy) > Math.abs(dx) * 1.1) {
          axisRef.current = "vertical";
        } else {
          axisRef.current = "horizontal";
          pointerIdRef.current = null;
          return;
        }
      }

      if (axisRef.current !== "vertical") return;

      if (dy <= AXIS_LOCK_DEADZONE) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      const damped = Math.min(maxPull, (dy - AXIS_LOCK_DEADZONE) * 0.55);
      pullDistanceRef.current = damped;
      if (damped >= CLICK_SUPPRESS_THRESHOLD) {
        suppressNextClickRef.current = true;
      }
      setPullDistance(damped);
    };

    const finishPointer = (e: PointerEvent, cancelled: boolean) => {
      if (pointerIdRef.current === null || e.pointerId !== pointerIdRef.current) {
        return;
      }
      const finalPull = pullDistanceRef.current;
      const wasVertical = axisRef.current === "vertical";
      resetGesture();

      if (!cancelled && wasVertical && finalPull >= threshold) {
        void triggerRefresh();
      }

      if (suppressNextClickRef.current) {
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 80);
      }
    };

    const onPointerUp = (e: PointerEvent) => finishPointer(e, false);
    const onPointerCancel = (e: PointerEvent) => finishPointer(e, true);

    const onClickCapture = (e: MouseEvent) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    el.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerCancel, { passive: true });
    el.addEventListener("click", onClickCapture, true);

    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      el.removeEventListener("click", onClickCapture, true);
    };
  }, [disabled, maxPull, threshold, triggerRefresh]);

  return {
    containerRef,
    pullDistance,
    isRefreshing,
    isReadyToRefresh: pullDistance >= threshold,
    triggerRefresh,
  };
}
