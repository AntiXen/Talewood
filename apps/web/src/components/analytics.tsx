import Script from "next/script";

/* Cloudflare Web Analytics beacon token for the Talewood site. It is public by design
   (it appears in every page), so it lives here rather than in a secret. Override with
   NEXT_PUBLIC_CF_BEACON when the site moves to its own domain. */
const CF_BEACON = process.env.NEXT_PUBLIC_CF_BEACON ?? "3aa1b677462541d78a9abaa56c3b13be";

/** Cloudflare Web Analytics (free, cookieless) always; GA4 and Plausible only when their IDs are set. */
export function Analytics() {
  const ga = process.env.NEXT_PUBLIC_GA4_ID;
  const plausible = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  return (
    <>
      {CF_BEACON ? (
        <Script
          defer
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: CF_BEACON })}
          strategy="afterInteractive"
        />
      ) : null}
      {ga ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}',{anonymize_ip:true});`}
          </Script>
        </>
      ) : null}
      {plausible ? (
        <Script defer data-domain={plausible} src="https://plausible.io/js/script.tagged-events.js" strategy="afterInteractive" />
      ) : null}
    </>
  );
}
