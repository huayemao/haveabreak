'use client';

import { useTranslations } from 'next-intl';
import { useCardStore } from '@haveabreak/card/store';
import { useEffect, useState, Suspense, useCallback } from 'react';
import { Plus, Library, Sparkles, Settings } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import NeumorphicBottomNav from '@haveabreak/ui/components/NeumorphicBottomNav';
import { usePathname, useRouter } from '@/i18n/routing';
import AddActionModal from './AddActionModal';
import CardSearchModal from './CardSearchModal';
import { openCardSearch, subscribeCardSearch } from '@haveabreak/card/utils/searchBus';

export default function CardLayoutClient({
  children,
  modals,
}: {
  children: React.ReactNode;
  modals?: React.ReactNode;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const { isLoading, loadData } = useCardStore();
  const isFeedRoot = pathname === '/card' || pathname === '/card/';

  const [addChooserOpen, setAddChooserOpen] = useState(false);
  const [searchState, setSearchState] = useState<{
    open: boolean;
    bookId: string | null;
    initialQuery: string;
  }>({
    open: false,
    bookId: null,
    initialQuery: '',
  });

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Scope Dark Neumorphic theme exclusively to the Card app (including portaled menus/dialogs)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-app-theme', 'card-dark');
    return () => {
      root.removeAttribute('data-app-theme');
    };
  }, []);

  // Subscribe to search bus & global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const unsub = subscribeCardSearch((detail) => {
      setSearchState({
        open: true,
        bookId: detail.bookId ?? null,
        initialQuery: detail.initialQuery ?? '',
      });
    });

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const normPath = pathname.replace(/\/$/, '');
        const currentBookId =
          normPath.endsWith('/card/library/detail') && typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('bookId')
            : null;
        openCardSearch({ bookId: currentBookId });
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      unsub();
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [pathname]);

  const handleBottomAddClick = useCallback(() => {
    const normPath = pathname.replace(/\/$/, '');
    if (normPath.endsWith('/card/library/detail') && typeof window !== 'undefined') {
      const currentBookId = new URLSearchParams(window.location.search).get('bookId');
      if (currentBookId) {
        router.push(`/card/add-quote?bookId=${encodeURIComponent(currentBookId)}`);
        return;
      }
    }
    setAddChooserOpen(true);
  }, [pathname, router]);

  if (isLoading) {
    return (
      <div className="card-theme-dark min-h-screen bg-bg-base text-fg-primary flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-fg-muted">{t('loading', { defaultValue: 'Loading...' })}</p>
        </div>
      </div>
    );
  }

  const navItems = [
    {
      href: '/card',
      icon: <Sparkles className="w-5 h-5" />,
      label: t('card.feed', { defaultValue: 'Feed' }),
      activePath: '/card',
    },
    {
      href: '/card/library',
      icon: <Library className="w-5 h-5" />,
      label: t('card.library', { defaultValue: 'Library' }),
      activePath: '/card/library',
    },
    {
      href: '/card/settings',
      icon: <Settings className="w-5 h-5" />,
      label: t('card.settings', { defaultValue: 'Settings' }),
      variant: 'action' as const,
    },
    {
      href: '/card/add-book',
      icon: <Plus className="w-6 h-6" />,
      label: t('card.addActionTitle', { defaultValue: 'Add' }),
      variant: 'action' as const,
      onClick: handleBottomAddClick,
    },
  ];

  return (
    <div className="card-theme-dark min-h-screen bg-bg-base text-fg-primary">
      <main className={isFeedRoot ? 'h-full w-full' : 'h-full max-w-7xl mx-auto px-4'}>
        <Suspense fallback={null}>
          {children}
        </Suspense>
        <AnimatePresence mode="wait">
          {modals}
        </AnimatePresence>
      </main>

      <NeumorphicBottomNav items={navItems} />

      <AddActionModal
        isOpen={addChooserOpen}
        onClose={() => setAddChooserOpen(false)}
      />

      <CardSearchModal
        isOpen={searchState.open}
        onClose={() => setSearchState((prev) => ({ ...prev, open: false }))}
        initialBookId={searchState.bookId}
        initialQuery={searchState.initialQuery}
      />
    </div>
  );
}
