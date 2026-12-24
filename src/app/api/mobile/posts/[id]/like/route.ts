import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { likes, posts } from "@/lib/db/schema";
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

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;
  const { id } = await params;

  const post = await db.query.posts.findFirst({
    where: eq(posts.id, id),
  });
  if (!post) return jsonError(404, "Kod bulunamadı.");
  const canView =
    post.status === "published" ||
    post.authorId === user.id ||
    canModerate(user);
  if (!canView) return jsonError(404, "Kod bulunamadı.");

  const existing = await db.query.likes.findFirst({
    where: and(eq(likes.userId, user.id), eq(likes.postId, id)),
  });
  let liked: boolean;
  if (existing) {
    await db
      .delete(likes)
      .where(and(eq(likes.userId, user.id), eq(likes.postId, id)));
    liked = false;
  } else {
    await db.insert(likes).values({ userId: user.id, postId: id });
    liked = true;
  }

  const remaining = await db.query.likes.findMany({
    where: eq(likes.postId, id),
    columns: { userId: true },
  });

  return NextResponse.json(
    { liked, likeCount: remaining.length },
    { headers: CORS_HEADERS },
  );
}
