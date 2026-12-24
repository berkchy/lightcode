"use server";

import { createHash, randomBytes, randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "./db";
import {
  comments,
  isScriptType,
  likes,
  mobileLoginCodes,
  postFiles,
  postVariables,
  posts,
  users,
  type UserRole,
} from "./db/schema";
import { canModerate, getCurrentUser, SESSION_COOKIE } from "./session";

interface ParsedFile {
  filename: string;
  content: string;
}

interface ParsedVariable {
  variable: string;
  value: string;
}

const MAX_FILES = 20;
const MAX_FILE_CHARS = 100_000;
const MAX_TOTAL_CHARS = 500_000;
const MAX_VARIABLES = 20;
const MAX_VARIABLE_CHARS = 100;
const MAX_VARIABLE_VALUE_CHARS = 500;
const MAX_COMMENT_CHARS = 2000;

function slugify(input: string): string {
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
  const mapped = [...input]
    .map((ch) => trMap[ch] ?? ch)
    .join("")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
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
    throw new Error("Gecersiz dosya adi. Harf, rakam, tire ve _ kullan.");
  }
  return `${base}.bds`;
}

function parseFiles(formData: FormData): ParsedFile[] {
  const raw = String(formData.get("filesData") ?? "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Dosya verisi okunamadi.");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("En az bir dosya eklemelisin.");
  }
  if (parsed.length > MAX_FILES) {
    throw new Error(`En fazla ${MAX_FILES} dosya ekleyebilirsin.`);
  }

  const names = new Set<string>();
  let total = 0;
  const files: ParsedFile[] = parsed.map((item) => {
    const record = item as { filename?: unknown; content?: unknown };
    const filename = normalizeFilename(String(record.filename ?? ""));
    const content = String(record.content ?? "");
    if (!content.trim()) throw new Error(`${filename} dosyasi bos olamaz.`);
    if (content.length > MAX_FILE_CHARS) {
      throw new Error(`${filename} cok buyuk (en fazla 100 bin karakter).`);
    }
    total += content.length;
    const key = filename.toLowerCase();
    if (names.has(key)) throw new Error(`Ayni dosya adi birden fazla: ${filename}`);
    names.add(key);
    return { filename, content };
  });

  if (total > MAX_TOTAL_CHARS) {
    throw new Error("Kodlarin toplami cok buyuk (en fazla 500 bin karakter).");
  }
  return files;
}

function parseVariables(formData: FormData): ParsedVariable[] {
  const raw = String(formData.get("variablesData") ?? "");
  if (!raw.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Degisken verisi okunamadi.");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("Degisken verisi okunamadi.");
  }
  const rows = parsed
    .map((item) => {
      const record = item as { variable?: unknown; value?: unknown };
      return {
        variable: String(record.variable ?? "").trim(),
        value: String(record.value ?? "").trim(),
      };
    })
    .filter((row) => row.variable || row.value);

  if (rows.length > MAX_VARIABLES) {
    throw new Error(`En fazla ${MAX_VARIABLES} degisken ekleyebilirsin.`);
  }

  const names = new Set<string>();
  for (const row of rows) {
    if (!row.variable) {
      throw new Error("Degisken adi bos olamaz. Deger yazdiysan adi da yaz.");
    }
    if (row.variable.length > MAX_VARIABLE_CHARS) {
      throw new Error("Degisken adi cok uzun (en fazla 100 karakter).");
    }
    if (row.value.length > MAX_VARIABLE_VALUE_CHARS) {
      throw new Error("Degisken degeri cok uzun (en fazla 500 karakter).");
    }
    const key = row.variable.toLowerCase();
    if (names.has(key)) {
      throw new Error(`Ayni degisken birden fazla: ${row.variable}`);
    }
    names.add(key);
  }
  return rows;
}

function parsePostFields(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const scriptType = String(formData.get("scriptType") ?? "");
  if (title.length < 3 || title.length > 120) {
    throw new Error("Baslik 3-120 karakter arasinda olmali.");
  }
  if (description.length > 4000) throw new Error("Aciklama cok uzun.");
  if (!isScriptType(scriptType)) throw new Error("Gecersiz script turu.");
  return { title, description, scriptType };
}

export async function createPost(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "user" && !user.canShare) {
    throw new Error("Kod paylasma yetkin su an kapali. Yoneticiye basvur.");
  }

  const { title, description, scriptType } = parsePostFields(formData);
  const files = parseFiles(formData);
  const variables = parseVariables(formData);
  const slug = slugify(title);

  const [post] = await db
    .insert(posts)
    .values({
      slug,
      title,
      description,
      scriptType,
      authorId: user.id,
    })
    .returning({ id: posts.id });

  await db.insert(postFiles).values(
    files.map((file, index) => ({
      postId: post.id,
      filename: file.filename,
      content: file.content,
      sortOrder: index,
    })),
  );
  if (variables.length > 0) {
    await db.insert(postVariables).values(
      variables.map((entry, index) => ({
        postId: post.id,
        variable: entry.variable,
        value: entry.value,
        sortOrder: index,
      })),
    );
  }

  revalidatePath("/");
  redirect(`/posts/${slug}`);
}

export async function updatePost(
  postId: string,
  formData: FormData,
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const existing = await db.query.posts.findFirst({
    where: eq(posts.id, postId),
  });
  if (!existing) throw new Error("Kod bulunamadi.");
  const allowed =
    existing.authorId === user.id ||
    user.role === "moderator" ||
    user.role === "admin";
  if (!allowed) throw new Error("Bu kodu duzenleme yetkin yok.");

  const { title, description, scriptType } = parsePostFields(formData);
  const files = parseFiles(formData);
  const variables = parseVariables(formData);

  await db
    .update(posts)
    .set({ title, description, scriptType, updatedAt: new Date() })
    .where(eq(posts.id, postId));
  await db.delete(postFiles).where(eq(postFiles.postId, postId));
  await db.insert(postFiles).values(
    files.map((file, index) => ({
      postId: postId,
      filename: file.filename,
      content: file.content,
      sortOrder: index,
    })),
  );
  await db.delete(postVariables).where(eq(postVariables.postId, postId));
  if (variables.length > 0) {
    await db.insert(postVariables).values(
      variables.map((entry, index) => ({
        postId: postId,
        variable: entry.variable,
        value: entry.value,
        sortOrder: index,
      })),
    );
  }

  revalidatePath("/");
  revalidatePath(`/posts/${existing.slug}`);
  redirect(`/posts/${existing.slug}`);
}

export async function deletePost(postId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const existing = await db.query.posts.findFirst({
    where: eq(posts.id, postId),
  });
  if (!existing) throw new Error("Kod bulunamadi.");
  const allowed =
    existing.authorId === user.id ||
    user.role === "moderator" ||
    user.role === "admin";
  if (!allowed) throw new Error("Bu kodu silme yetkin yok.");

  await db.delete(posts).where(eq(posts.id, postId));
  revalidatePath("/");
  revalidatePath("/panel/kodlarim");
  redirect("/panel/kodlarim");
}

export async function toggleLike(
  postId: string,
  slug: string,
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const existing = await db.query.likes.findFirst({
    where: and(eq(likes.userId, user.id), eq(likes.postId, postId)),
  });
  if (existing) {
    await db
      .delete(likes)
      .where(and(eq(likes.userId, user.id), eq(likes.postId, postId)));
  } else {
    await db.insert(likes).values({ userId: user.id, postId });
  }
  revalidatePath(`/posts/${slug}`);
  revalidatePath("/");
}

export async function addComment(
  postId: string,
  parentId: string | null,
  content: string,
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Yorum yapmak icin giris yapmalisin.");

  const text = content.trim();
  if (!text) throw new Error("Yorum bos olamaz.");
  if (text.length > MAX_COMMENT_CHARS) {
    throw new Error(`Yorum cok uzun (en fazla ${MAX_COMMENT_CHARS} karakter).`);
  }

  const post = await db.query.posts.findFirst({
    where: eq(posts.id, postId),
    columns: { id: true, slug: true, status: true, authorId: true },
  });
  if (!post) throw new Error("Kod bulunamadi.");
  const canView =
    post.status === "published" ||
    post.authorId === user.id ||
    canModerate(user);
  if (!canView) throw new Error("Bu kod gizli, yorum yapamazsin.");

  let effectiveParentId: string | null = null;
  if (parentId) {
    const parent = await db.query.comments.findFirst({
      where: eq(comments.id, parentId),
      columns: { id: true, postId: true, parentId: true },
    });
    if (!parent || parent.postId !== postId) {
      throw new Error("Yanıtlanacak yorum bulunamadi.");
    }
    // Tek seviye yapi: yanita yanit, ana yorumun altina baglanir.
    effectiveParentId = parent.parentId ?? parent.id;
  }

  // Kural: kod basina 1 ana yorum, yorum basina 1 yanit hakki.
  if (!effectiveParentId) {
    const existingTop = await db.query.comments.findFirst({
      where: and(
        eq(comments.postId, postId),
        eq(comments.authorId, user.id),
        isNull(comments.parentId),
      ),
      columns: { id: true },
    });
    if (existingTop) {
      throw new Error(
        "Bu kodda zaten bir yorumun var. Her kodda bir yorum hakkın var.",
      );
    }
  } else {
    const existingReply = await db.query.comments.findFirst({
      where: and(
        eq(comments.postId, postId),
        eq(comments.authorId, user.id),
        eq(comments.parentId, effectiveParentId),
      ),
      columns: { id: true },
    });
    if (existingReply) {
      throw new Error(
        "Bu yoruma zaten yanıt verdin. Her yoruma bir kez yanıt verebilirsin.",
      );
    }
  }

  await db.insert(comments).values({
    postId,
    authorId: user.id,
    parentId: effectiveParentId,
    content: text,
  });
  revalidatePath(`/posts/${post.slug}`);
}

export async function deleteComment(
  commentId: string,
  slug: string,
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Giris yapmalisin.");

  const existing = await db.query.comments.findFirst({
    where: eq(comments.id, commentId),
    columns: { id: true, authorId: true, postId: true },
  });
  if (!existing) throw new Error("Yorum bulunamadi.");
  const post = await db.query.posts.findFirst({
    where: eq(posts.id, existing.postId),
    columns: { authorId: true },
  });
  const allowed =
    existing.authorId === user.id ||
    post?.authorId === user.id ||
    canModerate(user);
  if (!allowed) throw new Error("Bu yorumu silme yetkin yok.");

  await db.delete(comments).where(eq(comments.id, commentId));
  revalidatePath(`/posts/${slug}`);
}

export async function setUserRole(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    throw new Error("Bu islem icin admin yetkisi gerekli.");
  }
  const targetId = String(formData.get("userId") ?? "");
  const role = String(formData.get("role") ?? "") as UserRole;
  if (!["user", "moderator", "admin"].includes(role)) {
    throw new Error("Gecersiz rol.");
  }
  if (targetId === user.id && role !== "admin") {
    throw new Error("Kendi admin yetkini kendin alamazsin.");
  }
  await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(eq(users.id, targetId));
  revalidatePath("/admin");
}

export async function toggleSharePermission(
  formData: FormData,
): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    throw new Error("Bu islem icin admin yetkisi gerekli.");
  }
  const targetId = String(formData.get("userId") ?? "");
  const target = await db.query.users.findFirst({
    where: eq(users.id, targetId),
  });
  if (!target) throw new Error("Kullanici bulunamadi.");
  await db
    .update(users)
    .set({ canShare: !target.canShare, updatedAt: new Date() })
    .where(eq(users.id, targetId));
  revalidatePath("/admin");
}

export async function setPostStatus(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || (user.role !== "moderator" && user.role !== "admin")) {
    throw new Error("Bu islem icin moderator/admin yetkisi gerekli.");
  }
  const postId = String(formData.get("postId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (status !== "published" && status !== "hidden") {
    throw new Error("Gecersiz durum.");
  }
  await db
    .update(posts)
    .set({ status, updatedAt: new Date() })
    .where(eq(posts.id, postId));
  revalidatePath("/admin");
  revalidatePath("/", "layout");
}

export async function createMobileLoginCode(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Giris yapmalisin.");

  const code = String(randomInt(10_000_000, 100_000_000));
  const codeHash = createHash("sha256").update(code).digest("hex");
  await db
    .delete(mobileLoginCodes)
    .where(eq(mobileLoginCodes.userId, user.id));
  await db.insert(mobileLoginCodes).values({
    userId: user.id,
    codeHash,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });
  return `${code.slice(0, 4)} ${code.slice(4)}`;
}

export async function deleteAccount(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await db.delete(users).where(eq(users.id, user.id));
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  revalidatePath("/", "layout");
  redirect("/");
}
