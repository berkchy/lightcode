"use client";

import { useState, useTransition } from "react";
import { createMobileLoginCode } from "@/lib/actions";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";

export function MobileLoginCode() {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function generate() {
    if (pending) return;
    startTransition(async () => {
      try {
        const value = await createMobileLoginCode();
        setCode(value);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error && err.message.length < 200
            ? err.message
            : "Kod üretilemedi. Tekrar dene.",
        );
      }
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5">
      <div className="flex items-center gap-2">
        <MaterialIcon
          path={MATERIAL_PATHS.code}
          className="h-6 w-6 text-primary"
        />
        <h2 className="text-lg font-semibold">Mobil Uygulama Girişi</h2>
      </div>
      <p className="text-sm leading-relaxed text-on-surface-variant">
        Android uygulamasına bu kodla giriş yapabilirsin. Kodu üret,
        uygulamada Hesabım ekranındaki giriş kutusuna yaz. Kod 5 dakika
        geçerli ve tek kullanımlıktır.
      </p>

      {code ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-2xl bg-primary-container px-5 py-3 font-mono text-2xl font-semibold tracking-widest text-on-primary-container">
            {code}
          </span>
          <button
            type="button"
            onClick={generate}
            disabled={pending}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-outline-variant px-5 text-sm font-semibold transition hover:bg-surface-container-high disabled:opacity-50"
          >
            <MaterialIcon path={MATERIAL_PATHS.copy} className="h-4 w-4" />
            {pending ? "Üretiliyor..." : "Yeni Kod Üret"}
          </button>
        </div>
      ) : (
        <div>
          <button
            type="button"
            onClick={generate}
            disabled={pending}
            className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "Üretiliyor..." : "Giriş Kodu Üret"}
          </button>
        </div>
      )}

      {error && (
        <p className="rounded-2xl bg-error-container px-4 py-3 text-sm font-medium text-on-error-container">
          {error}
        </p>
      )}
    </section>
  );
}
