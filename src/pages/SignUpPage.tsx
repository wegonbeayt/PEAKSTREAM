import { ClerkFailed, ClerkLoaded, ClerkLoading, SignUp } from "@clerk/react";
import { AlertCircle, Loader2 } from "lucide-react";

import { NativeSignUpCard } from "@fishy/mobile/auth/SignUp";
import { isNativePlatform } from "@fishy/mobile";
import { useSeoMeta } from "@/shared/seo/useSeoMeta";
import { AuthCloseButton } from "@/ui/components/AuthCloseButton";

export function SignUpPage() {
  const isNativeApp = isNativePlatform();

  useSeoMeta({
    title: "Create account",
    description: "Create a PeakStream account to sync your Watchlist and history.",
    path: "/sign-up",
    noIndex: true
  });

  return (
    <div data-fishy-page="auth" className="auth-canvas flex items-center justify-center">
      <AuthCloseButton />
      <ClerkLoading>
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </ClerkLoading>
      <ClerkFailed>
        <div className="max-w-md rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <p className="font-medium text-foreground">Sign-in is unavailable</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Check your connection or ad blocker, then reload the page.
          </p>
        </div>
      </ClerkFailed>
      <ClerkLoaded>
        {isNativeApp ? (
          <NativeSignUpCard />
        ) : (
          <SignUp
            path="/sign-up"
            routing="path"
            signInUrl="/sign-in"
            appearance={{
              variables: {
                colorPrimary: "#ffffff",
                colorBackground: "#0c0c0c",
                borderRadius: "0.875rem",
                fontFamily: "Archivo, system-ui, sans-serif"
              }
            }}
          />
        )}
      </ClerkLoaded>
    </div>
  );
}
