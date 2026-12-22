import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import descriptions from "../src/lib/photoDescriptions.json";
import { photoManifest } from "../src/lib/photoManifest";
import { galleries, galleryKeys, getGalleryHref, getSourceFile } from "../src/lib/portfolio";

const photos = galleryKeys.flatMap((key) => galleries[key].images);

test("descriptions match selected files and leave Lightroom captions intact", () => {
  const selected = new Map(photos.map((photo) => [getSourceFile(photo), photo]));
  for (const [file, text] of Object.entries<string>(descriptions)) {
    expect(selected.has(file), `Unmatched description: ${file}`).toBe(true);
    expect(text.trim(), file).not.toBe("");
    expect(selected.get(file)?.alt, file).toBe(text.trim());
  }
  for (const [file, photo] of selected) {
    expect(photo.caption, file).toBe(photoManifest[file].caption);
  }
});

test("only selected web copies are public", async ({ request }) => {
  const selected = new Set(photos.map(getSourceFile));
  for (const [file, { hash }] of Object.entries(photoManifest)) {
    const original = "/Photo%20Gallery/" + file.split("/").map(encodeURIComponent).join("/");
    const response = await request.head(original);
    expect(response.status(), file).toBe(404);
    if (!selected.has(file)) {
      const copy = await request.get(`/photos/${hash}.jpg`);
      expect(copy.status(), file).toBe(404);
    }
  }
});

test("web copies are static files that the image optimizer shrinks", async ({ request }) => {
  // Vercel passes images from a route through at full size.
  expect(readdirSync("public/photos").sort()).toEqual(
    photos.map((photo) => photo.src.replace("/photos/", "")).sort(),
  );
  for (const photo of photos) {
    expect(Math.max(photo.width, photo.height), photo.src).toBeLessThanOrEqual(2560);
  }
  const url = `/_next/image?url=${encodeURIComponent(photos[0].src)}&w=640&q=75`;
  const small = await sharp(await (await request.get(url)).body()).metadata();
  expect(small.width).toBe(640);
});

test("web copies preserve dimensions and omit private metadata", async ({ request }) => {
  for (const photo of photos) {
    const response = await request.get(photo.src);
    expect(response.status(), photo.src).toBe(200);
    expect(response.headers()["cache-control"]).toContain("immutable");
    const meta = await sharp(await response.body()).metadata();
    await response.dispose();
    expect(meta.format).toBe("jpeg");
    expect(meta.autoOrient, photo.src).toEqual({ width: photo.width, height: photo.height });
    // The only permitted EXIF is a minimal orientation segment for rotated JPEGs.
    if (meta.exif) {
      expect(meta.exif.length).toBe(32);
      expect(meta.exif.readUInt16LE(16)).toBe(0x0112);
    }
    expect(meta.iptc).toBeUndefined();
    const xmp = meta.xmp?.toString() ?? "";
    expect(xmp).not.toMatch(/SerialNumber|GPSLatitude|GPSLongitude|photoshop:History/i);
    expect(xmp.includes("<dc:description>")).toBe(Boolean(photo.caption));
  }
});

test("crawler routes and social previews cover the portfolio", async ({ request }) => {
  const origin = "https://ivanbjak.com";
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const links = Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1]);
  const paths = ["/", "/about", ...galleryKeys.map(getGalleryHref)];
  expect(links.sort()).toEqual(paths.map((path) => origin + path).sort());
  expect(await (await request.get("/robots.txt")).text()).toContain(origin + "/sitemap.xml");
  expect((await request.get("/events/nonexistent-gallery")).status()).toBe(404);

  for (const slug of ["home", ...galleryKeys.map((key) => galleries[key].slug)]) {
    const response = await request.get(`/share/${slug}.jpg`);
    expect(response.status(), slug).toBe(200);
    expect(await sharp(await response.body()).metadata()).toMatchObject({
      format: "jpeg", width: 1200, height: 630,
    });
  }
});
