import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-14 text-center">
      <p className="text-5xl font-bold text-primary">404</p>
      <h1 className="text-xl font-semibold">Sayfa bulunamadı</h1>
      <p className="text-sm leading-relaxed text-on-surface-variant">
        Aradığın kod veya sayfa taşınmış ya da hiç olmamış olabilir.
      </p>
      <Link
        href="/"
        className="mt-2 inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-on-primary"
      >
        Ana Sayfaya Dön
      </Link>
    </div>
  );
}
