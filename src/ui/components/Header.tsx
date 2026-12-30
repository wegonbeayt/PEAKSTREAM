import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BookMarked,
  CalendarDays,
  ChevronDown,
  Compass,
  Download,
  Film,
  History,
  Home,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Tv,
  UserRound
} from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle
} from "@fishy/ui";
import { useInstallPrompt } from "@/shared/installPrompt";
import { createPlayHandler } from "@/shared/navigation/watchNavigation";
import type { ContentCard } from "@content/contentMetadata";
import { ContentModal } from "./ContentModal";
import { SearchPanel } from "./SearchPanel";

export type NavItem = { label: string; href: string; icon: typeof Home };

const HOME: NavItem = { label: "Home", href: "/home", icon: Home };
const FILMS: NavItem = { label: "Films", href: "/movies", icon: Film };
const SERIES: NavItem = { label: "Series", href: "/tv-shows", icon: Tv };
const WATCHLIST: NavItem = { label: "Watchlist", href: "/bookmark", icon: BookMarked };
const DISCOVER: NavItem = { label: "Discover", href: "/discover", icon: Compass };

const primaryNav = [HOME, FILMS, SERIES, WATCHLIST];
const browseNav: NavItem[] = [
  DISCOVER,
  { label: "Anime", href: "/anime", icon: Sparkles },
  { label: "Picks", href: "/best", icon: Star },
  { label: "Releases", href: "/releases", icon: CalendarDays },
  { label: "History", href: "/history", icon: History }
];
const allPages: NavItem[] = [
  ...primaryNav,
  ...browseNav,
  { label: "DMCA & Legal", href: "/dmca", icon: ShieldAlert }
];

function Brand() {
  return (
    <Link
      to="/home"
      aria-label="PeakStream home"
      className="wordmark focus-ring rounded-md pt-0.5 text-[2.25rem] text-foreground"
    >
      PeakStream
    </Link>
  );
}

function useIsActive() {
  const { pathname } = useLocation();
  return (href: string) => pathname.startsWith(href);
}

function MobileNavLink({
  item,
  tab = false,
  onNavigate
}: {
  item: NavItem;
  tab?: boolean;
  onNavigate?: () => void;
}) {
  const isActive = useIsActive();
  const active = isActive(item.href);
  return (
    <Link
      to={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`focus-ring flex min-h-11 items-center rounded-xl font-semibold transition-colors ${
        tab
          ? "min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-1 text-[10px] leading-none"
          : "gap-3 px-3 text-sm"
      } ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"} ${
        active && !tab ? "bg-foreground/10" : ""
      }`}
    >
      <item.icon className={tab ? "h-5 w-5 shrink-0" : "h-4.5 w-4.5 shrink-0"} />
      <span className="max-w-full truncate">{item.label}</span>
    </Link>
  );
}

function useHeaderScroll() {
  const [state, setState] = useState({ scrolled: false, hidden: false });
  useEffect(() => {
    let previous = window.scrollY;
    const onScroll = () => {
      const current = window.scrollY;
      if (Math.abs(current - previous) < 6 && current > 0) return;
      const next = { scrolled: current > 24, hidden: current > 160 && current > previous };
      previous = current;
      setState((old) =>
        old.scrolled === next.scrolled && old.hidden === next.hidden ? old : next
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return state;
}

export function Header() {
  const { isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const navigate = useNavigate();
  const openSignIn = () =>
    navigate("/sign-in", {
      state: { from: window.location.pathname + window.location.search }
    });
  const isActive = useIsActive();
  const { scrolled, hidden } = useHeaderScroll();
  const install = useInstallPrompt();
  const searchFieldRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const [navIndicator, setNavIndicator] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchOffset, setSearchOffset] = useState(12);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState<ContentCard | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const updateIndicator = () => {
      const activeItem = nav.querySelector<HTMLElement>('.nav-pill-item[data-current="true"]');
      if (!activeItem) {
        setNavIndicator(null);
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();
      setNavIndicator({
        left: itemRect.left - navRect.left,
        top: itemRect.top - navRect.top,
        width: itemRect.width,
        height: itemRect.height
      });
    };

    updateIndicator();
    const observer = new ResizeObserver(updateIndicator);
    observer.observe(nav);
    Array.from(nav.children).forEach((child) => observer.observe(child));
    window.addEventListener("resize", updateIndicator);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [pathname]);

  const openSearch = () => {
    const field = searchFieldRef.current?.getBoundingClientRect();
    if (field?.width) {
      setSearchOffset(document.documentElement.clientWidth - field.right);
    }
    setSearchOpen(true);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing = target?.matches("input, textarea, select, [contenteditable='true']");
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
      if (event.key === "/" && !editing) {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <a className="skip-to-content" href="#main-content">
        Skip to content
      </a>
      <header
        data-fishy-navigation="desktop"
        data-scrolled={scrolled}
        data-hidden={hidden}
        className="app-header"
      >
        <Brand />
        <nav ref={navRef} className="nav-pill ml-2" aria-label="Primary navigation">
          <span
            aria-hidden="true"
            className="nav-pill-indicator"
            style={navIndicator ?? { opacity: 0 }}
          />
          {primaryNav.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              data-current={isActive(item.href)}
              aria-current={isActive(item.href) ? "page" : undefined}
              className="nav-pill-item max-lg:px-3"
            >
              {item.label}
            </Link>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger
              className="nav-pill-item max-lg:px-3"
              data-current={browseNav.some((item) => isActive(item.href))}
            >
              Browse
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent sideOffset={12} className="w-52">
              {browseNav.map((item) => (
                <DropdownMenuItem key={item.href} render={<Link to={item.href} />}>
                  <item.icon className="text-muted-foreground" />
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Button
            ref={searchFieldRef}
            variant="ghost"
            onClick={openSearch}
            aria-label="Search films and series"
            aria-keyshortcuts="/ Meta+K Control+K"
            className="h-9.5 justify-start gap-2.5 border-foreground/16 bg-foreground/3 px-3 text-[0.8125rem] font-normal text-muted-foreground lg:w-52 xl:w-70"
          >
            <Search className="size-4" />
            <span className="hidden lg:inline">Search films and series</span>
            <kbd className="ml-auto hidden rounded-md border border-foreground/16 px-1.5 font-sans text-[11px] leading-4.5 lg:inline">
              /
            </kbd>
          </Button>
          <span className="mx-2 hidden h-5 w-px bg-foreground/14 lg:block" aria-hidden="true" />
          {install ? (
            <Button
              variant="ghost"
              onClick={install}
              aria-label="Install PeakStream"
              className="gap-2 px-3 font-semibold text-foreground/85"
            >
              <Download className="size-4" />
              <span className="hidden xl:inline">Install</span>
            </Button>
          ) : null}
          {isSignedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" aria-label="Account" />}
              >
                <UserRound className="size-4.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={12} className="w-52">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="truncate px-3">
                    {user?.firstName ?? "Account"}
                  </DropdownMenuLabel>
                  <DropdownMenuItem variant="destructive" onClick={() => signOut()}>
                    <LogOut />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              variant="ghost"
              onClick={openSignIn}
              aria-label="Sign in"
              className="gap-2 px-3 font-semibold text-foreground/85"
            >
              <UserRound className="size-4" />
              <span className="hidden xl:inline">Sign in</span>
            </Button>
          )}
        </div>
      </header>

      <header className="app-topbar">
        <Brand />
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11"
            onClick={openSearch}
            aria-label="Search"
          >
            <Search className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </Button>
        </div>
      </header>
      <nav data-fishy-navigation="mobile" className="app-bottom-nav" aria-label="Mobile navigation">
        <div className="mx-auto flex max-w-md items-stretch justify-between gap-1">
          <MobileNavLink item={HOME} tab />
          <MobileNavLink item={DISCOVER} tab />
          <Button
            variant="ghost"
            className="h-auto min-h-11 min-w-0 flex-1 flex-col gap-1 px-1 py-1 text-[10px] leading-none font-semibold text-muted-foreground"
            onClick={openSearch}
            aria-label="Search"
          >
            <Search className="size-5 shrink-0" />
            <span>Search</span>
          </Button>
          <MobileNavLink item={WATCHLIST} tab />
          <Button
            variant="ghost"
            className="h-auto min-h-11 min-w-0 flex-1 flex-col gap-1 px-1 py-1 text-[10px] leading-none font-semibold text-muted-foreground"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5 shrink-0" />
            <span>More</span>
          </Button>
        </div>
      </nav>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="right"
          data-content-modal="true"
          className="max-h-dvh w-[min(22rem,calc(100vw-1rem))] overflow-y-auto border-foreground/12 bg-background p-4"
        >
          <SheetHeader className="mb-5">
            <SheetTitle>
              <Brand />
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-1">
            {[FILMS, SERIES, ...browseNav.filter((item) => item !== DISCOVER)].map((item) => (
              <MobileNavLink key={item.href} item={item} onNavigate={() => setMenuOpen(false)} />
            ))}
            <div className="my-4 border-t border-foreground/12" />
            {install ? (
              <Button
                variant="ghost"
                className="h-11 w-full justify-start gap-3 px-3 font-semibold text-muted-foreground"
                onClick={install}
              >
                <Download className="h-4.5 w-4.5" />
                Install app
              </Button>
            ) : null}
            {isSignedIn ? (
              <Button
                variant="ghost"
                className="h-11 w-full justify-start gap-3 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => signOut()}
              >
                <LogOut className="h-4.5 w-4.5" />
                Sign out
              </Button>
            ) : (
              <Button className="mt-4 w-full" onClick={openSignIn}>
                Sign in
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <SearchPanel
        open={searchOpen}
        onOpenChange={setSearchOpen}
        rightOffset={searchOffset}
        pages={allPages}
        onNavigate={(href) => {
          setSearchOpen(false);
          navigate(href);
        }}
        onSelectTitle={(title) => {
          setSearchOpen(false);
          setSelectedTitle(title);
        }}
      />
      {selectedTitle ? (
        <ContentModal
          content={selectedTitle}
          isOpen
          onClose={() => setSelectedTitle(null)}
          onPlay={createPlayHandler(navigate)}
        />
      ) : null}
    </>
  );
}
