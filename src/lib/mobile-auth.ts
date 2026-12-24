import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { sessions, type User } from "./db/schema";
import { discordAvatarUrl } from "./discord";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export function jsonError(status: number, message: string) {
  return NextResponse.json(
    { error: message },
    { status, headers: CORS_HEADERS },
  );
}

export function optionsResponse() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function getBearerUser(req: Request): Promise<User | null> {
  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  if (!token) return null;

  const session = await db.query.sessions.findFirst({
    where: eq(sessions.tokenHash, hashToken(token)),
    with: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, session.id));
    return null;
  }
  return session.user;
}

export async function requireBearerUser(
  req: Request,
): Promise<{ user: User } | { response: NextResponse }> {
  const user = await getBearerUser(req);
  if (!user) {
    return { response: jsonError(401, "Giriş yapılmalı.") };
  }
  return { user };
}

export function userDto(user: User) {
  return {
    id: user.id,
    username: user.username,
    globalName: user.globalName,
    avatarUrl: discordAvatarUrl(user),
    role: user.role,
    canShare: user.canShare,
    createdAt: user.createdAt.toISOString(),
  };
}
