import Link from "next/link";
import { and, asc, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { CodeCard } from "@/components/CodeCard";
import { LoginErrorPopup } from "@/components/LoginErrorPopup";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";
import { db } from "@/lib/db";
import {
  isScriptType,
  postFiles,
  posts,
  SCRIPT_TYPES,
} from "@/lib/db/schema";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{
    q?: string;
    type?: string;
    sort?: string;
    hata?: string;
  }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const type = params.type && isScriptType(params.type) ? params.type : null;
  const sort = params.sort === "views" || params.sort === "likes" ? params.sort : "newest";
  const user = await getCurrentUser();

  const conditions = [eq(posts.status, "published")];
  if (type) conditions.push(eq(posts.scriptType, type));

  if (query) {
    const pattern = `%${query}%`;
    const matchingFiles = await db
      .selectDistinct({ postId: postFiles.postId })
      .from(postFiles)
      .where(
        or(
          ilike(postFiles.filename, pattern),
          ilike(postFiles.content, pattern),
        ),
      )
      .limit(200);
    const matchingIds = matchingFiles.map((row) => row.postId);
    const searchConditions = [
      ilike(posts.title, pattern),
      ilike(posts.description, pattern),
    ];
    if (matchingIds.length > 0) {
      searchConditions.push(inArray(posts.id, matchingIds));
    }
    conditions.push(or(...searchConditions)!);
  }

  let result = await db.query.posts.findMany({
    where: and(...conditions),
    with: {
      author: true,
      files: {
        columns: { id: true, filename: true },
        orderBy: [asc(postFiles.sortOrder)],
      },
      likes: { columns: { userId: true } },
    },
    orderBy: [
      sort === "views" ? desc(posts.views) : desc(posts.createdAt),
    ],
    limit: 200,
  });

  if (sort === "likes") {
    result = [...result].sort((a, b) => b.likes.length - a.likes.length);
  }

  const buildHref = (overrides: { type?: string | null; sort?: string }) => {
    const next = new URLSearchParams();
    const nextType = overrides.type !== undefined ? overrides.type : type;
    const nextSort = overrides.sort ?? sort;
    if (query) next.set("q", query);
    if (nextType) next.set("type", nextType);
    if (nextSort && nextSort !== "newest") next.set("sort", nextSort);
    const qs = next.toString();
    return qs ? `/?${qs}` : "/";
  };

  return (
    <div className="flex flex-col gap-6">
      {params.hata && <LoginErrorPopup />}
      <section className="flex flex-col items-center gap-4 py-2 text-center sm:py-4">
        <form
          id="search"
          action="/"
          method="get"
          className="flex w-full max-w-xl items-center gap-2 rounded-full border border-outline-variant bg-surface-container-high px-5 py-1.5 focus-within:border-primary"
        >
          <MaterialIcon
            path={MATERIAL_PATHS.search}
            className="h-5 w-5 shrink-0 text-on-surface-variant"
          />
          <input
            name="q"
            defaultValue={query}
            placeholder="Kod ara..."
            className="h-11 w-full bg-transparent text-base outline-none placeholder:text-on-surface-variant/70"
            aria-label="Kod ara"
          />
          {type && <input type="hidden" name="type" value={type} />}
          {sort !== "newest" && <input type="hidden" name="sort" value={sort} />}
          <button
            type="submit"
            className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary"
          >
            Ara
          </button>
        </form>
      </section>

      <section
        className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        aria-label="Filtreler"
      >
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:overflow-visible">
          <Link
            href={buildHref({ type: null })}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition",
              !type
                ? "border-primary bg-primary text-on-primary"
                : "border-outline-variant text-on-surface-variant hover:bg-surface-container-high",
            )}
          >
            Tümü
          </Link>
          {SCRIPT_TYPES.map((item) => (
            <Link
              key={item.value}
              href={buildHref({ type: item.value })}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition",
                type === item.value
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline-variant text-on-surface-variant hover:bg-surface-container-high",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-on-surface-variant sm:block">
            Sırala
          </span>
          <div className="flex flex-1 gap-1 rounded-full border border-outline-variant p-1 sm:flex-none">
            {[
              { value: "newest", label: "En Yeni" },
              { value: "views", label: "Çok Görüntülenen" },
              { value: "likes", label: "Çok Beğenilen" },
            ].map((item) => (
              <Link
                key={item.value}
                href={buildHref({ sort: item.value })}
                className={cn(
                  "flex-1 whitespace-nowrap rounded-full px-3 py-1.5 text-center text-xs font-semibold transition sm:flex-none sm:text-sm",
                  sort === item.value
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-on-surface-variant hover:bg-surface-container-high",
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {query && (
        <p className="text-sm text-on-surface-variant">
          <span className="font-semibold text-on-surface">“{query}”</span> için{" "}
          {result.length} sonuç bulundu.
        </p>
      )}

      {result.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-10 text-center">
          <h2 className="text-xl font-semibold">Henüz kod yok</h2>
          {query && (
            <p className="text-sm text-on-surface-variant">
              Sonuç bulunamadı.
            </p>
          )}
          {user && (
            <Link
              href="/panel/yeni"
              className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-on-primary"
            >
              Kod Paylaş
            </Link>
          )}
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Paylaşılan kodlar">
          {result.map((post) => (
            <CodeCard key={post.id} post={post} />
          ))}
        </section>
      )}
    </div>
  );
}
