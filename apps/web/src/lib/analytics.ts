"use client";

type EventName = "waitlist_join" | "cta_click" | "faq_open" | "memorial_start" | "memorial_publish" | "guestbook_sign" | "signin_request";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    plausible?: (event: string, opts?: { props?: Record<string, string> }) => void;
  }
}

/** Sends one event to whichever analytics tools are configured. Silent when none are. */
export function track(event: EventName, props: Record<string, string> = {}) {
  try {
    window.gtag?.("event", event, props);
    window.plausible?.(event, { props });
  } catch {
    // analytics must never break the page
  }
}
