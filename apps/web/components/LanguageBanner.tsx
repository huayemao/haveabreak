'use client';

import { useEffect, useRef } from 'react';
import { useLocale } from 'next-intl';
import { useRouter, usePathname } from '@/i18n/routing';
import { LOCALE_STORAGE_KEY, isValidLocale, persistUserLocale } from '@/i18n';
import { useNavbar } from '@/context/NavbarContext';
import { toast } from 'sonner';

const localeNames: Record<string, string> = {
  en: 'English',
  zh: '中文',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  ja: '日本語',
  ko: '한국어',
  ru: 'Русский',
  pt: 'Português',
  it: 'Italiano',
};

export default function LanguageBanner() {
  const currentLocale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { isHidden } = useNavbar();
  const toastShownRef = useRef(false);

  useEffect(() => {
    // 1. If user already has a stored preference, ensure it is synced to the cookie
    //    so future visits to unprefixed entry routes redirect directly on the server.
    //    Never force-redirect explicit /[lang]/... URLs on the client.
    const storedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(storedLocale)) {
      persistUserLocale(storedLocale);
      return;
    }

    // 2. Check if banner was dismissed persistently or navbar is hidden
    if (isHidden || toastShownRef.current) return;
    if (localStorage.getItem('language-banner-dismissed')) return;

    const browserLang = navigator.language.split(/[-_]/)[0].toLowerCase();
    if (browserLang === currentLocale || !isValidLocale(browserLang)) return;

    toastShownRef.current = true;

    const targetName = localeNames[browserLang] ?? browserLang;
    const title =
      currentLocale === 'en'
        ? `Switch to ${targetName}?`
        : `是否切换到 ${targetName}?`;
    const description =
      currentLocale === 'en'
        ? `We detected your browser language is ${targetName}.`
        : `我们检测到您的浏览器语言为 ${targetName}。`;

    toast(title, {
      description,
      duration: Infinity,
      action: {
        label: currentLocale === 'en' ? 'Switch' : '切换',
        onClick: () => {
          persistUserLocale(browserLang);
          router.replace(pathname, { locale: browserLang });
        },
      },
      onDismiss: () => {
        localStorage.setItem('language-banner-dismissed', 'true');
      },
      cancel: {
        label: currentLocale === 'en' ? 'Dismiss' : '忽略',
        onClick: () => {
          localStorage.setItem('language-banner-dismissed', 'true');
        },
      },
    });
  }, [currentLocale, isHidden, pathname, router]);

  return null;
}
