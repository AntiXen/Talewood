import type { Metadata } from "next";
import { GardenLab } from "./garden-lab";

export const metadata: Metadata = { title: "Garden preview", robots: { index: false, follow: false } };

export default function Page() {
  return <GardenLab />;
}
