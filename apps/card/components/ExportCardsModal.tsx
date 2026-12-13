'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslations } from 'next-intl';
import {
  X,
  Download,
  Loader2,
  Check,
  Shuffle,
  Layers,
  Square,
  RectangleVertical,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { QuoteWithBook } from '@haveabreak/card/types';
import {
  ExportBackgroundMode,
  ExportFormat,
  ExportGapPreset,
  GAP_RATIO_MAP,
  renderQuoteCardsExport,
  saveExportedCardsFile,
} from '@haveabreak/card/utils/exportQuoteCards';
import QuoteCard from './QuoteCard';

interface ExportCardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCard: QuoteWithBook | null;
  availableCards: QuoteWithBook[];
}

interface LayoutPreset {
  id: string;
  count: number;
  cols: number;
  labelKey: string;
  fallback: string;
}

const LAYOUT_PRESETS: LayoutPreset[] = [
  { id: '1x1', count: 1, cols: 1, labelKey: 'card.exportPresetSingle', fallback: '1 (Single)' },
  { id: '2x2', count: 4, cols: 2, labelKey: 'card.exportPreset4', fallback: '4 (2×2)' },
  { id: '3x2', count: 6, cols: 3, labelKey: 'card.exportPreset6Wide', fallback: '6 (2×3)' },
  { id: '2x3', count: 6, cols: 2, labelKey: 'card.exportPreset6Tall', fallback: '6 (3×2)' },
  { id: '3x3', count: 9, cols: 3, labelKey: 'card.exportPreset9', fallback: '9 (3×3)' },
];

const BG_COLOR_SWATCHES = [
  { hex: '#0A0B0E', name: 'Obsidian' },
  { hex: '#181B22', name: 'Charcoal' },
  { hex: '#232B29', name: 'Deep Pine' },
  { hex: '#28201B', name: 'Espresso' },
  { hex: '#F3EFE7', name: 'Warm Ivory' },
  { hex: '#E3E7EC', name: 'Cool Mist' },
];

function pickSequentialCards(
  anchor: QuoteWithBook | null,
  pool: QuoteWithBook[],
  count: number,
): string[] {
  if (pool.length === 0) return anchor ? [anchor.id] : [];
  const target = Math.min(count, pool.length);
  const startIdx = anchor ? Math.max(0, pool.findIndex((c) => c.id === anchor.id)) : 0;
  const ids: string[] = [];
  for (let i = 0; i < target; i += 1) {
    ids.push(pool[(startIdx + i) % pool.length].id);
  }
  return ids;
}

export default function ExportCardsModal({
  isOpen,
  onClose,
  initialCard,
  availableCards,
}: ExportCardsModalProps) {
  const t = useTranslations();

  const cardPool = useMemo(() => {
    if (!initialCard) return availableCards;
    if (availableCards.some((c) => c.id === initialCard.id)) return availableCards;
    return [initialCard, ...availableCards];
  }, [initialCard, availableCards]);

  const cardMap = useMemo(() => {
    const map = new Map<string, QuoteWithBook>();
    for (const c of cardPool) map.set(c.id, c);
    return map;
  }, [cardPool]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [columns, setColumns] = useState<number>(1);
  const [rounded, setRounded] = useState<boolean>(true);
  const [gapPreset, setGapPreset] = useState<ExportGapPreset>('none');
  const [backgroundMode, setBackgroundMode] =
    useState<ExportBackgroundMode>('transparent');
  const [backgroundColor, setBackgroundColor] = useState<string>('#0A0B0E');
  const [showCardPicker, setShowCardPicker] = useState<boolean>(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);

  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: 360,
    h: 420,
  });

  // Reset to clean single-card defaults whenever modal opens for a card
  useEffect(() => {
    if (!isOpen) return;
    const anchor = initialCard ?? cardPool[0] ?? null;
    setSelectedIds(anchor ? [anchor.id] : []);
    setColumns(1);
    setRounded(true);
    setGapPreset('none');
    setBackgroundMode('transparent');
    setBackgroundColor('#0A0B0E');
    setShowCardPicker(false);
    setExportingFormat(null);
  }, [isOpen, initialCard, cardPool]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exportingFormat) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, exportingFormat, onClose]);

  // Measure preview stage so any grid aspect ratio fits cleanly inside the viewport
  useEffect(() => {
    if (!isOpen) return;
    const el = previewStageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, showCardPicker]);

  const selectedCards = useMemo(() => {
    const list: QuoteWithBook[] = [];
    for (const id of selectedIds) {
      const item = cardMap.get(id);
      if (item) list.push(item);
    }
    if (list.length === 0 && initialCard) {
      list.push(initialCard);
    }
    return list;
  }, [selectedIds, cardMap, initialCard]);

  const count = selectedCards.length;
  const effectiveCols = Math.max(1, Math.min(columns, Math.max(1, count)));
  const effectiveRows = Math.max(1, Math.ceil(count / effectiveCols));
  const gapRatio = GAP_RATIO_MAP[gapPreset];

  const sheetUnitsW = effectiveCols + (effectiveCols + 1) * gapRatio;
  const sheetUnitsH = effectiveRows * (4 / 3) + (effectiveRows + 1) * gapRatio;
  const sheetAspect = sheetUnitsW / sheetUnitsH;

  const availW = Math.max(120, stageSize.w - 24);
  const availH = Math.max(140, stageSize.h - 24);
  const previewW = Math.floor(Math.min(availW, availH * sheetAspect));
  const previewH = Math.floor(previewW / sheetAspect);

  // Render the preview sheet at canonical 360x480 card units and zoom via CSS transform
  // so browser minimum font-size limits (e.g. 12px in zh-CN Chromium) never distort adaptive typography!
  const CANONICAL_CARD_W = 360;
  const CANONICAL_CARD_H = 480;
  const canonicalGapPx = Math.round(CANONICAL_CARD_W * gapRatio);
  const canonicalSheetW =
    effectiveCols * CANONICAL_CARD_W + (effectiveCols + 1) * canonicalGapPx;
  const canonicalSheetH =
    effectiveRows * CANONICAL_CARD_H + (effectiveRows + 1) * canonicalGapPx;
  const previewScale = canonicalSheetW > 0 ? previewW / canonicalSheetW : 1;

  const handleApplyPreset = (preset: LayoutPreset) => {
    const anchor = initialCard ?? selectedCards[0] ?? cardPool[0] ?? null;
    const nextIds = pickSequentialCards(anchor, cardPool, preset.count);
    setSelectedIds(nextIds);
    setColumns(Math.min(preset.cols, Math.max(1, nextIds.length)));

    if (preset.count === 1) {
      setGapPreset('none');
      setBackgroundMode('transparent');
    } else {
      if (gapPreset === 'none') setGapPreset('md');
      if (backgroundMode === 'transparent') {
        setBackgroundMode('color');
      }
    }
  };

  const handleShuffleSelection = () => {
    if (cardPool.length <= 1) return;
    const targetCount = Math.min(Math.max(1, count), cardPool.length);
    const shuffled = [...cardPool].sort(() => Math.random() - 0.5);
    setSelectedIds(shuffled.slice(0, targetCount).map((c) => c.id));
  };

  const handleToggleCardId = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // Keep at least 1 card selected
        const next = prev.filter((item) => item !== id);
        if (next.length === 1) {
          setColumns(1);
        } else if (columns > next.length) {
          setColumns(next.length);
        }
        return next;
      }
      if (prev.length >= 12) {
        toast.info(
          t('card.exportMaxCardsHint', {
            defaultValue: 'Up to 12 cards per collage',
          }),
        );
        return prev;
      }
      const next = [...prev, id];
      if (prev.length === 1 && next.length === 2) {
        setColumns(2);
        if (gapPreset === 'none') setGapPreset('md');
      }
      return next;
    });
  };

  const handleRunExport = async (format: ExportFormat) => {
    if (selectedCards.length === 0 || exportingFormat) return;
    setExportingFormat(format);
    try {
      const result = await renderQuoteCardsExport({
        cards: selectedCards,
        format,
        rounded,
        columns: effectiveCols,
        gapPreset,
        backgroundMode,
        backgroundColor,
        labels: {
          authorSuffix: t('card.authorSuffix'),
          translatorSuffix: t('card.translatorSuffix'),
          pagePrefix: t('card.pagePrefix'),
          pageSuffix: t('card.pageSuffix'),
        },
      });

      const dateTag = new Date().toISOString().slice(0, 10);
      const bookSlug = (selectedCards[0]?.book.title || 'quote')
        .replace(/[\\/:*?"<>|\s]+/g, '-')
        .slice(0, 24);
      const suffix =
        selectedCards.length > 1
          ? `-${effectiveRows}x${effectiveCols}`
          : '';
      const filename = `${bookSlug}${suffix}-${dateTag}.${format}`;

      const saved = await saveExportedCardsFile(result, filename);
      if (saved) {
        toast.success(
          t('common.exportSuccess', { defaultValue: 'Exported successfully!' }),
        );
      }
    } catch (err) {
      console.error('Quote card export failed:', err);
      toast.error(
        t('common.exportFailed', { defaultValue: 'Export failed' }),
      );
    } finally {
      setExportingFormat(null);
    }
  };

  if (typeof document === 'undefined') return null;

  const portalTarget =
    (document.fullscreenElement as HTMLElement | null) || document.body;

  return createPortal(
    <AnimatePresence>
      {isOpen && selectedCards.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          data-no-pull
          onClick={(e) => e.stopPropagation()}
          style={{ zIndex: 130 }}
          className="card-theme-dark fixed inset-0 flex items-center justify-center p-3 sm:p-5"
        >
          {/* Backdrop */}
          <div
            onClick={() => {
              if (!exportingFormat) onClose();
            }}
            style={{ backgroundColor: 'rgba(6, 8, 12, 0.75)' }}
            className="absolute inset-0 backdrop-blur-md"
          />

          {/* Studio Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className="relative z-10 w-full max-w-4xl max-h-[92dvh] bg-[#161820] text-[#ECEEF3] border border-white/[0.08] shadow-[0_32px_80px_rgba(0,0,0,0.8)] rounded-[24px] sm:rounded-[28px] overflow-hidden flex flex-col md:flex-row"
          >
            {/* Left / Top: Live Proportional Preview Stage */}
            <div className="relative flex-1 min-h-[260px] sm:min-h-[320px] md:min-h-[480px] bg-[#0D0F14] flex flex-col overflow-hidden border-b md:border-b-0 md:border-r border-white/[0.07]">
              {/* Top Mini Status Bar */}
              <div className="px-4 pt-3.5 pb-1.5 flex items-center justify-between text-[11px] text-white/50 shrink-0">
                <span className="font-mono tracking-wider uppercase">
                  3:4 · {effectiveRows}×{effectiveCols} ({count})
                </span>
                {cardPool.length > 1 && count > 1 && (
                  <button
                    type="button"
                    onClick={handleShuffleSelection}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/75 hover:text-white transition-colors cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>
                      {t('card.exportShuffleCards', { defaultValue: 'Shuffle' })}
                    </span>
                  </button>
                )}
              </div>

              {/* Scaled Sheet Viewport */}
              <div
                ref={previewStageRef}
                className="flex-1 min-h-0 w-full flex items-center justify-center p-3 overflow-hidden"
              >
                <div
                  style={{
                    width: `${previewW}px`,
                    height: `${previewH}px`,
                  }}
                  className="relative shrink-0 shadow-[0_20px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.08] overflow-hidden"
                >
                  <div
                    style={{
                      width: `${canonicalSheetW}px`,
                      height: `${canonicalSheetH}px`,
                      padding: `${canonicalGapPx}px`,
                      gap: `${canonicalGapPx}px`,
                      transform: `scale(${previewScale.toFixed(5)})`,
                      transformOrigin: 'top left',
                      gridTemplateColumns: `repeat(${effectiveCols}, ${CANONICAL_CARD_W}px)`,
                      gridTemplateRows: `repeat(${effectiveRows}, ${CANONICAL_CARD_H}px)`,
                      ...(backgroundMode === 'color'
                        ? { backgroundColor }
                        : {
                            backgroundImage:
                              'linear-gradient(45deg, #1B1E26 25%, transparent 25%), linear-gradient(-45deg, #1B1E26 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1B1E26 75%), linear-gradient(-45deg, transparent 75%, #1B1E26 75%)',
                            backgroundSize: `${Math.round(14 / Math.max(0.15, previewScale))}px ${Math.round(14 / Math.max(0.15, previewScale))}px`,
                            backgroundPosition: `0 0, 0 ${Math.round(7 / Math.max(0.15, previewScale))}px, ${Math.round(7 / Math.max(0.15, previewScale))}px -${Math.round(7 / Math.max(0.15, previewScale))}px, -${Math.round(7 / Math.max(0.15, previewScale))}px 0`,
                            backgroundColor: '#12141A',
                          }),
                    }}
                    className="grid transition-[background-color] duration-200"
                  >
                    {selectedCards.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          width: `${CANONICAL_CARD_W}px`,
                          height: `${CANONICAL_CARD_H}px`,
                        }}
                        className="min-w-0 min-h-0"
                      >
                        <QuoteCard
                          card={c}
                          isActive={false}
                          interactive={false}
                          fillContainer
                          rounded={rounded}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right / Bottom: Export Controls Panel */}
            <div className="w-full md:w-[336px] shrink-0 flex flex-col max-h-[54dvh] md:max-h-[92dvh]">
              {/* Header */}
              <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-accent" />
                  <h2 className="text-base font-bold tracking-tight text-white">
                    {t('card.exportTitle', { defaultValue: 'Export Quote Card' })}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={Boolean(exportingFormat)}
                  aria-label="Close"
                  className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Controls */}
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
                {/* 1. Layout Presets (Single / 4 / 6 / 9) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-white/65">
                      {t('card.exportLayout', { defaultValue: 'Layout & Combination' })}
                    </span>
                    {cardPool.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setShowCardPicker((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-light hover:underline cursor-pointer"
                      >
                        <span>
                          {t('card.exportSelectQuotes', {
                            defaultValue: 'Select Quotes',
                          })}{' '}
                          ({count}/{cardPool.length})
                        </span>
                        {showCardPicker ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {LAYOUT_PRESETS.filter(
                      (p) => p.count === 1 || cardPool.length >= 2,
                    ).map((preset) => {
                      const expectedCount = Math.min(preset.count, cardPool.length);
                      const expectedCols = Math.min(preset.cols, expectedCount);
                      const isActive =
                        count === expectedCount && effectiveCols === expectedCols;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                            isActive
                              ? 'bg-accent text-white border-accent shadow-sm'
                              : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/75 border-white/[0.06]'
                          }`}
                        >
                          {t(preset.labelKey, { defaultValue: preset.fallback })}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Quote Picker Drawer */}
                  {showCardPicker && cardPool.length > 1 && (
                    <div className="mt-2.5 max-h-40 overflow-y-auto rounded-xl bg-black/35 border border-white/[0.07] p-1.5 space-y-1">
                      {cardPool.map((item) => {
                        const orderIdx = selectedIds.indexOf(item.id);
                        const isChecked = orderIdx !== -1;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleCardId(item.id)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-start gap-2 text-xs transition-colors cursor-pointer ${
                              isChecked
                                ? 'bg-accent/20 text-white'
                                : 'hover:bg-white/[0.05] text-white/65'
                            }`}
                          >
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[10px] font-bold ${
                                isChecked
                                  ? 'bg-accent text-white'
                                  : 'border border-white/25 text-transparent'
                              }`}
                            >
                              {isChecked ? orderIdx + 1 : ''}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-1 leading-snug">
                                {item.content}
                              </p>
                              <p className="text-[10px] text-white/40 truncate">
                                {item.book.title}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Custom Columns (shown when multiple cards are selected) */}
                {count > 1 && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-white/65">
                        {t('card.exportColumns', { defaultValue: 'Columns' })}
                      </span>
                      <span className="text-[11px] text-white/45 font-mono">
                        {effectiveRows} × {effectiveCols}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4]
                        .filter((c) => c <= count)
                        .map((colNum) => (
                          <button
                            key={colNum}
                            type="button"
                            onClick={() => setColumns(colNum)}
                            className={`py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                              effectiveCols === colNum
                                ? 'bg-accent text-white border-accent'
                                : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/75 border-white/[0.06]'
                            }`}
                          >
                            {colNum}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                {/* 3. Card Corners (Rounded vs Square) */}
                <div>
                  <span className="block text-xs font-semibold text-white/65 mb-1.5">
                    {t('card.exportCorners', { defaultValue: 'Card Corners' })}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRounded(true)}
                      className={`py-1.5 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                        rounded
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/75 border-white/[0.06]'
                      }`}
                    >
                      <RectangleVertical className="w-3.5 h-3.5 rounded-[3px]" />
                      {t('card.exportRounded', { defaultValue: 'Rounded' })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRounded(false)}
                      className={`py-1.5 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                        !rounded
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/75 border-white/[0.06]'
                      }`}
                    >
                      <Square className="w-3.5 h-3.5" />
                      {t('card.exportSquare', { defaultValue: 'Square' })}
                    </button>
                  </div>
                </div>

                {/* 4. Inner & Outer Gap */}
                <div>
                  <span className="block text-xs font-semibold text-white/65 mb-1.5">
                    {t('card.exportGap', { defaultValue: 'Outer & Inner Gap' })}
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'none', label: t('card.exportGapNone', { defaultValue: 'None' }) },
                        { id: 'sm', label: 'S' },
                        { id: 'md', label: 'M' },
                        { id: 'lg', label: 'L' },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGapPreset(g.id)}
                        className={`py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                          gapPreset === g.id
                            ? 'bg-accent text-white border-accent'
                            : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/75 border-white/[0.06]'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Background (Transparent vs Solid Color) */}
                <div>
                  <span className="block text-xs font-semibold text-white/65 mb-1.5">
                    {t('card.exportBackground', { defaultValue: 'Canvas Background' })}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBackgroundMode('transparent')}
                      className={`py-1.5 px-3 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                        backgroundMode === 'transparent'
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/75 border-white/[0.06]'
                      }`}
                    >
                      {t('card.exportBgTransparent', {
                        defaultValue: 'Transparent',
                      })}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBackgroundMode('color');
                        if (gapPreset === 'none' && count === 1 && rounded) {
                          // Subtle margin helps showcase background color if user turns it on for single card
                        }
                      }}
                      className={`py-1.5 px-3 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                        backgroundMode === 'color'
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/75 border-white/[0.06]'
                      }`}
                    >
                      {t('card.exportBgColor', { defaultValue: 'Solid Color' })}
                    </button>
                  </div>

                  {backgroundMode === 'color' && (
                    <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                      {BG_COLOR_SWATCHES.map((swatch) => {
                        const active =
                          backgroundColor.toUpperCase() === swatch.hex.toUpperCase();
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            onClick={() => setBackgroundColor(swatch.hex)}
                            title={swatch.name}
                            style={{ backgroundColor: swatch.hex }}
                            className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer border ${
                              active
                                ? 'scale-110 ring-2 ring-accent border-white/60'
                                : 'border-white/20 hover:scale-105'
                            }`}
                          >
                            {active && (
                              <Check
                                className={`w-3.5 h-3.5 ${
                                  swatch.hex.startsWith('#F') ||
                                  swatch.hex.startsWith('#E')
                                    ? 'text-black'
                                    : 'text-white'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}

                      {/* Custom Color Input */}
                      <label
                        title="Custom Color"
                        className="relative w-7 h-7 rounded-full overflow-hidden border border-white/25 cursor-pointer flex items-center justify-center bg-gradient-to-tr from-rose-500 via-amber-400 to-indigo-500"
                      >
                        <input
                          type="color"
                          value={backgroundColor}
                          onChange={(e) => setBackgroundColor(e.target.value)}
                          className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Actions: Primary PNG + Secondary SVG */}
              <div className="px-5 py-3.5 border-t border-white/[0.07] bg-[#12141B] flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={Boolean(exportingFormat)}
                  onClick={() => void handleRunExport('png')}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-accent hover:bg-accent-light text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {exportingFormat === 'png' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {t('card.exportPngBtn', { defaultValue: 'Export PNG' })}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportingFormat)}
                  onClick={() => void handleRunExport('svg')}
                  title={t('card.exportSvgBtn', { defaultValue: 'SVG' })}
                  className="py-2.5 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-white/80 hover:text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {exportingFormat === 'svg' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : null}
                  <span>SVG</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    portalTarget,
  );
}
