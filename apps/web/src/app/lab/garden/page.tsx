import type { Metadata } from "next";
import { GardenLab } from "./garden-lab";
import { StyLab } from "./sty-lab";

export const metadata: Metadata = { title: "Garden preview", robots: { index: false, follow: false } };

// The stylized, code-built garden is the default; ?style=real keeps the older realistic engine.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return sp.style === "real" ? <GardenLab /> : <StyLab />;
}
