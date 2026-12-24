"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toggleLike } from "@/lib/actions";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";

export interface LikedUser {
  username: string;
  globalName: string | null;
  avatarUrl: string;
}

const HOLD_MS = 500;
const CLOSE_MS = 175;

export function LikeButton({
  postId,
  slug,
  initialLiked,
  initialCount,
  likers,
  currentUser,
}: {
  postId: string;
  slug: string;
  initialLiked: boolean;
  initialCount: number;
  likers: LikedUser[];
  currentUser: LikedUser | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(initialCount);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setLiked(initialLiked);
    setLikeCount(initialCount);
  }, [initialLiked, initialCount]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") requestClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  function clearHoldTimer() {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }

  function requestClose() {
    if (!open || closing) return;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      closeTimerRef.current = null;
    }, CLOSE_MS);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      suppressClickRef.current = true;
      setClosing(false);
      setOpen(true);
    }, HOLD_MS);
  }

  function handleContextMenu(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    clearHoldTimer();
    suppressClickRef.current = true;
    setClosing(false);
    setOpen(true);
  }

  function handleToggle() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (pending) return;
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount((count) => Math.max(0, wasLiked ? count - 1 : count + 1));
    startTransition(async () => {
      try {
        await toggleLike(postId, slug);
        router.refresh();
      } catch (err) {
        const digest = (err as { digest?: string } | null)?.digest;
        if (digest?.startsWith("NEXT_REDIRECT")) throw err;
        setLiked(wasLiked);
        setLikeCount((count) => Math.max(0, wasLiked ? count + 1 : count - 1));
      }
    });
  }

  const displayLikers = (() => {
    if (!currentUser) return likers;
    if (liked) {
      return likers.some((user) => user.username === currentUser.username)
        ? likers
        : [currentUser, ...likers];
    }
    return likers.filter((user) => user.username !== currentUser.username);
  })();

  return (
    <>
      <button
        type="button"
        onClick={handleToggle}
        onPointerDown={handlePointerDown}
        onPointerUp={clearHoldTimer}
        onPointerLeave={clearHoldTimer}
        onPointerCancel={clearHoldTimer}
        onContextMenu={handleContextMenu}
        className={cn(
          "inline-flex h-11 touch-manipulation select-none items-center gap-2 rounded-full px-5 text-sm font-semibold transition active:scale-95 [-webkit-touch-callout:none]",
          liked
            ? "bg-primary text-on-primary"
            : "border border-outline-variant hover:bg-surface-container-high",
        )}
        aria-pressed={liked}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${formatCount(likeCount)} beğeni. Beğenmek için tıkla, kalp atanları görmek için basılı tut veya sağ tıkla.`}
        title="Kalp atanları görmek için basılı tut ya da sağ tıkla"
      >
        <MaterialIcon path={MATERIAL_PATHS.heart} />
        {formatCount(likeCount)}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Kalp atanları kapat"
            tabIndex={-1}
            onClick={requestClose}
            className={cn(
              "absolute inset-0 bg-black/60",
              closing ? "backdrop-close" : "backdrop-in",
            )}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kalp atanlar"
            className={cn(
              "relative w-full max-w-sm rounded-[28px] bg-surface-container-high p-6 shadow-2xl",
              closing ? "dialog-close" : "dialog-open",
            )}
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <MaterialIcon path={MATERIAL_PATHS.heart} />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <h2 className="text-lg font-semibold leading-tight">
                  Kalp Atanlar
                </h2>
                <p className="mt-0.5 text-sm text-on-surface-variant">
                  {formatCount(likeCount)}{" "}
                  {likeCount === 1 ? "beğeni" : "beğeni"}
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={requestClose}
                aria-label="Kapat"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition hover:bg-surface-container-highest hover:text-on-surface active:scale-95"
              >
                <MaterialIcon path={MATERIAL_PATHS.close} />
              </button>
            </div>

            {displayLikers.length === 0 ? (
              <div className="mt-6 rounded-2xl bg-surface-container px-4 py-8 text-center">
                <MaterialIcon
                  path={MATERIAL_PATHS.heart}
                  className="mx-auto h-9 w-9 text-on-surface-variant/50"
                />
                <p className="mt-2 text-sm font-medium text-on-surface-variant">
                  Henüz kalp atan yok.
                </p>
              </div>
            ) : (
              <ul className="mt-5 flex max-h-[46vh] flex-col gap-1 overflow-y-auto pr-1">
                {displayLikers.map((user) => (
                  <li key={user.username}>
                    <Link
                      href={`/u/${encodeURIComponent(user.username)}`}
                      onClick={requestClose}
                      className="flex items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-surface-container-highest"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={user.avatarUrl}
                        alt={user.username}
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 rounded-full"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {user.globalName ?? user.username}
                        </span>
                        <span className="block truncate text-sm text-on-surface-variant">
                          @{user.username}
                        </span>
                      </span>
                      <MaterialIcon
                        path={MATERIAL_PATHS.heart}
                        className="h-5 w-5 shrink-0 text-primary"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={requestClose}
                className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition duration-200 hover:opacity-90 active:scale-95"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
