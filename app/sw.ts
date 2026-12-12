/// <reference lib="webworker" />
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import {
  CacheFirst,
  CacheableResponsePlugin,
  ExpirationPlugin,
  NetworkOnly,
  Serwist,
} from "serwist";
import { resolveStickerCdnHost } from "@/lib/sticker-cdn-host";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const stickerHost = resolveStickerCdnHost(process.env.NEXT_PUBLIC_STICKER_CDN_HOST);
const keyPrefix = process.env.NEXT_PUBLIC_STICKER_KEY_PREFIX;
const previewPath = keyPrefix ? `/${keyPrefix}/previews/` : "/previews/";
const PREVIEW_CACHE_NAME = "sticker-previews-v3";
const SECONDS_PER_DAY = 60 * 60 * 24;
const PREVIEW_CACHE_MAX_ENTRIES = 80;
const PREVIEW_CACHE_MAX_AGE_DAYS = 3;
const PREVIEW_CACHE_MAX_AGE_SECONDS =
  SECONDS_PER_DAY * PREVIEW_CACHE_MAX_AGE_DAYS;
const DEPRECATED_CACHES = [
  "r2-stickers-v1",
  "r2-previews-v1",
  "r2-previews-v2",
  "next-image-v1",
  "next-image",
  "static-image-assets",
  "static-js-assets",
  "static-style-assets",
  "static-font-assets",
  "static-data-assets",
  "next-static-js-assets",
  "next-data",
  "apis",
  "pages",
  "pages-rsc",
  "pages-rsc-prefetch",
  "others",
  "cross-origin",
  "google-fonts-webfonts",
  "google-fonts-stylesheets",
] as const;

const dynamicPaths: RuntimeCaching = {
  matcher: ({ url, sameOrigin }) =>
    sameOrigin &&
    (url.pathname.startsWith("/api/") ||
      url.pathname.startsWith("/admin") ||
      url.pathname.startsWith("/submit") ||
      url.pathname.startsWith("/login")),
  handler: new NetworkOnly(),
};

const stickerPreviews: RuntimeCaching = {
  matcher: ({ url }) =>
    url.hostname === stickerHost &&
    url.pathname.startsWith(previewPath) &&
    /\.(webp|gif)$/i.test(url.pathname),
  handler: new CacheFirst({
    cacheName: PREVIEW_CACHE_NAME,
    plugins: [
      new ExpirationPlugin({
        maxEntries: PREVIEW_CACHE_MAX_ENTRIES,
        maxAgeSeconds: PREVIEW_CACHE_MAX_AGE_SECONDS,
        purgeOnQuotaError: true,
      }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
};

const stickerOriginals: RuntimeCaching = {
  matcher: ({ url }) =>
    url.hostname === stickerHost &&
    !url.pathname.startsWith(previewPath) &&
    /\.(png|webp|jpe?g|gif|avif)$/i.test(url.pathname),
  handler: new NetworkOnly(),
};

const runtimeCaching: RuntimeCaching[] = [
  dynamicPaths,
  stickerPreviews,
  stickerOriginals,
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
});

function cleanDeprecatedCaches() {
  return Promise.all(
    DEPRECATED_CACHES.map((cacheName) => caches.delete(cacheName)),
  );
}

self.addEventListener("activate", (event) => {
  event.waitUntil(cleanDeprecatedCaches());
});

serwist.addEventListeners();
