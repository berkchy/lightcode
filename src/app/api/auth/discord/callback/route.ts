import { createHash, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { mobileLoginCodes, users } from "@/lib/db/schema";
import { exchangeCode, fetchDiscordProfile } from "@/lib/discord";
import { parseOAuthState } from "@/lib/oauth-state";
import {
  createSession,
  isSecureRequest,
  SESSION_COOKIE,
} from "@/lib/session";

export const dynamic = "force-dynamic";

function mobileLanding(query: string): NextResponse {
  const target = `lightcode://auth?${query}`;
  const isError = query.includes("error");
  const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lightcode</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0A0C16;color:#E4E6F2;font-family:system-ui,sans-serif;padding:24px;box-sizing:border-box}
.card{text-align:center;max-width:340px}
p{color:#C4C6D8;line-height:1.5}
a{display:inline-block;margin-top:16px;background:#B9C6FF;color:#00218A;font-weight:600;text-decoration:none;padding:14px 28px;border-radius:999px}
</style></head><body>
<div class="card">
<h2>${isError ? "Giriş tamamlanamadı" : "Giriş başarılı"}</h2>
<p>${isError ? "Uygulamaya dönüp tekrar deneyebilir veya kod ile giriş yapabilirsin." : "Uygulamaya dönüyorsun..."}</p>
<a href="${target}">Uygulamaya Dön</a>
</div>
<script>setTimeout(function(){window.location.href="${target}";},350);</script>
</body></html>`;
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("oauth_state")?.value;
  cookieStore.delete("oauth_state");
  const cookieMobileFlow = cookieStore.get("mobile_flow")?.value === "1";
  if (cookieMobileFlow) cookieStore.delete("mobile_flow");

  // Akis bilgisi imzali state'in icinde tasinir; cookie kaybolsa bile
  // (or. Discord uygulamasi arada acilirsa) mobil akis yine taninir.
  const signedFlow = state ? parseOAuthState(state) : null;
  const mobileFlow = signedFlow === "mobile" || cookieMobileFlow;
  const stateOk =
    signedFlow !== null ||
    (!!expectedState &&
      !!state &&
      timingSafeEqualString(state, expectedState));

  if (!code || !state || !stateOk) {
    console.error(
      "AUTH_CALLBACK_FAIL",
      !code || !state ? "missing_params" : "state_mismatch",
      "mobile=" + String(mobileFlow),
    );
    return mobileFlow
      ? mobileLanding("error=discord")
      : NextResponse.redirect(new URL("/?hata=discord", req.url));
  }

  try {
    const accessToken = await exchangeCode(req, code);
    const profile = await fetchDiscordProfile(accessToken);

    const existing = await db.query.users.findFirst({
      where: eq(users.discordId, profile.id),
    });

    let userId: string;
    if (existing) {
      await db
        .update(users)
        .set({
          username: profile.username,
          globalName: profile.global_name,
          email: profile.email,
          avatar: profile.avatar,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id));
      userId = existing.id;
    } else {
      const [{ value: userCount }] = await db
        .select({ value: count() })
        .from(users);
      const [inserted] = await db
        .insert(users)
        .values({
          discordId: profile.id,
          username: profile.username,
          globalName: profile.global_name,
          email: profile.email,
          avatar: profile.avatar,
          canShare: false,
          // Ilk kayit olan kullanici (site sahibi) admin olur.
          role: userCount === 0 ? "admin" : "user",
        })
        .returning({ id: users.id });
      userId = inserted.id;
    }

    const token = await createSession(userId);
    cookieStore.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    if (mobileFlow) {
      const codeValue = String(randomInt(10_000_000, 100_000_000));
      const codeHash = createHash("sha256").update(codeValue).digest("hex");
      await db
        .delete(mobileLoginCodes)
        .where(eq(mobileLoginCodes.userId, userId));
      await db.insert(mobileLoginCodes).values({
        userId,
        codeHash,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      });
      return mobileLanding(`code=${codeValue}`);
    }

    return NextResponse.redirect(new URL("/panel/kodlarim", req.url));
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    console.error(
      "AUTH_CALLBACK_FAIL",
      message.startsWith("discord_") ? message : "internal_error",
    );
    return mobileFlow
      ? mobileLanding("error=discord")
      : NextResponse.redirect(new URL("/?hata=discord", req.url));
  }
}
