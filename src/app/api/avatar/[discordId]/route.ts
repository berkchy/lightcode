import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { discordCdnAvatarUrl } from "@/lib/discord";

export const dynamic = "force-dynamic";

/**
 * Discord avatar proxy: resmi Discord CDN'inden sunucu tarafinda cekip
 * ayni domain uzerinden sunar. CDN'e erisilemeyen aglarda bile avatar
 * yuklenir; Vercel edge cache'i sayesinde sonraki istekler hizli olur.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ discordId: string }> },
) {
  const { discordId } = await params;
  if (!/^\d{5,25}$/.test(discordId)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const user = await db.query.users.findFirst({
    where: eq(users.discordId, discordId),
    columns: { avatar: true },
  });
  if (!user) {
    return new NextResponse("Not found", { status: 404 });
  }

  const cdnUrl = discordCdnAvatarUrl({ discordId, avatar: user.avatar });
  let upstream: Response;
  try {
    upstream = await fetch(cdnUrl, {
      headers: {
        "User-Agent": "Lightcode/1.0 (+https://xlightcode.vercel.app)",
      },
    });
  } catch {
    return new NextResponse("Avatar alinamadi", { status: 502 });
  }
  if (!upstream.ok) {
    return new NextResponse("Avatar bulunamadi", { status: 404 });
  }

  const body = await upstream.arrayBuffer();
  const contentType =
    upstream.headers.get("Content-Type")?.split(";")[0].trim() ?? "image/png";

  return new NextResponse(body, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
