import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, desc } from "drizzle-orm";
import { scriptBadgeClass } from "@/components/CodeCard";
import { DeletePostButton } from "@/components/DangerButtons";
import { db } from "@/lib/db";
import { posts, users } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import { formatDate } from "@/lib/format";
import {
  setPostStatus,
  setUserRole,
  toggleSharePermission,
} from "@/lib/actions";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function roleLabel(role: string): string {
  if (role === "admin") return "Yönetici";
  if (role === "moderator") return "Moderatör";
  return "Üye";
}

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin" && user.role !== "moderator") redirect("/");

  const isAdmin = user.role === "admin";
  const allUsers = await db.query.users.findMany({
    orderBy: [asc(users.createdAt)],
  });
  const allPosts = await db.query.posts.findMany({
    with: { author: true },
    orderBy: [desc(posts.createdAt)],
    limit: 100,
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Yönetim Paneli</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          {allUsers.length} kullanıcı · {allPosts.length} kod
          {isAdmin ? "" : " · Rol değiştirme yalnızca yöneticiler içindir"}
        </p>
      </div>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Kullanıcılar</h2>
        <div className="flex flex-col gap-3">
          {allUsers.map((member) => (
            <article
              key={member.id}
              className="flex flex-col gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low p-4 sm:p-5 lg:flex-row lg:items-center"
            >
              <div className="flex min-w-0 items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={discordAvatarUrl(member)}
                  alt={member.username}
                  className="h-11 w-11 rounded-full"
                  width={44}
                  height={44}
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {member.globalName ?? member.username}
                  </p>
                  <p className="truncate text-sm text-on-surface-variant">
                    @{member.username} · {formatDate(member.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
                <span className="rounded-full bg-surface-container-high px-3 py-1 text-xs font-semibold">
                  {roleLabel(member.role)}
                </span>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold",
                    member.canShare
                      ? "bg-tertiary-container text-on-tertiary-container"
                      : "bg-error-container text-on-error-container",
                  )}
                >
                  Paylaşım {member.canShare ? "açık" : "kapalı"}
                </span>

                {isAdmin && (
                  <>
                    <form action={setUserRole} className="flex items-center gap-2">
                      <input type="hidden" name="userId" value={member.id} />
                      <select
                        name="role"
                        defaultValue={member.role}
                        aria-label={`${member.username} rolü`}
                        className="h-11 rounded-full border border-outline-variant bg-surface-container-lowest px-3 text-sm font-medium"
                      >
                        <option value="user">Üye</option>
                        <option value="moderator">Moderatör</option>
                        <option value="admin">Yönetici</option>
                      </select>
                      <button
                        type="submit"
                        className="h-11 rounded-full bg-secondary-container px-4 text-sm font-semibold text-on-secondary-container"
                      >
                        Rolü Kaydet
                      </button>
                    </form>
                    <form action={toggleSharePermission}>
                      <input type="hidden" name="userId" value={member.id} />
                      <button
                        type="submit"
                        className="h-11 rounded-full border border-outline-variant px-4 text-sm font-semibold"
                      >
                        Paylaşımı {member.canShare ? "Kapat" : "Aç"}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Kodlar</h2>
        <div className="flex flex-col gap-3">
          {allPosts.map((post) => (
            <article
              key={post.id}
              className="flex flex-col gap-3 rounded-3xl border border-outline-variant/50 bg-surface-container-low p-4 sm:p-5 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold",
                      scriptBadgeClass(post.scriptType),
                    )}
                  >
                    {post.scriptType}
                  </span>
                  {post.status === "hidden" && (
                    <span className="rounded-full bg-error-container px-3 py-1 text-xs font-semibold text-on-error-container">
                      Gizli
                    </span>
                  )}
                </div>
                <Link
                  href={`/posts/${post.slug}`}
                  className="mt-1.5 block truncate font-semibold hover:text-primary"
                >
                  {post.title}
                </Link>
                <p className="text-sm text-on-surface-variant">
                  {post.author.username} · {formatDate(post.createdAt)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <form action={setPostStatus}>
                  <input type="hidden" name="postId" value={post.id} />
                  <input
                    type="hidden"
                    name="status"
                    value={post.status === "published" ? "hidden" : "published"}
                  />
                  <button
                    type="submit"
                    className="h-11 rounded-full border border-outline-variant px-4 text-sm font-semibold"
                  >
                    {post.status === "published" ? "Gizle" : "Yayınla"}
                  </button>
                </form>
                <DeletePostButton postId={post.id} title={post.title} />
              </div>
            </article>
          ))}
          {allPosts.length === 0 && (
            <div className="rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-10 text-center text-on-surface-variant">
              Henüz paylaşılmış kod yok.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
