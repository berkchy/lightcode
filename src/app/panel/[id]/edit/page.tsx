import { notFound, redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { PostForm } from "@/components/PostForm";
import { db } from "@/lib/db";
import { postFiles, posts, postVariables } from "@/lib/db/schema";
import { canModerate, getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const post = await db.query.posts.findFirst({
    where: eq(posts.id, id),
    with: {
      files: { orderBy: [asc(postFiles.sortOrder)] },
      variables: { orderBy: [asc(postVariables.sortOrder)] },
    },
  });
  if (!post) notFound();

  const allowed =
    post.authorId === user.id || canModerate(user);
  if (!allowed) notFound();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Kodu Düzenle</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Dosya ekleyebilir, silebilir veya içeriklerini güncelleyebilirsin.
        </p>
      </div>
      <PostForm
        mode="edit"
        postId={post.id}
        cancelHref={`/posts/${post.slug}`}
        initial={{
          title: post.title,
          description: post.description,
          scriptType: post.scriptType,
          files: post.files.map((file) => ({
            filename: file.filename,
            content: file.content,
          })),
          variables: post.variables.map((entry) => ({
            variable: entry.variable,
            value: entry.value,
          })),
        }}
      />
    </div>
  );
}
