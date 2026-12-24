import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { postFiles, posts, postVariables } from "@/lib/db/schema";
import { canModerate } from "@/lib/session";
import {
  CORS_HEADERS,
  jsonError,
  optionsResponse,
  requireBearerUser,
} from "@/lib/mobile-auth";
import { parseMobilePost } from "@/lib/mobile-posts";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return optionsResponse();
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;
  const { id } = await params;

  const existing = await db.query.posts.findFirst({
    where: eq(posts.id, id),
  });
  if (!existing) return jsonError(404, "Kod bulunamadı.");
  if (existing.authorId !== user.id && !canModerate(user)) {
    return jsonError(403, "Bu kodu düzenleme yetkin yok.");
  }

  let parsed;
  try {
    parsed = parseMobilePost(await req.json());
  } catch (err) {
    return jsonError(
      400,
      err instanceof Error ? err.message : "Geçersiz istek.",
    );
  }

  await db
    .update(posts)
    .set({
      title: parsed.title,
      description: parsed.description,
      scriptType: parsed.scriptType,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id));
  await db.delete(postFiles).where(eq(postFiles.postId, id));
  await db.insert(postFiles).values(
    parsed.files.map((file, index) => ({
      postId: id,
      filename: file.filename,
      content: file.content,
      sortOrder: index,
    })),
  );
  await db.delete(postVariables).where(eq(postVariables.postId, id));
  if (parsed.variables.length > 0) {
    await db.insert(postVariables).values(
      parsed.variables.map((entry, index) => ({
        postId: id,
        variable: entry.variable,
        value: entry.value,
        sortOrder: index,
      })),
    );
  }

  return NextResponse.json(
    { id, slug: existing.slug },
    { headers: CORS_HEADERS },
  );
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;
  const { id } = await params;

  const existing = await db.query.posts.findFirst({
    where: eq(posts.id, id),
  });
  if (!existing) return jsonError(404, "Kod bulunamadı.");
  if (existing.authorId !== user.id && !canModerate(user)) {
    return jsonError(403, "Bu kodu silme yetkin yok.");
  }

  await db.delete(posts).where(eq(posts.id, id));
  return NextResponse.json({ ok: true }, { headers: CORS_HEADERS });
}
