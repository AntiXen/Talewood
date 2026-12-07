import "server-only";
import { db, env } from "./env";

/**
 * File storage. Uses the R2 bucket (binding MEDIA) when it is bound; until then small files
 * are kept in the D1 table media_blobs so the demo works end to end.
 */
export async function putFile(key: string, data: Uint8Array, contentType: string): Promise<void> {
  const e = await env();
  if (e.MEDIA) {
    await e.MEDIA.put(key, data, { httpMetadata: { contentType } });
    return;
  }
  if (data.byteLength > 1_800_000) throw new Error("too-large-for-fallback");
  await (await db()).prepare(`INSERT OR REPLACE INTO media_blobs (storage_key, data) VALUES (?1, ?2)`).bind(key, data).run();
}

export async function getFile(key: string): Promise<{ body: ReadableStream | Uint8Array; size?: number } | null> {
  const e = await env();
  if (e.MEDIA) {
    const obj = await e.MEDIA.get(key);
    if (obj) return { body: obj.body, size: obj.size };
  }
  const row = await (await db()).prepare(`SELECT data FROM media_blobs WHERE storage_key = ?1`).bind(key).first<{ data: ArrayBuffer | number[] }>();
  if (!row) return null;
  const bytes = row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : new Uint8Array(row.data);
  return { body: bytes, size: bytes.byteLength };
}

export async function deleteFile(key: string): Promise<void> {
  const e = await env();
  if (e.MEDIA) await e.MEDIA.delete(key);
  await (await db()).prepare(`DELETE FROM media_blobs WHERE storage_key = ?1`).bind(key).run();
}

/** Removes EXIF, XMP and other APP segments from a JPEG so no location data is kept. */
export function stripJpegMetadata(input: Uint8Array): Uint8Array {
  if (input[0] !== 0xff || input[1] !== 0xd8) return input;
  const parts: Uint8Array[] = [input.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= input.length) {
    if (input[i] !== 0xff) return input; // not a clean marker stream; keep original
    const marker = input[i + 1];
    if (marker === 0xda) {
      // start of scan: the rest is image data
      parts.push(input.subarray(i));
      const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let o = 0;
      for (const p of parts) {
        out.set(p, o);
        o += p.length;
      }
      return out;
    }
    const len = (input[i + 2] << 8) | input[i + 3];
    const keep = !(marker >= 0xe1 && marker <= 0xef) && marker !== 0xfe; // drop APP1..APP15 and comments
    if (keep) parts.push(input.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return input;
}
