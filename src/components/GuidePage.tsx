import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, KeyRound, Search, Server, ShieldAlert, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { LoadedSdk } from "@/sdk/loader";
import {
  COMMON_ERRORS,
  GUIDE_ACCESS_META,
  GUIDE_ENTRIES,
  GUIDE_GROUPS,
  GUIDE_GROUP_DESCRIPTIONS,
  type GuideAccess,
  type GuideEntry,
} from "@/sdk/guide";
import { familyOf } from "@/sdk/sources";
import { useActiveEnv, useWorkspace } from "@/store/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CodeBlock } from "@/components/common";

const ACCESS_FILTERS: { id: "all" | GuideAccess; label: string }[] = [
  { id: "all", label: "All" },
  { id: "browser+server", label: "Browser + Server" },
  { id: "standard", label: "Server app" },
  { id: "full-access", label: "Full access" },
  { id: "first-party", label: "First-party" },
  { id: "secret-key", label: "VaultKey" },
  { id: "helper", label: "Helper" },
];

const slug = (group: string) =>
  `guide-${group
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")}`;

export function GuidePage({ sdk, onClose }: { sdk: LoadedSdk | null; onClose: () => void }) {
  const env = useActiveEnv();
  const select = useWorkspace((s) => s.select);
  const [query, setQuery] = useState("");
  const [accessFilter, setAccessFilter] = useState<"all" | GuideAccess>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDE_ENTRIES.filter((entry) => {
      if (accessFilter !== "all" && entry.access !== accessFilter) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.signature.toLowerCase().includes(q) ||
        entry.group.toLowerCase().includes(q) ||
        entry.what.toLowerCase().includes(q) ||
        entry.playground.toLowerCase().includes(q) ||
        (entry.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [query, accessFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, GuideEntry[]>();
    for (const group of GUIDE_GROUPS) map.set(group, []);
    for (const entry of filtered) {
      map.set(entry.group, [...(map.get(entry.group) ?? []), entry]);
    }
    return [...map.entries()].filter(([, entries]) => entries.length > 0);
  }, [filtered]);

  const tryMethod = (entry: GuideEntry) => {
    if (sdk?.methods.some((m) => m.name === entry.name)) {
      select(entry.name);
      onClose();
      return;
    }
    if (familyOf(env.source) !== "server") {
      toast.info(`Switch SDK to "vault-connect-dev — server" (or staging/prod) to run ${entry.name}`);
      return;
    }
    toast.error(`${entry.name} is not in ${sdk?.label ?? "the current SDK"}`);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex min-h-0 flex-1 bg-background">
      {/* Sticky left table of contents */}
      <aside className="hidden w-64 shrink-0 overflow-y-auto border-r bg-sidebar p-3 md:block">
        <div className="mb-3 flex items-center justify-between px-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <BookOpen className="size-3.5 text-primary" /> Function Guide
          </span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {filtered.length}/{GUIDE_ENTRIES.length}
          </span>
        </div>

        <nav className="space-y-0.5 text-xs">
          <button
            type="button"
            onClick={() => scrollTo("guide-setup")}
            className="block w-full rounded-md px-2 py-1.5 text-left text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            Quick setup
          </button>
          <div className="my-2 border-t" />
          <p className="px-2 pb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Groups</p>
          {grouped.map(([group, entries]) => (
            <button
              key={group}
              type="button"
              onClick={() => scrollTo(slug(group))}
              className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <span className="truncate">{group}</span>
              <span className="ml-2 rounded bg-muted px-1 text-[10px]">{entries.length}</span>
            </button>
          ))}
          <div className="my-2 border-t" />
          <button
            type="button"
            onClick={() => scrollTo("guide-errors")}
            className="block w-full rounded-md px-2 py-1.5 text-left text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            Common errors
          </button>
        </nav>
      </aside>

      {/* Main scrollable content */}
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl space-y-8 p-6 pb-20">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
            <div className="space-y-1">
              <h1 className="text-xl font-semibold tracking-tight">Vault Connect Function Guide (v0.1.5)</h1>
              <p className="text-sm text-muted-foreground">
                What every server and <code className="font-mono">VaultKey</code> function does, what permissions it
                needs, and how to test it inside this playground.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={onClose}>
              <ArrowLeft /> Back to playground
            </Button>
          </div>

          {/* Setup cards */}
          <section id="guide-setup" className="scroll-mt-4 space-y-3">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Quick setup</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-lg border bg-card p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Server className="size-4 text-primary" /> 1. Choose a Server environment
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Click <b>Edit</b> next to Environment and create <b>Server dev</b> (or staging / production). Paste
                  your test app&apos;s <b>Client ID</b> (<code className="font-mono">vc_test_...</code>),{" "}
                  <b>Client secret</b> (<code className="font-mono">vcs_test_...</code>), and <b>Redirect URL</b>.
                  Secrets stay in this tab&apos;s memory only.
                </p>
              </div>
              <div className="space-y-1.5 rounded-lg border bg-card p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <UserCheck className="size-4 text-primary" /> 2. How <code className="font-mono">{"{{user}}"}</code> works
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Almost every <code className="font-mono">VaultConnect</code> call takes{" "}
                  <code className="font-mono">user</code> first. When{" "}
                  <code className="font-mono">createVault</code>, <code className="font-mono">linkVault</code>, or{" "}
                  <code className="font-mono">handleCallback</code> succeeds (or refreshes tokens), the playground
                  saves them into <code className="font-mono">user</code> automatically.
                </p>
              </div>
              <div className="space-y-1.5 rounded-lg border bg-card p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <KeyRound className="size-4 text-primary" /> 3. Testing <code className="font-mono">VaultKey.*</code>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Create a member key in Vault (or from <code className="font-mono">createSecretKey</code> /{" "}
                  <code className="font-mono">createAgent</code>) and paste the{" "}
                  <code className="font-mono">vlt-sk-...</code> key into{" "}
                  <b>Member secret key (VaultKey)</b>. No Client ID or secret is needed for{" "}
                  <code className="font-mono">VaultKey.*</code>.
                </p>
              </div>
              <div className="space-y-1.5 rounded-lg border bg-card p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <ShieldAlert className="size-4 text-warning" /> 4. Permissions &amp; limits
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Use <b>test apps only</b> on the hosted playground. Uploads sent through Server mode must stay under{" "}
                  <b>4 MB</b> (Vercel limit), and downloads over 1 MB are truncated in the preview. First-party and
                  full-access methods need extra flags turned on by the Vault team.
                </p>
              </div>
            </div>
          </section>

          {/* Search & filter bar */}
          <div className="sticky top-0 z-10 space-y-2.5 border-y bg-background/95 py-3 backdrop-blur">
            <div className="relative">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search functions, purposes, parameters, or error codes…"
                className="h-9 pr-9 pl-9 text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {ACCESS_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setAccessFilter(filter.id)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                    accessFilter === filter.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {filter.label}
                </button>
              ))}
              <span className="ml-auto text-xs text-muted-foreground">
                Showing {filtered.length} of {GUIDE_ENTRIES.length}
              </span>
            </div>
          </div>

          {/* Groups */}
          {grouped.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
              No functions match &ldquo;{query}&rdquo;.{" "}
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setQuery("");
                  setAccessFilter("all");
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            grouped.map(([group, entries]) => (
              <section key={group} id={slug(group)} className="scroll-mt-32 space-y-4">
                <div className="border-b pb-2">
                  <h2 className="text-base font-semibold">
                    {group} <span className="text-sm font-normal text-muted-foreground">({entries.length})</span>
                  </h2>
                  {GUIDE_GROUP_DESCRIPTIONS[group] && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{GUIDE_GROUP_DESCRIPTIONS[group]}</p>
                  )}
                </div>

                <div className="space-y-3">
                  {entries.map((entry) => (
                    <FunctionCard key={entry.name} entry={entry} onTry={() => tryMethod(entry)} />
                  ))}
                </div>
              </section>
            ))
          )}

          {/* Common errors */}
          <section id="guide-errors" className="scroll-mt-32 space-y-3">
            <div className="border-b pb-2">
              <h2 className="text-base font-semibold">Common errors</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Every SDK error is a <code className="font-mono">VaultConnectError</code> with{" "}
                <code className="font-mono">code</code>, <code className="font-mono">status</code>, and{" "}
                <code className="font-mono">message</code>.
              </p>
            </div>
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-muted/50 text-[11px] text-muted-foreground uppercase">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Code</th>
                    <th className="px-3 py-2 font-semibold">Meaning</th>
                    <th className="px-3 py-2 font-semibold">What to do</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {COMMON_ERRORS.map((err) => (
                    <tr key={err.code}>
                      <td className="px-3 py-2 align-top font-mono whitespace-nowrap text-destructive">{err.code}</td>
                      <td className="px-3 py-2 align-top text-foreground">{err.meaning}</td>
                      <td className="px-3 py-2 align-top text-muted-foreground">{err.fix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function FunctionCard({ entry, onTry }: { entry: GuideEntry; onTry: () => void }) {
  const meta = GUIDE_ACCESS_META[entry.access];
  return (
    <article className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h3 className="font-mono text-sm font-semibold break-all text-foreground">{entry.signature}</h3>
          <span
            title={meta.description}
            className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium", meta.className)}
          >
            {meta.label}
          </span>
        </div>
        <Button variant="outline" size="xs" onClick={onTry} className="shrink-0">
          Try it <ArrowRight />
        </Button>
      </div>

      <p className="text-xs leading-relaxed text-foreground">{entry.what}</p>

      <div className="rounded-md bg-muted/50 px-3 py-2 text-xs leading-relaxed">
        <span className="font-semibold text-foreground">In the playground: </span>
        <span className="text-muted-foreground">{entry.playground}</span>
      </div>

      <CodeBlock text={entry.example} />

      {entry.notes && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          <b className="text-foreground">Note:</b> {entry.notes}
        </p>
      )}
    </article>
  );
}
