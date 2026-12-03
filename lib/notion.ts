import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { auth, UnauthorizedError, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { query } from "./db";

// Notion's hosted MCP server. The app is an MCP client of it; no custom server is involved.
export const NOTION_MCP_URL = new URL("https://mcp.notion.com/mcp");

// Sign-in data, plus small app settings kept per site:
// "reports" (the monthly reports table), "import" (the table to bring expenses in from),
// "auto" (monthly automatic save on/off) and "report:YYYY-MM" (that month's row in the reports table).
type Name = "client" | "tokens" | "verifier" | "state" | "reports" | "import" | "auto" | `report:${string}`;

// --- Encrypted storage. Each site address (localhost, the Vercel domain) signs in separately,
// because Notion registers the app once per redirect address.

function key() {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) throw new Error("SESSION_SECRET is missing or too short.");
  return createHash("sha256").update(`notion-auth:${secret}`).digest();
}

function encrypt(value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

function decrypt<T>(text: string): T | undefined {
  try {
    const raw = Buffer.from(text, "base64");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8"));
  } catch {
    // A changed SESSION_SECRET makes old values unreadable; treat them as missing.
    return undefined;
  }
}

/**
 * Whose Notion this is: the site address (Notion registers the app once per address) and the
 * signed-in person. The app's registration ("client") is shared by everyone on a site; tokens
 * and settings belong to one person.
 */
export type NotionScope = { origin: string; userId: number };

const storageKey = ({ origin, userId }: NotionScope, name: Name) =>
  name === "client" ? `${origin}|client` : `${origin}|u${userId}|${name}`;

async function read<T>(scope: NotionScope, name: Name) {
  const rows = await query<{ value: string }>("SELECT value FROM notion_auth WHERE key = $1", [storageKey(scope, name)]);
  return rows[0] ? decrypt<T>(rows[0].value) : undefined;
}

async function write(scope: NotionScope, name: Name, value: unknown) {
  await query(
    `INSERT INTO notion_auth (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [storageKey(scope, name), encrypt(value)],
  );
}

async function remove(scope: NotionScope, names: Name[]) {
  await query("DELETE FROM notion_auth WHERE key = ANY($1)", [names.map((n) => storageKey(scope, n))]);
}

// --- OAuth client for the MCP SDK.

class NotionAuth implements OAuthClientProvider {
  authorizationUrl?: URL;

  constructor(private origin: NotionScope) {}

  get redirectUrl() {
    return `${this.origin.origin}/notion/callback`;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "paisa. expense tracker",
      redirect_uris: [this.redirectUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  async state() {
    const state = randomBytes(16).toString("hex");
    await write(this.origin, "state", state);
    return state;
  }

  clientInformation() {
    return read<OAuthClientInformationMixed>(this.origin, "client");
  }

  saveClientInformation(info: OAuthClientInformationMixed) {
    return write(this.origin, "client", info);
  }

  tokens() {
    return read<OAuthTokens>(this.origin, "tokens");
  }

  saveTokens(tokens: OAuthTokens) {
    return write(this.origin, "tokens", tokens);
  }

  redirectToAuthorization(url: URL) {
    // Server code cannot redirect from here; the caller sends the browser to this address.
    this.authorizationUrl = url;
  }

  saveCodeVerifier(verifier: string) {
    return write(this.origin, "verifier", verifier);
  }

  async codeVerifier() {
    const verifier = await read<string>(this.origin, "verifier");
    if (!verifier) throw new Error("The Notion sign-in expired. Try connecting again.");
    return verifier;
  }

  async invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier" | "discovery") {
    if (scope === "all") await remove(this.origin, ["client", "tokens", "verifier", "state"]);
    else if (scope === "client") await remove(this.origin, ["client"]);
    else if (scope === "tokens") await remove(this.origin, ["tokens"]);
    else if (scope === "verifier") await remove(this.origin, ["verifier"]);
  }
}

export async function isNotionConnected(origin: NotionScope) {
  return (await read<OAuthTokens>(origin, "tokens")) !== undefined;
}

/** What the dashboard's Notion card needs to know. */
export async function notionStatus(origin: NotionScope) {
  const [tokens, reports, auto, importLink] = await Promise.all([
    read<OAuthTokens>(origin, "tokens"),
    read<{ url: string }>(origin, "reports"),
    read<boolean>(origin, "auto"),
    read<string>(origin, "import"),
  ]);
  return { connected: tokens !== undefined, reportsUrl: reports?.url, autoMonthly: auto !== false, importLink };
}

/** Returns the Notion sign-in page to send the browser to, or null if already connected. */
export async function startNotionSignIn(origin: NotionScope) {
  const provider = new NotionAuth(origin);
  const result = await auth(provider, { serverUrl: NOTION_MCP_URL });
  return result === "REDIRECT" ? (provider.authorizationUrl ?? null) : null;
}

export async function finishNotionSignIn(origin: NotionScope, code: string, state: string) {
  const expected = await read<string>(origin, "state");
  await remove(origin, ["state"]);
  if (!expected || expected !== state) throw new Error("The sign-in did not match. Try connecting again.");
  const provider = new NotionAuth(origin);
  await auth(provider, { serverUrl: NOTION_MCP_URL, authorizationCode: code });
  await remove(origin, ["verifier"]);
}

export async function disconnectNotion(origin: NotionScope) {
  await remove(origin, ["tokens", "verifier", "state"]);
}

/** Small per-person settings stored next to the sign-in data. */
export const notionSettings = {
  get: <T>(origin: NotionScope, name: Name) => read<T>(origin, name),
  set: (origin: NotionScope, name: Name, value: unknown) => write(origin, name, value),
  remove: (origin: NotionScope, names: Name[]) => remove(origin, names),
};

/** Which people on this site have Notion connected (used by the monthly job). */
export async function usersWithNotion(origin: string) {
  const rows = await query<{ key: string }>(`SELECT key FROM notion_auth WHERE key LIKE $1`, [
    `${origin.replace(/[\\%_]/g, "\\$&")}|u%|tokens`,
  ]);
  return rows.map((r) => Number(r.key.split("|")[1].slice(1))).filter((id) => Number.isInteger(id) && id > 0);
}

/** A friendly problem message for people; the details go to the server log. */
export class NotionProblem extends Error {
  constructor(
    message: string,
    readonly reconnect = false,
  ) {
    super(message);
  }
}

export type NotionCall = <T = unknown>(tool: string, args: Record<string, unknown>) => Promise<T>;

/**
 * Opens one connection to Notion's MCP server, runs `work`, and closes it.
 * Tool replies are parsed from JSON; a refused call throws `ToolError`.
 * One connection per action keeps token refreshes from overlapping.
 */
export async function withNotion<T>(origin: NotionScope, work: (call: NotionCall) => Promise<T>): Promise<T> {
  const client = new Client({ name: "paisa-expense-tracker", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(NOTION_MCP_URL, { authProvider: new NotionAuth(origin) });
  const call: NotionCall = async (tool, args) => {
    const result = await client.callTool({ name: tool, arguments: args });
    const text = Array.isArray(result.content)
      ? result.content.map((c) => (c.type === "text" ? c.text : "")).join("\n")
      : "";
    if (result.isError) throw new ToolError(tool, text);
    try {
      return JSON.parse(text);
    } catch {
      return text as never;
    }
  };
  try {
    await client.connect(transport);
    return await work(call);
  } catch (error) {
    if (error instanceof NotionProblem) throw error;
    if (error instanceof UnauthorizedError) {
      await disconnectNotion(origin);
      throw new NotionProblem("Your Notion connection has ended. Please connect Notion again.", true);
    }
    console.error("Notion request failed", error instanceof ToolError ? `${error.tool}: ${error.details}` : error);
    throw new NotionProblem("Couldn't finish this in Notion. Please try again in a moment.");
  } finally {
    await client.close().catch(() => {});
  }
}

/** Notion refused a tool call. `details` is Notion's own message (for logs only). */
export class ToolError extends Error {
  constructor(
    readonly tool: string,
    readonly details: string,
  ) {
    super(`${tool} failed`);
  }
}
