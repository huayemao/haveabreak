import { useState, useCallback } from 'react';

export interface UseSwipeNavigationOptions {
  onNext?: () => void;
  onPrev?: () => void;
  threshold?: number;
  axis?: 'x' | 'y';
}

export function useSwipeNavigation(options: UseSwipeNavigationOptions = {}) {
  const { onNext, onPrev, threshold = 60, axis = 'y' } = options;
  const [isDragging, setIsDragging] = useState(false);

  const onDragStart = useCallback(() => {
    setIsDragging(true);
  }, []);

  const onDragEnd = useCallback(
    (event: any, info: any) => {
      setIsDragging(false);
      if (event?.type === 'pointercancel') {
        return;
      }

      const offset = axis === 'x' ? info.offset.x : info.offset.y;
      const crossOffset = axis === 'x' ? info.offset.y : info.offset.x;
      const velocity = axis === 'x' ? info.velocity.x : info.velocity.y;

      if (Math.abs(crossOffset) > Math.abs(offset) * 1.2) {
        return;
      }

      if (offset < -threshold || (offset < -20 && velocity < -420)) {
        onNext?.();
      } else if (offset > threshold || (offset > 20 && velocity > 420)) {
        onPrev?.();
      }
    },
    [axis, onNext, onPrev, threshold]
  );

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowUp':
        case 'PageUp':
        case 'ArrowLeft':
          event.preventDefault();
          onPrev?.();
          break;
        case 'ArrowDown':
        case 'PageDown':
        case 'ArrowRight':
          event.preventDefault();
          onNext?.();
          break;
      }
    },
    [onNext, onPrev]
  );

  const dragConstraints =
    axis === 'x' ? { left: 0, right: 0 } : { top: 0, bottom: 0 };

  return {
    isDragging,
    onDragStart,
    onDragEnd,
    onKeyDown,
    dragProps: {
      drag: axis,
      dragConstraints,
      dragElastic: 0.16,
      onDragStart,
      onDragEnd,
      tabIndex: 0,
      onKeyDown,
    },
  };
}
