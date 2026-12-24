export interface DiscordProfile {
  id: string;
  username: string;
  global_name: string | null;
  email: string | null;
  avatar: string | null;
}

export function getEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} tanimli degil`);
  return value;
}

export function appBaseUrl(req: Request): string {
  const configured =
    process.env.AUTH_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  return new URL(req.url).origin;
}

export function discordRedirectUri(req: Request): string {
  return `${appBaseUrl(req)}/api/auth/discord/callback`;
}

export function buildAuthorizeUrl(req: Request, state: string): string {
  const params = new URLSearchParams({
    client_id: getEnv("DISCORD_CLIENT_ID"),
    redirect_uri: discordRedirectUri(req),
    response_type: "code",
    scope: "identify email",
    state,
    prompt: "consent",
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export async function exchangeCode(
  req: Request,
  code: string,
): Promise<string> {
  const body = new URLSearchParams({
    client_id: getEnv("DISCORD_CLIENT_ID"),
    client_secret: getEnv("DISCORD_CLIENT_SECRET"),
    grant_type: "authorization_code",
    code,
    redirect_uri: discordRedirectUri(req),
  });

  const response = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    let discordError = "unknown";
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) discordError = body.error;
    } catch {
      // hata govdesi okunamazsa sadece durum kodu loglanir
    }
    throw new Error(`discord_token_${response.status}:${discordError}`);
  }
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("discord_token_no_access_token");
  return data.access_token;
}

export async function fetchDiscordProfile(
  accessToken: string,
): Promise<DiscordProfile> {
  const response = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    let discordError = "unknown";
    try {
      const body = (await response.json()) as {
        message?: string;
        code?: number;
      };
      discordError = body.code ? String(body.code) : "unknown";
    } catch {
      // hata govdesi okunamazsa sadece durum kodu loglanir
    }
    throw new Error(`discord_profile_${response.status}:${discordError}`);
  }
  return (await response.json()) as DiscordProfile;
}

export function discordAvatarUrl(user: {
  discordId: string;
  avatar: string | null;
}): string {
  // Avatarlar kendi sunucumuz uzerinden proxy'lenir; boylece Discord
  // CDN'ine dogrudan erisilemeyen aglarda bile resim yuklenir.
  const base = (
    process.env.AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://xlightcode.vercel.app"
  ).replace(/\/$/, "");
  return `${base}/api/avatar/${user.discordId}`;
}

export function discordCdnAvatarUrl(user: {
  discordId: string;
  avatar: string | null;
}): string {
  if (user.avatar) {
    return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png?size=128`;
  }
  const index = Math.floor(Number(user.discordId) / 1024) % 6;
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}
