import { createRoot } from "react-dom/client";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ComponentType,
  type ReactNode
} from "react";
import { isNativePlatform } from "@fishy/mobile";
import { ClerkFailed, ClerkLoading, ClerkProvider, useAuth } from "@clerk/react";
import { applyFishyTheme } from "@fishy/ui";
import { ConvexProviderWithAuth, ConvexReactClient } from "convex/react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { App } from "./App";
import { GlobalBookmarkProvider } from "../features/library/useBookmark";
import { WatchProgressProvider } from "../features/library/useWatchProgress";
import { AppSettingsProvider } from "../features/settings/useAppSettings";
import { trackPageView } from "../shared/analytics";
import { ErrorBoundary, ErrorScreen } from "../ui/components/ErrorScreen";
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
const SignInPage = lazyPage(
  () => import("../pages/SignInPage"),
  (page) => page.SignInPage
);
const SignUpPage = lazyPage(
  () => import("../pages/SignUpPage"),
  (page) => page.SignUpPage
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

const isNativeShell = isNativePlatform();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in environment");
}

const convexUrl = import.meta.env.VITE_CONVEX_URL;
if (!convexUrl) {
  throw new Error("Missing VITE_CONVEX_URL in environment");
}

const convex = new ConvexReactClient(convexUrl);

applyFishyTheme({
  mode: "dark",
  density:
    isNativeShell || window.matchMedia("(max-width: 768px)").matches ? "touch" : "comfortable"
});

function useStableConvexClerkAuth() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const getTokenRef = useRef(getToken);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
      try {
        return await getTokenRef.current({
          template: "convex",
          skipCache: forceRefreshToken
        });
      } catch {
        return null;
      }
    },
    []
  );

  return useMemo(
    () => ({
      isLoading: !isLoaded,
      isAuthenticated: isSignedIn ?? false,
      fetchAccessToken
    }),
    [fetchAccessToken, isLoaded, isSignedIn]
  );
}

function AnalyticsRouteTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  return null;
}

/** Holds back pages that show or save personal data until the viewer is known. */
function AccountPage({
  children,
  worksSignedOut = false
}: {
  children: ReactNode;
  worksSignedOut?: boolean;
}) {
  const { isLoaded } = useAuth();
  if (isLoaded) return children;

  return (
    <>
      <ClerkLoading>
        <LoadingScreen />
      </ClerkLoading>
      <ClerkFailed>
        {worksSignedOut ? (
          children
        ) : (
          <ErrorScreen
            title="Your account could not load"
            description="The sign-in service did not load. Check your connection or ad blocker, then reload."
          />
        )}
      </ClerkFailed>
    </>
  );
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
              <Route path="/sign-in/*" element={<SignInPage />} />
              <Route path="/sign-up/*" element={<SignUpPage />} />
              <Route
                path="/watch/:id"
                element={
                  <AccountPage worksSignedOut>
                    <WatchPage />
                  </AccountPage>
                }
              />
              <Route path="/movies" element={<MediaBrowsePage mode="movie" />} />
              <Route path="/tv-shows" element={<MediaBrowsePage mode="tv" />} />
              <Route path="/anime" element={<MediaBrowsePage mode="anime" />} />
              <Route path="/collections/:slug" element={<CollectionPage />} />
              <Route path="/best" element={<OwnersPicksPage />} />
              <Route
                path="/bookmark"
                element={
                  <AccountPage>
                    <BookmarkPage />
                  </AccountPage>
                }
              />
              <Route
                path="/releases"
                element={
                  <AccountPage>
                    <ReleaseCalendarPage />
                  </AccountPage>
                }
              />
              <Route
                path="/history"
                element={
                  <AccountPage>
                    <WatchHistoryPage />
                  </AccountPage>
                }
              />
              <Route
                path="/recommendations"
                element={
                  <AccountPage>
                    <RecommendationsPage />
                  </AccountPage>
                }
              />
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
            <AccountPage>
              <Suspense fallback={null}>
                <SettingsPage />
              </Suspense>
            </AccountPage>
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

function AppShell() {
  return (
    <ConvexProviderWithAuth client={convex} useAuth={useStableConvexClerkAuth}>
      <AppSettingsProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <RoutedApp />
          </ErrorBoundary>
        </BrowserRouter>
      </AppSettingsProvider>
    </ConvexProviderWithAuth>
  );
}

createRoot(document.getElementById("root")!).render(
  <ClerkProvider
    publishableKey={publishableKey}
    signInUrl="/sign-in"
    signUpUrl="/sign-up"
    afterSignOutUrl="/home"
    appearance={{
      variables: {
        colorPrimary: "#ffffff",
        borderRadius: "0.75rem",
        fontFamily: "Archivo, system-ui, sans-serif"
      }
    }}
  >
    <AppShell />
    <Analytics />
  </ClerkProvider>
);
