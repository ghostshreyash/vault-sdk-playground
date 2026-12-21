// Runs the server entry of vault-connect for the playground's "server" sources. Credentials arrive
// with each request, are used for that one call and are never logged or kept.
import * as devSdk from "vault-connect-dev";
import * as stagingSdk from "vault-connect-staging";
import * as prodSdk from "vault-connect";

const PACKAGES = { dev: devSdk, staging: stagingSdk, prod: prodSdk };
const HELPERS = ["verifyWebhookSignature"];
const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const MAX_CAPTURED_BODY = 20 * 1024;
const MAX_RETURNED_BYTES = 1024 * 1024;
const SECRET_STRING = /\b(vlt-sk-|vcs_|whsec_)[A-Za-z0-9_-]+/g;
const SECRET_HEADER = /secret|authorization|api-key|cookie/i;
const SECRET_KEY_NAME = /secret|password/i;

class BadRequest extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const maskValue = (text) => {
  const value = String(text);
  const bearer = /^(Bearer|Basic)\s+(.*)$/i.exec(value);
  if (bearer) return `${bearer[1]} ${bearer[2].slice(0, 6)}…`;
  return value.length > 6 ? `${value.slice(0, 6)}…` : "…";
};

const maskString = (text) => text.replace(SECRET_STRING, (match) => maskValue(match));

function maskDeep(value, depth = 0) {
  if (typeof value === "string") return maskString(value);
  if (!value || typeof value !== "object" || depth > 20) return value;
  if (Array.isArray(value)) return value.map((item) => maskDeep(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, val]) => [
      key,
      SECRET_KEY_NAME.test(key) && typeof val === "string" ? maskValue(val) : maskDeep(val, depth + 1),
    ])
  );
}

const maskHeaders = (headers) =>
  Object.fromEntries(
    Object.entries(headers).map(([key, val]) => [key, SECRET_HEADER.test(key) ? maskValue(val) : maskString(String(val))])
  );

function captureText(text) {
  const clipped =
    text.length > MAX_CAPTURED_BODY ? `${text.slice(0, MAX_CAPTURED_BODY)}… (${text.length} characters total)` : text;
  try {
    return maskDeep(JSON.parse(clipped));
  } catch {
    return maskString(clipped);
  }
}

const byteSize = (body) => body.byteLength ?? body.size ?? body.length;

function captureRequestBody(body) {
  if (body === undefined || body === null) return undefined;
  if (typeof body === "string") return captureText(body);
  if (body instanceof URLSearchParams) return captureText(body.toString());
  const size = byteSize(body);
  return `<binary body${size === undefined ? "" : `, ${size} bytes`}>`;
}

async function captureResponseBody(response) {
  const type = response.headers.get("content-type") ?? "";
  if (!/json|text|xml|urlencoded/i.test(type)) {
    return `<${type || "binary"}, ${response.headers.get("content-length") ?? "?"} bytes>`;
  }
  return captureText(await response.clone().text());
}

function recorder(traffic) {
  return async (input, init) => {
    const isRequest = typeof Request !== "undefined" && input instanceof Request;
    const entry = {
      method: (init?.method ?? (isRequest ? input.method : "GET")).toUpperCase(),
      url: maskString(isRequest ? input.url : String(input)),
      requestHeaders: maskHeaders(Object.fromEntries(new Headers(init?.headers ?? (isRequest ? input.headers : undefined)))),
      requestBody: captureRequestBody(init?.body),
    };
    traffic.push(entry);
    const started = performance.now();
    try {
      const response = await fetch(input, init);
      entry.status = response.status;
      entry.responseHeaders = maskHeaders(Object.fromEntries(response.headers));
      entry.responseBody = await captureResponseBody(response);
      return response;
    } catch (error) {
      entry.error = maskString(error?.message ?? String(error));
      throw error;
    } finally {
      entry.durationMs = Math.round(performance.now() - started);
    }
  };
}

// The files the browser picked arrive as base64; give the SDK a File so it keeps the name and type.
function reviveArgs(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 20) return value;
  if (Array.isArray(value)) return value.map((item) => reviveArgs(item, depth + 1));
  if (value.__file === true) {
    const bytes = Buffer.from(String(value.base64 ?? ""), "base64");
    return typeof File === "function"
      ? new File([bytes], String(value.name ?? "file"), { type: String(value.type ?? "") })
      : bytes;
  }
  return Object.fromEntries(Object.entries(value).map(([key, val]) => [key, reviveArgs(val, depth + 1)]));
}

function toJsonSafe(value, seen = new WeakSet(), depth = 0) {
  if (value === undefined) return null;
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "function") return `[Function ${value.name || "anonymous"}]`;
  if (typeof value === "symbol") return value.toString();
  if (typeof value !== "object" || value === null) return value;
  if (depth > 30) return "[Max depth]";
  if (seen.has(value)) return "[Circular]";
  seen.add(value);
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    return {
      __type: "Uint8Array",
      byteLength: bytes.byteLength,
      ...(bytes.byteLength <= MAX_RETURNED_BYTES
        ? { base64: Buffer.from(bytes).toString("base64") }
        : { truncated: true, base64: Buffer.from(bytes.subarray(0, MAX_RETURNED_BYTES)).toString("base64") }),
    };
  }
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Map) return { __type: "Map", entries: [...value].map((e) => toJsonSafe(e, seen, depth + 1)) };
  if (value instanceof Set) return { __type: "Set", values: [...value].map((v) => toJsonSafe(v, seen, depth + 1)) };
  if (value instanceof Error) return errorJson(value, seen, depth);
  if (Array.isArray(value)) return value.map((item) => toJsonSafe(item, seen, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([key, val]) => [key, toJsonSafe(val, seen, depth + 1)]));
}

function errorJson(error, seen = new WeakSet(), depth = 0) {
  if (!(error instanceof Error)) return { name: "Error", message: String(error) };
  const extra = Object.fromEntries(
    Object.entries(error)
      .filter(([key]) => !["name", "message", "code", "status", "requestId", "stack", "cause"].includes(key))
      .map(([key, val]) => [key, toJsonSafe(val, seen, depth + 1)])
  );
  return {
    name: error.name,
    message: maskString(error.message),
    ...(error.code !== undefined && { code: error.code }),
    ...(error.status !== undefined && { status: error.status }),
    ...(error.requestId !== undefined && { requestId: error.requestId }),
    ...(error.cause !== undefined && { cause: maskDeep(toJsonSafe(error.cause, seen, depth + 1)) }),
    ...(Object.keys(extra).length && { details: maskDeep(extra) }),
  };
}

// Public methods only: anything defined on the class prototypes, never a constructor, getter or #private.
function callableMethods(Class) {
  const names = new Set();
  for (let proto = Class.prototype; proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto)) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      const descriptor = Object.getOwnPropertyDescriptor(proto, name);
      if (name !== "constructor" && !/^[_#]/.test(name) && typeof descriptor?.value === "function") names.add(name);
    }
  }
  return names;
}

const ALLOWED_VERCEL_HOSTS = new Set([
  "vaultapi.stagingapps.xyz",
  "vault.stagingapps.xyz",
  "vaultapi.twns.ai",
  "vault.twns.ai",
  "vaultapi.twinprotocol.ai",
  "vault.twinprotocol.ai",
]);

function checkUrl(name, value) {
  if (value === undefined || value === null || value === "") return undefined;
  let url;
  try {
    url = new URL(String(value));
  } catch {
    throw new BadRequest(`${name} must be an absolute URL`);
  }
  if (!/^https?:$/.test(url.protocol)) throw new BadRequest(`${name} must be http(s)`);
  if (process.env.VERCEL) {
    if (url.protocol !== "https:") throw new BadRequest(`${name} must be https on the hosted playground`);
    if (!ALLOWED_VERCEL_HOSTS.has(url.hostname)) {
      throw new BadRequest(`${name} must point to a Vault host on the hosted playground`);
    }
  }
  return String(value);
}

function construct(sdk, cls, options, traffic, savedTokens) {
  const fetch = recorder(traffic);
  const apiUrl = checkUrl("apiUrl", options.apiUrl);
  if (cls === "VaultKey") {
    return new sdk.VaultKey({ secretKey: options.secretKey ?? "", ...(apiUrl && { apiUrl }), fetch });
  }
  const appUrl = checkUrl("appUrl", options.appUrl);
  return new sdk.VaultConnect({
    clientId: options.clientId ?? "",
    redirectUri: options.redirectUri || "https://vault-sdk-playground.vercel.app/connect-callback.html",
    ...(options.clientSecret && { clientSecret: options.clientSecret }),
    ...(apiUrl && { apiUrl }),
    ...(appUrl && { appUrl }),
    fetch,
    saveTokens: (tokens) => {
      savedTokens.push(tokens);
    },
  });
}

async function readJson(req) {
  if (Number(req.headers["content-length"] ?? 0) > MAX_REQUEST_BYTES) {
    throw new BadRequest("Request is over 4 MB. Files sent through server mode must be smaller (Vercel allows 4.5 MB).", 413);
  }
  if (req.body !== undefined) {
    return typeof req.body === "string" || Buffer.isBuffer(req.body) ? JSON.parse(String(req.body)) : req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_REQUEST_BYTES) {
      throw new BadRequest("Request is over 4 MB. Files sent through server mode must be smaller (Vercel allows 4.5 MB).", 413);
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(payload));
}

export async function runServerCall(body) {
  const { pkg, cls, method, args = [], options = {} } = body ?? {};
  const sdk = PACKAGES[pkg];
  if (!sdk) throw new BadRequest(`pkg must be one of ${Object.keys(PACKAGES).join(", ")}`);
  if (!Array.isArray(args)) throw new BadRequest("args must be an array");
  if (typeof method !== "string") throw new BadRequest("method must be a string");

  const traffic = [];
  const savedTokens = [];
  const reply = (result) => ({
    ...result,
    traffic,
    ...(savedTokens.length && { savedTokens: toJsonSafe(savedTokens[savedTokens.length - 1]) }),
  });

  if (cls === "helpers") {
    if (!HELPERS.includes(method)) throw new BadRequest(`helpers has no method "${method}"`);
    try {
      return reply({ ok: true, value: toJsonSafe(await sdk[method](...reviveArgs(args))) });
    } catch (error) {
      return reply({ ok: false, error: errorJson(error) });
    }
  }

  const Class = cls === "VaultKey" ? sdk.VaultKey : cls === "VaultConnect" ? sdk.VaultConnect : null;
  if (!Class) throw new BadRequest('cls must be "VaultConnect", "VaultKey" or "helpers"');
  if (!callableMethods(Class).has(method)) throw new BadRequest(`${cls} has no public method "${method}"`);

  let instance;
  try {
    instance = construct(sdk, cls, options, traffic, savedTokens);
  } catch (error) {
    if (error instanceof BadRequest) throw error;
    return reply({ ok: false, phase: "constructor", error: errorJson(error) });
  }
  try {
    return reply({ ok: true, value: toJsonSafe(await instance[method](...reviveArgs(args))) });
  } catch (error) {
    return reply({ ok: false, error: errorJson(error) });
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    return send(res, 405, { ok: false, error: { name: "BadRequest", message: "Use POST" } });
  }
  try {
    let body;
    try {
      body = await readJson(req);
    } catch (error) {
      if (error instanceof BadRequest) throw error;
      throw new BadRequest("Body must be JSON");
    }
    return send(res, 200, await runServerCall(body));
  } catch (error) {
    const status = error instanceof BadRequest ? error.status : 500;
    return send(res, status, {
      ok: false,
      error: { name: error instanceof BadRequest ? "BadRequest" : "ServerError", message: maskString(error?.message ?? String(error)) },
      traffic: [],
    });
  }
}
