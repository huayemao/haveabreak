"use client";

import { useFrameStore } from "@haveabreak/frame/store";
import { useSearchParams } from "next/navigation";
import { useRouter, usePathname } from "@/i18n/routing";
import {
  startSlideshow,
  filterMediaByOrientation,
  shuffleArray,
} from "@haveabreak/frame/utils/playerUtils";
import { downloadMediaFile } from "@haveabreak/frame/storage";
import React, {
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import MediaThumbnail from "@haveabreak/frame/components/MediaThumbnail";
import {
  RefreshCw,
  Download,
  Layers,
  Shuffle,
  ListOrdered,
  Eye,
} from "lucide-react";
import { Collection, MediaItem } from "@haveabreak/frame/types";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@haveabreak/ui/components/ui/context-menu";
import StackCard from "@haveabreak/ui/components/StackCard";

const PULL_THRESHOLD = 80;
const PULL_MAX = 150;
const UNCOLLECTED_COLLECTION_ID = "__uncollected__";

interface FeedDeckCard {
  id: string;
  kind: "collection" | "uncollected";
  collection?: Collection;
  coverMedia: MediaItem;
  title: string;
  playableMedia: MediaItem[];
}

interface FeedCardViewProps {
  card: FeedDeckCard;
  isFront: boolean;
  sequentialLabel: string;
  shuffleLabel: string;
  viewDetailLabel: string;
  downloadLabel: string;
  onCardClick: (card: FeedDeckCard) => void;
  onPlayCard: (card: FeedDeckCard, shufflePlay?: boolean) => void;
  onViewDetail: (collectionId: string) => void;
  onDownload: (item: MediaItem) => void;
}

const FeedCardView = React.memo(function FeedCardView({
  card,
  isFront,
  sequentialLabel,
  shuffleLabel,
  viewDetailLabel,
  downloadLabel,
  onCardClick,
  onPlayCard,
  onViewDetail,
  onDownload,
}: FeedCardViewProps) {
  const innerCard = (
    <div
      onClick={() => onCardClick(card)}
      className="relative w-full h-full rounded-[28px] overflow-hidden group cursor-pointer bg-transparent select-none"
    >
      {/* Cover Media */}
      <MediaThumbnail
        item={card.coverMedia}
        aspectRatio="w-full h-full"
        showPlayIcon={false}
        className="w-full h-full pointer-events-none select-none transition-transform duration-500 ease-out group-hover:scale-[1.04]"
      />

      {/* Minimalist Bottom Gradient & Collection Name Only */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent pt-16 pb-5 px-6 pointer-events-none">
        <h3 className="text-white text-base sm:text-lg font-medium tracking-wide truncate drop-shadow-sm">
          {card.title}
        </h3>
      </div>
    </div>
  );

  if (!isFront) {
    return innerCard;
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger className="block w-full h-full">
        {innerCard}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-48">
        <ContextMenuItem
          onClick={() => onPlayCard(card, false)}
          className="gap-2"
        >
          <ListOrdered className="w-4 h-4" />
          {sequentialLabel}
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => onPlayCard(card, true)}
          className="gap-2"
        >
          <Shuffle className="w-4 h-4" />
          {shuffleLabel}
        </ContextMenuItem>
        {card.kind === "collection" && card.collection && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={() => onViewDetail(card.collection!.id)}
              className="gap-2"
            >
              <Eye className="w-4 h-4" />
              {viewDetailLabel}
            </ContextMenuItem>
          </>
        )}
        <ContextMenuSeparator />
        <ContextMenuItem
          onClick={() => onDownload(card.coverMedia)}
          className="gap-2"
        >
          <Download className="w-4 h-4" />
          {downloadLabel}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
});

export default function FeedPageClient() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const media = useFrameStore((s) => s.media);
  const collections = useFrameStore((s) => s.collections);
  const feedFilter = useFrameStore((s) => s.feedFilter);
  const settings = useFrameStore((s) => s.settings);
  const generateFeedMedia = useFrameStore((s) => s.generateFeedMedia);

  const [refreshSeed, setRefreshSeed] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshingRef = useRef(false);

  // Pull-to-refresh state
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const pullDistanceRef = useRef(0);
  const [pullDistance, setPullDistance] = useState(0);

  const handleRefreshWithPull = useCallback(() => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setIsRefreshing(true);
    generateFeedMedia();
    setRefreshSeed((prev) => prev + 1);
    setTimeout(() => {
      setIsRefreshing(false);
      refreshingRef.current = false;
    }, 400);
  }, [generateFeedMedia]);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current) return;
      const touch = e.touches[0];
      touchStartXRef.current = touch.clientX;
      touchStartYRef.current = touch.clientY;
      pullDistanceRef.current = 0;
      setPullDistance(0);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (
        touchStartYRef.current === null ||
        touchStartXRef.current === null ||
        refreshingRef.current
      ) {
        return;
      }
      const touch = e.touches[0];
      const deltaX = touch.clientX - touchStartXRef.current;
      const deltaY = touch.clientY - touchStartYRef.current;

      // Ignore horizontal swipes on the card stack
      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        touchStartYRef.current = null;
        touchStartXRef.current = null;
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      if (deltaY <= 0) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      const damped = Math.min(PULL_MAX, deltaY * 0.5);
      pullDistanceRef.current = damped;
      setPullDistance(damped);
    };

    const onTouchEnd = () => {
      if (touchStartYRef.current === null) return;
      touchStartYRef.current = null;
      touchStartXRef.current = null;
      const current = pullDistanceRef.current;
      pullDistanceRef.current = 0;
      setPullDistance(0);
      if (current >= PULL_THRESHOLD) {
        handleRefreshWithPull();
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [handleRefreshWithPull]);

  // Build randomized deck of Collection cards + up to 10 Uncollected representative cards
  const deck = useMemo<FeedDeckCard[]>(() => {
    if (media.length === 0) return [];

    const filterByType = (list: MediaItem[]) => {
      if (feedFilter === "image") return list.filter((m) => m.type === "image");
      if (feedFilter === "video") return list.filter((m) => m.type === "video");
      return list;
    };

    const mediaMap = new Map<string, MediaItem>();
    for (const item of media) {
      mediaMap.set(item.id, item);
    }

    const cards: FeedDeckCard[] = [];
    const collectedIds = new Set<string>();

    // 1. Collection cards: each collection gets 1 card with a random cover media from it
    for (const col of collections) {
      const colMedia: MediaItem[] = [];
      for (const id of col.mediaIds || []) {
        collectedIds.add(id);
        const found = mediaMap.get(id);
        if (found) colMedia.push(found);
      }

      const typedMedia = filterByType(colMedia);
      if (typedMedia.length === 0) continue;

      const orientedMedia = filterMediaByOrientation(
        typedMedia,
        settings.filterByOrientation,
      );
      const pool = orientedMedia.length > 0 ? orientedMedia : typedMedia;
      const randomCover = shuffleArray(pool)[0];

      cards.push({
        id: `col-${col.id}`,
        kind: "collection",
        collection: col,
        coverMedia: randomCover,
        title: col.name,
        playableMedia: pool,
      });
    }

    // 2. Uncollected media: randomly pick up to 10 items as representatives of the uncollected set
    const rawUncollected = filterByType(
      media.filter((m) => !collectedIds.has(m.id)),
    );
    if (rawUncollected.length > 0) {
      const orientedUncollected = filterMediaByOrientation(
        rawUncollected,
        settings.filterByOrientation,
      );
      const uncollectedPool =
        orientedUncollected.length > 0 ? orientedUncollected : rawUncollected;
      const representatives = shuffleArray(uncollectedPool).slice(0, 10);

      for (const repItem of representatives) {
        cards.push({
          id: `uncol-${repItem.id}`,
          kind: "uncollected",
          coverMedia: repItem,
          title: repItem.title || t("frame.defaultCollection"),
          playableMedia: uncollectedPool,
        });
      }
    }

    return shuffleArray(cards);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    media,
    collections,
    feedFilter,
    settings.filterByOrientation,
    refreshSeed,
  ]);

  const updateUrl = useCallback(
    (params: Record<string, string | null>) => {
      const newParams = new URLSearchParams(searchParams.toString());
      Object.entries(params).forEach(([key, value]) => {
        if (value === null) {
          newParams.delete(key);
        } else {
          newParams.set(key, value);
        }
      });
      const queryString = newParams.toString();
      router.push(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const handlePlayCard = useCallback(
    (card: FeedDeckCard, shufflePlay?: boolean) => {
      const targetCollectionId =
        card.kind === "collection" && card.collection
          ? card.collection.id
          : UNCOLLECTED_COLLECTION_ID;
      const mediaType = feedFilter === "all" ? "mixed" : feedFilter;

      startSlideshow({
        media: card.playableMedia,
        settings,
        updateUrl: (params) => {
          updateUrl({
            ...params,
            feed: "true",
            collection: targetCollectionId,
            item: card.coverMedia.id,
            index: null,
            shuffle:
              shufflePlay !== undefined
                ? shufflePlay
                  ? "true"
                  : "false"
                : null,
          });
        },
        collectionId: targetCollectionId,
        paused: false,
        index: 0,
        shuffle: shufflePlay ?? false,
        mediaType,
      });
    },
    [feedFilter, settings, updateUrl],
  );

  const handleCardClick = useCallback(
    (card: FeedDeckCard) => {
      handlePlayCard(card);
    },
    [handlePlayCard],
  );

  const handleViewDetail = useCallback(
    (collectionId: string) => {
      router.push(`/frame/collections/detail?collection=${collectionId}`);
    },
    [router],
  );

  const handleDownload = useCallback(async (item: MediaItem) => {
    try {
      const ext = item.type === "image" ? "jpg" : "mp4";
      const filename = item.title
        ? `${item.title}.${ext}`
        : `media-${item.id}.${ext}`;
      await downloadMediaFile(item.url, filename);
    } catch (error) {
      console.error("Download failed:", error);
    }
  }, []);

  const getDeckCardKey = useCallback((card: FeedDeckCard) => card.id, []);

  const sequentialLabel = t("frame.sequential");
  const shuffleLabel = t("frame.shuffle");
  const viewDetailLabel = t("frame.viewDetail");
  const downloadLabel = t("frame.download");

  const headerHeight = 64;

  return (
    <div className="relative w-full flex-1 min-h-0 pb-20 md:pb-24 flex flex-col items-center justify-center overflow-hidden select-none overscroll-none">
      {/* Pull-to-Refresh Indicator */}
      <div
        className={`flex flex-col items-center justify-center text-xs text-fg-muted overflow-hidden shrink-0 pointer-events-none ${
          pullDistance > 0 || isRefreshing ? "mb-3" : ""
        }`}
        style={{
          height: isRefreshing
            ? `${headerHeight}px`
            : `${Math.min(pullDistance, headerHeight)}px`,
          transition:
            pullDistance > 0 || isRefreshing ? "none" : "height 250ms ease",
          opacity: pullDistance > 0 || isRefreshing ? 1 : 0,
        }}
      >
        {isRefreshing ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin text-accent mb-1" />
            <span>{t("common.loading")}</span>
          </>
        ) : (
          <>
            <RefreshCw
              className={`w-4 h-4 mb-1 transition-transform ${
                pullDistance >= PULL_THRESHOLD ? "text-accent rotate-180" : ""
              }`}
            />
            <span>
              {pullDistance >= PULL_THRESHOLD
                ? t("frame.releaseToRefresh")
                : t("frame.pullToRefresh")}
            </span>
          </>
        )}
      </div>

      {deck.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center px-4">
          <div className="w-16 h-16 rounded-3xl bg-muted/60 border border-white/10 flex items-center justify-center mb-4 text-fg-muted">
            <Layers className="w-7 h-7 stroke-[1.5]" />
          </div>
          <p className="text-fg-muted text-sm tracking-wide">
            {t("frame.noMedia")}
          </p>
        </div>
      ) : (
        <StackCard
          items={deck}
          getItemKey={getDeckCardKey}
          resetKey={`${feedFilter}-${refreshSeed}`}
          swiperClassName="w-[min(72vw,320px)] aspect-[3/4] max-h-[48dvh] md:w-[min(56vw,620px)] lg:w-[min(52vw,700px)] md:aspect-[16/10] md:max-h-[52dvh]"
          slideClassName="rounded-[28px] overflow-hidden shadow-[0_20px_44px_-12px_rgba(110,125,150,0.45)] bg-transparent"
          prevLabel={t("frame.previous")}
          nextLabel={t("frame.next")}
          extraControls={
            <button
              type="button"
              onClick={handleRefreshWithPull}
              disabled={isRefreshing}
              aria-label={t("frame.refresh")}
              title={t("frame.refresh")}
              className="group w-9 h-9 rounded-full bg-muted/40 hover:bg-muted/70 shadow-extruded-sm active:shadow-inset border border-white/20 flex items-center justify-center text-fg-muted hover:text-fg-primary transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 transition-transform duration-500 ${
                  isRefreshing ? "animate-spin" : "group-hover:rotate-180"
                }`}
              />
            </button>
          }
          renderItem={(card, { isFront }) => (
            <FeedCardView
              card={card}
              isFront={isFront}
              sequentialLabel={sequentialLabel}
              shuffleLabel={shuffleLabel}
              viewDetailLabel={viewDetailLabel}
              downloadLabel={downloadLabel}
              onCardClick={handleCardClick}
              onPlayCard={handlePlayCard}
              onViewDetail={handleViewDetail}
              onDownload={handleDownload}
            />
          )}
        />
      )}
    </div>
  );
}
