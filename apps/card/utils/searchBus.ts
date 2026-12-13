'use client';

export interface OpenCardSearchDetail {
  bookId?: string | null;
  initialQuery?: string;
}

const SEARCH_EVENT_NAME = 'quotelite:open-search';

export function openCardSearch(detail: OpenCardSearchDetail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<OpenCardSearchDetail>(SEARCH_EVENT_NAME, { detail }),
  );
}

export function subscribeCardSearch(
  handler: (detail: OpenCardSearchDetail) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (e: Event) => {
    const ce = e as CustomEvent<OpenCardSearchDetail>;
    handler(ce.detail || {});
  };
  window.addEventListener(SEARCH_EVENT_NAME, listener);
  return () => window.removeEventListener(SEARCH_EVENT_NAME, listener);
}
