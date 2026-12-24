import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, type UserRole } from "@/lib/db/schema";
import {
  CORS_HEADERS,
  jsonError,
  optionsResponse,
  requireBearerUser,
  userDto,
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
  const { user } = auth;
  if (user.role !== "admin") {
    return jsonError(403, "Bu işlem için admin yetkisi gerekli.");
  }
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Geçersiz istek.");
  }
  const record = (body ?? {}) as Record<string, unknown>;

  const target = await db.query.users.findFirst({
    where: eq(users.id, id),
  });
  if (!target) return jsonError(404, "Kullanıcı bulunamadı.");

  if (typeof record.canShare === "boolean") {
    await db
      .update(users)
      .set({ canShare: record.canShare, updatedAt: new Date() })
      .where(eq(users.id, id));
  } else if (typeof record.role === "string") {
    const role = record.role as UserRole;
    if (!["user", "moderator", "admin"].includes(role)) {
      return jsonError(400, "Geçersiz rol.");
    }
    if (id === user.id && role !== "admin") {
      return jsonError(400, "Kendi admin yetkini kendin alamazsın.");
    }
    await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, id));
  } else {
    return jsonError(400, "Geçersiz istek.");
  }

  const updated = await db.query.users.findFirst({
    where: eq(users.id, id),
  });
  return NextResponse.json(
    { user: userDto(updated!) },
    { headers: CORS_HEADERS },
  );
}
