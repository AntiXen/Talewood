import type { Metadata } from "next";
import { plans, site } from "./site";

type PageSeo = {
  title: string; // under 60 characters, primary keyword first
  description: string; // under 155 characters
  path: string;
  noindex?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
};

export function pageMetadata({ title, description, path, noindex, type = "website", publishedTime }: PageSeo): Metadata {
  const url = `${site.url}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: site.name,
      locale: site.locale,
      type,
      ...(publishedTime ? { publishedTime } : {}),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

// ---------- JSON-LD builders ----------

export const organizationLd = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: site.name,
  url: site.url,
  logo: `${site.url}/icon.svg`,
  email: site.email,
  parentOrganization: { "@type": "Organization", name: site.company },
});

export const websiteLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: site.name,
  url: site.url,
  description: site.description,
  inLanguage: "en",
});

export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: it.name,
    item: `${site.url}${it.path}`,
  })),
});

export const faqLd = (faqs: { q: string; a: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

export const productLd = (opts: { name: string; description: string; path: string; planIds: string[] }) => ({
  "@context": "https://schema.org",
  "@type": "Product",
  name: opts.name,
  description: opts.description,
  brand: { "@type": "Brand", name: site.name },
  url: `${site.url}${opts.path}`,
  offers: plans
    .filter((p) => opts.planIds.includes(p.id))
    .map((p) => ({
      "@type": "Offer",
      name: p.name,
      price: p.price.toFixed(2),
      priceCurrency: "USD",
      availability: "https://schema.org/PreOrder",
      url: `${site.url}/pricing`,
    })),
});

export const articleLd = (opts: { title: string; description: string; path: string; published: string; updated: string }) => ({
  "@context": "https://schema.org",
  "@type": "Article",
  headline: opts.title,
  description: opts.description,
  datePublished: opts.published,
  dateModified: opts.updated,
  mainEntityOfPage: `${site.url}${opts.path}`,
  author: { "@type": "Organization", name: `${site.name} team`, url: site.url },
  publisher: { "@type": "Organization", name: site.name, logo: { "@type": "ImageObject", url: `${site.url}/icon.svg` } },
});
