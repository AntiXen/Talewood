# Keyword map and site architecture

Working brand name: **Lanternfield** (set in `apps/web/src/lib/site.ts`, one place to change).

Search volumes are not included: no keyword tool (Ahrefs, Semrush, Search Console) is connected yet.
Each keyword below was chosen by search intent and by what the current top results look like.
Once Search Console is live (see `tracking.md`), replace guesses with real impressions data after 4 to 6 weeks.

## Rules every page follows

- One primary keyword per page: in the URL, `<title>`, H1, first 100 words and meta description.
- Title under 60 characters, meta description under 155.
- Answer the main question in the first two sentences (for Google AI Overviews and ChatGPT/Perplexity citations).
- Every commercial page links to at least one guide; every guide links to the product page that fits it.
- JSON-LD on every page (see "Schema" below). FAQ answers in plain question and answer HTML.

## Page map

| URL | Primary keyword | Secondary terms | Intent | Schema |
| --- | --- | --- | --- | --- |
| `/` | online pet memorial | pet memorial website, virtual pet memorial, dog memorial, cat memorial | commercial | Organization, WebSite, FAQPage |
| `/pet-memorial-video` | pet memorial video | dog memorial video, cat memorial video, pet tribute video | commercial | Product + Offer, BreadcrumbList |
| `/pet-loss-book-for-kids` | personalized pet loss book for kids | children's book about pet death, explaining pet death to a child | commercial | Product + Offer, BreadcrumbList |
| `/virtual-pet-memorial-garden` | virtual pet memorial garden | online memorial garden, pet remembrance garden | commercial | Product + Offer, BreadcrumbList |
| `/pet-sympathy-gift` | pet sympathy gift | gift for someone who lost a pet, pet loss gift | commercial | Product + Offer, BreadcrumbList |
| `/pricing` | pet memorial cost | online pet memorial price | commercial | Product with 4 Offers, FAQPage |
| `/how-it-works` | how to make a pet memorial | create a pet memorial online | informational | BreadcrumbList |
| `/faq` | pet memorial questions | | informational | FAQPage |
| `/our-promise` | (trust page, brand) | memorial site closing, data export | navigational | BreadcrumbList |
| `/partners` | pet memorial referral program | for vets, crematoriums, groomers | commercial (B2B) | BreadcrumbList |
| `/guides` | pet loss guides | | informational hub | CollectionPage, BreadcrumbList |
| `/guides/pet-memorial-ideas` | pet memorial ideas | ways to remember a pet | informational | Article, BreadcrumbList |
| `/guides/explaining-pet-death-to-a-child` | how to explain pet death to a child | talking to kids about pet loss | informational | Article, BreadcrumbList |

## Next guides (content calendar, two a week once live)

1. Coping with the loss of a dog
2. Coping with the loss of a cat
3. What to say to someone who lost a pet
4. What to write in a pet sympathy card
5. Rainbow Bridge Remembrance Day (publish by early August, the day is 28 August)
6. National Pet Memorial Day (publish by late August, second Sunday in September)
7. Is it normal to grieve a pet this much
8. Pet memorial ideas for a dog's first anniversary
9. Breed pages, programmatic: "{breed} memorial ideas" (only once 10+ guides exist, to avoid thin content)

## Internal linking

- Home links to all four product pages, pricing, how it works and the two guides.
- Each product page links to pricing, FAQ and one related guide.
- Each guide ends with one gentle, relevant product link (never more than one call to action).
- Footer carries the full map, so every page is reachable in two clicks.
