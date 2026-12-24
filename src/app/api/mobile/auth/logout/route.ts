import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { sessions } from "@/lib/db/schema";
import {
  CORS_HEADERS,
  jsonError,
  optionsResponse,
} from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return optionsResponse();
}

export async function POST(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return jsonError(401, "Giriş yapılmalı.");
  const tokenHash = createHash("sha256")
    .update(match[1].trim())
    .digest("hex");
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  return NextResponse.json({ ok: true }, { headers: CORS_HEADERS });
}
