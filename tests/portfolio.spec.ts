import { expect, test as base, type Page } from "@playwright/test";
import {
  galleries, galleryKeys, getGalleryHref, homeSlideshowImages, type Gallery,
} from "../src/lib/portfolio";

const test = base.extend({
  page: async ({ page }, runTest) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await runTest(page);
    expect(errors).toEqual([]);
  },
});

const viewports = [
  { width: 320, height: 568 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

async function checkPage(page: Page, path: string, title: string) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(path === "/" ? "Ivan Badanjak | Photography" : `${title} | Ivan Badanjak`);
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.locator('link[rel="canonical"]')).toHaveJSProperty("href", "https://ivanbjak.com" + path);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S/);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute("content", /\S/);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

async function checkGallery(page: Page, gallery: Gallery, width: number) {
  await checkPage(page, getGalleryHref(gallery.key), gallery.title);
  const jaima = gallery.key === "jaima";
  const wall = jaima && width >= 928;
  const mode = jaima ? (wall ? "Wall" : "Grid") : "Sequence";
  await expect(page.getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-pressed", "true");
  const frames = page.locator("main figure[id] button");
  await expect(frames).toHaveCount(gallery.images.length);
  const rendered = await frames.evaluateAll((buttons) => buttons.map((button) => {
    const img = button.querySelector("img")!;
    const url = new URL(img.src);
    return {
      path: url.searchParams.get("url") ?? url.pathname,
      alt: img.alt,
      label: button.getAttribute("aria-label"),
      fit: getComputedStyle(img).objectFit,
      width: img.offsetWidth,
      height: img.offsetHeight,
    };
  }));
  for (const [index, photo] of gallery.images.entries()) {
    const actual = rendered[index];
    expect(actual.path).toBe(photo.src);
    expect(actual.alt).toBe(photo.alt);
    expect(actual.alt.trim()).not.toBe("");
    if (photo.series) expect(actual.alt).toBe(`${photo.series} photo ${index + 1}`);
    const description = (photo.series ?? photo.alt).replace(/[.\s]+$/, "");
    expect(actual.label).toBe(`Photo ${index + 1} of ${rendered.length}: ${description}. Open in slideshow.`);
    if (wall) {
      expect(actual.fit).toBe("cover");
    } else {
      expect(actual.fit).not.toBe("cover");
      expect(actual.width).toBeGreaterThan(0);
      expect(Math.abs(actual.height - actual.width * photo.height / photo.width)).toBeLessThan(2);
    }
  }
  const lead = frames.first().locator("img");
  await expect(lead).toHaveJSProperty("complete", true);
  await expect(lead).not.toHaveJSProperty("naturalWidth", 0);
  if (!jaima) {
    await expect(lead).toHaveAttribute("loading", "eager");
    await expect(frames.last().locator("img")).toHaveAttribute("loading", "lazy");
  }
  if (!jaima && gallery.introParagraphs) {
    const intro = page.getByRole("main").getByText(gallery.introParagraphs[0], { exact: true });
    const picture = (await lead.boundingBox())!;
    const text = (await intro.boundingBox())!;
    if (width < 768) {
      expect(text.y).toBeGreaterThanOrEqual(picture.y + picture.height);
    } else {
      expect(picture.y).toBeGreaterThanOrEqual(text.y + text.height);
    }
    if (gallery.key === "qatar-prix") {
      expect(picture.y + picture.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    }
  }
}

for (const viewport of viewports) {
  test(`layout, photo order and labels at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await checkPage(page, "/", "Ivan Badanjak Photography");
    await expect(page.getByRole("button", { name: "Next homepage image" })).toBeInViewport({ ratio: 1 });
    await checkPage(page, "/about", "About");
    const copy = page.locator("main p").first();
    await expect(copy).toHaveCSS("text-align", viewport.width < 768 ? "left" : "justify");
    if (viewport.width === 1440) expect((await copy.boundingBox())!.width).toBeGreaterThan(900);
    for (const key of galleryKeys) {
      await test.step(key, () => checkGallery(page, galleries[key], viewport.width));
    }
  });
}

async function checkSlide(page: Page, gallery: Gallery, position: number) {
  const photo = gallery.images[position - 1];
  await expect(page).toHaveURL(getGalleryHref(gallery.key) + "?photo=" + position);
  const image = page.getByRole("main").getByRole("img");
  await expect(image).toHaveAttribute("src", new RegExp(encodeURIComponent(photo.src)));
  await expect(image).toHaveAttribute("alt", photo.alt);
  await expect(image).toHaveCSS("object-fit", "contain");
  await expect(image).not.toHaveJSProperty("naturalWidth", 0);
  const status = page.locator("main [aria-live=polite]");
  await expect(status).toContainText(`Photo ${position} of ${gallery.images.length}`);
  if (photo.caption) await expect(page.locator("main figcaption")).toHaveText(photo.caption);
}

for (const key of galleryKeys) {
  test(`${key}: keyboard order, slideshow and focus return`, async ({ page }) => {
    const gallery = galleries[key];
    const path = getGalleryHref(key);
    await page.goto(path);
    const frames = page.getByRole("main").getByRole("button", { name: /^Photo \d+ of / });
    await expect(frames).toHaveCount(gallery.images.length);
    await frames.first().focus();
    await page.keyboard.press("Tab");
    await expect(frames.nth(1)).toBeFocused();
    await page.keyboard.press("Enter");
    await checkSlide(page, gallery, 2);
    await page.keyboard.press("ArrowRight");
    await checkSlide(page, gallery, 3);
    await page.keyboard.press("ArrowLeft");
    await checkSlide(page, gallery, 2);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(path);
    await expect(frames.nth(1)).toBeFocused();
  });
}

test.describe("phone interactions", () => {
  test.use({ viewport: viewports[1], hasTouch: true });

  test("masonry photos follow the visual sequence in both tab directions", async ({ page }) => {
    for (const gallery of Object.values(galleries).filter((item) => item.layout === "masonry")) {
      await page.goto(getGalleryHref(gallery.key));
      const buttons = page.locator("main figure button");
      await buttons.first().focus();
      for (let i = 1; i < gallery.images.length; i++) {
        await page.keyboard.press("Tab");
        await expect(buttons.nth(i)).toBeFocused();
      }
      await page.keyboard.press("Shift+Tab");
      await expect(buttons.nth(gallery.images.length - 2)).toBeFocused();
    }
  });

  test("tapping through the menu, slideshow and sequence preserves the selected frame", async ({ page }) => {
    const gallery = galleries["ssd-neon"];
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).tap();
    const nav = page.getByRole("navigation", { name: "Portfolio" });
    await nav.getByRole("link", { name: gallery.navLabel }).tap();
    await expect(nav).toBeHidden();
    await page.locator("#photo-4 button").tap();
    await checkSlide(page, gallery, 4);
    await page.getByRole("button", { name: "Next photo" }).tap();
    await checkSlide(page, gallery, 5);
    await page.getByRole("button", { name: "Sequence" }).tap();
    await expect(page.locator("#photo-5 button")).toBeFocused();
    await page.getByRole("button", { name: "Slideshow", exact: true }).tap();
    await checkSlide(page, gallery, 5);
  });
});

test("a shared photo survives reload, Back, Forward and gallery reselection", async ({ page }) => {
  const gallery = galleries.protests;
  const path = getGalleryHref(gallery.key);
  await page.goto(path);
  const photo = page.locator("#photo-8 button");
  await photo.click();
  await checkSlide(page, gallery, 8);
  await page.goBack();
  await expect(photo).toBeFocused();
  await page.goForward();
  await checkSlide(page, gallery, 8);
  await page.reload();
  await checkSlide(page, gallery, 8);
  await page.getByRole("navigation", { name: "Portfolio" }).getByRole("link", {
    name: gallery.navLabel,
  }).click();
  await expect(page).toHaveURL(path);
  await expect(photo).toBeVisible();
  await expect(page.getByRole("button", { name: "Sequence", pressed: true })).toBeVisible();
});

test("Escape dismisses the phone menu before the slideshow", async ({ page }) => {
  await page.setViewportSize(viewports[1]);
  const gallery = galleries.dogs;
  await page.goto(getGalleryHref(gallery.key));
  const first = page.locator("#photo-1 button");
  await first.click();
  await checkSlide(page, gallery, 1);
  const menu = page.getByRole("button", { name: "Open menu" });
  await menu.click();
  const nav = page.getByRole("navigation", { name: "Portfolio" });
  await expect(nav).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
  await checkSlide(page, gallery, 1);
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();
});

test("Jaima changes layout only when the wall fits and preserves all print positions", async ({ page }) => {
  const gallery = galleries.jaima;
  await page.setViewportSize({ width: 927, height: 900 });
  await page.goto(getGalleryHref(gallery.key));
  await expect(page.getByRole("button", { name: "Grid", pressed: true })).toBeVisible();
  await page.setViewportSize({ width: 928, height: 900 });
  const wall = page.getByRole("list", { name: "Jaima exhibition wall" });
  await expect(wall).toBeVisible();
  await expect(wall).toBeInViewport({ ratio: 1 });
  const positions = await wall.evaluate((element) => {
    const area = element.getBoundingClientRect();
    return Array.from(element.querySelectorAll("figure"), (print) => {
      const box = print.getBoundingClientRect();
      return {
        x: Math.round((box.x - area.x) * 320 / area.width),
        y: Math.round((box.y - area.y) * 170 / area.height),
        width: Math.round(box.width * 320 / area.width),
        height: Math.round(box.height * 170 / area.height),
      };
    });
  });
  expect(positions).toEqual(gallery.images.map((image) => image.wallPlacement));
  await page.setViewportSize(viewports[2]);
  await expect(wall).toBeHidden();
  await page.getByRole("button", { name: "Wall", exact: true }).click();
  const last = wall.getByRole("button").last();
  await last.click();
  await checkSlide(page, gallery, gallery.images.length);
  await page.keyboard.press("Escape");
  await expect(last).toBeFocused();
});

test("reduced motion stops homepage autoplay but permits manual navigation", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  const image = page.getByRole("main").getByRole("img");
  const status = page.locator("main [aria-live]");
  await expect(image).toHaveAttribute("alt", homeSlideshowImages[0].alt);
  await page.clock.fastForward(10_000);
  await expect(image).toHaveAttribute("alt", homeSlideshowImages[0].alt);
  await expect(status).toBeEmpty();
  await page.getByRole("button", { name: "Next homepage image" }).click();
  await expect(status).toContainText(`Homepage photo 2 of ${homeSlideshowImages.length}`);
  await expect(image).toHaveCSS("animation-name", "none");
  await expect(image).toHaveCSS("object-fit", "contain");
  await expect(image).toHaveAttribute("alt", homeSlideshowImages[1].alt);
  await page.keyboard.press("ArrowLeft");
  await expect(image).toHaveAttribute("alt", homeSlideshowImages[0].alt);
  await page.keyboard.press("ArrowLeft");
  const last = homeSlideshowImages.at(-1)!;
  await expect(image).toHaveAttribute("alt", last.alt);
  await expect(page.locator("main figcaption a")).toHaveAttribute("href", last.href);
});

test("homepage pauses for hover or keyboard focus and autoplay stays silent", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const image = page.getByRole("main").getByRole("img");
  const next = page.getByRole("button", { name: "Next homepage image" });
  await next.hover();
  await page.clock.fastForward(10_000);
  await expect(image).toHaveAttribute("alt", homeSlideshowImages[0].alt);
  await next.focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(10_000);
  await expect(image).toHaveAttribute("alt", homeSlideshowImages[0].alt);
  await page.getByRole("link", { name: "Ivan Badanjak", exact: true }).focus();
  await page.clock.fastForward(10_000);
  await expect(image).toHaveAttribute("alt", homeSlideshowImages[1].alt);
  await expect(page.locator("main [aria-live]")).toBeEmpty();
});
