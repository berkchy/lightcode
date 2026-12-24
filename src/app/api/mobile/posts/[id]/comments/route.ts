import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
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

const MAX_COMMENT_CHARS = 2000;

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
  const { id: postId } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Geçersiz istek.");
  }
  const record = (body ?? {}) as Record<string, unknown>;
  const content = String(record.content ?? "").trim();
  const parentIdRaw = record.parentId;
  const parentId =
    typeof parentIdRaw === "string" && parentIdRaw ? parentIdRaw : null;

  if (!content) return jsonError(400, "Yorum boş olamaz.");
  if (content.length > MAX_COMMENT_CHARS) {
    return jsonError(400, `Yorum çok uzun (en fazla ${MAX_COMMENT_CHARS} karakter).`);
  }

  const post = await db.query.posts.findFirst({
    where: eq(posts.id, postId),
  });
  if (!post) return jsonError(404, "Kod bulunamadı.");
  const canView =
    post.status === "published" ||
    post.authorId === user.id ||
    canModerate(user);
  if (!canView) return jsonError(403, "Bu kod gizli, yorum yapamazsın.");

  let effectiveParentId: string | null = null;
  if (parentId) {
    const parent = await db.query.comments.findFirst({
      where: eq(comments.id, parentId),
      columns: { id: true, postId: true, parentId: true },
    });
    if (!parent || parent.postId !== postId) {
      return jsonError(400, "Yanıtlanacak yorum bulunamadı.");
    }
    effectiveParentId = parent.parentId ?? parent.id;
  }

  if (!effectiveParentId) {
    const existingTop = await db.query.comments.findFirst({
      where: and(
        eq(comments.postId, postId),
        eq(comments.authorId, user.id),
        isNull(comments.parentId),
      ),
      columns: { id: true },
    });
    if (existingTop) {
      return jsonError(
        409,
        "Bu kodda zaten bir yorumun var. Her kodda bir yorum hakkın var.",
      );
    }
  } else {
    const existingReply = await db.query.comments.findFirst({
      where: and(
        eq(comments.postId, postId),
        eq(comments.authorId, user.id),
        eq(comments.parentId, effectiveParentId),
      ),
      columns: { id: true },
    });
    if (existingReply) {
      return jsonError(
        409,
        "Bu yoruma zaten yanıt verdin. Her yoruma bir kez yanıt verebilirsin.",
      );
    }
  }

  try {
    const [created] = await db
      .insert(comments)
      .values({
        postId,
        authorId: user.id,
        parentId: effectiveParentId,
        content,
      })
      .returning({ id: comments.id, createdAt: comments.createdAt });
    return NextResponse.json(
      { id: created.id, createdAt: created.createdAt.toISOString() },
      { status: 201, headers: CORS_HEADERS },
    );
  } catch {
    return jsonError(
      409,
      effectiveParentId
        ? "Bu yoruma zaten yanıt verdin. Her yoruma bir kez yanıt verebilirsin."
        : "Bu kodda zaten bir yorumun var. Her kodda bir yorum hakkın var.",
    );
  }
}
