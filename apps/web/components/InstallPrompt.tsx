'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn, isTauriBuild } from '@/lib/utils';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallPromptProps {
  appId?: string;
}

export default function InstallPrompt({ appId = '' }: InstallPromptProps) {
  const t = useTranslations();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const iconUrl = appId ? `/api/${appId}/icon?size=64` : '/api/icon?size=64';

  const getAppTitle = () => {
    if (!appId) return '';
    const titleKeys = [`${appId}.pageTitle`, `${appId}.appTitle`, `${appId}.title`];
    for (const key of titleKeys) {
      try {
        if (typeof (t as { has?: (k: string) => boolean }).has === 'function' && !(t as { has: (k: string) => boolean }).has(key)) {
          continue;
        }
        const title = t(key);
        if (title && title !== key) return title;
      } catch {
        continue;
      }
    }
    return '';
  };

  useEffect(() => {
    if (isTauriBuild) return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);

      if (!dismissed) {
        setShowPrompt(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, [dismissed]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      setShowPrompt(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setDismissed(true);
  };

  if (!deferredPrompt || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {showPrompt && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className={cn(
            'fixed left-4 right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-6 sm:left-auto sm:right-6 sm:w-80 z-[95]',
            'bg-bg-base/95 backdrop-blur-xl shadow-extruded border border-[var(--neu-border)] p-4 rounded-2xl'
          )}
        >
          <div className="flex items-start gap-3">
            <img
              src={iconUrl}
              alt="App Icon"
              className="w-10 h-10 rounded-xl bg-bg-base shadow-extruded-sm flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              {getAppTitle() && (
                <span className="text-xs text-fg-muted block mb-0.5 truncate">{getAppTitle()}</span>
              )}
              <h3 className="font-semibold text-fg-primary text-sm mb-1">
                {t('install.title', { defaultValue: 'Install App' })}
              </h3>
              <p className="text-xs text-fg-muted mb-3">
                {t('install.description', { defaultValue: 'Add this app to your home screen for the best experience' })}
              </p>
              <button
                type="button"
                onClick={handleInstall}
                className="neumorphic-button-primary px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 w-full justify-center cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {t('install.button', { defaultValue: 'Install' })}
              </button>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install prompt"
              className="text-fg-muted hover:text-fg-primary transition-colors p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}