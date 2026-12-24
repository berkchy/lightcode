import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { canModerate } from "@/lib/session";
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

export async function GET(req: Request) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  if (!canModerate(auth.user)) {
    return jsonError(403, "Bu işlem için moderatör/admin yetkisi gerekli.");
  }

  const rows = await db.query.users.findMany({
    with: { posts: { columns: { id: true } } },
    orderBy: [desc(users.createdAt)],
    limit: 100,
  });

  return NextResponse.json(
    rows.map((user) => ({ ...userDto(user), postCount: user.posts.length })),
    { headers: CORS_HEADERS },
  );
}
