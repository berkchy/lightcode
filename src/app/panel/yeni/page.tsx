import { redirect } from "next/navigation";
import { PostForm } from "@/components/PostForm";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NewPostPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role === "user" && !user.canShare) {
    return (
      <div className="rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-12 text-center">
        <h1 className="text-xl font-semibold">Kod paylaşma yetkin kapalı</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-on-surface-variant">
          Hesabın için paylaşım yetkisi yönetici tarafından kapatılmış. Yetkinin
          açılmasını istiyorsan bir yöneticiye ulaş.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Kod Paylaş</h1>
        <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
          Başlık, açıklama ve script türünü seç; ardından dosyalarını tek tek ekle.
        </p>
      </div>
      <PostForm mode="create" cancelHref="/panel/kodlarim" />
    </div>
  );
}
