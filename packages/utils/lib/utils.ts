import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

declare global {
  interface Window {
    __TAURI_INTERNALS__: any;
    __TAURI__: any;
  }
}

export const isTauri = typeof window !== 'undefined' && (window.__TAURI_INTERNALS__ || window.__TAURI__);

export const isTauriBuild = process.env.NEXT_PUBLIC_TAURI_BUILD === 'true';

export function checkIsTauriMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const inTauri = isTauriBuild || Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
  if (!inTauri) return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
}

export * from './subscriptionTypes';
export * from './subscriptionEngine';