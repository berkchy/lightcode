import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { scriptBadgeClass } from "@/components/CodeCard";
import { DeletePostButton } from "@/components/DangerButtons";
import { db } from "@/lib/db";
import { postFiles, posts, scriptTypeLabel } from "@/lib/db/schema";
import { formatCount, formatDate } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MyPostsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const myPosts = await db.query.posts.findMany({
    where: eq(posts.authorId, user.id),
    with: {
      files: {
        columns: { id: true, filename: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [desc(posts.createdAt)],
  });

  const stats = [
    { label: "Kodlarım", value: myPosts.length },
    {
      label: "Yayında",
      value: myPosts.filter((post) => post.status === "published").length,
    },
    {
      label: "Görüntülenme",
      value: myPosts.reduce((sum, post) => sum + post.views, 0),
    },
    {
      label: "Beğeni",
      value: myPosts.reduce((sum, post) => sum + post.likes.length, 0),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Kodlarım</h1>
      </div>

      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        aria-label="İstatistikler"
      >
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5"
          >
            <p className="text-2xl font-bold">{formatCount(stat.value)}</p>
            <p className="mt-1 text-sm text-on-surface-variant">{stat.label}</p>
          </div>
        ))}
      </section>

      {myPosts.length === 0 ? (
        <div className="rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-12 text-center">
          <p className="font-semibold">Henüz kod paylaşmadın</p>
          <p className="mt-2 text-sm text-on-surface-variant">
            Paylaştığın kodlar burada listelenecek.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {myPosts.map((post) => (
            <article
              key={post.id}
              className="rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5"
            >
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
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
                    <span className="text-xs text-on-surface-variant">
                      {formatDate(post.createdAt)} · {post.files.length} dosya ·{" "}
                      {formatCount(post.views)} görüntülenme ·{" "}
                      {formatCount(post.likes.length)} beğeni
                    </span>
                  </div>
                  <Link
                    href={`/posts/${post.slug}`}
                    className="mt-2 block truncate text-lg font-semibold hover:text-primary"
                  >
                    {post.title}
                  </Link>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {post.files.slice(0, 4).map((file) => (
                      <span
                        key={file.id}
                        className="rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-[11px] text-on-surface-variant"
                      >
                        {file.filename}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    href={`/panel/${post.id}/edit`}
                    className="inline-flex h-11 items-center rounded-full bg-secondary-container px-5 text-sm font-semibold text-on-secondary-container"
                  >
                    Düzenle
                  </Link>
                  <DeletePostButton postId={post.id} title={post.title} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
