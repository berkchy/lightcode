import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteAccountButton } from "@/components/DangerButtons";
import { MobileLoginCode } from "@/components/MobileLoginCode";
import { discordAvatarUrl } from "@/lib/discord";
import { formatDate } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function roleLabel(role: string): string {
  if (role === "admin") return "Yönetici";
  if (role === "moderator") return "Moderatör";
  return "Üye";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/40 py-3 last:border-b-0">
      <span className="text-sm font-medium text-on-surface-variant">{label}</span>
      <span className="max-w-full truncate text-sm font-semibold">{value}</span>
    </div>
  );
}

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Hesabım</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Discord hesabınla bağlantılı profil bilgilerin.
        </p>
      </div>

      <section className="flex flex-col items-center gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-7 text-center sm:flex-row sm:text-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={discordAvatarUrl(user)}
          alt={user.username}
          className="h-20 w-20 rounded-full"
          width={80}
          height={80}
        />
        <div>
          <h2 className="text-xl font-bold">
            {user.globalName ?? user.username}
          </h2>
          <p className="text-on-surface-variant">@{user.username}</p>
          <span className="mt-2 inline-block rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary-container">
            {roleLabel(user.role)}
          </span>
        </div>
        <Link
          href={`/u/${encodeURIComponent(user.username)}`}
          className="inline-flex h-11 items-center rounded-full border border-outline px-5 text-sm font-semibold sm:ml-auto"
        >
          Herkese Açık Profilim
        </Link>
      </section>

      <section className="rounded-3xl border border-outline-variant/50 bg-surface-container-low px-5 py-2">
        <Row label="Kullanıcı adı" value={user.username} />
        <Row label="Görünen ad" value={user.globalName ?? "-"} />
        <Row label="E-posta (Discord)" value={user.email ?? "-"} />
        <Row label="Discord ID" value={user.discordId} />
        <Row
          label="Kod paylaşma"
          value={user.canShare || user.role !== "user" ? "Açık" : "Kapalı"}
        />
        <Row label="Katılma tarihi" value={formatDate(user.createdAt)} />
      </section>

      <p className="text-sm leading-relaxed text-on-surface-variant">
        Profil bilgilerin, her Discord girişinde güncel Discord profilinle
        eşitlenir. Bir şeyi değiştirmek için Discord profilini güncelle.
      </p>

      <MobileLoginCode />

      <section className="flex flex-col gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5">
        <div className="flex flex-wrap items-center gap-3">
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="inline-flex h-12 items-center rounded-full border border-outline px-6 text-sm font-semibold"
            >
              Çıkış Yap
            </button>
          </form>
          <Link
            href="/panel/kodlarim"
            className="inline-flex h-12 items-center rounded-full bg-secondary-container px-6 text-sm font-semibold text-on-secondary-container"
          >
            Kodlarıma Git
          </Link>
        </div>

        <div className="border-t border-outline-variant/50 pt-4">
          <h2 className="font-semibold text-error">Tehlikeli Bölge</h2>
          <p className="mb-4 mt-1 text-sm leading-relaxed text-on-surface-variant">
            Hesabını silersen paylaştığın tüm kodlar da kalıcı olarak silinir.
          </p>
          <DeleteAccountButton />
        </div>
      </section>
    </div>
  );
}
