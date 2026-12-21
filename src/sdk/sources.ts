export type SdkSourceId =
  | "dev"
  | "staging"
  | "prod"
  | "local"
  | "connect-dev"
  | "connect-staging"
  | "connect-prod"
  | "server-dev"
  | "server-staging"
  | "server-prod";

// "vault" is the Vault class from vault-client-sdk; "connect" is VaultConnectBrowser from vault-connect-sdk;
// "server" is the package's server entry (VaultConnect + VaultKey), run by api/server-call.js.
export type SdkFamily = "vault" | "connect" | "server";

export const familyOf = (id: SdkSourceId): SdkFamily =>
  id.startsWith("connect-") ? "connect" : id.startsWith("server-") ? "server" : "vault";

// Which package api/server-call.js loads for a server source.
export const serverPackageOf = (id: SdkSourceId) => id.replace(/^server-/, "") as "dev" | "staging" | "prod";

export interface SdkBundle {
  module: { default: unknown; VaultError?: unknown; ValidationError?: unknown };
  source: string;
  packageJson: string;
}

export interface SdkSource {
  id: SdkSourceId;
  label: string;
  description: string;
  load: () => Promise<SdkBundle>;
}

const bundle = async (
  module: Promise<SdkBundle["module"]>,
  source: Promise<{ default: string }>,
  packageJson: Promise<{ default: string }>
): Promise<SdkBundle> => {
  const [mod, src, pkg] = await Promise.all([module, source, packageJson]);
  return { module: mod, source: src.default, packageJson: pkg.default };
};

const ALL_SOURCES: SdkSource[] = [
  {
    id: "dev",
    label: "vault-sdk-dev (npm)",
    description: "The published dev package installed in this app.",
    load: () =>
      bundle(
        import("vault-sdk-dev"),
        import("vault-sdk-dev/src/Vault.js?raw"),
        import("vault-sdk-dev/package.json?raw")
      ),
  },
  {
    id: "staging",
    label: "vault-sdk-staging (npm)",
    description: "The published staging package installed in this app.",
    load: () =>
      bundle(
        import("vault-sdk-staging"),
        import("vault-sdk-staging/src/Vault.js?raw"),
        import("vault-sdk-staging/package.json?raw")
      ),
  },
  {
    id: "prod",
    label: "vault-sdk-prod (npm)",
    description: "The published production package installed in this app.",
    load: () =>
      bundle(
        import("vault-sdk-prod"),
        import("vault-sdk-prod/src/Vault.js?raw"),
        import("vault-sdk-prod/package.json?raw")
      ),
  },
  {
    id: "local",
    label: "Local source (SDK/vault-client-sdk)",
    description: "Unpublished code from the sibling repo, whatever branch it has checked out.",
    load: () =>
      bundle(
        import("vault-sdk-local/index.js"),
        import("vault-sdk-local/src/Vault.js?raw"),
        import("vault-sdk-local/package.json?raw")
      ),
  },
  {
    id: "connect-dev",
    label: "vault-connect-dev (npm)",
    description: "Vault Connect browser SDK against the dev Vault (vaultapi.stagingapps.xyz).",
    load: () =>
      bundle(
        import("vault-connect-dev/browser"),
        import("vault-connect-dev-files/browser.d.ts?raw"),
        import("vault-connect-dev-files/package.json?raw")
      ),
  },
  {
    id: "connect-staging",
    label: "vault-connect-staging (npm)",
    description: "Vault Connect browser SDK against the staging Vault (vaultapi.twns.ai).",
    load: () =>
      bundle(
        import("vault-connect-staging/browser"),
        import("vault-connect-staging-files/browser.d.ts?raw"),
        import("vault-connect-staging-files/package.json?raw")
      ),
  },
  {
    id: "connect-prod",
    label: "vault-connect (npm)",
    description: "Vault Connect browser SDK against the production Vault (vaultapi.twinprotocol.ai).",
    load: () =>
      bundle(
        import("vault-connect/browser"),
        import("vault-connect-prod-files/browser.d.ts?raw"),
        import("vault-connect-prod-files/package.json?raw")
      ),
  },
  {
    id: "server-dev",
    label: "vault-connect-dev — server (VaultConnect + VaultKey)",
    description: "The server entry, run by the playground's server function against the dev Vault.",
    load: () =>
      bundle(
        Promise.resolve({ default: null }),
        import("vault-connect-dev-files/index.d.ts?raw"),
        import("vault-connect-dev-files/package.json?raw")
      ),
  },
  {
    id: "server-staging",
    label: "vault-connect-staging — server (VaultConnect + VaultKey)",
    description: "The server entry, run by the playground's server function against the staging Vault.",
    load: () =>
      bundle(
        Promise.resolve({ default: null }),
        import("vault-connect-staging-files/index.d.ts?raw"),
        import("vault-connect-staging-files/package.json?raw")
      ),
  },
  {
    id: "server-prod",
    label: "vault-connect — server (VaultConnect + VaultKey)",
    description: "The server entry, run by the playground's server function against the production Vault.",
    load: () =>
      bundle(
        Promise.resolve({ default: null }),
        import("vault-connect-prod-files/index.d.ts?raw"),
        import("vault-connect-prod-files/package.json?raw")
      ),
  },
];

// The local checkout only exists inside the TSP workspace; elsewhere it is hidden
// rather than offered and then failing on load.
export const SDK_SOURCES: SdkSource[] = ALL_SOURCES.filter(
  (source) => source.id !== "local" || __HAS_LOCAL_SDK__
);

export const sourceById = (id: SdkSourceId) => SDK_SOURCES.find((s) => s.id === id) ?? SDK_SOURCES[0];
