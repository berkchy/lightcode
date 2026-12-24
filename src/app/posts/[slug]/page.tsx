import { createHash } from "node:crypto";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { CodeCard, scriptBadgeClass } from "@/components/CodeCard";
import { CodeViewer } from "@/components/CodeViewer";
import { CommentsSection } from "@/components/CommentsSection";
import { CopyButton } from "@/components/CopyButton";
import { DeletePostButton } from "@/components/DangerButtons";
import { LikeButton } from "@/components/LikeButton";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";
import { ViewTracker } from "@/components/ViewTracker";
import { db } from "@/lib/db";
import {
  comments,
  likes as likesTable,
  postFiles,
  posts,
  postVariables,
  postViews,
  scriptTypeLabel,
} from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import { formatCount, formatDate } from "@/lib/format";
import { canModerate, getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();

  const post = await db.query.posts.findFirst({
    where: eq(posts.slug, slug),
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
  if (!post) notFound();

  const isAuthor = user?.id === post.authorId;
  const isManager = canModerate(user);
  if (post.status === "hidden" && !isAuthor && !isManager) notFound();

  const liked = user
    ? post.likes.some((like) => like.userId === user.id)
    : false;
  const canEdit = Boolean(user && (isAuthor || isManager));
  const likers = post.likes
    .filter((like) => like.user)
    .map((like) => ({
      username: like.user.username,
      globalName: like.user.globalName,
      avatarUrl: discordAvatarUrl(like.user),
    }));

  let countedView = false;
  if (post.status === "published") {
    const cookieStore = await cookies();
    const fingerprint = cookieStore.get("viewer_fp")?.value;
    if (fingerprint) {
      const headerStore = await headers();
      const forwardedFor = headerStore.get("x-forwarded-for") ?? "";
      const ip =
        forwardedFor.split(",")[0]?.trim() ||
        headerStore.get("x-real-ip") ||
        "unknown";
      const viewerHash = createHash("sha256")
        .update(`${ip}|${fingerprint}`)
        .digest("hex");
      const inserted = await db
        .insert(postViews)
        .values({ postId: post.id, viewerHash })
        .onConflictDoNothing()
        .returning({ postId: postViews.postId });
      if (inserted.length > 0) {
        countedView = true;
        await db
          .update(posts)
          .set({ views: sql`${posts.views} + 1` })
          .where(eq(posts.id, post.id));
      }
    }
  }

  const related = await db.query.posts.findMany({
    where: and(
      eq(posts.scriptType, post.scriptType),
      eq(posts.status, "published"),
      ne(posts.id, post.id),
    ),
    with: {
      author: true,
      files: {
        columns: { id: true, filename: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [desc(posts.createdAt)],
    limit: 3,
  });

  const postComments = await db.query.comments.findMany({
    where: eq(comments.postId, post.id),
    with: { author: true },
    orderBy: [asc(comments.createdAt)],
  });
  const canDeleteComment = (authorId: string) =>
    Boolean(
      user &&
        (user.id === authorId || user.id === post.authorId || isManager),
    );
  const currentUserHasCommented = postComments.some(
    (comment) => !comment.parentId && comment.authorId === user?.id,
  );
  const commentThreads = postComments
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
        (reply) => reply.parentId === top.id && reply.authorId === user?.id,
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

  return (
    <article className="flex flex-col gap-6">
      <ViewTracker />
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary"
        >
          <MaterialIcon path={MATERIAL_PATHS.arrowBack} />
          Tüm kodlar
        </Link>
      </div>

      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              scriptBadgeClass(post.scriptType),
            )}
          >
            {scriptTypeLabel(post.scriptType)}
          </span>
          {post.status === "hidden" && (
            <span className="rounded-full bg-error-container px-3 py-1 text-xs font-semibold text-on-error-container">
              Gizli
            </span>
          )}
          <span className="text-sm text-on-surface-variant">
            {formatDate(post.createdAt)}
          </span>
        </div>

        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
          {post.title}
        </h1>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/u/${encodeURIComponent(post.author.username)}`}
            className="flex items-center gap-2.5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={discordAvatarUrl(post.author)}
              alt={post.author.username}
              className="h-10 w-10 rounded-full"
              width={40}
              height={40}
            />
            <span className="font-semibold">
              {post.author.globalName ?? post.author.username}
            </span>
            <span className="text-sm text-on-surface-variant">
              @{post.author.username}
            </span>
          </Link>

          <span className="text-sm text-on-surface-variant">
            {formatCount(post.views + (countedView ? 1 : 0))}{" "}
            görüntülenme · {post.files.length} dosya
          </span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {user ? (
              <LikeButton
                postId={post.id}
                slug={post.slug}
                initialLiked={liked}
                initialCount={post.likes.length}
                likers={likers}
                currentUser={{
                  username: user.username,
                  globalName: user.globalName,
                  avatarUrl: discordAvatarUrl(user),
                }}
              />
            ) : (
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-full border border-outline-variant px-5 text-sm font-semibold"
              >
                Beğenmek için giriş yap
              </Link>
            )}

            {canEdit && (
              <>
                <Link
                  href={`/panel/${post.id}/edit`}
                  className="inline-flex h-11 items-center rounded-full bg-secondary-container px-5 text-sm font-semibold text-on-secondary-container"
                >
                  Düzenle
                </Link>
                <DeletePostButton postId={post.id} title={post.title} />
              </>
            )}
          </div>
        </div>

        {post.description && (
          <div className="rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-on-surface-variant">
              Açıklama
            </h2>
            <p className="whitespace-pre-wrap leading-relaxed">
              {post.description}
            </p>
          </div>
        )}
      </header>

      <CodeViewer
        files={post.files.map((file) => ({
          id: file.id,
          filename: file.filename,
          content: file.content,
        }))}
      />

      {post.variables.length > 0 && (
        <section
          aria-label="Değişkenler"
          className="rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5"
        >
          <div className="mb-2 flex items-center gap-2">
            <MaterialIcon
              path={MATERIAL_PATHS.code}
              className="h-6 w-6 text-primary"
            />
            <h2 className="text-lg font-semibold">Değişkenler</h2>
            <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant">
              {formatCount(post.variables.length)}
            </span>
          </div>
          <p className="mb-4 text-sm leading-relaxed text-on-surface-variant">
            Bu kodda kullanmadan önce değiştirmen gereken değişkenler. Yanındaki
            butonlarla değişken adını ve değerini kopyalayabilirsin.
          </p>
          <div className="flex flex-col gap-3">
            {post.variables.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-outline-variant/60 bg-surface-container p-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="break-all rounded-lg bg-primary-container px-3 py-1.5 font-mono text-sm font-semibold text-on-primary-container">
                    {entry.variable}
                  </span>
                  <span className="text-sm text-on-surface-variant">
                    Değişken Adı
                  </span>
                  <span className="ml-auto">
                    <CopyButton
                      text={entry.variable}
                      label="Değişken adını kopyala"
                    />
                  </span>
                </div>
                <div
                  className={
                    "relative mt-3 rounded-xl bg-surface-container-lowest px-4 py-3" +
                    (entry.value ? " pb-12" : "")
                  }
                >
                  {entry.value ? (
                    <span className="whitespace-pre-wrap break-all font-mono text-sm">
                      {entry.value}
                    </span>
                  ) : (
                    <span className="text-sm italic text-on-surface-variant">
                      (Boş Bırakın)
                    </span>
                  )}
                  {entry.value && (
                    <span className="absolute right-2 bottom-2">
                      <CopyButton text={entry.value} label="Değeri kopyala" />
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <aside className="rounded-3xl bg-tertiary-container px-5 py-4 text-sm leading-relaxed text-on-tertiary-container">
        Bu kodlar BDFD (Bot Designer for Discord) içindir. Kodu kullanmadan önce
        içeriğini kontrol et; üçüncü kişilerden aldığın komutları doğrudan botuna
        yapıştırma.
      </aside>

      <CommentsSection
        postId={post.id}
        slug={post.slug}
        currentUser={
          user
            ? {
                username: user.username,
                globalName: user.globalName,
                avatarUrl: discordAvatarUrl(user),
              }
            : null
        }
        threads={commentThreads}
        totalCount={postComments.length}
        currentUserHasCommented={currentUserHasCommented}
      />

      {related.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-semibold">Benzer kodlar</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <CodeCard key={item.id} post={item} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
