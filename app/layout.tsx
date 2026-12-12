import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/site-header";
import { SiteWarningBanner } from "@/components/site-warning-banner";
import { resolveStickerCdnHost } from "@/lib/sticker-cdn-host";
import "./globals.css";

export const metadata: Metadata = {
  title: "猫猫冲表情站",
  description: "一个轻量、可复制、可下载的中文表情包图库",
  applicationName: "猫猫冲表情站",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/favicon-64.png",
    apple: "/apple-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "猫猫冲表情站",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0f14" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const imageHost = resolveStickerCdnHost(process.env.NEXT_PUBLIC_STICKER_CDN_HOST);

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      {imageHost && (
        <head>
          <link rel="preconnect" href={`https://${imageHost}`} crossOrigin="" />
          <link rel="dns-prefetch" href={`https://${imageHost}`} />
        </head>
      )}
      <body>
        <div id="web_bg" aria-hidden="true" />
        <Providers>
          <div className="relative z-10 flex min-h-dvh flex-col">
            <Suspense fallback={<HeaderFallback />}>
              <SiteHeader />
            </Suspense>
            <Suspense fallback={null}>
              <SiteWarningBanner />
            </Suspense>
            <main className="app-shell flex-1">
              {children}
            </main>
          </div>
        </Providers>
      </body>
    </html>
  );
}

function HeaderFallback() {
  return (
    <header className="liquid-header sticky top-0 z-40">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-xl bg-default-200/70" />
          <span className="font-semibold tracking-tight">猫猫冲表情站</span>
        </div>
        <span className="h-9 w-24 animate-pulse rounded-full bg-default-200/70" />
      </div>
    </header>
  );
}
