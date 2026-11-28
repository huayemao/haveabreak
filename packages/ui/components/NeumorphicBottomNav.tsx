'use client';

import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@haveabreak/utils/lib/utils';
import React from 'react';

export interface NavItem {
  href: string;
  icon: React.ReactNode;
  label: string;
  variant?: 'default' | 'action';
  activePath?: string;
}

interface NeumorphicBottomNavProps {
  items: NavItem[];
  variant?: 'neumorphic' | 'spotlight';
}

export default function NeumorphicBottomNav({
  items,
  variant = 'neumorphic',
}: NeumorphicBottomNavProps) {
  const pathname = usePathname();
  const isSpotlight = variant === 'spotlight';

  const isActive = (item: NavItem) => {
    const normalizePath = (p: string) => p.replace(/\/$/, '') || '/';
    const checkPath = item.activePath || item.href;
    const normalizedPathname = normalizePath(pathname);
    const normalizedCheckPath = normalizePath(checkPath);
    return normalizedPathname === normalizedCheckPath || normalizedPathname.endsWith(normalizedCheckPath);
  };

  return (
    <div
      className={cn(
        'fixed bottom-4 md:bottom-8 left-1/2 -translate-x-1/2 z-[50] flex items-center p-2 rounded-full backdrop-blur-xl transition-colors duration-300',
        isSpotlight
          ? 'bg-[#1D222E]/85 border border-white/12 shadow-[0_14px_36px_rgba(0,0,0,0.55)]'
          : 'bg-bg-base/80 shadow-extruded border border-white/5',
      )}
    >
      {items.map((item, index) => (
        <React.Fragment key={item.href}>
          {index > 0 && (
            <div
              className={cn(
                'w-px h-6 mx-2',
                isSpotlight ? 'bg-white/12' : 'bg-fg-muted/20',
              )}
            />
          )}

          {item.variant === 'action' ? (
            <Link
              href={item.href}
              className={cn(
                'flex items-center justify-center w-12 h-12 rounded-full hover:scale-110 transition-all',
                isSpotlight
                  ? 'bg-white/10 hover:bg-white/18 text-amber-200 border border-white/12 shadow-[0_4px_12px_rgba(0,0,0,0.35)]'
                  : 'bg-bg-base text-accent shadow-extruded-sm active:shadow-inset',
              )}
              title={item.label}
            >
              {item.icon}
            </Link>
          ) : (
            <Link
              href={item.href}
              className={cn(
                'flex items-center gap-2 px-6 py-3 rounded-full transition-all',
                isActive(item)
                  ? isSpotlight
                    ? 'bg-amber-400/90 text-[#1A1610] shadow-[0_4px_16px_rgba(251,191,36,0.35)] scale-105'
                    : 'bg-accent text-white shadow-extruded-sm scale-105'
                  : isSpotlight
                    ? 'text-white/65 hover:text-white'
                    : 'text-fg-muted hover:text-fg-primary',
              )}
            >
              {item.icon}
              <span className="font-bold text-sm hidden sm:inline">{item.label}</span>
            </Link>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
