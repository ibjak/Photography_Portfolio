import { readFile } from "node:fs/promises";
import path from "node:path";
import { galleries, getSourceFile } from "@/lib/portfolio";
import { webPhoto } from "@/lib/webPhoto";

// Only the curated gallery selection gets a public URL, even in development.
const selected = new Map(
  Object.values(galleries).flatMap(({ images }) =>
    images.map((image) => [path.basename(image.src), image] as const),
  ),
);

export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from(selected.keys(), (name) => ({ name }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const image = selected.get(name);
  if (!image) return new Response("Not found", { status: 404 });

  const file = path.join(process.cwd(), "Photo Gallery", getSourceFile(image));
  const copy = await webPhoto(await readFile(file), image.caption);
  return new Response(new Uint8Array(copy), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=2678400, immutable",
    },
  });
}
