import { Component, type ReactNode } from "react";
import { Button } from "@fishy/ui";

export function ErrorScreen({ title, description }: { title: string; description: string }) {
  return (
    <main className="app-canvas flex min-h-dvh items-center justify-center px-6">
      <div role="alert" className="media-surface max-w-md rounded-xl p-8 text-center">
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <Button variant="secondary" onClick={() => window.location.assign("/home")}>
            Go to Home
          </Button>
        </div>
      </div>
    </main>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorScreen
        title="Something went wrong"
        description="PeakStream could not show this page. Reload to try again."
      />
    );
  }
}
