"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addComment, deleteComment } from "@/lib/actions";
import { formatCount, formatDate, formatTimeAgo } from "@/lib/format";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";

export interface CommentAuthor {
  username: string;
  globalName: string | null;
  avatarUrl: string;
}

export interface CommentReplyItem {
  id: string;
  content: string;
  createdAt: string;
  author: CommentAuthor;
  canDelete: boolean;
}

export interface CommentThreadItem {
  id: string;
  content: string;
  createdAt: string;
  author: CommentAuthor;
  canDelete: boolean;
  currentUserReplied: boolean;
  replies: CommentReplyItem[];
}

type CurrentUserInfo = CommentAuthor;

const MAX_COMMENT_CHARS = 2000;

function errorMessage(err: unknown): string {
  return err instanceof Error && err.message && err.message.length < 200
    ? err.message
    : "İşlem tamamlanamadı. Tekrar dene.";
}

function UserAvatar({ author, size = 40 }: { author: CommentAuthor; size?: number }) {
  return (
    <Link
      href={`/u/${encodeURIComponent(author.username)}`}
      className="shrink-0"
      aria-label={`@${author.username} profiline git`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={author.avatarUrl}
        alt={author.username}
        width={size}
        height={size}
        className="rounded-full"
        style={{ width: size, height: size }}
      />
    </Link>
  );
}

export function CommentsSection({
  postId,
  slug,
  currentUser,
  threads,
  totalCount,
  currentUserHasCommented,
}: {
  postId: string;
  slug: string;
  currentUser: CurrentUserInfo | null;
  threads: CommentThreadItem[];
  totalCount: number;
  currentUserHasCommented: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleTopSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || pending) return;
    startTransition(async () => {
      try {
        await addComment(postId, null, content);
        setDraft("");
        setError(null);
        router.refresh();
      } catch (err) {
        setError(errorMessage(err));
      }
    });
  }

  function handleReplySubmit(
    event: React.FormEvent<HTMLFormElement>,
    parentId: string,
  ) {
    event.preventDefault();
    const content = replyDraft.trim();
    if (!content || pending) return;
    startTransition(async () => {
      try {
        await addComment(postId, parentId, content);
        setReplyDraft("");
        setReplyToId(null);
        setError(null);
        router.refresh();
      } catch (err) {
        setError(errorMessage(err));
      }
    });
  }

  function handleDelete(commentId: string) {
    if (pending) return;
    startTransition(async () => {
      try {
        await deleteComment(commentId, slug);
        setConfirmDeleteId(null);
        setError(null);
        router.refresh();
      } catch (err) {
        setError(errorMessage(err));
      }
    });
  }

  function toggleReply(threadId: string) {
    setError(null);
    setConfirmDeleteId(null);
    setReplyDraft("");
    setReplyToId((prev) => (prev === threadId ? null : threadId));
  }

  function renderConfirmBox(commentId: string, hasReplies: boolean) {
    if (confirmDeleteId !== commentId) return null;
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-error-container/60 px-4 py-3">
        <p className="min-w-40 flex-1 text-sm font-medium text-on-error-container">
          {hasReplies
            ? "Bu yorum ve yanıtları silinsin mi?"
            : "Bu yorum silinsin mi?"}
        </p>
        <button
          type="button"
          onClick={() => setConfirmDeleteId(null)}
          disabled={pending}
          className="inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold text-primary transition hover:bg-primary-container/40 disabled:opacity-50"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={() => handleDelete(commentId)}
          disabled={pending}
          className="inline-flex h-9 items-center rounded-full bg-error px-4 text-sm font-semibold text-on-error transition hover:opacity-90 disabled:opacity-50"
        >
          {pending ? "Siliniyor..." : "Sil"}
        </button>
      </div>
    );
  }

  function renderAuthorLine(author: CommentAuthor, createdAt: string) {
    return (
      <div className="flex flex-wrap items-baseline gap-x-2">
        <Link
          href={`/u/${encodeURIComponent(author.username)}`}
          className="font-semibold hover:underline"
        >
          {author.globalName ?? author.username}
        </Link>
        <span className="text-sm text-on-surface-variant">
          @{author.username}
        </span>
        <time
          dateTime={createdAt}
          title={formatDate(new Date(createdAt))}
          suppressHydrationWarning
          className="text-xs text-on-surface-variant"
        >
          {formatTimeAgo(createdAt)}
        </time>
      </div>
    );
  }

  return (
    <section aria-label="Yorumlar" className="flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <MaterialIcon path={MATERIAL_PATHS.comment} className="h-6 w-6 text-primary" />
        <h2 className="text-xl font-semibold">Yorumlar</h2>
        <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant">
          {formatCount(totalCount)}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-error-container px-4 py-3 text-sm font-medium text-on-error-container"
        >
          {error}
        </div>
      )}

      {currentUser && !currentUserHasCommented ? (
        <form onSubmit={handleTopSubmit} className="flex gap-3">
          <UserAvatar author={currentUser} />
          <div className="min-w-0 flex-1">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Yorum yaz..."
              aria-label="Yorum yaz"
              rows={2}
              maxLength={MAX_COMMENT_CHARS}
              className="w-full resize-y rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-[15px] leading-relaxed placeholder:text-on-surface-variant/60 focus:border-primary"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-xs text-on-surface-variant">
                {draft.length > 0
                  ? `${formatCount(draft.length)}/${formatCount(MAX_COMMENT_CHARS)}`
                  : ""}
              </span>
              <button
                type="submit"
                disabled={pending || !draft.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-40"
              >
                <MaterialIcon path={MATERIAL_PATHS.send} className="h-4 w-4" />
                {pending ? "Gönderiliyor..." : "Yorum Yap"}
              </button>
            </div>
          </div>
        </form>
      ) : currentUser ? (
        <div className="flex flex-col gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5 sm:flex-row sm:items-center">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <MaterialIcon path={MATERIAL_PATHS.check} />
          </span>
          <div className="flex-1">
            <p className="font-semibold">Bu kodda yorum hakkını kullandın</p>
            <p className="mt-0.5 text-sm leading-relaxed text-on-surface-variant">
              Her kodda bir yorum hakkın var. Yorumunu silersen yeniden
              yazabilirsin.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-3xl border border-outline-variant/50 bg-surface-container-low p-5 sm:flex-row sm:items-center">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <MaterialIcon path={MATERIAL_PATHS.comment} />
          </span>
          <div className="flex-1">
            <p className="font-semibold">Yorum yapmak için giriş yap</p>
            <p className="mt-0.5 text-sm leading-relaxed text-on-surface-variant">
              Kod hakkında soru sormak veya geri bildirim paylaşmak için
              Discord hesabınla giriş yap.
            </p>
          </div>
          <Link
            href="/api/auth/discord"
            className="inline-flex h-11 shrink-0 items-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition hover:opacity-90"
          >
            Giriş Yap
          </Link>
        </div>
      )}

      {threads.length === 0 ? (
        <div className="rounded-3xl border border-outline-variant/50 bg-surface-container-low px-6 py-10 text-center">
          <MaterialIcon
            path={MATERIAL_PATHS.comment}
            className="mx-auto h-10 w-10 text-on-surface-variant/50"
          />
          <p className="mt-3 font-semibold">Henüz yorum yok</p>
          <p className="mt-1 text-sm text-on-surface-variant">
            {currentUser
              ? "İlk yorumu sen yap."
              : "Yorum yapmak için giriş yap."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {threads.map((thread) => (
            <article key={thread.id} className="flex gap-3">
              <UserAvatar author={thread.author} />
              <div className="min-w-0 flex-1">
                {renderAuthorLine(thread.author, thread.createdAt)}
                <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                  {thread.content}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {currentUser && !thread.currentUserReplied && (
                    <button
                      type="button"
                      onClick={() => toggleReply(thread.id)}
                      disabled={pending}
                      aria-expanded={replyToId === thread.id}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high hover:text-on-surface disabled:opacity-40"
                    >
                      <MaterialIcon path={MATERIAL_PATHS.reply} className="h-4 w-4" />
                      Yanıtla
                    </button>
                  )}
                  {currentUser && thread.currentUserReplied && (
                    <span className="inline-flex h-8 items-center gap-1.5 px-3 text-sm font-medium text-on-surface-variant">
                      <MaterialIcon
                        path={MATERIAL_PATHS.check}
                        className="h-4 w-4 text-primary"
                      />
                      Yanıt verdin
                    </span>
                  )}
                  {thread.canDelete && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(thread.id)}
                      disabled={pending}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-error transition hover:bg-error-container/30 disabled:opacity-40"
                    >
                      <MaterialIcon path={MATERIAL_PATHS.delete} className="h-4 w-4" />
                      Sil
                    </button>
                  )}
                </div>
                {renderConfirmBox(thread.id, thread.replies.length > 0)}

                {thread.replies.length > 0 && (
                  <div className="mt-4 flex flex-col gap-4 border-l-2 border-outline-variant/60 pl-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                      Yanıtlar · {formatCount(thread.replies.length)}
                    </p>
                    {thread.replies.map((reply) => (
                      <article key={reply.id} className="flex gap-3">
                        <UserAvatar author={reply.author} size={32} />
                        <div className="min-w-0 flex-1">
                          {renderAuthorLine(reply.author, reply.createdAt)}
                          <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                            {reply.content}
                          </p>
                          {reply.canDelete && (
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(reply.id)}
                                disabled={pending}
                                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-error transition hover:bg-error-container/30 disabled:opacity-40"
                              >
                                <MaterialIcon
                                  path={MATERIAL_PATHS.delete}
                                  className="h-4 w-4"
                                />
                                Sil
                              </button>
                            </div>
                          )}
                          {renderConfirmBox(reply.id, false)}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {currentUser && replyToId === thread.id && (
                  <form
                    onSubmit={(event) => handleReplySubmit(event, thread.id)}
                    className="mt-3 flex gap-2.5"
                  >
                    <UserAvatar author={currentUser} size={32} />
                    <div className="min-w-0 flex-1">
                      <textarea
                        value={replyDraft}
                        onChange={(event) => setReplyDraft(event.target.value)}
                        placeholder={`@${thread.author.username} kullanıcısına yanıt yaz...`}
                        aria-label="Yanıt yaz"
                        rows={2}
                        maxLength={MAX_COMMENT_CHARS}
                        autoFocus
                        className="w-full resize-y rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-[15px] leading-relaxed placeholder:text-on-surface-variant/60 focus:border-primary"
                      />
                      <div className="mt-2 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyToId(null);
                            setReplyDraft("");
                          }}
                          disabled={pending}
                          className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-primary transition hover:bg-primary-container/40 disabled:opacity-40"
                        >
                          Vazgeç
                        </button>
                        <button
                          type="submit"
                          disabled={pending || !replyDraft.trim()}
                          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-40"
                        >
                          <MaterialIcon
                            path={MATERIAL_PATHS.send}
                            className="h-4 w-4"
                          />
                          {pending ? "Gönderiliyor..." : "Yanıtla"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
