import { useEffect, useState } from "react";
import { ThemeProvider } from "@/lib/theme";
import { Loader2 } from "lucide-react";
import { loadSdk, useSdk } from "@/sdk/loader";
import { runSelected } from "@/sdk/execute";
import { familyOf, sourceById } from "@/sdk/sources";
import { useActiveEnv } from "@/store/workspace";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { EmptyState } from "@/components/common";
import { EventsDock } from "@/components/EventsDock";
import { GuidePage } from "@/components/GuidePage";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { Workbench } from "@/components/Workbench";

export default function App() {
  const env = useActiveEnv();
  const sdkState = useSdk(env.source);
  const [guideOpen, setGuideOpen] = useState(() => window.location.hash === "#guide");

  const setGuide = (open: boolean) => {
    setGuideOpen(open);
    const next = open ? "#guide" : window.location.pathname + window.location.search;
    if ((window.location.hash === "#guide") !== open) window.history.replaceState(null, "", next);
  };

  useEffect(() => {
    const onHash = () => setGuideOpen(window.location.hash === "#guide");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !guideOpen) {
        event.preventDefault();
        void runSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guideOpen]);

  return (
    <ThemeProvider>
    <div className="flex h-full flex-col">
      <TopBar sdkState={sdkState} guideOpen={guideOpen} onToggleGuide={() => setGuide(!guideOpen)} />
      {familyOf(env.source) === "server" && (
        <div className="shrink-0 border-b bg-warning/15 px-4 py-1.5 text-xs">
          <b>Server mode:</b> runs the server SDK on the playground&apos;s server function. Use test apps only.
        </div>
      )}
      {guideOpen ? (
        <GuidePage sdk={sdkState.status === "ready" ? sdkState.sdk : null} onClose={() => setGuide(false)} />
      ) : sdkState.status === "ready" ? (
        <div className="flex min-h-0 flex-1">
          <Sidebar sdk={sdkState.sdk} />
          <Workbench sdk={sdkState.sdk} />
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <EmptyState>
            {sdkState.status === "loading" ? (
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" /> Loading {sourceById(env.source).label}…
              </span>
            ) : (
              <div className="space-y-3">
                <p>
                  Could not load <b>{sourceById(env.source).label}</b>:{" "}
                  <code className="font-mono text-destructive">{String((sdkState.error as Error)?.message ?? sdkState.error)}</code>
                </p>
                <Button variant="outline" size="sm" onClick={() => loadSdk(env.source, true)}>
                  Retry
                </Button>
              </div>
            )}
          </EmptyState>
        </div>
      )}
      <EventsDock />
      <Toaster position="bottom-right" />
    </div>
    </ThemeProvider>
  );
}
