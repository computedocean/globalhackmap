import { cacheLife } from "next/cache";

import type { TickerVuln } from "@/components/hud/cve-ticker";
import { getSnapshot, snapshotDegraded } from "@/lib/snapshot";

async function loadTicker() {
  "use cache";
  const snapshot = await getSnapshot();
  if (snapshotDegraded(snapshot)) cacheLife("retry");
  else cacheLife("snapshot");
  // Only what the ticker draws, a few kilobytes rather than full advisories.
  const items: TickerVuln[] = snapshot.fresh.map(({ cve, vendor, product, cvss, kev, ransomware, kevAdded, published }) => ({
    cve,
    vendor,
    product,
    cvss,
    kev,
    ransomware,
    kevAdded,
    published,
  }));
  return { generatedAt: snapshot.generatedAt, items };
}

/**
 * The new-CVE banner's data, for the site bar on every page outside the live map. Prerendered and
 * revalidated with the snapshot, so the pages themselves do not carry the snapshot and the banner is one
 * shared CDN entry.
 */
export async function GET() {
  return Response.json(await loadTicker());
}
