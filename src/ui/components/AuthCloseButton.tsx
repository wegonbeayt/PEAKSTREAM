import { X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@fishy/ui";

/** Leaves the sign-in screens for the page they were opened from, or Home when that is unknown. */
export function AuthCloseButton() {
  const navigate = useNavigate();
  const state = useLocation().state as { from?: string } | null;

  return (
    <Button
      variant="ghost"
      size="icon"
      className="round-control fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-20 size-11 md:top-6 md:right-6"
      onClick={() => navigate(state?.from ?? "/home", { replace: true })}
      aria-label="Close"
    >
      <X className="size-5" />
    </Button>
  );
}
