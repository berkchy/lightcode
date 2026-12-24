import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  comments,
  likes as likesTable,
  postFiles,
  posts,
  postVariables,
} from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import { canModerate } from "@/lib/session";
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
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const me = await getBearerUser(req);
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
    return jsonError(404, "Kod bulunamadı.");
  }

  const isManager = canModerate(me);
  const canDeleteComment = (authorId: string) =>
    Boolean(
      me && (me.id === authorId || me.id === post.authorId || isManager),
    );

  const postComments = await db.query.comments.findMany({
    where: eq(comments.postId, post.id),
    with: { author: true },
    orderBy: [asc(comments.createdAt)],
  });

  const threads = postComments
    .filter((comment) => !comment.parentId)
    .slice()
    .reverse()
    .map((top) => ({
      id: top.id,
      content: top.content,
      createdAt: top.createdAt.toISOString(),
      author: {
        username: top.author.username,
        globalName: top.author.globalName,
        avatarUrl: discordAvatarUrl(top.author),
      },
      canDelete: canDeleteComment(top.authorId),
      currentUserReplied: postComments.some(
        (reply) => reply.parentId === top.id && reply.authorId === me?.id,
      ),
      replies: postComments
        .filter((reply) => reply.parentId === top.id)
        .map((reply) => ({
          id: reply.id,
          content: reply.content,
          createdAt: reply.createdAt.toISOString(),
          author: {
            username: reply.author.username,
            globalName: reply.author.globalName,
            avatarUrl: discordAvatarUrl(reply.author),
          },
          canDelete: canDeleteComment(reply.authorId),
        })),
    }));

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
      liked: me ? post.likes.some((like) => like.userId === me.id) : false,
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
      commentCount: postComments.length,
      comments: threads,
      currentUserHasCommented: postComments.some(
        (comment) => !comment.parentId && comment.authorId === me?.id,
      ),
    },
    { headers: CORS_HEADERS },
  );
}
