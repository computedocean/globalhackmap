import { cacheLife } from "next/cache";
import { NextResponse } from "next/server";

import { getPatchList } from "@/lib/patch";

export const maxDuration = 120;

async function cachedPatchList() {
  "use cache";
  cacheLife("feed");
  return getPatchList();
}

export async function GET() {
  return NextResponse.json({ items: await cachedPatchList() }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
}
