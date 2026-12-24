import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type OAuthFlow = "web" | "mobile";

function stateSecret(): string {
  const secret =
    process.env.AUTH_SECRET || process.env.DISCORD_CLIENT_SECRET;
  if (!secret) throw new Error("AUTH_SECRET tanimli degil");
  return secret;
}

/**
 * OAuth state: "<nonce>.<w|m>.<hmac>"
 * Akis bilgisi (web/mobil) state'in icinde imzali tasir; boylece Discord
 * yonlendirmesinde cookie kaybolsa bile (or. Discord uygulamasi arada
 * acilirsa) callback mobil akisi yine tanir.
 */
export function createOAuthState(flow: OAuthFlow): string {
  const nonce = randomBytes(24).toString("hex");
  const payload = `${nonce}.${flow === "mobile" ? "m" : "w"}`;
  const sig = createHmac("sha256", stateSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function parseOAuthState(state: string): OAuthFlow | null {
  const parts = state.split(".");
  if (parts.length !== 3) return null;
  const [nonce, flow, sig] = parts;
  if (!/^[0-9a-f]{48}$/.test(nonce)) return null;
  if (flow !== "w" && flow !== "m") return null;
  const expected = createHmac("sha256", stateSecret())
    .update(`${nonce}.${flow}`)
    .digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return flow === "m" ? "mobile" : "web";
}
