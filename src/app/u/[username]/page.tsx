import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { CodeCard } from "@/components/CodeCard";
import { db } from "@/lib/db";
import { postFiles, posts, users } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import { formatCount, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

function roleLabel(role: string): string {
  if (role === "admin") return "Yönetici";
  if (role === "moderator") return "Moderatör";
  return "Üye";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const decoded = decodeURIComponent(username);

  const user = await db.query.users.findFirst({
    where: eq(users.username, decoded),
  });
  if (!user) {
    return { title: "Kullanıcı bulunamadı · Lightcode" };
  }

  const authorPosts = await db.query.posts.findMany({
    where: eq(posts.authorId, user.id),
    columns: { id: true, status: true, views: true },
    with: { likes: { columns: { userId: true } } },
  });
  const published = authorPosts.filter((post) => post.status === "published");
  const totalViews = published.reduce((sum, post) => sum + post.views, 0);
  const totalLikes = published.reduce(
    (sum, post) => sum + post.likes.length,
    0,
  );

  const displayName = user.globalName ?? user.username;
  const description = `${roleLabel(user.role)} · ${published.length} kod · ${formatCount(totalViews)} görüntülenme · ${formatCount(totalLikes)} beğeni`;
  const avatarUrl = user.avatar
    ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png?size=256`
    : discordAvatarUrl(user);

  return {
    title: `${displayName} (@${user.username}) · Lightcode`,
    description: `${description} — Lightcode'ta profilini görüntüle.`,
    openGraph: {
      title: `${displayName} (@${user.username}) · Lightcode`,
      description,
      type: "profile",
      url: `/u/${encodeURIComponent(user.username)}`,
      images: [
        {
          url: avatarUrl,
          width: 256,
          height: 256,
          alt: `${displayName} profil fotoğrafı`,
        },
      ],
    },
    twitter: {
      card: "summary",
      title: `${displayName} (@${user.username}) · Lightcode`,
      description,
      images: [avatarUrl],
    },
  };
}

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const decoded = decodeURIComponent(username);

  const user = await db.query.users.findFirst({
    where: eq(users.username, decoded),
  });
  if (!user) notFound();

  const authorPosts = await db.query.posts.findMany({
    where: eq(posts.authorId, user.id),
    with: {
      author: true,
      files: {
        columns: { id: true, filename: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [desc(posts.createdAt)],
  });
  const published = authorPosts.filter((post) => post.status === "published");
  const totalViews = published.reduce((sum, post) => sum + post.views, 0);
  const totalLikes = published.reduce(
    (sum, post) => sum + post.likes.length,
    0,
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col items-center gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-8 text-center sm:flex-row sm:text-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={discordAvatarUrl(user)}
          alt={user.username}
          className="h-24 w-24 rounded-full"
          width={96}
          height={96}
        />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">
            {user.globalName ?? user.username}
          </h1>
          <p className="truncate text-on-surface-variant">@{user.username}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
            <span className="rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary-container">
              {roleLabel(user.role)}
            </span>
            <span className="rounded-full bg-surface-container-high px-3 py-1 text-xs font-medium text-on-surface-variant">
              {formatDate(user.createdAt)} tarihinde katıldı
            </span>
          </div>
        </div>
        <div className="flex gap-6 sm:ml-auto">
          <div className="text-center">
            <p className="text-xl font-bold">{published.length}</p>
            <p className="text-xs text-on-surface-variant">kod</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold">{formatCount(totalViews)}</p>
            <p className="text-xs text-on-surface-variant">görüntülenme</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold">{formatCount(totalLikes)}</p>
            <p className="text-xs text-on-surface-variant">beğeni</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Paylaşılan kodlar</h2>
        {published.length === 0 ? (
          <div className="rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-12 text-center text-on-surface-variant">
            Bu kullanıcı henüz kod paylaşmamış.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {published.map((post) => (
              <CodeCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
