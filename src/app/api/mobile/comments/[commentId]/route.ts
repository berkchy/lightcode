import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, posts } from "@/lib/db/schema";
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

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ commentId: string }> },
) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;
  const { commentId } = await params;

  const existing = await db.query.comments.findFirst({
    where: eq(comments.id, commentId),
    columns: { id: true, authorId: true, postId: true },
  });
  if (!existing) return jsonError(404, "Yorum bulunamadı.");

  const post = await db.query.posts.findFirst({
    where: eq(posts.id, existing.postId),
    columns: { authorId: true },
  });
  const allowed =
    existing.authorId === user.id ||
    post?.authorId === user.id ||
    canModerate(user);
  if (!allowed) return jsonError(403, "Bu yorumu silme yetkin yok.");

  await db.delete(comments).where(eq(comments.id, commentId));
  return NextResponse.json({ ok: true }, { headers: CORS_HEADERS });
}
