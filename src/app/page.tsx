import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { preconnect } from "react-dom";

import { SituationRoom } from "@/components/situation-room";
import { getSnapshot, snapshotDegraded, toClientSnapshot } from "@/lib/snapshot";

export const metadata: Metadata = { alternates: { canonical: "/" } };

async function CachedSituationRoom() {
  "use cache";
  const snapshot = await getSnapshot();
  if (snapshotDegraded(snapshot)) cacheLife("retry");
  else cacheLife("snapshot");
  return <SituationRoom snapshot={toClientSnapshot(snapshot)} />;
}

export default function Home() {
  // The globe's style and tiles (Mapbox) and night lights (NASA GIBS) are fetched with CORS once the
  // map chunk runs. Opening those connections while the HTML parses takes DNS and TLS off that path.
  preconnect("https://api.mapbox.com", { crossOrigin: "anonymous" });
  preconnect("https://gibs.earthdata.nasa.gov", { crossOrigin: "anonymous" });
  return <CachedSituationRoom />;
}
