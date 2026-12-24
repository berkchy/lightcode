import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  likes as likesTable,
  postFiles,
  posts,
  postVariables,
} from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const post = await db.query.posts.findFirst({
    where: and(eq(posts.slug, slug), eq(posts.status, "published")),
    with: {
      author: true,
      files: { orderBy: [asc(postFiles.sortOrder)] },
      variables: { orderBy: [asc(postVariables.sortOrder)] },
      likes: {
        with: { user: true },
        orderBy: [asc(likesTable.createdAt)],
      },
    },
  });

  if (!post) {
    return NextResponse.json(
      { error: "Kod bulunamadı." },
      { status: 404, headers: CORS_HEADERS },
    );
  }

  return NextResponse.json(
    {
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
      files: post.files.map((file) => ({
        id: file.id,
        filename: file.filename,
        content: file.content,
      })),
      variables: post.variables.map((entry) => ({
        variable: entry.variable,
        value: entry.value,
      })),
      likers: post.likes.map((like) => ({
        username: like.user.username,
        globalName: like.user.globalName,
        avatarUrl: discordAvatarUrl(like.user),
      })),
    },
    { headers: CORS_HEADERS },
  );
}
