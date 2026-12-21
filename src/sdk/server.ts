import { SERVER_HELPERS, VAULT_KEY_PREFIX } from "./catalog";
import type { LoadedSdk } from "./loader";
import { serverPackageOf } from "./sources";
import { recordEvent, recordHttpEnd, recordHttpStart } from "./traffic";
import { useWorkspace, type EnvConfig } from "@/store/workspace";

const ENDPOINT = "/api/server-call";
/** Saved tokens go into this variable, which every `user` argument is prefilled with. */
export const TOKENS_VAR = "user";

interface ServerTraffic {
  method: string;
  url: string;
  requestHeaders?: unknown;
  requestBody?: unknown;
  status?: number;
  responseHeaders?: unknown;
  responseBody?: unknown;
  error?: string;
  durationMs?: number;
}

interface ServerReply {
  ok: boolean;
  value?: unknown;
  error?: { name?: string; message?: string; code?: string; status?: number; requestId?: string; details?: unknown };
  traffic?: ServerTraffic[];
  savedTokens?: unknown;
}

export class ServerCallError extends Error {
  declare code?: string;
  declare status?: number;
  declare requestId?: string;
  declare details?: unknown;

  constructor(error: NonNullable<ServerReply["error"]>) {
    super(error.message ?? "Server call failed");
    this.name = error.name ?? "Error";
    if (error.code !== undefined) this.code = error.code;
    if (error.status !== undefined) this.status = error.status;
    if (error.requestId !== undefined) this.requestId = error.requestId;
    if (error.details !== undefined) this.details = error.details;
    this.stack = `${this.name}: ${this.message}\n    at api/server-call (playground server function)`;
  }
}

const toBase64 = async (blob: Blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

async function encodeArg(value: unknown): Promise<unknown> {
  if (value instanceof Blob) {
    return { __file: true, name: value instanceof File ? value.name : "file", type: value.type, base64: await toBase64(value) };
  }
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    const bytes =
      value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    return { __file: true, name: "file", type: "", base64: await toBase64(new Blob([bytes.slice()])) };
  }
  if (Array.isArray(value)) return Promise.all(value.map(encodeArg));
  if (value && typeof value === "object") {
    const entries = await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await encodeArg(v)] as const));
    return Object.fromEntries(entries);
  }
  return value;
}

function decodeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decodeValue);
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (record.__type === "Uint8Array" && typeof record.base64 === "string" && !record.truncated) {
    return Uint8Array.from(atob(record.base64), (c) => c.charCodeAt(0));
  }
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, decodeValue(v)]));
}

function replayTraffic(traffic: ServerTraffic[] = []) {
  for (const entry of traffic) {
    const handle = recordHttpStart({
      method: entry.method,
      url: entry.url,
      headers: entry.requestHeaders,
      data: entry.requestBody,
    });
    recordHttpEnd(
      { ...handle, started: handle.started - (entry.durationMs ?? 0) },
      { status: entry.status, headers: entry.responseHeaders, data: entry.responseBody, error: entry.error }
    );
  }
}

function options(config: EnvConfig) {
  return {
    clientId: config.VC_CLIENT_ID ?? "",
    clientSecret: config.VC_CLIENT_SECRET || undefined,
    secretKey: config.VC_SECRET_KEY ?? "",
    redirectUri: config.VC_REDIRECT_URI ?? "",
    apiUrl: config.VC_API_URL || undefined,
    appUrl: config.VC_APP_URL || undefined,
  };
}

async function call(sdk: LoadedSdk, config: EnvConfig, name: string, args: unknown[]) {
  const cls = name.startsWith(VAULT_KEY_PREFIX)
    ? "VaultKey"
    : SERVER_HELPERS.includes(name)
      ? "helpers"
      : "VaultConnect";
  const method = cls === "VaultKey" ? name.slice(VAULT_KEY_PREFIX.length) : name;
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      pkg: serverPackageOf(sdk.sourceId),
      cls,
      method,
      args: await encodeArg(args),
      options: options(config),
    }),
  });
  const text = await response.text();
  let reply: ServerReply;
  try {
    reply = JSON.parse(text) as ServerReply;
  } catch {
    throw new ServerCallError({
      name: "ServerFunctionError",
      message: `${ENDPOINT} answered ${response.status} without JSON: ${text.slice(0, 200)}`,
      status: response.status,
    });
  }
  replayTraffic(reply.traffic);
  if (reply.savedTokens) {
    recordEvent("saveTokens", [reply.savedTokens]);
    useWorkspace.getState().setVar(TOKENS_VAR, JSON.stringify(reply.savedTokens, null, 2));
  }
  if (!reply.ok) throw new ServerCallError(reply.error ?? { message: `HTTP ${response.status}` });
  return decodeValue(reply.value);
}

/**
 * Stands in for an SDK instance: each catalog method posts to the server function. Only catalog
 * names exist, so runtime probes such as `httpClient` or `ws` find nothing. `vault.VaultKey.x()`
 * reaches the VaultKey methods from a script.
 */
export function createServerInstance(sdk: LoadedSdk, config: EnvConfig): Record<string, unknown> {
  const instance: Record<string, unknown> = {};
  const vaultKey: Record<string, unknown> = {};
  for (const { name } of sdk.methods) {
    const fn = (...args: unknown[]) => call(sdk, config, name, args);
    instance[name] = fn;
    if (name.startsWith(VAULT_KEY_PREFIX)) vaultKey[name.slice(VAULT_KEY_PREFIX.length)] = fn;
  }
  instance.VaultKey = vaultKey;
  return instance;
}
