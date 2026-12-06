# Tracking setup

Everything is wired through environment variables, so nothing tracks until you add your own IDs.

| What | Env variable | Where to get it |
| --- | --- | --- |
| Google Search Console verification | `NEXT_PUBLIC_GSC_VERIFICATION` | search.google.com/search-console, "HTML tag" method, paste the content value only |
| Bing Webmaster verification | `NEXT_PUBLIC_BING_VERIFICATION` | bing.com/webmasters |
| Google Analytics 4 | `NEXT_PUBLIC_GA4_ID` | analytics.google.com, looks like `G-XXXXXXX` |
| Plausible (cookieless alternative) | `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | plausible.io, your domain |

## Launch checklist

1. Buy the domain, deploy, set `NEXT_PUBLIC_SITE_URL` to `https://yourdomain.com`.
2. Verify in Search Console and Bing, then submit `/sitemap.xml` in both.
3. Request indexing for the home page and the four product pages.
4. In GA4, mark `waitlist_join` as a key event.

## Events sent by the site

| Event | When |
| --- | --- |
| `waitlist_join` | waitlist form submitted successfully (with `source` = page path) |
| `cta_click` | any primary button click (with `label`) |
| `faq_open` | an FAQ answer opened (with `question`) |

## Privacy

GA4 sets cookies. For the US launch no banner is legally required, but for UK visitors it is. If you want no banner at all, use Plausible only and leave `NEXT_PUBLIC_GA4_ID` empty.
