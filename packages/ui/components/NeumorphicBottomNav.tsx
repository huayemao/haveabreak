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
  onClick?: () => void;
}

interface NeumorphicBottomNavProps {
  items: NavItem[];
}

export default function NeumorphicBottomNav({ items }: NeumorphicBottomNavProps) {
  const pathname = usePathname();

  const isActive = (item: NavItem) => {
    const normalizePath = (p: string) => p.replace(/\/$/, '') || '/';
    const checkPath = item.activePath || item.href;
    const normalizedPathname = normalizePath(pathname);
    const normalizedCheckPath = normalizePath(checkPath);
    return (
      normalizedPathname === normalizedCheckPath ||
      normalizedPathname.endsWith(normalizedCheckPath)
    );
  };

  return (
    <div className="fixed bottom-4 md:bottom-8 left-1/2 -translate-x-1/2 z-[50] flex items-center p-2 rounded-full bg-bg-base/92 backdrop-blur-lg shadow-extruded border border-white/[0.04]">
      {items.map((item, index) => (
        <React.Fragment key={item.href}>
          {index > 0 && <div className="w-px h-5 bg-fg-muted/15 mx-1.5" />}

          {item.variant === 'action' ? (
            item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                aria-label={item.label}
                title={item.label}
                className="flex items-center justify-center w-11 h-11 rounded-full bg-bg-base text-accent shadow-extruded-sm hover:scale-105 active:shadow-inset active:scale-95 transition-all cursor-pointer"
              >
                {item.icon}
              </button>
            ) : (
              <Link
                href={item.href}
                className="flex items-center justify-center w-11 h-11 rounded-full bg-bg-base text-accent shadow-extruded-sm hover:scale-105 active:shadow-inset active:scale-95 transition-all"
                title={item.label}
              >
                {item.icon}
              </Link>
            )
          ) : (
            <Link
              href={item.href}
              className={cn(
                'flex items-center gap-2 px-5 py-2.5 rounded-full transition-all',
                isActive(item)
                  ? 'bg-accent text-white shadow-extruded-sm'
                  : 'text-fg-muted hover:text-fg-primary active:shadow-inset-sm',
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
