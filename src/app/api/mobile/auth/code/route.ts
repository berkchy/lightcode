import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { mobileLoginCodes } from "@/lib/db/schema";
import { createSession } from "@/lib/session";
import {
  CORS_HEADERS,
  jsonError,
  optionsResponse,
  userDto,
} from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return optionsResponse();
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Geçersiz istek.");
  }
  const code = String(
    (body as Record<string, unknown> | null)?.code ?? "",
  )
    .replace(/\s+/g, "")
    .trim();
  if (!/^\d{8}$/.test(code)) {
    return jsonError(400, "Kod 8 haneli olmalı.");
  }

  const codeHash = createHash("sha256").update(code).digest("hex");
  const row = await db.query.mobileLoginCodes.findFirst({
    where: eq(mobileLoginCodes.codeHash, codeHash),
    with: { user: true },
  });

  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
    return jsonError(401, "Kod geçersiz veya süresi dolmuş.");
  }

  await db
    .update(mobileLoginCodes)
    .set({ usedAt: new Date() })
    .where(eq(mobileLoginCodes.id, row.id));

  const token = await createSession(row.user.id);

  return NextResponse.json(
    { token, user: userDto(row.user) },
    { headers: CORS_HEADERS },
  );
}
