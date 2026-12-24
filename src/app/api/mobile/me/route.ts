import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { posts, users } from "@/lib/db/schema";
import {
  CORS_HEADERS,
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
  const { user } = auth;

  const mine = await db.query.posts.findMany({
    where: eq(posts.authorId, user.id),
    with: { likes: { columns: { userId: true } } },
    orderBy: [desc(posts.createdAt)],
  });

  return NextResponse.json(
    {
      user: userDto(user),
      stats: {
        postCount: mine.length,
        publishedCount: mine.filter((p) => p.status === "published").length,
        totalViews: mine.reduce((sum, p) => sum + p.views, 0),
        totalLikes: mine.reduce((sum, p) => sum + p.likes.length, 0),
      },
    },
    { headers: CORS_HEADERS },
  );
}

export async function DELETE(req: Request) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  await db.delete(users).where(eq(users.id, auth.user.id));
  return NextResponse.json(
    { ok: true },
    { headers: CORS_HEADERS },
  );
}
