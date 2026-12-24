"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export function LoginErrorPopup() {
  const [open, setOpen] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  if (!open) return null;

  function close() {
    setOpen(false);
    router.replace(pathname);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={close}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Giriş başarısız"
        className="popup-in w-full max-w-sm rounded-[28px] bg-surface-container-high p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-xl font-semibold">Giriş başarısız</h2>
        <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
          Discord üzerinden giriş tamamlanamadı. Tekrar dene.
        </p>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={close}
            className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition duration-200 hover:opacity-90 active:scale-95"
          >
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}
