import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { postFiles, posts } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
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

export async function GET(req: Request) {
  const auth = await requireBearerUser(req);
  if ("response" in auth) return auth.response;
  if (!canModerate(auth.user)) {
    return jsonError(403, "Bu işlem için moderatör/admin yetkisi gerekli.");
  }

  const rows = await db.query.posts.findMany({
    with: {
      author: true,
      files: {
        columns: { id: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [desc(posts.createdAt)],
    limit: 200,
  });

  return NextResponse.json(
    rows.map((post) => ({
      id: post.id,
      slug: post.slug,
      title: post.title,
      description: post.description,
      scriptType: post.scriptType,
      status: post.status,
      views: post.views,
      likeCount: post.likes.length,
      liked: post.likes.some((like) => like.userId === auth.user.id),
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
