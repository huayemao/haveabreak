"use client";

import React, { forwardRef, useImperativeHandle } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePullToRefresh } from "@haveabreak/utils/hooks/usePullToRefresh";

export interface PullToRefreshHandle {
  refresh: () => Promise<void>;
  isRefreshing: boolean;
}

export interface PullToRefreshProps {
  onRefresh: () => void | Promise<void>;
  children:
    | React.ReactNode
    | ((state: {
        isRefreshing: boolean;
        triggerRefresh: () => Promise<void>;
      }) => React.ReactNode);
  className?: string;
  indicatorClassName?: string;
  threshold?: number;
  indicatorMaxHeight?: number;
  disabled?: boolean;
  pullLabel?: string;
  releaseLabel?: string;
  loadingLabel?: string;
}

const PullToRefresh = forwardRef<PullToRefreshHandle, PullToRefreshProps>(
  function PullToRefresh(
    {
      onRefresh,
      children,
      className = "",
      indicatorClassName = "text-fg-muted",
      threshold = 72,
      indicatorMaxHeight = 60,
      disabled = false,
      pullLabel,
      releaseLabel,
      loadingLabel,
    },
    ref,
  ) {
    const t = useTranslations();
    const {
      containerRef,
      pullDistance,
      isRefreshing,
      isReadyToRefresh,
      triggerRefresh,
    } = usePullToRefresh<HTMLDivElement>({
      onRefresh,
      threshold,
      disabled,
    });

    useImperativeHandle(
      ref,
      () => ({
        refresh: triggerRefresh,
        isRefreshing,
      }),
      [triggerRefresh, isRefreshing],
    );

    const resolvedPullLabel =
      pullLabel ?? t("frame.pullToRefresh", { defaultValue: "Pull down to refresh" });
    const resolvedReleaseLabel =
      releaseLabel ?? t("frame.releaseToRefresh", { defaultValue: "Release to refresh" });
    const resolvedLoadingLabel =
      loadingLabel ?? t("common.loading", { defaultValue: "Loading..." });

    const isVisible = pullDistance > 0 || isRefreshing;

    return (
      <div
        ref={containerRef}
        className={`touch-none select-none overscroll-none ${className}`}
      >
        <div
          className={`flex flex-col items-center justify-center text-xs overflow-hidden shrink-0 pointer-events-none ${indicatorClassName} ${
            isVisible ? "mb-3" : ""
          }`}
          style={{
            height: isRefreshing
              ? `${indicatorMaxHeight}px`
              : `${Math.min(pullDistance, indicatorMaxHeight)}px`,
            transition: isVisible ? "none" : "height 240ms ease, opacity 200ms ease",
            opacity: isVisible ? Math.min(1, isRefreshing ? 1 : pullDistance / (threshold * 0.6)) : 0,
          }}
        >
          {isRefreshing ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-accent mb-1" />
              <span>{resolvedLoadingLabel}</span>
            </>
          ) : (
            <>
              <RefreshCw
                className={`w-4 h-4 mb-1 transition-transform duration-200 ${
                  isReadyToRefresh ? "text-accent rotate-180" : ""
                }`}
              />
              <span>{isReadyToRefresh ? resolvedReleaseLabel : resolvedPullLabel}</span>
            </>
          )}
        </div>

        {typeof children === "function"
          ? children({ isRefreshing, triggerRefresh })
          : children}
      </div>
    );
  },
);

export default PullToRefresh;
