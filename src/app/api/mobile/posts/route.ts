import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { postFiles, posts, postVariables } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import { canModerate } from "@/lib/session";
import {
  CORS_HEADERS,
  jsonError,
  optionsResponse,
  requireBearerUser,
} from "@/lib/mobile-auth";
import { makeSlug, parseMobilePost } from "@/lib/mobile-posts";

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
    with: {
      author: true,
      files: {
        columns: { id: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [desc(posts.createdAt)],
  });

  return NextResponse.json(
    mine.map((post) => ({
      id: post.id,
      slug: post.slug,
      title: post.title,
      description: post.description,
      scriptType: post.scriptType,
      status: post.status,
      views: post.views,
      likeCount: post.likes.length,
      liked: post.likes.some((like) => like.userId === user.id),
      fileCount: post.files.length,
      createdAt: post.createdAt.toISOString(),
      author: {
        username: post.author.username,
        globalName: post.author.globalName,
        avatarUrl: discordAvatarUrl(post.author),
      },
    })),
    { headers: CORS_HEADERS },
  );
}

export async function POST(req: Request) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;

  if (!canModerate(user) && !user.canShare) {
    return jsonError(
      403,
      "Kod paylaşma yetkin şu an kapalı. Yöneticiye başvur.",
    );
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

  let slug = makeSlug(parsed.title);
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await db.query.posts.findFirst({
      where: eq(posts.slug, slug),
      columns: { id: true },
    });
    if (!existing) break;
    slug = makeSlug(parsed.title);
  }

  const [post] = await db
    .insert(posts)
    .values({
      slug,
      title: parsed.title,
      description: parsed.description,
      scriptType: parsed.scriptType,
      authorId: user.id,
    })
    .returning({ id: posts.id });

  await db.insert(postFiles).values(
    parsed.files.map((file, index) => ({
      postId: post.id,
      filename: file.filename,
      content: file.content,
      sortOrder: index,
    })),
  );
  if (parsed.variables.length > 0) {
    await db.insert(postVariables).values(
      parsed.variables.map((entry, index) => ({
        postId: post.id,
        variable: entry.variable,
        value: entry.value,
        sortOrder: index,
      })),
    );
  }

  return NextResponse.json(
    { id: post.id, slug },
    { status: 201, headers: CORS_HEADERS },
  );
}
