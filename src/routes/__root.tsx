import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { Analytics } from "@vercel/analytics/react";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { TopBar } from "@/components/top-bar";
import { initThemeFromStorage } from "@/lib/app-settings";
import appCss from "../styles.css?url";

const APP_NAME = "Calling Card";
const APP_DESCRIPTION =
  "A premium digital calling card with QR, contact save, showcase, and clear privacy controls.";
const APP_URL = "https://digital-business-card-samuelchristopher344-beep.vercel.app";

function ThemeBoot() {
  // Run as early as possible on the client
  if (typeof window !== "undefined") {
    initThemeFromStorage();
  }
  return null;
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: APP_NAME },
      { name: "description", content: APP_DESCRIPTION },
      { name: "theme-color", content: "#05070F" },
      { name: "color-scheme", content: "dark light" },

      // Open Graph (WhatsApp, Facebook, LinkedIn, etc.)
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: APP_NAME },
      { property: "og:title", content: `${APP_NAME} — Digital Business Card` },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:url", content: APP_URL },
      { property: "og:locale", content: "en_US" },

      // Twitter / X
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: `${APP_NAME} — Digital Business Card` },
      { name: "twitter:description", content: APP_DESCRIPTION },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Outfit:wght@400;500;600&display=swap",
      },
    ],
  }),
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var k='cc.app-settings.v1';var raw=localStorage.getItem(k);var theme='system';if(raw){var p=JSON.parse(raw);if(p&&p.theme)theme=p.theme;}var dark=theme==='dark'||(theme==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.dataset.mode=dark?'dark':'light';r.dataset.theme=theme;r.classList.toggle('dark',dark);r.style.colorScheme=dark?'dark':'light';}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeBoot />
        <PreviewHostBridge />
        <AuthProvider>
          <TopBar />
          <Outlet />
        </AuthProvider>
        <Analytics />
        <Scripts />
      </body>
    </html>
  ),
});
