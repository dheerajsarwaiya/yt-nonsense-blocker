import { Toaster } from "@07-YT-Nonsense-blocker-extension/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import {
  HeadContent,
  Outlet,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

import Header from "@/components/header";
import { ThemeProvider } from "@/components/theme-provider";
import type { trpc } from "@/utils/trpc";

import "../index.css";

export interface RouterAppContext {
  trpc: typeof trpc;
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
  component: RootComponent,
  head: () => ({
    meta: [
      { title: "NonsenseFlag — the context layer for YouTube" },
      {
        name: "description",
        content:
          "Community-verified context labels for AI slop, deepfakes, and misleading YouTube videos. Upvote-only. It informs, it never blocks.",
      },
      {
        property: "og:title",
        content: "NonsenseFlag — the context layer for YouTube",
      },
      { property: "og:url", content: "https://nonsenseflag.com" },
      {
        property: "og:description",
        content:
          "Community-verified context for AI slop, deepfakes, and misleading videos — right under the title.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
  }),
});

const MARKETING_ROUTES = new Set(["/", "/privacy"]);

function RootComponent() {
  // Marketing pages own their own nav + full-document scroll, so skip the app's
  // dev header and the fixed-height grid there.
  const isMarketing = useRouterState({
    select: (s) => MARKETING_ROUTES.has(s.location.pathname),
  });

  return (
    <>
      <HeadContent />
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        disableTransitionOnChange
        storageKey="vite-ui-theme"
      >
        {isMarketing ? (
          <Outlet />
        ) : (
          <div className="grid grid-rows-[auto_1fr] h-svh">
            <Header />
            <Outlet />
          </div>
        )}
        <Toaster richColors />
      </ThemeProvider>
      <TanStackRouterDevtools position="bottom-left" />
      <ReactQueryDevtools position="bottom" buttonPosition="bottom-right" />
    </>
  );
}
