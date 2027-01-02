import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, type ComponentType } from "react";
import { isNativePlatform } from "@fishy/mobile";
import { applyFishyTheme } from "@fishy/ui";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { App } from "./App";
import { GlobalBookmarkProvider } from "../features/library/useBookmark";
import { WatchProgressProvider } from "../features/library/useWatchProgress";
import { AppSettingsProvider } from "../features/settings/useAppSettings";
import { trackPageView, withoutQuery } from "../shared/analytics";
import { clearSignInLeftovers } from "../shared/storage/browserStorage";
import { ErrorBoundary } from "../ui/components/ErrorScreen";
import { Footer } from "../ui/components/Footer";
import "../index.css";

const pageLoaders: Array<() => Promise<unknown>> = [];

/** Splits a page into its own file, fetched on first visit or when the browser is idle. */
function lazyPage<Module, Props>(
  load: () => Promise<Module>,
  pick: (module: Module) => ComponentType<Props>
) {
  pageLoaders.push(load);
  return lazy(async () => ({ default: pick(await load()) }));
}

const MediaBrowsePage = lazyPage(
  () => import("../pages/MediaBrowsePage"),
  (page) => page.MediaBrowsePage
);
const SearchPage = lazyPage(
  () => import("../pages/SearchPage"),
  (page) => page.SearchPage
);
const CollectionPage = lazyPage(
  () => import("../pages/CollectionPage"),
  (page) => page.CollectionPage
);
const OwnersPicksPage = lazyPage(
  () => import("../pages/OwnersPicksPage"),
  (page) => page.OwnersPicksPage
);
const BookmarkPage = lazyPage(
  () => import("../pages/BookmarkPage"),
  (page) => page.BookmarkPage
);
const ReleaseCalendarPage = lazyPage(
  () => import("../pages/ReleaseCalendarPage"),
  (page) => page.ReleaseCalendarPage
);
const WatchHistoryPage = lazyPage(
  () => import("../pages/WatchHistoryPage"),
  (page) => page.WatchHistoryPage
);
const RecommendationsPage = lazyPage(
  () => import("../pages/RecommendationsPage"),
  (page) => page.RecommendationsPage
);
const SettingsPage = lazyPage(
  () => import("../pages/SettingsPage"),
  (page) => page.SettingsPage
);
const DmcaPage = lazyPage(
  () => import("../pages/DmcaPage"),
  (page) => page.DmcaPage
);

// The players are large, so only load them when something is played.
const WatchPage = lazy(() =>
  import("../pages/WatchPage").then((page) => ({ default: page.WatchPage }))
);

window.addEventListener("load", () => {
  window.setTimeout(() => {
    for (const load of pageLoaders) void load().catch(() => {});
  }, 4000);
});

// After a new release the old page files are gone, so an open tab needs the new version.
window.addEventListener("vite:preloadError", (event) => {
  const lastReload = Number(sessionStorage.getItem("peakstream:reloaded-at") ?? 0);
  if (Date.now() - lastReload < 60_000) return;
  event.preventDefault();
  sessionStorage.setItem("peakstream:reloaded-at", String(Date.now()));
  window.location.reload();
});

clearSignInLeftovers();

const isNativeShell = isNativePlatform();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}

applyFishyTheme({
  mode: "dark",
  density:
    isNativeShell || window.matchMedia("(max-width: 768px)").matches ? "touch" : "comfortable"
});

function AnalyticsRouteTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  return null;
}

function RoutedApp() {
  const location = useLocation();
  return (
    <>
      <AnalyticsRouteTracker />
      <GlobalBookmarkProvider>
        <WatchProgressProvider>
          <Suspense fallback={<LoadingScreen />}>
            <Routes
              location={
                location.pathname === "/settings"
                  ? (location.state?.backgroundLocation ?? {
                      ...location,
                      pathname: "/home",
                      search: "",
                      hash: ""
                    })
                  : location
              }
            >
              <Route path="/watch/:id" element={<WatchPage />} />
              <Route path="/movies" element={<MediaBrowsePage mode="movie" />} />
              <Route path="/tv-shows" element={<MediaBrowsePage mode="tv" />} />
              <Route path="/anime" element={<MediaBrowsePage mode="anime" />} />
              <Route path="/collections/:slug" element={<CollectionPage />} />
              <Route path="/best" element={<OwnersPicksPage />} />
              <Route path="/bookmark" element={<BookmarkPage />} />
              <Route path="/releases" element={<ReleaseCalendarPage />} />
              <Route path="/history" element={<WatchHistoryPage />} />
              <Route path="/recommendations" element={<RecommendationsPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/discover" element={<App />} />
              <Route path="/dmca" element={<DmcaPage />} />
              <Route path="/home" element={<App />} />
              <Route path="/" element={<Navigate to="/home" replace />} />
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          </Suspense>
          <Footer />
          {location.pathname === "/settings" ? (
            <Suspense fallback={null}>
              <SettingsPage />
            </Suspense>
          ) : null}
        </WatchProgressProvider>
      </GlobalBookmarkProvider>
    </>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="relative flex h-12 w-12 items-center justify-center">
          <div className="absolute inset-0 rounded-xl bg-primary/20 animate-pulse" />
          <div className="absolute inset-0 rounded-xl border-2 border-primary/40 animate-pulse" />
          <div className="h-5 w-5 border-2 border-primary border-t-transparent rounded-full animate-spin relative z-10" />
        </div>
        <span className="text-xs font-medium tracking-wide text-muted-foreground">
          Loading PeakStream…
        </span>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <>
    <AppSettingsProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <RoutedApp />
        </ErrorBoundary>
      </BrowserRouter>
    </AppSettingsProvider>
    <Analytics beforeSend={withoutQuery} />
  </>
);
