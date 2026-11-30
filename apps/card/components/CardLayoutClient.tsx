'use client';

import { useTranslations } from 'next-intl';
import { useCardStore } from '@haveabreak/card/store';
import { useEffect, Suspense } from 'react';
import { Plus, Library, Sparkles, Settings } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import NeumorphicBottomNav from '@haveabreak/ui/components/NeumorphicBottomNav';
import { usePathname } from '@/i18n/routing';

export default function CardLayoutClient({
  children,
  modals,
}: {
  children: React.ReactNode;
  modals?: React.ReactNode;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const { isLoading, loadData } = useCardStore();
  const isFeedRoot = pathname === '/card' || pathname === '/card/';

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
      label: t('card.addBook'),
      variant: 'action' as const,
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
    </div>
  );
}
