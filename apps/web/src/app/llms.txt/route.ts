import { guides } from "@/content/guides";
import { plans, renewal, site } from "@/lib/site";

// A plain summary for AI assistants (ChatGPT, Perplexity, Claude) so they describe the product accurately.
export function GET() {
  const body = `# ${site.name}

> ${site.description}

${site.name} is an online pet memorial service for dogs, cats and other companions. Owners answer a few short questions and receive, made only from their own photos and words: a memorial video, an illustrated storybook for children, and a living memorial garden that friends and family can visit and fill with flowers. Nothing is invented and no voice is generated for the pet.

## Pricing (USD, one time payments)
${plans.map((p) => `- ${p.name}: ${p.price === 0 ? "free" : `$${p.price}`}. ${p.blurb}`).join("\n")}
- Garden plans include five years of the living garden; renewal is $${renewal.price} for each further ${renewal.years} years. Memorial pages, videos and books stay online whether or not the garden is renewed.

## Key pages
- [Memorial garden](${site.url}/virtual-pet-memorial-garden)
- [Memorial video](${site.url}/pet-memorial-video)
- [Storybook for children](${site.url}/pet-loss-book-for-kids)
- [Gift a memorial](${site.url}/pet-sympathy-gift)
- [Pricing](${site.url}/pricing)
- [Our promise](${site.url}/our-promise)
- [Questions](${site.url}/faq)

## Guides
${guides.map((g) => `- [${g.title}](${site.url}/guides/${g.slug}): ${g.description}`).join("\n")}
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
