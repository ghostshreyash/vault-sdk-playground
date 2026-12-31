export type GuideAccess =
  | "browser+server"
  | "standard"
  | "full-access"
  | "first-party"
  | "secret-key"
  | "helper";

export interface GuideAccessMeta {
  label: string;
  description: string;
  className: string;
}

export const GUIDE_ACCESS_META: Record<GuideAccess, GuideAccessMeta> = {
  "browser+server": {
    label: "Browser + Server",
    description: "Works in both Vault Connect browser sources and Server mode.",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
  standard: {
    label: "Server app",
    description: "Requires a server app client ID and client secret (vcs_...).",
    className: "border-border bg-muted text-foreground",
  },
  "full-access": {
    label: "Full access",
    description: "Needs a full-access connection (getConnectUrl({ secretKey: true }) or createVault).",
    className: "border-warning/40 bg-warning/15 text-foreground",
  },
  "first-party": {
    label: "First-party only",
    description: "Only works for first-party server apps provisioned by the Vault team.",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  "secret-key": {
    label: "VaultKey (vlt-sk-...)",
    description: "Runs with a member's vlt-sk-... secret key (no client ID/secret needed).",
    className: "border-success/40 bg-success/15 text-foreground",
  },
  helper: {
    label: "Local helper",
    description: "Standalone helper function. Needs no Vault connection or credentials.",
    className: "border-border bg-muted text-muted-foreground",
  },
};

export interface GuideEntry {
  /** Catalog method name (e.g. "createVault", "VaultKey.createFolder", "verifyWebhookSignature"). */
  name: string;
  group: string;
  signature: string;
  access: GuideAccess;
  /** What the function is used for (plain English). */
  what: string;
  /** Step-by-step instructions for testing inside this playground. */
  playground: string;
  /** Copy-paste Node/TS usage example. */
  example: string;
  /** Key error codes, return notes, or gotchas. */
  notes?: string;
}

export const GUIDE_GROUPS = [
  "Connect",
  "Vaults (first-party)",
  "Secret keys",
  "Agents",
  "Share links",
  "Files",
  "Trash",
  "Audience profile",
  "Twin Points",
  "Storage",
  "Webhooks",
  "Secret key (VaultKey)",
] as const;

export const GUIDE_GROUP_DESCRIPTIONS: Record<string, string> = {
  Connect: "Start the user consent flow, exchange the callback code for tokens, inspect the connection, and disconnect.",
  "Vaults (first-party)": "Server-to-server Vault creation, account linking, per-user storage usage, and plan changes for first-party apps.",
  "Secret keys": "Create, list, rename, rotate, and revoke vlt-sk-... secret keys for a connected member (whole Vault or folder-scoped).",
  Agents: "Provision and manage Twin Agents — each gets its own Agents/<name> home folder and a scoped secret key.",
  "Share links": "Create, list, update, revoke, and audit public or members-only share links for files and folders.",
  Files: "List, search, inspect, upload, download, copy, move, rename, and delete files and folders on a connection.",
  Trash: "Browse, restore, or permanently remove trashed files and folders (7-day retention) on a full-access app.",
  "Audience profile": "Read and update the member's audience profile and consent level, once they switch it on for your app.",
  "Twin Points": "Charge members Twin Points (1 point = $0.01): one-off payments they approve with their PIN, monthly allowances, charges with nobody on screen, refunds, and membership tiers.",
  Storage: "Read storage usage and per-folder breakdown for a connected Vault.",
  Webhooks: "Verify incoming webhook signatures and replay outbox events when your webhook endpoint missed deliveries.",
  "Secret key (VaultKey)": "Operate directly inside a member's Vault using their vlt-sk-... secret key — no OAuth tokens required.",
};

export const GUIDE_ENTRIES: GuideEntry[] = [
  // ─── Connect (5) ──────────────────────────────────────────────────────────
  {
    name: "getConnectUrl",
    group: "Connect",
    signature: "vault.getConnectUrl(options?, statePrefix?)",
    access: "standard",
    what: "Generates the Vault authorization URL to send a user to so they can sign in, pick files/folders (or approve full access), and connect their Vault to your app.",
    playground: "Set Client ID and Redirect URL in your Server environment. Leave options as {} for standard file access, or pass { \"profile\": true } / { \"signup\": true, \"email\": \"qa@example.com\" } / { \"secretKey\": true } / { \"audienceProfile\": true } / { \"points\": true, \"membership\": true }. Copy both url and saved from the response.",
    example: `const { url, saved } = await vault.getConnectUrl({
  profile: true,
  // signup: true,
  // email: "user@example.com",
  // secretKey: true, // approved full-access server apps only
});
// Save \`saved\` in the user's session, then redirect to \`url\`.`,
    notes: "secretKey: true only works on approved server apps and is refused in the browser SDK. Pass statePrefix only if your app needs a custom prefix in the OAuth state.",
  },
  {
    name: "handleCallback",
    group: "Connect",
    signature: "vault.handleCallback(source, saved)",
    access: "standard",
    what: "Completes the OAuth flow after Vault redirects the user back to your callback URL with ?code=...&state=..., exchanging the code for access/refresh tokens.",
    playground: "Open the url from getConnectUrl in a browser and approve. When redirected back, copy the full callback URL (with ?code=...&state=...) as source, and paste the matching saved string from getConnectUrl. On success, tokens are saved automatically into the user variable.",
    example: `const tokens = await vault.handleCallback(
  "https://yourapp.com/callback?code=...&state=...",
  saved
);`,
    notes: "Throws STATE_MISMATCH if saved is missing or does not match the state in the URL. Always store tokens returned via saveTokens — reusing an old refresh token revokes the connection.",
  },
  {
    name: "getConnection",
    group: "Connect",
    signature: "vault.getConnection(user)",
    access: "browser+server",
    what: "Returns the connection status (ACTIVE, REVOKED, or EXPIRED), expiry date, your app's own folder ID (appFolderId), granted files/folders, and granted scopes.",
    playground: "In Server mode, keep user as {{user}} (populated by createVault, linkVault, or handleCallback). In Browser mode, click connect() first — no user argument is needed.",
    example: `const info = await vault.getConnection(user);
// { id, status, expiresAt, appFolderId, grants, scope }`,
    notes: "Use this to confirm whether a connection has secret_key or profile scope before calling restricted methods.",
  },
  {
    name: "getProfile",
    group: "Connect",
    signature: "vault.getProfile(user)",
    access: "browser+server",
    what: "Returns the connected user's display name and email address.",
    playground: "Requires a connection granted with profile access (getConnectUrl({ profile: true }) or browser connect({ profile: true })). Pass {{user}} in Server mode.",
    example: `const profile = await vault.getProfile(user);
// { name, email }`,
    notes: "Throws INSUFFICIENT_SCOPE if the user did not grant the profile scope when connecting.",
  },
  {
    name: "disconnect",
    group: "Connect",
    signature: "vault.disconnect(user)",
    access: "browser+server",
    what: "Ends the user's Vault connection immediately. The user's files remain safe in their Vault, but your app loses access and any secret keys/agents your app created stop working.",
    playground: "Only run this on a test connection you are ready to end. Pass {{user}} in Server mode. Calling it twice is safe and does not throw.",
    example: `await vault.disconnect(user);
// Then delete the user's stored tokens from your database.`,
    notes: "Safe to call again if already disconnected. Subsequent calls with those tokens throw ConnectionRevokedError (CONNECTION_REVOKED).",
  },

  // ─── Vaults (first-party) (8) ─────────────────────────────────────────────
  {
    name: "createVault",
    group: "Vaults (first-party)",
    signature: "vault.createVault(options)",
    access: "first-party",
    what: "Creates a brand-new Vault for a user in a single server-to-server call (no OTP required) with vault:full scope, returning the Vault metadata and ready-to-use tokens.",
    playground: "Requires a first-party Server app (Client ID + Client Secret). Pass { \"email\": \"qa-test-1@yopmail.com\", \"name\": \"QA Test 1\" }. Returned tokens automatically populate {{user}} so you can immediately test other methods. Run it a second time with the same email to verify created: false.",
    example: `const created = await vault.createVault({
  email: "qa-test-1@yopmail.com",
  name: "QA Test 1",
  externalUserId: "app-user-123", // optional
  idempotencyKey: "req-123",      // optional
});
// { userId, vaultId, email, name, created, storageLimit, tokens }`,
    notes: "Throws VAULT_EXISTS (409) if the email already belongs to another Vault account. Throws FIRST_PARTY_REQUIRED if your app is not provisioned as first-party. Reusing idempotencyKey with different inputs throws IDEMPOTENCY_CONFLICT.",
  },
  {
    name: "createLinkRequest",
    group: "Vaults (first-party)",
    signature: "vault.createLinkRequest(options)",
    access: "first-party",
    what: "Generates a short-lived, single-use link URL (/link-account?token=...) so an existing Vault user can link their Vault to your app via a web redirect flow with PKCE.",
    playground: "Requires a LIVE first-party server app. Pass { \"externalUserId\": \"app-user-123\" }. Open the returned linkUrl in a browser, approve, and finish with handleCallback using the returned saved value.",
    example: `const { linkToken, linkUrl, saved, state, expiresAt } =
  await vault.createLinkRequest({
    externalUserId: "app-user-123",
  });
// Keep \`saved\` in session, redirect user to \`linkUrl\`.`,
    notes: "LIVE first-party apps only (otherwise LIVE_APP_REQUIRED or FIRST_PARTY_REQUIRED). Pass the same redirectUri configured on VaultConnect (or omit it).",
  },
  {
    name: "requestLinkCode",
    group: "Vaults (first-party)",
    signature: "vault.requestLinkCode(options)",
    access: "first-party",
    what: "Sends an APP_VAULT_LINK verification code (OTP) email naming your app to an existing Vault user's email address as step 1 of linking without a browser redirect.",
    playground: "Requires a LIVE first-party server app. Pass { \"email\": \"existing-vault-user@yopmail.com\" }. Check the inbox for the OTP code, then pass it to linkVault.",
    example: `const res = await vault.requestLinkCode({
  email: "existing@example.com",
});
// { sent: true, expiresAt: "2026-..." }`,
    notes: "Follow up with linkVault({ email, otp, externalUserId }).",
  },
  {
    name: "linkVault",
    group: "Vaults (first-party)",
    signature: "vault.linkVault(options)",
    access: "first-party",
    what: "Verifies the OTP sent by requestLinkCode, links that existing Vault to your app's externalUserId, and returns tokens.",
    playground: "First call requestLinkCode. Then pass { \"email\": \"...\", \"otp\": \"123456\", \"externalUserId\": \"app-user-123\" }. Returned tokens automatically populate {{user}}.",
    example: `const linked = await vault.linkVault({
  email: "existing@example.com",
  otp: "123456",
  externalUserId: "app-user-123",
});
// { userId, vaultId, email, name, linked, storageLimit, tokens }`,
    notes: "Throws ALREADY_LINKED or EXTERNAL_ID_LINKED if the Vault or externalUserId is already linked. LIVE first-party apps only.",
  },
  {
    name: "getVaultUsage",
    group: "Vaults (first-party)",
    signature: "vault.getVaultUsage(userId)",
    access: "first-party",
    what: "Reads storage usage for any user Vault by userId (space used, space total, file count, and breakdown by top-level folder) without needing that user's OAuth tokens.",
    playground: "Copy userId from a createVault or linkVault response into the userId argument (or the {{userId}} env variable).",
    example: `const usage = await vault.getVaultUsage(userId);
// { spaceUsed, spaceTotal, fileCount, byTopFolder }`,
    notes: "Unlike getUsage(user), this takes a raw userId string and authenticates with your app's client secret.",
  },
  {
    name: "setPlan",
    group: "Vaults (first-party)",
    signature: "vault.setPlan(options)",
    access: "first-party",
    what: "Updates a user's Vault storage plan size immediately (affects upload quota checks right away).",
    playground: "Pass { \"userId\": \"{{userId}}\", \"plan\": \"twin_vault\" } (1 TB) or \"free\" (100 MB). You can also pass storagePlanId or explicit storageLimitBytes instead of plan.",
    example: `const result = await vault.setPlan({
  userId,
  plan: "twin_vault", // or "free", or use storagePlanId / storageLimitBytes
});
// { userId, plan, storageLimit, updatedAt }`,
    notes: "Useful in QA for testing QUOTA_EXCEEDED by temporarily setting a small storageLimitBytes value, then restoring the plan.",
  },

  {
    name: "getVaultConsent",
    group: "Vaults (first-party)",
    signature: "vault.getVaultConsent(userId)",
    access: "first-party",
    what: "Reads a user's current consent sharing level (ANONYMOUS, VERIFIED or FULL_OPT_IN) and its change history, by userId, without that user's tokens.",
    playground: "Pass a userId from a createVault or linkVault response (or {{userId}}).",
    example: `const consent = await vault.getVaultConsent(userId);
// { current: { level, source, ... }, history: [...] }`,
    notes: "Added in v0.1.6. Server mode only; authenticates with your app's client secret.",
  },
  {
    name: "getVaultActivity",
    group: "Vaults (first-party)",
    signature: "vault.getVaultActivity(userId, options?)",
    access: "first-party",
    what: "Lists who did what in a user's Vault, newest first: the member, their agents and keys, and connected apps, with the file or folder each action touched.",
    playground: "Pass {{userId}} and optionally { \"limit\": 20, \"action\": \"file.\", \"q\": \"report\" }. Pass nextCursor back as cursor for the next page.",
    example: `const page = await vault.getVaultActivity(userId, {
  limit: 20,
  action: "file.", // exact action or a prefix ending in a dot
  // actorType: "AGENT", actorId, secretKeyId, targetId, q, cursor
});
// { items: [{ actorType, actorName, action, targetName, createdAt }], nextCursor }`,
    notes: "Added in v0.1.6. limit is 1 to 100 (default 50). actorType is MEMBER, AGENT, APP or KEY.",
  },
  // ─── Secret keys (5) ──────────────────────────────────────────────────────
  {
    name: "getSecretKeys",
    group: "Secret keys",
    signature: "vault.getSecretKeys(user)",
    access: "full-access",
    what: "Lists the secret keys your app created for this user, newest first. Only shows metadata and hint — never the raw secret itself.",
    playground: "Use a full-access {{user}} (from createVault or getConnectUrl({ secretKey: true })). Run to list existing keys and copy an id into {{keyId}}.",
    example: `const keys = await vault.getSecretKeys(user);
// [{ id, name, hint, ownerType, scoped, folders, expiresAt, createdAt, lastUsedAt }]`,
    notes: "Only shows keys created by your app — the user's own keys or other apps' keys are not listed. Fails with INSUFFICIENT_SCOPE without full access.",
  },
  {
    name: "createSecretKey",
    group: "Secret keys",
    signature: "vault.createSecretKey(user, options?)",
    access: "full-access",
    what: "Creates a new vlt-sk-... secret key for the user — either for their whole Vault or restricted to specific folders, with an optional expiry date and ownerType ('member', 'app', or 'device').",
    playground: "Pass {{user}} and options such as { \"name\": \"QA Key\", \"ownerType\": \"device\" }. Optionally add folders: [{ \"folderId\": \"...\", \"permission\": \"write\" }] and expiresAt. Save the returned secretKey immediately — you can paste it into the Environment's Member secret key field to test VaultKey.* methods.",
    example: `const key = await vault.createSecretKey(user, {
  name: "CV scanner",
  ownerType: "device", // "member" | "app" | "device"
  folders: [{ folderId, permission: "write" }], // omit for whole Vault
  expiresAt: "2027-01-01T00:00:00Z", // optional
});
// key.secretKey is returned ONLY here`,
    notes: "Not retried on timeout so a lost response never creates duplicate keys. Limit: 60 new keys per user per hour (RATE_LIMITED). Key stops working if the user disconnects your app.",
  },
  {
    name: "renameSecretKey",
    group: "Secret keys",
    signature: "vault.renameSecretKey(user, keyId, name)",
    access: "full-access",
    what: "Updates the display name of a secret key created by your app without changing the key's secret or permissions.",
    playground: "Pass {{user}}, the key's id ({{keyId}}), and the new name string.",
    example: `const updated = await vault.renameSecretKey(user, keyId, "Phone backup");`,
    notes: "Only works on keys created by your app.",
  },
  {
    name: "rotateSecretKey",
    group: "Secret keys",
    signature: "vault.rotateSecretKey(user, keyId)",
    access: "full-access",
    what: "Issues a brand-new vlt-sk-... secret for an existing key (keeping the same key id and name). The previous secret stops working immediately.",
    playground: "Pass {{user}} and {{keyId}}. Test that the old secret now throws KEY_REVOKED when used in VaultKey.getProfile, and the new secret succeeds.",
    example: `const fresh = await vault.rotateSecretKey(user, keyId);
// Save fresh.secretKey — the old secret stops working immediately.`,
    notes: "Cannot rotate an expired key — create a new key instead.",
  },
  {
    name: "revokeSecretKey",
    group: "Secret keys",
    signature: "vault.revokeSecretKey(user, keyId)",
    access: "full-access",
    what: "Permanently revokes one secret key so it stops working immediately. Other keys belonging to the user are unaffected.",
    playground: "Pass {{user}} and {{keyId}}. Afterwards, calling VaultKey.getProfile with that secret should throw KEY_REVOKED (401).",
    example: `await vault.revokeSecretKey(user, keyId);`,
    notes: "Revocation is immediate and irreversible.",
  },

  // ─── Agents (11) ──────────────────────────────────────────────────────────
  {
    name: "createAgent",
    group: "Agents",
    signature: "vault.createAgent(user, options)",
    access: "full-access",
    what: "Creates a Twin Agent with its own home folder (Agents/<name>) and a scoped secret key limited to that folder plus any extra folders you pass.",
    playground: "Pass {{user}} and { \"name\": \"Recruiter\", \"externalId\": \"recruiter-1\" } (plus optional folders). Copy id into {{agentId}} and secretKey to test VaultKey.* scoped to that agent. Calling again with the same externalId returns created: false and rotates the agent's key.",
    example: `const agent = await vault.createAgent(user, {
  name: "Recruiter",
  externalId: "recruiter-1", // optional: makes repeats idempotent
  folders: [{ folderId: cvFolderId, permission: "read" }],
});
// { id, homeFolderId, secretKey, created, status, folders, keyHint }`,
    notes: "Triggers webhook event agent.created. Without externalId, every call creates a new agent. Save agent.secretKey now — it is returned only here.",
  },
  {
    name: "getAgents",
    group: "Agents",
    signature: "vault.getAgents(user)",
    access: "full-access",
    what: "Lists all active and paused Twin Agents your app created for this user, newest first. Removed agents are excluded.",
    playground: "Pass {{user}}. Use it to find an agentId after creating agents.",
    example: `const agents = await vault.getAgents(user);`,
    notes: "Only returns agents created by your app.",
  },
  {
    name: "getAgent",
    group: "Agents",
    signature: "vault.getAgent(user, agentId)",
    access: "full-access",
    what: "Fetches details for one Twin Agent: name, status (ACTIVE or PAUSED), homeFolderId, granted folders, keyHint, and timestamps.",
    playground: "Pass {{user}} and {{agentId}}.",
    example: `const agent = await vault.getAgent(user, agentId);`,
    notes: "Throws NOT_FOUND if the agent was removed or belongs to another app.",
  },
  {
    name: "setAgentFolders",
    group: "Agents",
    signature: "vault.setAgentFolders(user, agentId, folders)",
    access: "full-access",
    what: "Replaces the extra folders the agent can access besides its own Agents/<name> home folder. Takes effect on the agent's next request.",
    playground: "Pass {{user}}, {{agentId}}, and a JSON array like [{ \"folderId\": \"{{folderId}}\", \"permission\": \"write\" }] (or [] to limit the agent to only its home folder).",
    example: `const agent = await vault.setAgentFolders(user, agentId, [
  { folderId: reportsId, permission: "read" },
  { folderId: draftsId, permission: "write" },
]);`,
    notes: "This replaces the whole list — omit permission to default to 'read'. Triggers webhook event agent.updated.",
  },
  {
    name: "pauseAgent",
    group: "Agents",
    signature: "vault.pauseAgent(user, agentId)",
    access: "full-access",
    what: "Temporarily pauses an agent so its secret key is refused with AGENT_PAUSED (403). Its home folder and files stay intact.",
    playground: "Pass {{user}} and {{agentId}}. Afterwards, test VaultKey.getProfile with the agent's secret key to confirm it returns AGENT_PAUSED.",
    example: `const paused = await vault.pauseAgent(user, agentId);
// paused.status === "PAUSED"`,
    notes: "Triggers webhook event access.ended with status: 'PAUSED'. Call resumeAgent to re-enable.",
  },
  {
    name: "resumeAgent",
    group: "Agents",
    signature: "vault.resumeAgent(user, agentId)",
    access: "full-access",
    what: "Re-enables a paused agent so its existing secret key starts working again immediately.",
    playground: "Pass {{user}} and {{agentId}}. Verify the agent's secret key works again in VaultKey.* methods.",
    example: `const active = await vault.resumeAgent(user, agentId);
// active.status === "ACTIVE"`,
  },
  {
    name: "removeAgent",
    group: "Agents",
    signature: "vault.removeAgent(user, agentId)",
    access: "full-access",
    what: "Permanently removes the agent. Its secret key stops working forever (AGENT_REMOVED), while its home folder and files stay in the user's Vault.",
    playground: "Pass {{user}} and {{agentId}}. Verify getAgents no longer lists it and the agent's secret key fails with AGENT_REMOVED (401).",
    example: `await vault.removeAgent(user, agentId);`,
    notes: "Frees the agent's externalId so a new agent can reuse it later. Triggers access.ended with status: 'REMOVED'.",
  },

  {
    name: "setAgentGatewayKey",
    group: "Agents",
    signature: "vault.setAgentGatewayKey(agentId, { key, creditCap? })",
    access: "full-access",
    what: "Stores an agent's AI gateway key, encrypted in Vault, replacing any earlier one, with an optional credit cap.",
    playground: "Pass {{agentId}} and { \"key\": \"test-gateway-key\", \"creditCap\": 100 }. The response shows keyHint, never the key.",
    example: `const info = await vault.setAgentGatewayKey(agentId, {
  key: gatewayKey,  // opaque string
  creditCap: 100,   // whole credits; null = no cap
});
// { agentId, keyHint, creditCap, revokedAt, createdAt, updatedAt }`,
    notes: "Added in v0.1.6. Server only. Works for agents your app made, or in Vaults it has full access to.",
  },
  {
    name: "getAgentGatewayKey",
    group: "Agents",
    signature: "vault.getAgentGatewayKey(agentId)",
    access: "full-access",
    what: "Returns the agent's stored gateway key itself, for the gateway to use. This is the only call that returns the key.",
    playground: "Pass {{agentId}} after setAgentGatewayKey. Try it after revokeAgentGatewayKey or pauseAgent to see the errors.",
    example: `const { key, creditCap } = await vault.getAgentGatewayKey(agentId);`,
    notes: "Added in v0.1.6. KEY_REVOKED after a revoke, AGENT_PAUSED while the agent is paused.",
  },
  {
    name: "setAgentCreditCap",
    group: "Agents",
    signature: "vault.setAgentCreditCap(agentId, creditCap)",
    access: "full-access",
    what: "Sets how many credits the agent may spend through the gateway.",
    playground: "Pass {{agentId}} and a number such as 50, or null to remove the cap.",
    example: `await vault.setAgentCreditCap(agentId, 50); // null removes the cap`,
    notes: "Added in v0.1.6.",
  },
  {
    name: "revokeAgentGatewayKey",
    group: "Agents",
    signature: "vault.revokeAgentGatewayKey(agentId)",
    access: "full-access",
    what: "Revokes the agent's gateway key at once. It can't be read again until a new one is stored.",
    playground: "Pass {{agentId}}, then call getAgentGatewayKey to confirm it fails with KEY_REVOKED.",
    example: `await vault.revokeAgentGatewayKey(agentId);`,
    notes: "Added in v0.1.6.",
  },
  // ─── Share links (6) ──────────────────────────────────────────────────────
  {
    name: "createShareLink",
    group: "Share links",
    signature: "vault.createShareLink(user, options)",
    access: "standard",
    what: "Creates a share link for a file or folder with configurable permission, audience (anyone vs signed-in members), expiry preset, optional PIN/password, and subfolder visibility.",
    playground: "Pass {{user}} and options such as { \"fileId\": \"{{fileId}}\", \"permission\": \"view\", \"access\": \"anyone\", \"expiry\": \"7d\" }. Use folderId instead of fileId to share a folder. Copy the returned id into {{shareId}}.",
    example: `const link = await vault.createShareLink(user, {
  fileId, // or folderId
  permission: "download", // "view" | "download" | "contribute" | "paid"
  access: "anyone",       // "anyone" | "members"
  expiry: "7d",           // "7d" | "30d" | "none"
  password: "1234",       // optional, 4-64 chars
  subfolders: true,       // for folders
});`,
    notes: "Returns { id, url, status, permission, access, hasPin, expiresAt, viewCount, downloadCount, ... }.",
  },
  {
    name: "listShareLinks",
    group: "Share links",
    signature: "vault.listShareLinks(user, options?)",
    access: "standard",
    what: "Lists paginated share links created for this Vault, with optional filters for fileId, folderId, or search query q.",
    playground: "Pass {{user}} and optionally { \"page\": 1, \"limit\": 20 } (or filter by fileId / folderId / q).",
    example: `const page = await vault.listShareLinks(user, {
  page: 1,
  limit: 20,
  // fileId, folderId, q
});
// { links, page, limit, total }`,
  },
  {
    name: "getShareLink",
    group: "Share links",
    signature: "vault.getShareLink(user, shareId)",
    access: "standard",
    what: "Fetches full details and view/download counters for a single share link by ID.",
    playground: "Pass {{user}} and {{shareId}} from createShareLink or listShareLinks.",
    example: `const link = await vault.getShareLink(user, shareId);`,
  },
  {
    name: "updateShareLink",
    group: "Share links",
    signature: "vault.updateShareLink(user, shareId, options)",
    access: "standard",
    what: "Updates an existing share link's permission, access level, expiry, password/PIN (pass null to clear), subfolder visibility, or status ('ACTIVE').",
    playground: "Pass {{user}}, {{shareId}}, and only the fields you want to change, e.g. { \"expiry\": \"30d\", \"password\": null }.",
    example: `const updated = await vault.updateShareLink(user, shareId, {
  permission: "view",
  expiry: "30d",
  password: null, // remove PIN
});`,
  },
  {
    name: "revokeShareLink",
    group: "Share links",
    signature: "vault.revokeShareLink(user, shareId)",
    access: "standard",
    what: "Immediately revokes a share link so anyone trying to open its URL fails right away.",
    playground: "Pass {{user}} and {{shareId}}. Open the link URL afterwards to verify it is no longer accessible.",
    example: `const revoked = await vault.revokeShareLink(user, shareId);
// revoked.status === "REVOKED"`,
  },
  {
    name: "listShareVisits",
    group: "Share links",
    signature: "vault.listShareVisits(user, shareId, options?)",
    access: "standard",
    what: "Lists who opened a share link and when (paginated audit log).",
    playground: "Open the share link url in a browser first, then call listShareVisits with {{user}}, {{shareId}}, and { \"page\": 1, \"limit\": 20 }.",
    example: `const visits = await vault.listShareVisits(user, shareId, {
  page: 1,
  limit: 20,
});
// { visits: [{ id, type, fileName, visitor, who, whoName, openedAt }], page, limit, total }`,
  },

  // ─── Files (20) ───────────────────────────────────────────────────────────
  {
    name: "getAllFiles",
    group: "Files",
    signature: "vault.getAllFiles(user, options?)",
    access: "browser+server",
    what: "Flattens and returns every file and folder shared with your app across all shared folders as one list (no 1,000-item cap).",
    playground: "Pass {{user}} (Server mode) and optionally { \"max\": 50 } to stop early.",
    example: `const files = await vault.getAllFiles(user, { max: 200 });`,
    notes: "For huge folders in UIs, prefer getFilesPage so you can paginate.",
  },
  {
    name: "getFiles",
    group: "Files",
    signature: "vault.getFiles(user, folderId?)",
    access: "browser+server",
    what: "Lists everything directly inside one folder (files and subfolders). Omit folderId to list the top level (shared items plus your app folder).",
    playground: "Pass {{user}} and leave folderId undefined for top level, or enter a {{folderId}} to list inside it.",
    example: `const topLevel = await vault.getFiles(user);
const inside = await vault.getFiles(user, folderId);`,
    notes: "Throws NOT_SHARED if the folderId is outside what the user shared with your app.",
  },
  {
    name: "getFilesPage",
    group: "Files",
    signature: "vault.getFilesPage(user, options?)",
    access: "browser+server",
    what: "Lists one page of a folder at a time using cursor pagination — best for very large folders.",
    playground: "Pass {{user}} and { \"limit\": 10 } (plus optional folderId). Copy nextCursor into the next call's cursor field until it returns null.",
    example: `const page = await vault.getFilesPage(user, {
  folderId,
  limit: 25,
  // cursor: previous.nextCursor,
});
// { items, nextCursor }`,
  },
  {
    name: "searchFiles",
    group: "Files",
    signature: "vault.searchFiles(user, text, options?)",
    access: "browser+server",
    what: "Searches files and folders by name (only among items your app can see). Does not search file contents.",
    playground: "Pass {{user}}, a search string like \"report\", and optionally { \"kind\": \"file\", \"limit\": 20 } (kind can be 'file' or 'folder').",
    example: `const matches = await vault.searchFiles(user, "report", {
  kind: "file",
  limit: 20,
});`,
    notes: "Added in v0.1.5 to both the browser SDK and server SDK.",
  },
  {
    name: "getFile",
    group: "Files",
    signature: "vault.getFile(user, fileId)",
    access: "browser+server",
    what: "Fetches metadata for a single file or folder (name, kind, mimeType, size, parentId, uploadedByApp, label, timestamps).",
    playground: "Pass {{user}} and {{fileId}}.",
    example: `const file = await vault.getFile(user, fileId);`,
    notes: "Throws NOT_SHARED if the file is not accessible to your app.",
  },
  {
    name: "getDownloadUrl",
    group: "Files",
    signature: "vault.getDownloadUrl(user, fileId)",
    access: "browser+server",
    what: "Returns a temporary signed download URL (valid for about 5 minutes) along with its expiresAt timestamp.",
    playground: "Pass {{user}} and {{fileId}}. Open the returned url in a browser tab to confirm it downloads the file.",
    example: `const { url, expiresAt } = await vault.getDownloadUrl(user, fileId);`,
    notes: "May fail with STORAGE_PLAN_LAPSED if the Vault's storage plan lapsed while over the free limit.",
  },
  {
    name: "downloadFile",
    group: "Files",
    signature: "vault.downloadFile(user, fileId)",
    access: "browser+server",
    what: "Downloads the raw file contents directly as a Uint8Array.",
    playground: "Pass {{user}} and {{fileId}} (use a small file in Server mode — responses over 1 MB are truncated in the JSON reply).",
    example: `const bytes = await vault.downloadFile(user, fileId);
// Uint8Array — works with fs.writeFile or new Blob([bytes])`,
    notes: "Wait timeout defaults to 120s of inactivity (downloadTimeoutMs). In Server mode, binary payloads > 1 MB are truncated when returned to the browser.",
  },
  {
    name: "uploadFile",
    group: "Files",
    signature: "vault.uploadFile(user, file, options?)",
    access: "browser+server",
    what: "Uploads one file into your app folder (Apps/<App name>), or into a shared folder with upload access. Supports onConflict: 'keepBoth' (default) or 'replace'.",
    playground: "Pass {{user}}, pick a file under 4 MB (Vercel limit in Server mode), and optionally set options like { \"label\": \"QA upload\", \"onConflict\": \"keepBoth\" }. Re-upload the same name with onConflict: 'replace' to test overwrite.",
    example: `const uploaded = await vault.uploadFile(user, fileBuffer, {
  name: "report.pdf",
  folderId,               // optional; defaults to app folder
  label: "Q4 report",     // optional
  onConflict: "replace",  // "keepBoth" (default) | "replace"
});`,
    notes: "onConflict: 'replace' only works on files your app uploaded — replacing a user's own file throws NOT_OWNED_BY_APP. Empty files throw EMPTY_FILE; full Vaults throw QUOTA_EXCEEDED. Direct Node SDK uploads support up to 10 GB; the hosted playground Server mode caps requests at 4 MB.",
  },
  {
    name: "uploadFiles",
    group: "Files",
    signature: "vault.uploadFiles(user, files, options?)",
    access: "browser+server",
    what: "Uploads multiple files concurrently (default 3 at a time), returning separate uploaded and failed arrays so one failure doesn't cancel the rest.",
    playground: "Pass {{user}}, pick 2–3 small files (combined request under 4 MB in Server mode), and optionally set { \"onConflict\": \"keepBoth\", \"concurrency\": 3 }.",
    example: `const { uploaded, failed } = await vault.uploadFiles(user, [
  { file: cvBuffer, name: "cv.pdf", label: "CV" },
  { file: photoBuffer, name: "photo.jpg" },
], { onConflict: "keepBoth", concurrency: 3 });`,
    notes: "Fatal errors (like CONNECTION_REVOKED or ABORTED) throw UploadFilesError with uploaded, failed, and notUploaded lists so you never upload a file twice.",
  },
  {
    name: "getUploadedFiles",
    group: "Files",
    signature: "vault.getUploadedFiles(user)",
    access: "browser+server",
    what: "Returns only the files your app uploaded for this user.",
    playground: "Pass {{user}}. Handy right after uploadFile or when recovering from UPLOAD_UNCONFIRMED.",
    example: `const mine = await vault.getUploadedFiles(user);`,
  },
  {
    name: "deleteFile",
    group: "Files",
    signature: "vault.deleteFile(user, fileId)",
    access: "browser+server",
    what: "Standard apps: permanently deletes a file your app uploaded. Full-access apps: deletes any file or folder (moves it to the trash for 7 days).",
    playground: "Pass {{user}} and {{fileId}} (or a folder ID on a full-access app). Test deleting a user's file on a standard app to verify NOT_OWNED_BY_APP.",
    example: `await vault.deleteFile(user, fileId);`,
    notes: "Never auto-retried so a lost response cannot turn into NOT_FOUND.",
  },
  {
    name: "createFolder",
    group: "Files",
    signature: "vault.createFolder(user, name, parentId?)",
    access: "full-access",
    what: "Creates a new folder at the top level, or inside parentId if supplied.",
    playground: "Pass {{user}}, a folder name like \"QA Folder\", and leave parentId undefined for top level (or pass {{folderId}}). Save the returned id into {{folderId}}.",
    example: `const folder = await vault.createFolder(user, "Reports", parentId);`,
    notes: "Full-access apps only (INSUFFICIENT_SCOPE otherwise).",
  },
  {
    name: "renameFile",
    group: "Files",
    signature: "vault.renameFile(user, fileId, name)",
    access: "full-access",
    what: "Renames a file or folder. Files automatically preserve their extension.",
    playground: "Pass {{user}}, {{fileId}}, and the new name string.",
    example: `const renamed = await vault.renameFile(user, fileId, "q4-final.pdf");`,
    notes: "Full-access apps only.",
  },
  {
    name: "moveFile",
    group: "Files",
    signature: "vault.moveFile(user, fileId, parentId)",
    access: "full-access",
    what: "Moves a file or folder into another folder. Pass null as parentId to move it to the top level.",
    playground: "Pass {{user}}, {{fileId}}, and target folder ID (switch argument mode to null to move to top level).",
    example: `const moved = await vault.moveFile(user, fileId, targetFolderId);
// Pass null to move to the top level:`,
    notes: "Full-access apps only.",
  },
  {
    name: "copyFile",
    group: "Files",
    signature: "vault.copyFile(user, fileId, options?)",
    access: "full-access",
    what: "Duplicates a file server-side without re-uploading bytes. Places the copy in the same folder unless options.parentId is given (null = top level).",
    playground: "Pass {{user}}, {{fileId}}, and optionally { \"parentId\": null } or { \"parentId\": \"{{folderId}}\" }.",
    example: `const copy = await vault.copyFile(user, fileId, {
  parentId: targetFolderId, // omit for same folder; null for top level
});`,
    notes: "Copies count against the user's storage quota (QUOTA_EXCEEDED if full). Named like 'cv (1).pdf'. Full-access apps only.",
  },

  {
    name: "findPassages",
    group: "Files",
    signature: "vault.findPassages(user, question, options?)",
    access: "browser+server",
    what: "Finds passages in the text of the user's files that match a question, best first, each naming its file. Only files your app can see are searched.",
    playground: "Pass {{user}} and a question using words the document would use, e.g. \"refund policy\", and optionally { \"limit\": 5 }.",
    example: `const passages = await vault.findPassages(user, "refund policy", { limit: 5 });
// [{ fileId, fileName, folderId, version, position, text, score }]`,
    notes: "Added in v0.1.6. Keyword search with English stemming, not embeddings. A changed file is found within a few minutes.",
  },
  {
    name: "getFileText",
    group: "Files",
    signature: "vault.getFileText(user, fileId)",
    access: "browser+server",
    what: "Returns the text of a file's current version: PDF, Word, text, Markdown, CSV, JSON, HTML, spreadsheets and slides.",
    playground: "Pass {{user}} and a fileId from getAllFiles. Try an image to see OCR_NOT_SUPPORTED.",
    example: `const { text, chars, truncated } = await vault.getFileText(user, fileId);`,
    notes: "Added in v0.1.6. OCR_NOT_SUPPORTED for images, TEXT_NOT_SUPPORTED for other types, FILE_TOO_LARGE over 25 MB, EXTRACTION_FAILED (422) means retry in a few minutes.",
  },
  {
    name: "getFileVersions",
    group: "Files",
    signature: "vault.getFileVersions(user, fileId)",
    access: "browser+server",
    what: "Lists a file's versions, newest first. Vault keeps the earlier version every time a file is replaced or edited.",
    playground: "Upload a file, upload it again with { \"onConflict\": \"replace\" }, then pass {{user}} and its fileId.",
    example: `const { currentVersion, versions } = await vault.getFileVersions(user, fileId);
// versions: [{ version, size, uploadedAt, restoredFrom, current }]`,
    notes: "Added in v0.1.6. Every version counts toward the user's storage.",
  },
  {
    name: "restoreFileVersion",
    group: "Files",
    signature: "vault.restoreFileVersion(user, fileId, version)",
    access: "browser+server",
    what: "Makes an earlier version of a file current again. It is added as the newest version, so nothing is lost.",
    playground: "Pass {{user}}, the fileId and a version number from getFileVersions.",
    example: `const file = await vault.restoreFileVersion(user, fileId, 1);`,
    notes: "Added in v0.1.6. Other apps can only restore files they uploaded. QUOTA_EXCEEDED if there is no room.",
  },
  {
    name: "setFileTags",
    group: "Files",
    signature: "vault.setFileTags(user, fileId, { tags?, note? })",
    access: "browser+server",
    what: "Sets tags, a note or both on a file or folder. searchFiles also finds a file by an exact tag.",
    playground: "Pass {{user}}, a fileId your app uploaded and { \"tags\": [\"invoice\", \"2026\"], \"note\": \"Paid\" }.",
    example: `const file = await vault.setFileTags(user, fileId, {
  tags: ["invoice", "2026"], // replaces current tags; up to 20, 40 chars each
  note: "Paid in full",     // up to 2000 chars; null clears it
});`,
    notes: "Added in v0.1.6. Other apps can only tag files they uploaded (NOT_OWNED_BY_APP otherwise).",
  },
  // ─── Trash (3) ────────────────────────────────────────────────────────────
  {
    name: "getTrashPage",
    group: "Trash",
    signature: "vault.getTrashPage(user, options?)",
    access: "full-access",
    what: "Lists items currently in the Vault trash (7-day recovery window), one page at a time. Each item includes trashedAt and purgeAt.",
    playground: "Delete a file/folder first on a full-access connection, then call getTrashPage with {{user}} and { \"limit\": 20 }.",
    example: `const page = await vault.getTrashPage(user, { limit: 20 });
// { items: [{ id, name, trashedAt, purgeAt, ... }], nextCursor }`,
    notes: "Full-access apps only.",
  },
  {
    name: "restoreFile",
    group: "Trash",
    signature: "vault.restoreFile(user, fileId)",
    access: "full-access",
    what: "Restores a trashed file or folder back to where it lived (or to the top level if its original parent folder is gone).",
    playground: "Pass {{user}} and the id of an item returned by getTrashPage.",
    example: `const restored = await vault.restoreFile(user, trashedFileId);`,
    notes: "If a file with the same name already exists there, Vault appends ' (1)'. Full-access apps only.",
  },
  {
    name: "deleteFromTrash",
    group: "Trash",
    signature: "vault.deleteFromTrash(user, fileId)",
    access: "full-access",
    what: "Permanently deletes an item from the trash immediately, before its 7-day purge date.",
    playground: "Pass {{user}} and the trashed item's id. Re-check getTrashPage to confirm it is gone.",
    example: `await vault.deleteFromTrash(user, trashedFileId);`,
    notes: "Irreversible. Full-access apps only.",
  },

  // ─── Audience profile (3) ─────────────────────────────────────────────────
  {
    name: "getAudienceProfile",
    group: "Audience profile",
    signature: "vault.getAudienceProfile(user, fields?)",
    access: "browser+server",
    what: "Reads the member's audience profile (display name, headline, bio, location, website, occupation, organization, interests, languages, age range) and their sharing level.",
    playground: "Connect with getConnectUrl({ \"audienceProfile\": true }) (browser: connect({ \"audienceProfile\": true })), switch it on for the app in Vault, then pass {{user}} and optionally [\"displayName\", \"interests\"].",
    example: `const profile = await vault.getAudienceProfile(user, ["displayName", "interests"]);
// { fields, updatedAt, sharingLevel }`,
    notes: "Added in v0.1.6. INSUFFICIENT_SCOPE until the member switches it on; asking alone never grants it.",
  },
  {
    name: "updateAudienceProfile",
    group: "Audience profile",
    signature: "vault.updateAudienceProfile(user, fields)",
    access: "browser+server",
    what: "Writes only the audience profile fields given and returns them as stored.",
    playground: "Pass {{user}} and { \"headline\": \"QA tester\", \"interests\": [\"music\"] }. null clears a field.",
    example: `const saved = await vault.updateAudienceProfile(user, {
  headline: "QA tester",
  interests: ["music", "travel"],
  ageRange: "25_34",
});`,
    notes: "Added in v0.1.6. Same switch as getAudienceProfile.",
  },
  {
    name: "getAudienceConsent",
    group: "Audience profile",
    signature: "vault.getAudienceConsent(user)",
    access: "browser+server",
    what: "Reads the member's current consent sharing level (ANONYMOUS, VERIFIED or FULL_OPT_IN) and its change history.",
    playground: "Pass {{user}} on a connection with the audience profile switched on.",
    example: `const consent = await vault.getAudienceConsent(user);
// { current: { level, ... }, history: [...] }`,
    notes: "Added in v0.1.6. Needs the audience_profile scope.",
  },
  // ─── Twin Points (20) ─────────────────────────────────────────────────────
  {
    name: "createPayment",
    group: "Twin Points",
    signature: "vault.createPayment({ user, points, description, ... })",
    access: "standard",
    what: "Asks a member to pay your app Twin Points (1 point = $0.01). Nothing moves until the member approves it on Vault with their 6-digit PIN, in the window the browser's pay(id) opens.",
    playground: "Connect with getConnectUrl({ \"points\": true }) first. Pass { \"user\": \"{{userId}}\", \"points\": 50, \"description\": \"QA test order\", \"reference\": \"qa-1\" }. Save id from the response as paymentId, then open payUrl in a new tab to approve it as the member.",
    example: `const payment = await vault.createPayment({
  user: userId,          // tokens.connection.userId
  points: 50,            // 1 to 10000
  description: "Pro report",
  reference: "order-123",
  // expiresIn: 600, returnUrl, metadata, idempotencyKey
});
// In the browser, from a click: await vault.pay(payment.id)`,
    notes: "Added in v0.1.7 (dev only for now). The browser's pay() result is a hint: check getPayment or the points.payment.paid webhook before you deliver anything.",
  },
  {
    name: "getPayment",
    group: "Twin Points",
    signature: "vault.getPayment(paymentId)",
    access: "standard",
    what: "Reads one of your payments. status 'paid' is the only proof the member paid.",
    playground: "Pass {{paymentId}} from createPayment. Call it before and after approving to see status change from pending to paid.",
    example: `const payment = await vault.getPayment(paymentId);
if (payment.status === "paid") deliver();`,
    notes: "Added in v0.1.7. Other statuses: declined, cancelled, expired, refunded.",
  },
  {
    name: "listPayments",
    group: "Twin Points",
    signature: "vault.listPayments(options?)",
    access: "standard",
    what: "Lists your payments, newest first, one page at a time.",
    playground: "Leave {} or pass { \"user\": \"{{userId}}\", \"status\": \"paid\", \"limit\": 20 }. Pass nextCursor back as cursor for the next page.",
    example: `const page = await vault.listPayments({ status: "paid", limit: 20 });
// { items, nextCursor }`,
    notes: "Added in v0.1.7. limit is 1 to 100 (default 20).",
  },
  {
    name: "cancelPayment",
    group: "Twin Points",
    signature: "vault.cancelPayment(paymentId)",
    access: "standard",
    what: "Cancels a payment the member hasn't decided yet.",
    playground: "Create a payment, don't approve it, then pass its {{paymentId}}. Try it on a paid one to see the error.",
    example: `await vault.cancelPayment(paymentId);`,
    notes: "Added in v0.1.7. A paid payment can't be cancelled, only refunded.",
  },
  {
    name: "refundPayment",
    group: "Twin Points",
    signature: "vault.refundPayment(paymentId)",
    access: "standard",
    what: "Gives a paid payment back to the member in full, within 30 days.",
    playground: "Pass the {{paymentId}} of a paid payment. Calling it twice is safe.",
    example: `const refunded = await vault.refundPayment(paymentId);
// status: "refunded"`,
    notes: "Added in v0.1.7. Only within 30 days of payment.",
  },
  {
    name: "createAllowanceRequest",
    group: "Twin Points",
    signature: "vault.createAllowanceRequest({ user, monthlyPoints, reason, ... })",
    access: "standard",
    what: "Asks a member for a standing monthly allowance, so your app can charge with nobody on screen (renewals, an agent acting for them). They approve it on Vault with their PIN, in the window the browser's approveAllowance(id) opens.",
    playground: "Pass { \"user\": \"{{userId}}\", \"monthlyPoints\": 500, \"reason\": \"QA plan, $5 a month\" }. Save id (alw_...) as allowanceId and open its payUrl to approve it as the member.",
    example: `const request = await vault.createAllowanceRequest({
  user: userId,
  monthlyPoints: 1999,   // 1 to 100000 a calendar month (UTC)
  reason: "Plus, $19.99 a month",
});
// In the browser, from a click: await vault.approveAllowance(request.id)`,
    notes: "Added in v0.1.7. Needs a connection with the points scope.",
  },
  {
    name: "getAllowanceRequest",
    group: "Twin Points",
    signature: "vault.getAllowanceRequest(requestId)",
    access: "standard",
    what: "Reads one allowance request and whether the member approved it.",
    playground: "Pass {{allowanceId}} from createAllowanceRequest.",
    example: `const request = await vault.getAllowanceRequest(requestId);`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "listAllowanceRequests",
    group: "Twin Points",
    signature: "vault.listAllowanceRequests(options?)",
    access: "standard",
    what: "Lists your allowance requests, newest first.",
    playground: "Leave {} or pass { \"user\": \"{{userId}}\", \"limit\": 20 }.",
    example: `const page = await vault.listAllowanceRequests({ limit: 20 });
// { items, nextCursor }`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "cancelAllowanceRequest",
    group: "Twin Points",
    signature: "vault.cancelAllowanceRequest(requestId)",
    access: "standard",
    what: "Cancels an allowance request the member hasn't decided yet.",
    playground: "Pass the {{allowanceId}} of an undecided request.",
    example: `await vault.cancelAllowanceRequest(requestId);`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "getMemberAllowance",
    group: "Twin Points",
    signature: "vault.getMemberAllowance(userId)",
    access: "standard",
    what: "Shows a member's allowance for your app and how much is left this month.",
    playground: "Pass {{userId}}. Run it before and after chargeAllowance to watch used and left change.",
    example: `const allowance = await vault.getMemberAllowance(userId);
// { monthly, used, left, resetsAt, approvedAt }`,
    notes: "Added in v0.1.7. monthly 0 means no allowance.",
  },
  {
    name: "chargeAllowance",
    group: "Twin Points",
    signature: "vault.chargeAllowance({ user, points, description, idempotencyKey })",
    access: "standard",
    what: "Charges within the member's approved allowance, with nobody on screen.",
    playground: "After the member approves an allowance, pass { \"user\": \"{{userId}}\", \"points\": 100, \"description\": \"QA renewal\", \"idempotencyKey\": \"qa-charge-001\" }. Save id as chargeId. Send the same key again to see the same charge come back.",
    example: `const charge = await vault.chargeAllowance({
  user: userId,
  points: 1999,
  description: "Plus, January",
  idempotencyKey: "renewal-2027-01-" + userId, // required
});`,
    notes: "Added in v0.1.7. NO_ALLOWANCE, ALLOWANCE_EXCEEDED (error.details: { allowance, used, left }) or INSUFFICIENT_POINTS mean: ask the member to pay instead with createPayment.",
  },
  {
    name: "getCharge",
    group: "Twin Points",
    signature: "vault.getCharge(chargeId)",
    access: "standard",
    what: "Reads one charge made with chargeAllowance.",
    playground: "Pass {{chargeId}} from chargeAllowance.",
    example: `const charge = await vault.getCharge(chargeId);`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "listCharges",
    group: "Twin Points",
    signature: "vault.listCharges(options?)",
    access: "standard",
    what: "Lists your allowance charges, newest first.",
    playground: "Leave {} or pass { \"user\": \"{{userId}}\", \"limit\": 20 }.",
    example: `const page = await vault.listCharges({ user: userId });
// { items, nextCursor }`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "refundCharge",
    group: "Twin Points",
    signature: "vault.refundCharge(chargeId)",
    access: "standard",
    what: "Gives a charge back in full, within 30 days. It frees that much of the month's allowance again.",
    playground: "Pass {{chargeId}}, then run getMemberAllowance to see left go back up.",
    example: `await vault.refundCharge(chargeId);`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "requestPayment",
    group: "Twin Points",
    signature: "vault.requestPayment(user, { points, description, ... })",
    access: "browser+server",
    what: "For apps with no server: asks the connected member to pay, using the member's own tokens instead of your client secret.",
    playground: "Pass {{user}} and { \"points\": 25, \"description\": \"QA tip\" }. Save id as paymentId and open payUrl to approve it.",
    example: `const payment = await vault.requestPayment(user, {
  points: 25,
  description: "Tip for this article",
});`,
    notes: "Added in v0.1.7. Apps with a server should use createPayment there instead.",
  },
  {
    name: "checkPayment",
    group: "Twin Points",
    signature: "vault.checkPayment(user, paymentId)",
    access: "browser+server",
    what: "Reads a payment made with requestPayment, using the member's tokens.",
    playground: "Pass {{user}} and {{paymentId}}.",
    example: `const payment = await vault.checkPayment(user, paymentId);`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "requestAllowance",
    group: "Twin Points",
    signature: "vault.requestAllowance(user, { monthlyPoints, reason, ... })",
    access: "browser+server",
    what: "For apps with no server: asks the connected member for a monthly allowance, using their own tokens.",
    playground: "Pass {{user}} and { \"monthlyPoints\": 300, \"reason\": \"QA plan, $3 a month\" }. Save id as allowanceId.",
    example: `const request = await vault.requestAllowance(user, {
  monthlyPoints: 300,
  reason: "Basic, $3 a month",
});`,
    notes: "Added in v0.1.7. Apps with a server use createAllowanceRequest.",
  },
  {
    name: "checkAllowanceRequest",
    group: "Twin Points",
    signature: "vault.checkAllowanceRequest(user, requestId)",
    access: "browser+server",
    what: "Reads an allowance request made with requestAllowance, using the member's tokens.",
    playground: "Pass {{user}} and {{allowanceId}}.",
    example: `const request = await vault.checkAllowanceRequest(user, requestId);`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "getAllowance",
    group: "Twin Points",
    signature: "vault.getAllowance(user)",
    access: "browser+server",
    what: "Shows the connected member's allowance for your app and how much is left this month, using their tokens.",
    playground: "Pass {{user}}.",
    example: `const allowance = await vault.getAllowance(user);
// { monthly, used, left, resetsAt, approvedAt }`,
    notes: "Added in v0.1.7.",
  },
  {
    name: "getMembership",
    group: "Twin Points",
    signature: "vault.getMembership(user)",
    access: "browser+server",
    what: "Returns the member's membership tier, their credits, and your app's perks at their tier and every other tier.",
    playground: "Connect with getConnectUrl({ \"membership\": true }) first, then pass {{user}}.",
    example: `const membership = await vault.getMembership(user);
// { tier, credits, perks, nextTier, tiers, membershipUrl }`,
    notes: "Added in v0.1.7. INSUFFICIENT_SCOPE without the membership scope.",
  },
  // ─── Storage (1) ──────────────────────────────────────────────────────────
  {
    name: "getUsage",
    group: "Storage",
    signature: "vault.getUsage(user)",
    access: "standard",
    what: "Returns the connected user's Vault storage usage: spaceUsed, spaceTotal, fileCount, and size breakdown by top-level folder (byTopFolder).",
    playground: "Pass {{user}} (Server mode). Compare spaceUsed before and after uploading or copying a file.",
    example: `const usage = await vault.getUsage(user);
// { spaceUsed, spaceTotal, fileCount, byTopFolder }`,
    notes: "If you have a userId without user tokens on a first-party app, use getVaultUsage(userId) instead.",
  },

  // ─── Webhooks (2) ─────────────────────────────────────────────────────────
  {
    name: "listEvents",
    group: "Webhooks",
    signature: "vault.listEvents(options?)",
    access: "first-party",
    what: "Fetches webhook outbox events in chronological order with cursor pagination so your server can replay events missed during downtime.",
    playground: "Requires a first-party server app (Client ID + Client Secret). Leave options as {} or pass { \"limit\": 20, \"type\": \"file.added\" } (or cursor / since ISO timestamp).",
    example: `const page = await vault.listEvents({
  limit: 50,
  // since: "2026-12-01T00:00:00Z",
  // type: "file.added",
  // cursor: previous.nextCursor,
});
// { events, nextCursor, hasMore }`,
    notes: "Each event includes status ('PENDING' | 'DELIVERED' | 'FAILED'), attempts, deliveredAt, type, createdAt, and data.",
  },
  {
    name: "verifyWebhookSignature",
    group: "Webhooks",
    signature: "verifyWebhookSignature(options)",
    access: "helper",
    what: "Verifies an incoming webhook's x-vault-signature (HMAC-SHA256 t=...,v1=...) header against your webhook signing secret (whsec_...) and returns the parsed event object.",
    playground: "No app credentials needed. Pass { \"payload\": \"<exact raw body JSON string>\", \"signatureHeader\": \"t=...,v1=...\", \"secret\": \"whsec_...\" }. Set toleranceSec: 0 to skip timestamp age checks when replaying old captures.",
    example: `const event = await verifyWebhookSignature({
  payload: rawBody, // exact raw string or Buffer
  signatureHeader: req.headers["x-vault-signature"],
  secret: process.env.VAULT_WEBHOOK_SECRET,
  toleranceSec: 300, // default 5 min; 0 disables age check
});`,
    notes: "Always await this call — it is async and uses Web Crypto. Always pass the raw unparsed request body, not JSON.stringify(req.body).",
  },

  // ─── Secret key (VaultKey) (20) ───────────────────────────────────────────
  {
    name: "VaultKey.getProfile",
    group: "Secret key (VaultKey)",
    signature: "member.getProfile()",
    access: "secret-key",
    what: "Returns the member account profile ({ id, name, email, vaultId, ... }) that owns the vlt-sk-... secret key.",
    playground: "Paste a vlt-sk-... secret key into Environment → Member secret key (VaultKey). No Client ID/Secret needed. Click Send — great first check to verify a key is valid.",
    example: `const member = new VaultKey({ secretKey: process.env.VAULT_MEMBER_SECRET_KEY });
const profile = await member.getProfile();`,
    notes: "Throws KEY_INVALID, KEY_REVOKED, KEY_EXPIRED, AGENT_PAUSED, or AGENT_REMOVED if the key cannot be used.",
  },
  {
    name: "VaultKey.getStorage",
    group: "Secret key (VaultKey)",
    signature: "member.getStorage()",
    access: "secret-key",
    what: "Returns storage used and available for the member's Vault, with a breakdown by file type.",
    playground: "Set Member secret key (VaultKey) and click Send (no arguments).",
    example: `const storage = await member.getStorage();`,
  },
  {
    name: "VaultKey.getDashboard",
    group: "Secret key (VaultKey)",
    signature: "member.getDashboard(options?)",
    access: "secret-key",
    what: "Returns the same summary the Vault home page displays: storage, favorites, recent files and folders, and activity.",
    playground: "Set Member secret key (VaultKey) and optionally pass { \"limit\": 10 }.",
    example: `const dashboard = await member.getDashboard({ limit: 10 });`,
  },
  {
    name: "VaultKey.getActivity",
    group: "Secret key (VaultKey)",
    signature: "member.getActivity(options?)",
    access: "secret-key",
    what: "Returns the Vault activity feed one page at a time, filterable by author ('all' | 'you' | 'ai') and search query q.",
    playground: "Pass {} or { \"page\": 1, \"limit\": 20, \"author\": \"all\" }.",
    example: `const feed = await member.getActivity({
  page: 1,
  limit: 20,
  author: "all", // "all" | "you" | "ai"
  q: "",         // optional search
});`,
  },
  {
    name: "VaultKey.getFolder",
    group: "Secret key (VaultKey)",
    signature: "member.getFolder(folderId?)",
    access: "secret-key",
    what: "Lists all subfolders, files, and saved links inside a folder along with summary counts. Omit folderId for the top level.",
    playground: "Leave folderId undefined for top level (full-Vault key only), or pass a folder ID ({{folderId}}).",
    example: `const root = await member.getFolder();
const sub = await member.getFolder(folderId);
// { currentFolder, items: { folders, files, links }, summary }`,
    notes: "Folder-scoped keys (and agent keys) MUST pass a granted folderId — top-level listing throws KEY_SCOPE (403).",
  },
  {
    name: "VaultKey.search",
    group: "Secret key (VaultKey)",
    signature: "member.search(text, options?)",
    access: "secret-key",
    what: "Searches files and folders in the member's Vault by name, optionally filtered by type ('all' | 'file' | 'folder' | 'documents' | 'images' | 'videos').",
    playground: "Pass a query string like \"report\" and optionally { \"type\": \"documents\" }.",
    example: `const { results, count } = await member.search("report", {
  type: "documents", // "all" | "file" | "folder" | "documents" | "images" | "videos"
});`,
  },
  {
    name: "VaultKey.createFolder",
    group: "Secret key (VaultKey)",
    signature: "member.createFolder(name, parentId?)",
    access: "secret-key",
    what: "Creates a new folder at the top level, or inside parentId.",
    playground: "Pass a folder name like \"QA Folder\" and optional parentId ({{folderId}}). Copy the returned id into {{folderId}} for later calls.",
    example: `const folder = await member.createFolder("Reports", parentId);`,
    notes: "Throws CONFLICT if a folder with that name already exists in the same parent. Folder-scoped keys must pass a writable parentId.",
  },
  {
    name: "VaultKey.renameFile",
    group: "Secret key (VaultKey)",
    signature: "member.renameFile(itemId, name)",
    access: "secret-key",
    what: "Renames a file or folder. Files keep their extension.",
    playground: "Pass itemId ({{fileId}} or {{folderId}}) and the new name string.",
    example: `const renamed = await member.renameFile(itemId, "updated-name.pdf");`,
    notes: "Scoped keys cannot rename the granted root folder itself — only items inside it.",
  },
  {
    name: "VaultKey.moveFile",
    group: "Secret key (VaultKey)",
    signature: "member.moveFile(itemId, parentId)",
    access: "secret-key",
    what: "Moves a file or folder into another folder. Pass null to move it to the top level.",
    playground: "Pass itemId ({{fileId}}) and target parentId (or switch mode to null for top level).",
    example: `await member.moveFile(itemId, targetFolderId);`,
    notes: "Scoped keys cannot move a granted folder itself or move items outside their allowed folders (KEY_SCOPE).",
  },
  {
    name: "VaultKey.copyFile",
    group: "Secret key (VaultKey)",
    signature: "member.copyFile(fileId, options?)",
    access: "secret-key",
    what: "Copies a file without re-uploading it, into the same folder by default or into options.parentId (null = top level).",
    playground: "Pass {{fileId}} and optionally { \"parentId\": \"{{folderId}}\" } (or { \"parentId\": null }).",
    example: `const copy = await member.copyFile(fileId, { parentId: targetFolderId });`,
    notes: "Counts against the member's storage quota (QUOTA_EXCEEDED when full).",
  },
  {
    name: "VaultKey.deleteFile",
    group: "Secret key (VaultKey)",
    signature: "member.deleteFile(fileId, options?)",
    access: "secret-key",
    what: "Moves a file to the bin for 7 days. Its transcript moves with it unless keepTranscript: true is set.",
    playground: "Pass {{fileId}} and optionally { \"keepTranscript\": true }. Check VaultKey.getBin to see it in the bin.",
    example: `await member.deleteFile(fileId, { keepTranscript: false });`,
    notes: "Soft delete only — use VaultKey.deleteFromBin or VaultKey.emptyBin to permanently delete.",
  },
  {
    name: "VaultKey.deleteFolder",
    group: "Secret key (VaultKey)",
    signature: "member.deleteFolder(folderId)",
    access: "secret-key",
    what: "Moves a folder and everything inside it to the bin for 7 days.",
    playground: "Pass {{folderId}} (use a test folder!). Verify it appears in VaultKey.getBin.",
    example: `await member.deleteFolder(folderId);`,
    notes: "Scoped keys cannot delete their own granted root folder (KEY_SCOPE).",
  },
  {
    name: "VaultKey.getBin",
    group: "Secret key (VaultKey)",
    signature: "member.getBin()",
    access: "secret-key",
    what: "Lists everything currently in the member's bin, newest first, including original location (from), trashedAt, and purgeAt.",
    playground: "Delete a test file/folder with VaultKey.deleteFile or deleteFolder, then call VaultKey.getBin with no arguments.",
    example: `const items = await member.getBin();
// [{ id, name, isFolder, size, fileCount, from, trashedAt, purgeAt }]`,
  },
  {
    name: "VaultKey.restoreFromBin",
    group: "Secret key (VaultKey)",
    signature: "member.restoreFromBin(itemId)",
    access: "secret-key",
    what: "Restores a binned file or folder back to its original folder (or to the top level if that folder was deleted).",
    playground: "Pass the id of an item returned by VaultKey.getBin.",
    example: `const restored = await member.restoreFromBin(itemId);
// { id, name, parentId }`,
  },
  {
    name: "VaultKey.deleteFromBin",
    group: "Secret key (VaultKey)",
    signature: "member.deleteFromBin(itemId)",
    access: "secret-key",
    what: "Permanently deletes one item from the bin before its 7-day purge date.",
    playground: "Pass the id of a binned item from VaultKey.getBin.",
    example: `await member.deleteFromBin(itemId);`,
    notes: "Irreversible.",
  },
  {
    name: "VaultKey.emptyBin",
    group: "Secret key (VaultKey)",
    signature: "member.emptyBin()",
    access: "secret-key",
    what: "Permanently deletes every item in the member's bin and returns how many items were deleted.",
    playground: "Only run on a test account — empties the entire bin immediately.",
    example: `const { deleted } = await member.emptyBin();`,
    notes: "Irreversible — deletes all binned items, not just test files.",
  },
  {
    name: "VaultKey.downloadFile",
    group: "Secret key (VaultKey)",
    signature: "member.downloadFile(fileId)",
    access: "secret-key",
    what: "Downloads the raw bytes of a file in the member's Vault as a Uint8Array.",
    playground: "Pass {{fileId}} (use a small file under 1 MB in Server mode so the response isn't truncated).",
    example: `const bytes = await member.downloadFile(fileId);`,
  },
  {
    name: "VaultKey.presignUpload",
    group: "Secret key (VaultKey)",
    signature: "member.presignUpload(file)",
    access: "secret-key",
    what: "Step 1 of a two-step upload (for when a browser or external client uploads the bytes directly). Returns a presigned PUT url, required headers, and storage key.",
    playground: "Pass { \"name\": \"notes.txt\", \"size\": 11, \"contentHash\": \"<64-char sha256 hex>\", \"mimeType\": \"text/plain\" }. PUT the exact file bytes to the returned url with headers, then finish with VaultKey.registerUpload.",
    example: `const target = await member.presignUpload({
  name: "notes.txt",
  size: bytes.byteLength,
  contentHash: sha256Hex,
  mimeType: "text/plain",
  folderId, // optional
});
// Step 2: PUT bytes to target.url with target.headers
// Step 3: call member.registerUpload({ key: target.key, name: target.name, size, contentHash })`,
    notes: "If you already hold the file bytes on your server, use VaultKey.uploadFile instead — it runs all 3 steps automatically.",
  },
  {
    name: "VaultKey.registerUpload",
    group: "Secret key (VaultKey)",
    signature: "member.registerUpload(options)",
    access: "secret-key",
    what: "Step 3 of a presigned upload: registers the already-uploaded storage bytes as a file in the member's Vault.",
    playground: "Call VaultKey.presignUpload and PUT the file bytes first, then pass { \"key\": \"...\", \"name\": \"notes.txt\", \"size\": 11, \"contentHash\": \"<sha256>\", \"onConflict\": \"keepBoth\" }.",
    example: `const saved = await member.registerUpload({
  key: target.key,
  name: target.name,
  size: bytes.byteLength,
  contentHash: sha256Hex,
  folderId,               // optional
  onConflict: "keepBoth", // "keepBoth" | "replace"
});
// { id, name, status: "created" | "updated" | "unchanged" }`,
    notes: "status is 'unchanged' when identical bytes already existed under that name.",
  },
  {
    name: "VaultKey.uploadFile",
    group: "Secret key (VaultKey)",
    signature: "member.uploadFile(file, options?)",
    access: "secret-key",
    what: "Uploads a file in a single call (computes SHA-256, presigns, PUTs bytes, and registers the file).",
    playground: "Pick a file under 4 MB (Vercel limit in Server mode) and optionally pass { \"folderId\": \"{{folderId}}\", \"onConflict\": \"keepBoth\" }.",
    example: `const saved = await member.uploadFile(buffer, {
  name: "q4.pdf",
  mimeType: "application/pdf",
  folderId,               // optional; top level if omitted
  onConflict: "keepBoth", // "keepBoth" | "replace"
});
// { id, name, status: "created" | "updated" | "unchanged" }`,
    notes: "status is 'unchanged' if the exact same bytes were already present under that name.",
  },
];

export const COMMON_ERRORS: { code: string; meaning: string; fix: string }[] = [
  { code: "INVALID_CLIENT", meaning: "Unknown client ID or wrong/missing client secret.", fix: "Check Client ID and Client Secret match the same app & environment." },
  { code: "FIRST_PARTY_REQUIRED", meaning: "Method requires a first-party app.", fix: "Ask a developer to run app:provision-first-party on your test app." },
  { code: "LIVE_APP_REQUIRED", meaning: "Link flow requires a LIVE first-party app.", fix: "Use a live first-party app (or test createVault instead)." },
  { code: "INSUFFICIENT_SCOPE", meaning: "Connection lacks profile or full-access scope.", fix: "Reconnect with profile: true or secretKey: true." },
  { code: "VAULT_EXISTS (409)", meaning: "Email already has a Vault account.", fix: "Use a new email or use the link flow (requestLinkCode + linkVault)." },
  { code: "NOT_OWNED_BY_APP", meaning: "Deleting or replacing a file your app did not upload.", fix: "Use onConflict: 'keepBoth' or only delete your own uploads." },
  { code: "KEY_INVALID / KEY_REVOKED / KEY_EXPIRED", meaning: "Secret key is wrong, revoked, or past expiresAt.", fix: "Verify the full vlt-sk-... key or create/rotate a new key." },
  { code: "KEY_SCOPE (403)", meaning: "Folder-scoped key called outside its granted folders (or top-level getFolder).", fix: "Pass an allowed folderId or grant more folders." },
  { code: "AGENT_PAUSED (403) / AGENT_REMOVED (401)", meaning: "Agent is paused or permanently removed.", fix: "Call resumeAgent (or createAgent again if removed)." },
  { code: "QUOTA_EXCEEDED", meaning: "Vault has insufficient free storage.", fix: "Free space or raise the test user's plan with setPlan." },
  { code: "STORAGE_PLAN_LAPSED", meaning: "Vault is over the free limit and its plan lapsed.", fix: "Renew/upgrade plan with setPlan or delete files." },
  { code: "UPLOAD_UNCONFIRMED", meaning: "Bytes uploaded, but Vault did not confirm saving.", fix: "Check getUploadedFiles before re-uploading to avoid duplicates." },
  { code: "RATE_LIMITED", meaning: "Too many requests (e.g. >60 new keys/user/hour).", fix: "Wait retryAfter seconds and retry." },
  { code: "STATE_MISMATCH", meaning: "Callback state did not match saved.", fix: "Restart from getConnectUrl and pass its exact saved string." },
];
