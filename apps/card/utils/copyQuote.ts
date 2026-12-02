'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@haveabreak/ui/components/ui/sonner';

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea + execCommand for restricted webview contexts
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/** Formats a quote with a short attribution line for pasting elsewhere. */
export function formatQuoteForCopy(
  content: string,
  book: { title?: string; author?: string } | undefined,
  locale: string,
): string {
  const text = content.trim();
  if (!book?.title) return text;
  const isCjk = /^(zh|ja)/.test(locale);
  const attribution = isCjk
    ? `——${book.author ? `${book.author}` : ''}《${book.title}》`
    : `— ${book.author ? `${book.author}, ` : ''}${book.title}`;
  return `${text}\n\n${attribution}`;
}

export function useCopyQuote(messages: { copied: string; copyFailed: string }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copyQuote = useCallback(
    async (id: string, content: string) => {
      const ok = await copyTextToClipboard(content);
      if (ok) {
        setCopiedId(id);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 1800);

        if (typeof document !== 'undefined' && !document.fullscreenElement) {
          toast.success(messages.copied);
        }
      } else if (typeof document !== 'undefined' && !document.fullscreenElement) {
        toast.error(messages.copyFailed);
      }
      return ok;
    },
    [messages.copied, messages.copyFailed],
  );

  return { copiedId, copyQuote };
}
