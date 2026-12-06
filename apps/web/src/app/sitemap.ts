import type { MetadataRoute } from "next";
import { guides } from "@/content/guides";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: [string, number][] = [
    ["/", 1],
    ["/virtual-pet-memorial-garden", 0.9],
    ["/pet-memorial-video", 0.9],
    ["/pet-loss-book-for-kids", 0.9],
    ["/pet-sympathy-gift", 0.9],
    ["/pricing", 0.8],
    ["/how-it-works", 0.7],
    ["/faq", 0.6],
    ["/our-promise", 0.6],
    ["/partners", 0.5],
    ["/guides", 0.7],
  ];
  return [
    ...pages.map(([path, priority]) => ({ url: `${site.url}${path}`, lastModified: now, changeFrequency: "monthly" as const, priority })),
    ...guides.map((g) => ({ url: `${site.url}/guides/${g.slug}`, lastModified: new Date(g.updated), changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
