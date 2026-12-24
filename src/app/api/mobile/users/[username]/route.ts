import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { postFiles, posts, users } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import {
  CORS_HEADERS,
  getBearerUser,
  jsonError,
  optionsResponse,
} from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return optionsResponse();
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const { username } = await params;
  const me = await getBearerUser(req);

  const user = await db.query.users.findFirst({
    where: eq(users.username, username),
  });
  if (!user) return jsonError(404, "Kullanıcı bulunamadı.");

  const userPosts = await db.query.posts.findMany({
    where: and(eq(posts.authorId, user.id), eq(posts.status, "published")),
    with: {
      files: {
        columns: { id: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [desc(posts.createdAt)],
    limit: 100,
  });

  return NextResponse.json(
    {
      username: user.username,
      globalName: user.globalName,
      avatarUrl: discordAvatarUrl(user),
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      stats: {
        publishedCount: userPosts.length,
        totalViews: userPosts.reduce((sum, p) => sum + p.views, 0),
        totalLikes: userPosts.reduce((sum, p) => sum + p.likes.length, 0),
      },
      posts: userPosts.map((post) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        description: post.description,
        scriptType: post.scriptType,
        status: post.status,
        views: post.views,
        likeCount: post.likes.length,
        liked: me ? post.likes.some((like) => like.userId === me.id) : false,
        fileCount: post.files.length,
        createdAt: post.createdAt.toISOString(),
        author: {
          username: user.username,
          globalName: user.globalName,
          avatarUrl: discordAvatarUrl(user),
        },
      })),
    },
    { headers: CORS_HEADERS },
  );
}
