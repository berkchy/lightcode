import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { isScriptType, postFiles, posts } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import {
  CORS_HEADERS,
  getBearerUser,
  optionsResponse,
} from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return optionsResponse();
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const type = url.searchParams.get("type") ?? "";
  const sort = url.searchParams.get("sort") ?? "newest";
  const limitRaw = Number(url.searchParams.get("limit") ?? "50");
  const offsetRaw = Number(url.searchParams.get("offset") ?? "0");
  const limit = Number.isFinite(limitRaw)
    ? Math.min(100, Math.max(1, Math.floor(limitRaw)))
    : 50;
  const offset = Number.isFinite(offsetRaw)
    ? Math.max(0, Math.floor(offsetRaw))
    : 0;

  const me = await getBearerUser(req);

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
    limit: 200,
  });

  let filtered = rows;
  if (type && isScriptType(type)) {
    filtered = filtered.filter((post) => post.scriptType === type);
  }
  if (q) {
    filtered = filtered.filter(
      (post) =>
        post.title.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        post.author.username.toLowerCase().includes(q) ||
        (post.author.globalName?.toLowerCase().includes(q) ?? false),
    );
  }
  if (sort === "views") {
    filtered = [...filtered].sort((a, b) => b.views - a.views);
  } else if (sort === "likes") {
    filtered = [...filtered].sort(
      (a, b) => b.likes.length - a.likes.length,
    );
  }

  const page = filtered.slice(offset, offset + limit);

  return NextResponse.json(
    page.map((post) => ({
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
        username: post.author.username,
        globalName: post.author.globalName,
        avatarUrl: discordAvatarUrl(post.author),
      },
    })),
    { headers: CORS_HEADERS },
  );
}
