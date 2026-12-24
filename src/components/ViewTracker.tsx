"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

function computeFingerprint(): string {
  let canvasData = "";
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 140;
    canvas.height = 50;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = "16px sans-serif";
      ctx.fillStyle = "#888";
      ctx.fillText("Lightcode", 2, 20);
      ctx.fillRect(10, 25, 80, 10);
    }
    canvasData = canvas.toDataURL();
  } catch {
    canvasData = "";
  }

  const raw = [
    navigator.userAgent,
    navigator.language ?? "",
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
    canvasData,
  ].join("|");

  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 33) ^ code) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

export function ViewTracker() {
  const router = useRouter();

  useEffect(() => {
    const hasCookie = document.cookie
      .split(";")
      .some((cookie) => cookie.trim().startsWith("viewer_fp="));
    if (hasCookie) return;

    const fingerprint = computeFingerprint();
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `viewer_fp=${fingerprint}; path=/; max-age=31536000; SameSite=Lax${secure}`;
    router.refresh();
  }, [router]);

  return null;
}
