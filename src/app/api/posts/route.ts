import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { postFiles, posts } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const rows = await db.query.posts.findMany({
    where: eq(posts.status, "published"),
    with: {
      author: true,
      files: {
        columns: { id: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [desc(posts.createdAt)],
    limit: 50,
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
