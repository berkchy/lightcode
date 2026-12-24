import { NextResponse } from "next/server";
import { destroyCurrentSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await destroyCurrentSession();
  return NextResponse.redirect(new URL("/", req.url), 303);
}
