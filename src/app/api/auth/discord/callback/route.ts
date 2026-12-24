import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { exchangeCode, fetchDiscordProfile } from "@/lib/discord";
import {
  createSession,
  isSecureRequest,
  SESSION_COOKIE,
} from "@/lib/session";

export const dynamic = "force-dynamic";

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

  const homeUrl = new URL("/?hata=discord", req.url);
  if (!code || !state || !expectedState) {
    console.error("AUTH_CALLBACK_FAIL missing_params");
    return NextResponse.redirect(homeUrl);
  }
  if (!timingSafeEqualString(state, expectedState)) {
    console.error("AUTH_CALLBACK_FAIL state_mismatch");
    return NextResponse.redirect(homeUrl);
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

    return NextResponse.redirect(new URL("/panel/kodlarim", req.url));
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    console.error(
      "AUTH_CALLBACK_FAIL",
      message.startsWith("discord_") ? message : "internal_error",
    );
    return NextResponse.redirect(homeUrl);
  }
}
