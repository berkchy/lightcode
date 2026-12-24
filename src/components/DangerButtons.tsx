"use client";

import { useState, useTransition } from "react";
import { deleteAccount, deletePost } from "@/lib/actions";

function ConfirmDialog({
  title,
  description,
  confirmLabel,
  pending,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="page-enter w-full max-w-md rounded-[28px] bg-surface-container-high p-6"
      >
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="h-11 rounded-full px-5 text-sm font-semibold text-primary transition hover:bg-primary-container/40 disabled:opacity-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="h-11 rounded-full bg-error px-5 text-sm font-semibold text-on-error transition hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "İşleniyor..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DeletePostButton({
  postId,
  title,
}: {
  postId: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center rounded-full border border-outline-variant px-5 text-sm font-semibold text-error transition hover:bg-error-container/30"
      >
        Kodu Sil
      </button>
      {open && (
        <ConfirmDialog
          title="Kod silinsin mi?"
          description={`"${title}" ve içindeki tüm dosyalar kalıcı olarak silinecek. Bu işlem geri alınamaz.`}
          confirmLabel="Sil"
          pending={pending}
          onCancel={() => setOpen(false)}
          onConfirm={() =>
            startTransition(async () => {
              await deletePost(postId);
            })
          }
        />
      )}
    </>
  );
}

export function DeleteAccountButton() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-12 items-center rounded-full bg-error px-6 text-sm font-semibold text-on-error transition hover:opacity-90"
      >
        Hesabımı Sil
      </button>
      {open && (
        <ConfirmDialog
          title="Hesap silinsin mi?"
          description="Hesabın, paylaştığın tüm kodlar ve dosyalarıyla birlikte kalıcı olarak silinecek. Bu işlem geri alınamaz."
          confirmLabel="Hesabı Sil"
          pending={pending}
          onCancel={() => setOpen(false)}
          onConfirm={() =>
            startTransition(async () => {
              await deleteAccount();
            })
          }
        />
      )}
    </>
  );
}
