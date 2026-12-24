import { randomBytes } from "node:crypto";
import { isScriptType, type ScriptType } from "./db/schema";

export const MAX_FILES = 20;
export const MAX_FILE_CHARS = 100_000;
export const MAX_TOTAL_CHARS = 500_000;
export const MAX_VARIABLES = 20;

export interface MobileFileInput {
  filename: string;
  content: string;
}

export interface MobileVariableInput {
  variable: string;
  value: string;
}

export interface ParsedMobilePost {
  title: string;
  description: string;
  scriptType: ScriptType;
  files: MobileFileInput[];
  variables: MobileVariableInput[];
}

export function makeSlug(title: string): string {
  const trMap: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
    Ç: "c",
    Ğ: "g",
    İ: "i",
    Ö: "o",
    Ş: "s",
    Ü: "u",
  };
  const mapped = [...title]
    .map((ch) => trMap[ch] ?? ch)
    .join("")
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "");
  const slug = mapped
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  const suffix = randomBytes(3).toString("hex");
  return `${slug || "kod"}-${suffix}`;
}

function normalizeFilename(raw: string): string {
  const base = raw
    .trim()
    .replace(/\.[Bb][Dd][Ss]$/, "")
    .replace(/\s+/g, "-");
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(base)) {
    throw new Error("Geçersiz dosya adı. Harf, rakam, tire ve _ kullan.");
  }
  return `${base}.bds`;
}

export function parseMobilePost(body: unknown): ParsedMobilePost {
  const record = (body ?? {}) as Record<string, unknown>;
  const title = String(record.title ?? "").trim();
  const description = String(record.description ?? "").trim();
  const scriptTypeRaw = String(record.scriptType ?? "");
  if (title.length < 3 || title.length > 120) {
    throw new Error("Başlık 3-120 karakter arasında olmalı.");
  }
  if (description.length > 4000) throw new Error("Açıklama çok uzun.");
  if (!isScriptType(scriptTypeRaw)) throw new Error("Geçersiz script türü.");
  const scriptType = scriptTypeRaw as ScriptType;

  const rawFiles = record.files;
  if (!Array.isArray(rawFiles) || rawFiles.length === 0) {
    throw new Error("En az bir dosya eklemelisin.");
  }
  if (rawFiles.length > MAX_FILES) {
    throw new Error(`En fazla ${MAX_FILES} dosya ekleyebilirsin.`);
  }
  const names = new Set<string>();
  let total = 0;
  const files: MobileFileInput[] = rawFiles.map((item) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const filename = normalizeFilename(String(entry.filename ?? ""));
    const content = String(entry.content ?? "");
    if (!content.trim()) throw new Error(`${filename} dosyası boş olamaz.`);
    if (content.length > MAX_FILE_CHARS) {
      throw new Error(`${filename} çok büyük (en fazla 100 bin karakter).`);
    }
    total += content.length;
    const key = filename.toLowerCase();
    if (names.has(key)) {
      throw new Error(`Aynı dosya adı birden fazla: ${filename}`);
    }
    names.add(key);
    return { filename, content };
  });
  if (total > MAX_TOTAL_CHARS) {
    throw new Error("Kodların toplamı çok büyük (en fazla 500 bin karakter).");
  }

  const rawVariables = record.variables;
  const variables: MobileVariableInput[] = [];
  if (rawVariables !== undefined && rawVariables !== null) {
    if (!Array.isArray(rawVariables)) {
      throw new Error("Değişken verisi okunamadı.");
    }
    if (rawVariables.length > MAX_VARIABLES) {
      throw new Error(`En fazla ${MAX_VARIABLES} değişken ekleyebilirsin.`);
    }
    const seen = new Set<string>();
    for (const item of rawVariables) {
      const entry = (item ?? {}) as Record<string, unknown>;
      const variable = String(entry.variable ?? "").trim();
      const value = String(entry.value ?? "").trim();
      if (!variable && !value) continue;
      if (!variable) {
        throw new Error("Değişken adı boş olamaz. Değer yazdıysan adı da yaz.");
      }
      if (variable.length > 100) {
        throw new Error("Değişken adı çok uzun (en fazla 100 karakter).");
      }
      if (value.length > 500) {
        throw new Error("Değişken değeri çok uzun (en fazla 500 karakter).");
      }
      const key = variable.toLowerCase();
      if (seen.has(key)) {
        throw new Error(`Aynı değişken birden fazla: ${variable}`);
      }
      seen.add(key);
      variables.push({ variable, value });
    }
  }

  return { title, description, scriptType, files, variables };
}
