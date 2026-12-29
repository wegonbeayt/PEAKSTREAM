import { useLocation } from "react-router-dom";

const CONTACT_EMAIL = "peakstream.app@gmail.com";
const FULL_SCREEN_PATHS = /^\/(watch|sign-in|sign-up)(\/|$)/;

/** Contact line under every page except the player and the sign-in screens. */
export function Footer() {
  const { pathname } = useLocation();
  if (FULL_SCREEN_PATHS.test(pathname)) return null;

  return (
    <footer className="border-t border-foreground/10 bg-background pb-23 md:pb-0">
      <div className="page-shell-wide flex flex-wrap items-center justify-between gap-x-6 py-4 text-sm text-muted-foreground">
        <span className="wordmark text-2xl text-foreground">PeakStream</span>
        <p className="flex flex-wrap items-center gap-x-1.5">
          Contact us:
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex min-h-11 items-center font-medium text-foreground underline-offset-4 hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
    </footer>
  );
}
