/** Garden art lives in /public/garden and is cached for a year. Each deploy stamps a new version on
 * the URLs, so replaced art is picked up straight away while unchanged art stays cached in between. */
export const ASSET_V = process.env.NEXT_PUBLIC_ASSET_V ?? "dev";
export const gardenSrc = (name: string) => `/garden/${name}.webp?v=${ASSET_V}`;
