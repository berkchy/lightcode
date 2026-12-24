import Link from "next/link";
import { scriptTypeLabel, type Post, type User } from "@/lib/db/schema";
import { discordAvatarUrl } from "@/lib/discord";
import { formatCount, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";

export interface CodeCardPost extends Post {
  author: User;
  files: { id: string; filename: string }[];
  likes: { userId: string }[];
}

export function scriptBadgeClass(scriptType: string): string {
  switch (scriptType) {
    case "bdscript":
      return "bg-tertiary-container text-on-tertiary-container";
    case "bdscript2":
      return "bg-primary-container text-on-primary-container";
    case "bdscript-unstable":
      return "bg-error-container text-on-error-container";
    default:
      return "bg-surface-container-high text-on-surface-variant";
  }
}

function HeartIcon() {
  return <MaterialIcon path={MATERIAL_PATHS.heart} className="h-4 w-4" />;
}

function EyeIcon() {
  return <MaterialIcon path={MATERIAL_PATHS.eye} className="h-4 w-4" />;
}

export function CodeCard({ post }: { post: CodeCardPost }) {
  return (
    <Link
      href={`/posts/${post.slug}`}
      className="group flex flex-col gap-3 rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5 transition duration-300 hover:-translate-y-1 hover:border-primary/50 hover:bg-surface-container"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold",
            scriptBadgeClass(post.scriptType),
          )}
        >
          {scriptTypeLabel(post.scriptType)}
        </span>
        <span className="text-xs text-on-surface-variant">
          {formatDate(post.createdAt)}
        </span>
      </div>

      <h2 className="line-clamp-2 text-lg font-semibold leading-snug group-hover:text-primary">
        {post.title}
      </h2>

      {post.description ? (
        <p className="line-clamp-3 text-sm leading-relaxed text-on-surface-variant">
          {post.description}
        </p>
      ) : (
        <p className="text-sm text-on-surface-variant/70">Açıklama yok</p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {post.files.slice(0, 3).map((file) => (
          <span
            key={file.id}
            className="max-w-full truncate rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-[11px] text-on-surface-variant"
          >
            {file.filename}
          </span>
        ))}
        {post.files.length > 3 && (
          <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-medium text-on-surface-variant">
            +{post.files.length - 3} dosya
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center gap-2 pt-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={discordAvatarUrl(post.author)}
          alt={post.author.username}
          className="h-8 w-8 rounded-full"
          width={32}
          height={32}
          loading="lazy"
        />
        <span className="max-w-36 truncate text-sm font-medium">
          {post.author.globalName ?? post.author.username}
        </span>
        <span className="ml-auto flex items-center gap-3 text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <EyeIcon /> {formatCount(post.views)}
          </span>
          <span className="inline-flex items-center gap-1">
            <HeartIcon /> {formatCount(post.likes.length)}
          </span>
        </span>
      </div>
    </Link>
  );
}
