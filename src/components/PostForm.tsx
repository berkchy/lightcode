"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { createPost, updatePost } from "@/lib/actions";
import { SCRIPT_TYPES, type ScriptType } from "@/lib/db/schema";
import { cn } from "@/lib/utils";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";

interface LocalFile {
  key: string;
  filename: string;
  content: string;
}

interface LocalVariable {
  key: string;
  variable: string;
  value: string;
}

interface InitialValues {
  title: string;
  description: string;
  scriptType: ScriptType;
  files: { filename: string; content: string }[];
  variables?: { variable: string; value: string }[];
}

const MAX_VARIABLES = 20;
const VARIABLE_EXAMPLES = ["Coin", "Diamond", "Cooldown", "Bet"];
const VARIABLE_VALUE_EXAMPLES = ["50", "15", "30", "200"];

function newFile(index: number): LocalFile {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    filename: index === 0 ? "main" : `dosya-${index}`,
    content: "",
  };
}

export function PostForm({
  mode,
  postId,
  initial,
  cancelHref,
}: {
  mode: "create" | "edit";
  postId?: string;
  initial?: InitialValues;
  cancelHref: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [scriptType, setScriptType] = useState<ScriptType>(
    initial?.scriptType ?? "bdscript",
  );
  const [files, setFiles] = useState<LocalFile[]>(
    initial
      ? initial.files.map((file, index) => ({
          key: `init-${index}`,
          filename: file.filename.replace(/\.bds$/i, ""),
          content: file.content,
        }))
      : [newFile(0)],
  );
  const [variables, setVariables] = useState<LocalVariable[]>(
    initial?.variables?.map((entry, index) => ({
      key: `init-var-${index}`,
      variable: entry.variable,
      value: entry.value,
    })) ?? [],
  );

  function addVariable() {
    setVariables((prev) =>
      prev.length >= MAX_VARIABLES
        ? prev
        : [
            ...prev,
            {
              key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              variable: "",
              value: "",
            },
          ],
    );
  }

  function updateVariable(key: string, patch: Partial<LocalVariable>) {
    setVariables((prev) =>
      prev.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)),
    );
  }

  function removeVariable(key: string) {
    setVariables((prev) => prev.filter((entry) => entry.key !== key));
  }

  function updateFile(key: string, patch: Partial<LocalFile>) {
    setFiles((prev) =>
      prev.map((file) => (file.key === key ? { ...file, ...patch } : file)),
    );
  }

  function removeFile(key: string) {
    setFiles((prev) => (prev.length <= 1 ? prev : prev.filter((f) => f.key !== key)));
  }

  function moveFile(index: number, direction: -1 | 1) {
    setFiles((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError("Başlık en az 3 karakter olmalı.");
      return;
    }
    const seen = new Set<string>();
    for (const file of files) {
      const base = file.filename.trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9_-]*$/.test(base)) {
        setError("Dosya adları harf, rakam, tire (-) ve alt çizgi (_) içermeli.");
        return;
      }
      if (seen.has(base)) {
        setError("Aynı dosya adı birden fazla kullanılamaz.");
        return;
      }
      seen.add(base);
      if (!file.content.trim()) {
        setError(`${file.filename}.bds dosyası boş olamaz.`);
        return;
      }
    }

    const variableNames = new Set<string>();
    for (const entry of variables) {
      const name = entry.variable.trim();
      const val = entry.value.trim();
      if (!name && !val) continue;
      if (!name) {
        setError("Değişken değeri yazdıysan değişken adını da yazmalısın.");
        return;
      }
      const key = name.toLowerCase();
      if (variableNames.has(key)) {
        setError(`Aynı değişken birden fazla kullanılamaz: ${name}`);
        return;
      }
      variableNames.add(key);
    }

    const formData = new FormData(formRef.current!);
    startTransition(async () => {
      try {
        if (mode === "create") {
          await createPost(formData);
        } else {
          await updatePost(postId!, formData);
        }
      } catch (err) {
        const message =
          err instanceof Error && err.message && err.message.length < 200
            ? err.message
            : "Kaydedilemedi. Tekrar dene.";
        setError(message);
      }
    });
  }

  const inputClass =
    "w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary";
  const labelClass = "mb-2 block text-sm font-semibold";

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-6">
      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-error-container px-4 py-3 text-sm font-medium text-on-error-container"
        >
          {error}
        </div>
      )}

      <section className="rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5">
        <div className="mb-5">
          <label htmlFor="title" className={labelClass}>
            Kod Başlığı
          </label>
          <input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Örn: Blackjack oyunu"
            maxLength={120}
            required
            className={inputClass}
          />
        </div>

        <div className="mb-5">
          <label htmlFor="description" className={labelClass}>
            Açıklama
          </label>
          <textarea
            id="description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Bu kod ne yapıyor, nasıl kurulur?"
            rows={4}
            maxLength={4000}
            className={cn(inputClass, "resize-y leading-relaxed")}
          />
        </div>

        <div>
          <span className={labelClass}>Script Türü</span>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Script türü">
            {SCRIPT_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                role="radio"
                aria-checked={scriptType === type.value}
                onClick={() => setScriptType(type.value)}
                className={cn(
                  "rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                  scriptType === type.value
                    ? "border-primary bg-primary-container text-on-primary-container"
                    : "border-outline-variant bg-surface-container text-on-surface-variant hover:bg-surface-container-high",
                )}
              >
                {type.label}
              </button>
            ))}
          </div>
          <input type="hidden" name="scriptType" value={scriptType} />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Dosyalar</h2>
          <button
            type="button"
            onClick={() => setFiles((prev) => [...prev, newFile(prev.length)])}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-secondary-container px-4 text-sm font-semibold text-on-secondary-container transition hover:opacity-90"
          >
            <MaterialIcon path={MATERIAL_PATHS.add} className="h-4 w-4" />
            Dosya Ekle
          </button>
        </div>
        <p className="mb-4 text-sm text-on-surface-variant">
          Kodunu birden çok <span className="font-mono">.bds</span> dosyası olarak
          ekleyebilirsin. Her dosyanın adı benzersiz olmalı.
        </p>

        <div className="flex flex-col gap-4">
          {files.map((file, index) => (
            <div
              key={file.key}
              className="rounded-3xl border border-outline-variant/50 bg-surface-container-low p-4 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="flex min-w-52 flex-1 items-center gap-2">
                  <input
                    value={file.filename}
                    onChange={(event) =>
                      updateFile(file.key, { filename: event.target.value })
                    }
                    placeholder="blackjack"
                    aria-label={`Dosya ${index + 1} adı`}
                    className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2.5 font-mono text-sm focus:border-primary"
                  />
                  <span className="font-mono text-sm text-on-surface-variant">.bds</span>
                </div>
                <div className="ml-auto flex gap-1">
                  <button
                    type="button"
                    onClick={() => moveFile(index, -1)}
                    disabled={index === 0}
                    aria-label="Dosyayı yukarı taşı"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant disabled:opacity-30"
                  >
                    <MaterialIcon path={MATERIAL_PATHS.arrowUp} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFile(index, 1)}
                    disabled={index === files.length - 1}
                    aria-label="Dosyayı aşağı taşı"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant disabled:opacity-30"
                  >
                    <MaterialIcon path={MATERIAL_PATHS.arrowDown} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFile(file.key)}
                    disabled={files.length <= 1}
                    aria-label="Dosyayı sil"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant text-error disabled:opacity-30"
                  >
                    <MaterialIcon path={MATERIAL_PATHS.close} />
                  </button>
                </div>
              </div>

              <textarea
                value={file.content}
                onChange={(event) =>
                  updateFile(file.key, { content: event.target.value })
                }
                placeholder={
                  index === 0
                    ? "// ana kod buraya\n$n author ..."
                    : "// bu dosyanın kodu"
                }
                spellCheck={false}
                className="h-56 w-full resize-y rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 font-mono text-[13px] leading-6 focus:border-primary"
                aria-label={`${file.filename}.bds kodu`}
              />
              <p className="mt-2 text-right text-xs text-on-surface-variant">
                {file.content.length} karakter
              </p>
            </div>
          ))}
        </div>

        <input
          type="hidden"
          name="filesData"
          value={JSON.stringify(
            files.map((file) => ({
              filename: file.filename,
              content: file.content,
            })),
          )}
          readOnly
        />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Değişkenler</h2>
          <button
            type="button"
            onClick={addVariable}
            disabled={variables.length >= MAX_VARIABLES}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-secondary-container px-4 text-sm font-semibold text-on-secondary-container transition hover:opacity-90 disabled:opacity-40"
          >
            <MaterialIcon path={MATERIAL_PATHS.add} className="h-4 w-4" />
            Değişken Ekle
          </button>
        </div>
        <p className="mb-4 text-sm text-on-surface-variant">
          Kodunda kullanıcının değiştirmesi gereken değişkenleri ekle. Her
          satıra değişken adını ve değerini yaz. Bu bölüm isteğe bağlı, en
          fazla {MAX_VARIABLES} değişken ekleyebilirsin.
        </p>

        {variables.length === 0 ? (
          <div className="flex items-center gap-2 rounded-3xl border border-dashed border-outline-variant/60 bg-surface-container-low px-5 py-4 text-sm text-on-surface-variant">
            <MaterialIcon path={MATERIAL_PATHS.code} className="h-5 w-5 shrink-0" />
            Henüz değişken eklemedin. Gerekirse üstteki butonla ekleyebilirsin.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {variables.map((entry, index) => (
              <div
                key={entry.key}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border border-outline-variant/50 bg-surface-container-low p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] sm:p-2.5"
              >
                <input
                  value={entry.variable}
                  onChange={(event) =>
                    updateVariable(entry.key, {
                      variable: event.target.value,
                    })
                  }
                  placeholder={`Değişken (örn. ${
                    VARIABLE_EXAMPLES[index % VARIABLE_EXAMPLES.length]
                  })`}
                  maxLength={100}
                  aria-label={`Değişken ${index + 1} adı`}
                  className="col-start-1 row-start-1 w-full min-w-0 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-mono text-sm placeholder:text-on-surface-variant/70 focus:border-primary"
                />
                <MaterialIcon
                  path={MATERIAL_PATHS.arrowBack}
                  className="hidden h-5 w-5 rotate-180 justify-self-center text-on-surface-variant sm:col-start-2 sm:row-start-1 sm:block"
                />
                <input
                  value={entry.value}
                  onChange={(event) =>
                    updateVariable(entry.key, { value: event.target.value })
                  }
                  placeholder={`Değer (örn. ${
                    VARIABLE_VALUE_EXAMPLES[
                      index % VARIABLE_VALUE_EXAMPLES.length
                    ]
                  })`}
                  maxLength={500}
                  aria-label={`Değişken ${index + 1} değeri`}
                  className="col-span-2 col-start-1 row-start-2 w-full min-w-0 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-mono text-sm placeholder:text-on-surface-variant/70 focus:border-primary sm:col-span-1 sm:col-start-3 sm:row-start-1"
                />
                <button
                  type="button"
                  onClick={() => removeVariable(entry.key)}
                  aria-label={`Değişken ${index + 1} sil`}
                  className="col-start-2 row-start-1 inline-flex h-10 w-10 shrink-0 items-center justify-center justify-self-end rounded-full border border-outline-variant text-on-surface-variant transition hover:bg-surface-container-high hover:text-on-surface sm:col-start-4 sm:row-start-1"
                >
                  <MaterialIcon path={MATERIAL_PATHS.delete} />
                </button>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-on-surface-variant">
          Boş bıraktığın satırlar kaydedilmez. Değişken adları benzersiz
          olmalı.
        </p>

        <input
          type="hidden"
          name="variablesData"
          value={JSON.stringify(
            variables
              .filter((entry) => entry.variable.trim() || entry.value.trim())
              .map((entry) => ({
                variable: entry.variable.trim(),
                value: entry.value.trim(),
              })),
          )}
          readOnly
        />
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-50"
        >
          {pending
            ? "Kaydediliyor..."
            : mode === "create"
              ? "Kodu Paylaş"
              : "Değişiklikleri Kaydet"}
        </button>
        <Link
          href={cancelHref}
          className="inline-flex h-12 items-center rounded-full px-5 text-sm font-semibold text-primary transition hover:bg-primary-container/40"
        >
          Vazgeç
        </Link>
      </div>
    </form>
  );
}
