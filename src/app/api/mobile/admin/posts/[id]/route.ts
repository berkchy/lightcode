import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { canModerate } from "@/lib/session";
import {
  CORS_HEADERS,
  jsonError,
  optionsResponse,
  requireBearerUser,
} from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return optionsResponse();
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  if (!canModerate(auth.user)) {
    return jsonError(403, "Bu işlem için moderatör/admin yetkisi gerekli.");
  }
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Geçersiz istek.");
  }
  const status = String(
    (body as Record<string, unknown> | null)?.status ?? "",
  );
  if (status !== "published" && status !== "hidden") {
    return jsonError(400, "Geçersiz durum.");
  }

  const existing = await db.query.posts.findFirst({
    where: eq(posts.id, id),
    columns: { id: true },
  });
  if (!existing) return jsonError(404, "Kod bulunamadı.");

  await db
    .update(posts)
    .set({ status, updatedAt: new Date() })
    .where(eq(posts.id, id));

  return NextResponse.json({ ok: true }, { headers: CORS_HEADERS });
}
