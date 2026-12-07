import { getFile } from "@/lib/server/storage";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", webm: "audio/webm" };

/** Serves uploaded files. Keys contain long random ids, so they cannot be guessed. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const k = key.join("/");
  if (!/^m\/[a-z0-9]+\/[a-z0-9]+\.[a-z0-9]+$/.test(k)) return new Response("Not found", { status: 404 });
  const file = await getFile(k);
  if (!file) return new Response("Not found", { status: 404 });
  const type = TYPES[k.split(".").pop() ?? ""] ?? "application/octet-stream";
  return new Response(file.body as BodyInit, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=31536000, immutable",
      "x-robots-tag": "noindex",
    },
  });
}
