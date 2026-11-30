/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import {
  Serwist,
  ExpirationPlugin,
  CacheFirst,
  StaleWhileRevalidate,
  NetworkFirst,
  RangeRequestsPlugin,
  CacheableResponsePlugin,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const MEDIA_EXTENSIONS = /\.(?:png|jpg|jpeg|svg|gif|webp|avif|mp4|webm|mov|ogg|mp3|wav|flac|aac|woff2?|eot|ttf|otf)(?:\?.*)?$/i;
const MEDIA_HOSTS = ['sns-img-hw.xhscdn.com', 'sns-bak-v1.xhscdn.com', 'picsum.photos'];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    cleanupOutdatedCaches: true,
  },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ url }) => url.pathname.startsWith("/api/"),
      handler: new StaleWhileRevalidate({
        cacheName: "api",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 100,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          }),
        ],
      }),
    },
    {
      matcher: ({ url }) => url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({
        cacheName: "next-static",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 300,
            maxAgeSeconds: 60 * 60 * 24 * 365,
          }),
          new CacheableResponsePlugin({
            statuses: [200],
          }),
        ],
      }),
    },
    {
      matcher: ({ request, url }) => {
        // Skip Tauri internal IPC and custom scheme requests
        if (url.protocol === 'tauri:' || url.pathname.includes('__tauri') || url.pathname.includes('ipc')) {
          return false;
        }
        // Never serve cached opaque (`status: 0`) image responses to cross-origin `mode: 'cors'` canvas fetches!
        if (request.mode === 'cors' && url.origin !== self.location.origin) {
          return false;
        }

        const isMediaDest =
          request.destination === 'image' ||
          request.destination === 'video' ||
          request.destination === 'audio' ||
          request.destination === 'font';

        const isMediaExt = MEDIA_EXTENSIONS.test(url.pathname);
        const isMediaHost = MEDIA_HOSTS.some(host => url.hostname.includes(host));

        return isMediaDest || isMediaExt || isMediaHost;
      },
      handler: new CacheFirst({
        cacheName: "assets",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 500,
            maxAgeSeconds: 60 * 60 * 24 * 365,
          }),
          new CacheableResponsePlugin({
            statuses: [0, 200],
          }),
          new RangeRequestsPlugin(),
        ],
      }),
    },
    {
      matcher: ({ request, url }) => {
        if (url.protocol === 'tauri:' || url.pathname.includes('__tauri') || url.pathname.includes('ipc')) {
          return false;
        }
        return request.mode === 'navigate';
      },
      handler: new NetworkFirst({
        cacheName: "pages",
        networkTimeoutSeconds: 3,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 50,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          }),
          new CacheableResponsePlugin({
            statuses: [200],
          }),
        ],
      }),
    },
    {
      matcher: ({ request, url }) => {
        if (
          url.protocol === 'tauri:' ||
          url.pathname.includes('__tauri') ||
          url.pathname.includes('ipc') ||
          url.pathname.startsWith('/serwist/') ||
          url.pathname === '/sw.js'
        ) {
          return false;
        }
        if (request.mode === 'cors' && url.origin !== self.location.origin) {
          return false;
        }
        return true;
      },
      handler: new NetworkFirst({
        cacheName: "others",
        networkTimeoutSeconds: 3,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 200,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          }),
          new CacheableResponsePlugin({
            statuses: [200],
          }),
        ],
      }),
    },
  ],
});

serwist.addEventListeners();

self.addEventListener('activate', (event) => {
  const activePrecacheName = serwist.precacheStrategy.cacheName;
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((cacheName) => {
            // 绝不删除当前版本刚安装好的 Serwist precache 缓存和静态媒体资源（assets）
            if (cacheName === activePrecacheName || cacheName === 'assets') {
              return false;
            }
            return (
              cacheName.startsWith('serwist-') ||
              cacheName === 'api' ||
              cacheName === 'pages' ||
              cacheName === 'others'
            );
          })
          .map((cacheName) => caches.delete(cacheName))
      );
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CLIENTS_CLAIM') {
    self.clients.claim().then(() => {
      self.clients.matchAll({ type: 'window' }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'SW_UPDATED' });
        });
      });
    });
  }
});