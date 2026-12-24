"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";

function CodeIcon() {
  return <MaterialIcon path={MATERIAL_PATHS.code} />;
}

function PlusIcon() {
  return <MaterialIcon path={MATERIAL_PATHS.add} />;
}

function PersonIcon() {
  return <MaterialIcon path={MATERIAL_PATHS.person} />;
}

function ShieldIcon() {
  return <MaterialIcon path={MATERIAL_PATHS.verifiedUser} />;
}

function LogoutIcon() {
  return <MaterialIcon path={MATERIAL_PATHS.logout} />;
}

export function ProfileMenu({
  username,
  globalName,
  avatarUrl,
  role,
  canShare,
}: {
  username: string;
  globalName: string | null;
  avatarUrl: string;
  role: string;
  canShare: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
    setClosing(false);
  }, [pathname]);

  function requestClose() {
    if (!open || closing) return;
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 175);
  }

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        requestClose();
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") requestClose();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  });

  const displayName = globalName ?? username;
  const roleLabel =
    role === "admin" ? "Yönetici" : role === "moderator" ? "Moderatör" : "Üye";

  const canShareCode = canShare || role === "admin" || role === "moderator";
  const links = [
    { href: "/panel/kodlarim", label: "Kodlarım", icon: <CodeIcon /> },
    ...(canShareCode
      ? [{ href: "/panel/yeni", label: "Kod Paylaş", icon: <PlusIcon /> }]
      : []),
    { href: "/hesabim", label: "Hesabım", icon: <PersonIcon /> },
    ...(role === "admin" || role === "moderator"
      ? [{ href: "/admin", label: "Yönetim", icon: <ShieldIcon /> }]
      : []),
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => (open ? requestClose() : setOpen(true))}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Hesap menüsü"
        className="flex items-center gap-1.5 rounded-full p-1 pr-1 transition duration-200 hover:bg-surface-container-high active:scale-95 sm:pr-2"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={username}
          width={36}
          height={36}
          className="h-9 w-9 rounded-full"
        />
        <span className="hidden max-w-28 truncate text-sm font-medium sm:block">
          {displayName}
        </span>
        <MaterialIcon
          path={MATERIAL_PATHS.chevronDown}
          className={cn(
            "h-5 w-5 text-on-surface-variant transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Hesap menüsü"
          className={cn(
            "absolute right-0 top-[calc(100%+10px)] z-50 w-72 origin-top-right overflow-hidden rounded-3xl border border-outline-variant/60 bg-surface-container-high shadow-2xl",
            closing ? "menu-close pointer-events-none" : "menu-open",
          )}
        >
          <div className="flex items-center gap-3 border-b border-outline-variant/50 px-4 py-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarUrl}
              alt={username}
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-full"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{displayName}</p>
              <p className="truncate text-sm text-on-surface-variant">
                @{username}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-1 text-[11px] font-semibold text-on-primary-container">
              {roleLabel}
            </span>
          </div>

          <nav className="py-2" aria-label="Hesap menüsü bağlantıları">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                role="menuitem"
                className="flex h-12 items-center gap-3 px-4 text-sm font-medium transition hover:bg-surface-container-highest"
              >
                <span className="text-on-surface-variant">{link.icon}</span>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="border-t border-outline-variant/50 py-2">
            <form action="/api/auth/logout" method="post">
              <button
                type="submit"
                role="menuitem"
                className="flex h-12 w-full items-center gap-3 px-4 text-left text-sm font-medium text-error transition hover:bg-error-container/20"
              >
                <LogoutIcon />
                Çıkış Yap
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
