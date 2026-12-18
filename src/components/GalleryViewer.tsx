"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Gallery, ImageItem } from "@/lib/portfolio";
import {
  closePhoto,
  fadeInOnLoad,
  openPhoto,
  showPhoto,
  useLoadedSlide,
  useMediaQuery,
  useOpenPhoto,
  useSlideKeys,
  useSwipe,
  wrapIndex,
} from "./hooks";
import BodyText from "./BodyText";

type BaseView = "wall" | "sequence";

// The grid version of a photo, shown instantly while the slideshow's larger
// version of the same photo downloads.
type Placeholder = { index: number; src: string };

const EXHIBITION_WALL_WIDTH = 320;
const EXHIBITION_WALL_HEIGHT = 170;
// The wall needs 640px plus 288px for the tablet sidebar, gap and margins.
const WALL_FITS_QUERY = "(min-width: 928px)";

// Every other Jaima grid photo spans half the row.
const JAIMA_EDITORIAL_PLACEMENTS: Partial<Record<number, string>> = {
  0: "md:col-span-10 md:col-start-2",
  13: "md:col-span-6 md:col-start-4",
};

// Mirrors .photo-stage in globals.css: the photo is as large as fits the
// column and the screen height left under the title and controls.
const slideshowSizes = (image: ImageItem) =>
  `(max-width: 767px) calc(100vw - 3rem), min(calc(100vw - 20rem), calc((100vh - 14rem) * ${(
    image.width / image.height
  ).toFixed(4)}))`;

// Keep a portrait lead and its focus outline within the available height.
// On phones the introduction follows the photograph, so it needs less room.
function portraitLead(image: ImageItem) {
  const ratio = (image.width / image.height).toFixed(5);
  const phone = `calc(max(16rem, 100svh - 17rem) * ${ratio})`;
  const desktop = `calc(max(16rem, 100svh - 21.5rem) * ${ratio})`;
  return {
    style: { "--phone-width": phone, "--desktop-width": desktop } as CSSProperties,
    sizes: [
      `(max-width: 767px) min(100vw - 3rem, ${phone})`,
      `(max-width: 1023px) min((100vw - 18rem) * 0.78, ${desktop})`,
      `min((100vw - 21rem) * 0.78, 50rem, ${desktop})`,
    ].join(", "),
  };
}

function photoLabel(image: ImageItem, index: number, count: number) {
  const description = image.series ?? image.alt;
  return `Photo ${index + 1} of ${count}: ${description.replace(/[.\s]+$/, "")}.`;
}

const photoButtonLabel = (image: ImageItem, index: number, count: number) =>
  `${photoLabel(image, index, count)} Open in slideshow.`;

// "wide" and "narrow" mark the selected view before hydration, when
// Jaima's default view is chosen by CSS breakpoint.
const viewModeButtonStates = {
  on: "text-accent underline",
  off: "text-muted hover:text-accent",
  wide: "text-muted min-[928px]:text-accent min-[928px]:underline",
  narrow: "text-accent underline min-[928px]:text-muted min-[928px]:no-underline",
};

const controlClass =
  "inline-flex items-center gap-1 text-muted transition-colors hover:text-accent pointer-coarse:min-h-11 pointer-coarse:min-w-11";

function ViewModeButton({
  active,
  children,
  onClick,
}: {
  active: boolean | "wide" | "narrow";
  children: ReactNode;
  onClick: () => void;
}) {
  const state = active === true ? "on" : active === false ? "off" : active;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center underline-offset-4 transition-colors pointer-coarse:min-h-11 ${viewModeButtonStates[state]}`}
      aria-pressed={active === true}
    >
      {children}
    </button>
  );
}

export default function GalleryViewer({ gallery }: { gallery: Gallery }) {
  const { images } = gallery;
  const isExhibitionGallery = gallery.layout === "exhibition-wall";
  const [chosenBaseView, setChosenBaseView] = useState<BaseView | null>(null);
  const [placeholder, setPlaceholder] = useState<Placeholder | null>(null);
  const wallFits = useMediaQuery(WALL_FITS_QUERY);
  const openIndex = useOpenPhoto(images.length);
  const isSlideshow = openIndex !== null;
  // CSS selects Jaima's initial layout until the viewport is known.
  const defaultBaseView = !isExhibitionGallery
    ? "sequence"
    : wallFits === null
      ? null
      : wallFits
        ? "wall"
        : "sequence";
  const baseView = chosenBaseView ?? defaultBaseView;
  const isUndecided = baseView === null;
  const lastOpenIndex = useRef(0);
  const wasSlideshow = useRef(false);

  const stepSlide = (delta: number) =>
    showPhoto(wrapIndex((openIndex ?? 0) + delta, images.length));

  useSlideKeys(stepSlide, isSlideshow, closePhoto);

  useEffect(() => {
    if (openIndex !== null) {
      lastOpenIndex.current = openIndex;
      wasSlideshow.current = true;
      return;
    }

    if (!wasSlideshow.current) {
      return;
    }

    // Back in the gallery: return to the photo that was last on screen.
    wasSlideshow.current = false;
    const position = lastOpenIndex.current + 1;
    const button = document.querySelector<HTMLElement>(
      `#photo-${position} button, #print-${position} button`,
    );
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "center" });
    // openPhoto switched this off for the trip into the slideshow and back.
    window.history.scrollRestoration = "auto";
  }, [openIndex]);

  const selectImage = (index: number, thumbnail: HTMLImageElement | null) => {
    setPlaceholder(
      thumbnail?.currentSrc ? { index, src: thumbnail.currentSrc } : null,
    );
    openPhoto(index);
  };

  const chooseBaseView = (view: BaseView) => {
    setChosenBaseView(view);
    if (isSlideshow) {
      closePhoto();
    }
  };

  const statement = gallery.introParagraphs?.length
    ? gallery.introParagraphs
    : null;

  return (
    <section className="scroll-mt-6" aria-labelledby="gallery-title">
      <div className="flex flex-col items-center gap-1 text-center lg:gap-2">
        <h1
          id="gallery-title"
          className="font-display text-[1.75rem] leading-tight tracking-[-0.01em] text-balance sm:text-[2rem]"
        >
          {gallery.title}
        </h1>
        <div
          className="flex items-center gap-2 text-[13px] tracking-[0.015em] text-muted"
          role="group"
          aria-label="Gallery view"
        >
          {isExhibitionGallery ? (
            <>
              <ViewModeButton
                active={
                  isSlideshow ? false : isUndecided ? "wide" : baseView === "wall"
                }
                onClick={() => chooseBaseView("wall")}
              >
                Wall
              </ViewModeButton>
              <span aria-hidden="true">/</span>
            </>
          ) : null}
          <ViewModeButton
            active={
              isSlideshow ? false : isUndecided ? "narrow" : baseView === "sequence"
            }
            onClick={() => chooseBaseView("sequence")}
          >
            {isExhibitionGallery ? "Grid" : "Sequence"}
          </ViewModeButton>
          <span aria-hidden="true">/</span>
          <ViewModeButton
            active={isSlideshow}
            onClick={() => {
              if (!isSlideshow) {
                setPlaceholder(null);
                openPhoto(lastOpenIndex.current);
              }
            }}
          >
            Slideshow
          </ViewModeButton>
        </div>
      </div>

      {isSlideshow ? (
        <Slideshow
          images={images}
          index={openIndex}
          placeholder={placeholder}
          onStep={stepSlide}
        />
      ) : null}
      {!isSlideshow && isExhibitionGallery && (isUndecided || baseView === "wall") ? (
        <div className={isUndecided ? "max-[928px]:hidden" : undefined}>
          <ExhibitionWall
            images={images}
            onSelect={selectImage}
            eager={!isUndecided}
          />
        </div>
      ) : null}
      {!isSlideshow && (isUndecided || baseView === "sequence") ? (
        <div className={isUndecided ? "min-[928px]:hidden" : undefined}>
          <PhotoSequence
            images={images}
            statement={isExhibitionGallery ? null : statement}
            onSelect={selectImage}
            layout={
              isExhibitionGallery
                ? "editorial"
                : gallery.layout === "masonry"
                  ? "masonry"
                  : "standard"
            }
            eager={!isUndecided}
          />
        </div>
      ) : null}

      {statement && isExhibitionGallery ? (
        <div className="mx-auto mt-6 w-full max-w-6xl py-5 md:py-7">
          <BodyText paragraphs={statement} />
        </div>
      ) : null}
      {statement && !isExhibitionGallery && isSlideshow ? (
        <div className="mx-auto mt-10 w-full max-w-5xl border-t border-line pt-5">
          <BodyText paragraphs={statement} />
        </div>
      ) : null}
    </section>
  );
}

type SequenceLayout = "standard" | "editorial" | "masonry";

const MASONRY_COLUMNS = 3;

const sequenceContainerClass: Record<SequenceLayout, string> = {
  standard:
    "grid max-w-5xl grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 md:gap-x-10 md:gap-y-16",
  editorial:
    "grid max-w-6xl grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-12 md:gap-x-10 md:gap-y-16",
  // One column below laptop width; three side by side from there up.
  masonry:
    "grid max-w-5xl gap-6 lg:grid-cols-3 lg:items-start lg:gap-8 lg:[--print-gap:2rem]",
};

// `standard` leads with one wide photo followed by two columns; `editorial`
// is Jaima's 12-column grid; `masonry` is used by Dogs and Paris Fashion Week.
// `eager` is false while a hidden copy is server-rendered, so its first photo
// doesn't download for nothing.
function PhotoSequence({
  images,
  statement,
  onSelect,
  layout,
  eager,
}: {
  images: readonly ImageItem[];
  statement: readonly string[] | null;
  onSelect: (index: number, thumbnail: HTMLImageElement | null) => void;
  layout: SequenceLayout;
  eager: boolean;
}) {
  const positions = layout === "masonry" ? masonryPositions(images) : null;
  const renderPhoto = (image: ImageItem, index: number) => {
    const isLead = index === 0;
    const placement =
      layout === "editorial"
        ? `self-start ${JAIMA_EDITORIAL_PLACEMENTS[index] ?? "md:col-span-6"}`
        : layout === "masonry"
          ? "lg:row-start-1 lg:col-start-(--column) lg:mt-(--offset)"
          : isLead
            ? "flex flex-col gap-6 self-start md:col-span-2 md:flex-col-reverse md:gap-8"
            : "self-start";
    // The width each photo is shown at on desktop, capped where its grid
    // stops growing, so large screens don't download more than they show.
    const desktopWidth =
      layout === "editorial"
        ? isLead
          ? "min(75vw, 60rem)"
          : "min(40vw, 35rem)"
        : layout === "masonry"
          ? "(max-width: 1023px) calc(100vw - 18rem), min(26vw, 21rem)"
          : isLead
            ? "min(65vw, 50rem)"
            : "min(40vw, 31rem)";
    const portrait =
      isLead && layout === "standard" && image.height > image.width
        ? portraitLead(image)
        : null;
    const isPriority = isLead && eager;

    return (
      <figure
        key={image.src}
        id={`photo-${index + 1}`}
        className={`w-full ${placement}`}
        style={positions?.[index]}
        role="listitem"
      >
        <button
          type="button"
          onClick={(event) =>
            onSelect(index, event.currentTarget.querySelector("img"))
          }
          className={`block cursor-zoom-in bg-wash ${
            isLead && layout === "standard" ? "mx-auto md:max-w-[78%]" : ""
          } ${
            portrait ? "w-(--phone-width) max-w-full md:w-(--desktop-width)" : "w-full"
          }`}
          style={portrait?.style}
          aria-label={photoButtonLabel(image, index, images.length)}
        >
          <Image
            ref={isPriority ? undefined : fadeInOnLoad}
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            sizes={portrait?.sizes ?? `(max-width: 767px) calc(100vw - 3rem), ${desktopWidth}`}
            className="photo-fade block h-auto w-full"
            loading={isPriority ? "eager" : "lazy"}
            fetchPriority={isPriority ? "high" : undefined}
            decoding="async"
          />
        </button>
        {/* The photo leads on phones. Desktop keeps the statement above it. */}
        {isLead && statement ? (
          <div className="md:border-t md:border-line md:pt-5">
            <BodyText paragraphs={statement} />
          </div>
        ) : null}
      </figure>
    );
  };

  return (
    <div
      className={`mx-auto mt-5 md:mt-8 ${sequenceContainerClass[layout]}`}
      role="list"
      aria-label="Photographs"
    >
      {images.map(renderPhoto)}
    </div>
  );
}

// Column heights are measured in column widths. MASONRY_GAP is the gap
// between photos (2rem) as a share of a column on a laptop (about 20rem).
const MASONRY_GAP = 0.1;
// Columns ending within this much of each other look even (about 75px).
const MASONRY_EVEN = 0.25;
// A photo may go to any column whose top is at most this far below the
// shortest one, so the sequence still reads roughly row by row.
const MASONRY_SLACK = 0.6;

function spread(heights: readonly number[]) {
  return Math.max(...heights) - Math.min(...heights);
}

// Photos 1, 2, 3 start the three columns and 4, 5, 6 go under them, and so
// on. If that leaves one column hanging well below the others, the photos
// are instead dealt so the columns end as evenly as possible, each one still
// going into one of the shortest columns at its turn.
function masonryPositions(images: readonly ImageItem[]): CSSProperties[] {
  const count = MASONRY_COLUMNS;
  const heightOf = (image: ImageItem) => image.height / image.width + MASONRY_GAP;
  const roundRobin = images.map((_, index) => index % count);
  const roundRobinHeights = Array<number>(count).fill(0);
  images.forEach((image, index) => {
    roundRobinHeights[roundRobin[index]] += heightOf(image);
  });

  const assignment =
    spread(roundRobinHeights) <= MASONRY_EVEN
      ? roundRobin
      : evenAssignment(images.map(heightOf), count);

  // Keep the DOM in reading order. Desktop prints share one grid row.
  // Vertical margins in percent resolve against the width of their column.
  const columns = Array.from({ length: count }, () => ({ height: 0, gaps: 0 }));
  return images.map((image, index) => {
    const column = columns[assignment[index]];
    const style = {
      "--column": assignment[index] + 1,
      "--offset": `calc(${column.height * 100}% + ${column.gaps} * var(--print-gap))`,
    } as CSSProperties;
    column.height += image.height / image.width;
    column.gaps += 1;
    return style;
  });
}

// Finds, photo by photo, the choice of column that leaves the most even
// bottom edge. Results are remembered by column shape, which keeps it fast.
function evenAssignment(heights: readonly number[], count: number) {
  const memo = new Map<string, { spread: number; column: number }>();

  const best = (index: number, columns: number[]): number => {
    if (index === heights.length) {
      return spread(columns);
    }
    const lowest = Math.min(...columns);
    const key = `${index}:${columns.map((h) => (h - lowest).toFixed(2))}`;
    const known = memo.get(key);
    if (known) {
      return known.spread;
    }

    let result = { spread: Infinity, column: 0 };
    columns.forEach((height, column) => {
      if (height > lowest + MASONRY_SLACK) {
        return;
      }
      columns[column] += heights[index];
      const outcome = best(index + 1, columns);
      columns[column] -= heights[index];
      // Prefer the shorter, then the leftmost, column when results tie.
      const current = result.spread === Infinity ? Infinity : columns[result.column];
      if (
        outcome < result.spread - 1e-6 ||
        (Math.abs(outcome - result.spread) <= 1e-6 && height < current - 1e-6)
      ) {
        result = { spread: outcome, column };
      }
    });
    memo.set(key, result);
    return result.spread;
  };

  const columns = Array<number>(count).fill(0);
  best(0, columns);
  // Replay the remembered choices from the first photo to the last.
  return heights.map((height, index) => {
    const lowest = Math.min(...columns);
    const key = `${index}:${columns.map((h) => (h - lowest).toFixed(2))}`;
    const column = memo.get(key)?.column ?? columns.indexOf(lowest);
    columns[column] += height;
    return column;
  });
}

function Slideshow({
  images,
  index,
  placeholder,
  onStep,
}: {
  images: readonly ImageItem[];
  index: number;
  placeholder: Placeholder | null;
  onStep: (delta: number) => void;
}) {
  // `index` is the photo asked for; `shown` trails it until that photo has
  // downloaded, so the frame never goes blank between photos.
  const { shown, isWaiting } = useLoadedSlide(images, index, slideshowSizes);
  const image = images[shown];
  const swipeHandlers = useSwipe(onStep);
  const nextButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // The grid may have been scrolled a long way down; start at the title.
    nextButton.current?.closest("section")?.scrollIntoView({ block: "start" });

    // Opening the slideshow removes the photo button that had focus, so carry
    // on from "Next". A direct link to a photo leaves focus at the page top.
    if (window.history.state?.openedFromGallery === true) {
      nextButton.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <div className="mt-2 lg:mt-3">
      {/* Above the photo and a fixed width, so the controls never move. */}
      <div className="mx-auto flex max-w-[19rem] items-center justify-between text-[13px] tracking-[0.015em] text-muted">
        <button
          type="button"
          onClick={() => onStep(-1)}
          className={controlClass}
          aria-label="Previous photo"
          aria-keyshortcuts="ArrowLeft"
        >
          <span aria-hidden="true">←</span> Previous
        </button>
        <span className="text-xs tabular-nums" aria-live="polite" aria-atomic="true">
          <span aria-hidden="true">{shown + 1} / {images.length}</span>
          <span className="sr-only">{photoLabel(image, shown, images.length)}</span>
        </span>
        <button
          ref={nextButton}
          type="button"
          onClick={() => onStep(1)}
          className={`${controlClass} justify-end`}
          aria-label="Next photo"
          aria-keyshortcuts="ArrowRight"
        >
          Next <span aria-hidden="true">→</span>
        </button>
      </div>

      <figure className="mt-4" {...swipeHandlers}>
        <div
          className="photo-stage"
          data-waiting={isWaiting || undefined}
          style={
            { "--photo-ratio": `${image.width} / ${image.height}` } as CSSProperties
          }
        >
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes={slideshowSizes(image)}
            className="slide-photo object-contain"
            style={
              placeholder?.index === shown
                ? {
                    backgroundImage: `url("${placeholder.src}")`,
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                    backgroundSize: "contain",
                  }
                : undefined
            }
            loading="eager"
            // The photo was decoded while it preloaded, so it can be painted
            // in the same frame it is swapped in.
            decoding="sync"
          />
        </div>
        {image.caption ? (
          // Suppress only captions already read verbatim as the image alt.
          <figcaption
            className="mx-auto mt-3 max-w-[36rem] text-center text-[13px] leading-5 text-pretty text-muted"
            aria-hidden={image.caption === image.alt}
          >
            {image.caption}
          </figcaption>
        ) : null}
      </figure>
    </div>
  );
}

function ExhibitionWall({
  images,
  onSelect,
  eager,
}: {
  images: readonly ImageItem[];
  onSelect: (index: number, thumbnail: HTMLImageElement | null) => void;
  eager: boolean;
}) {
  return (
    <div className="exhibition-wall-scroll mx-auto mt-6 max-w-[82rem] overflow-x-auto pb-4">
      <div
        className="exhibition-wall"
        style={{
          aspectRatio: `${EXHIBITION_WALL_WIDTH} / ${EXHIBITION_WALL_HEIGHT}`,
        }}
        role="list"
        aria-label="Jaima exhibition wall"
      >
        {images.map((image, index) => {
          if (!image.wallPlacement) {
            return null;
          }

          const { x, y, width, height } = image.wallPlacement;
          const share = width / EXHIBITION_WALL_WIDTH;
          const style = {
            "--x": `${(x / EXHIBITION_WALL_WIDTH) * 100}%`,
            "--y": `${(y / EXHIBITION_WALL_HEIGHT) * 100}%`,
            "--w": `${share * 100}%`,
            "--h": `${(height / EXHIBITION_WALL_HEIGHT) * 100}%`,
          } as CSSProperties;
          const isPriority = eager && index < 4;

          return (
            <figure
              key={image.src}
              id={`print-${index + 1}`}
              className="exhibition-wall-print"
              style={style}
              role="listitem"
            >
              <button
                type="button"
                onClick={(event) =>
                  onSelect(index, event.currentTarget.querySelector("img"))
                }
                className="block h-full w-full"
                aria-label={photoButtonLabel(image, index, images.length)}
              >
                <Image
                  ref={isPriority ? undefined : fadeInOnLoad}
                  src={image.src}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  // This print's share of the wall: 780px wide on phones,
                  // otherwise the column, between 640px and 82rem.
                  sizes={`(max-width: 767px) ${Math.ceil(780 * share)}px, clamp(${Math.ceil(
                    640 * share,
                  )}px, calc((100vw - 20rem) * ${share.toFixed(4)}), ${Math.ceil(1312 * share)}px)`}
                  className="photo-fade h-full w-full object-cover"
                  loading={isPriority ? "eager" : "lazy"}
                  decoding="async"
                />
              </button>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
