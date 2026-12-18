"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { HomeSlide } from "@/lib/portfolio";
import {
  useLoadedSlide,
  useMediaQuery,
  usePageVisible,
  useSlideKeys,
  useSwipe,
  wrapIndex,
} from "./hooks";

const AUTOPLAY_INTERVAL_MS = 4200;

// Match the contained photo within the phone, narrow tablet and desktop stages.
const homeSizes = (slide: HomeSlide) => {
  const ratio = (slide.width / slide.height).toFixed(4);
  return [
    `(max-width: 767px) min(100vw - 3rem, min(100vw - 3rem, 56svh) * ${ratio})`,
    `(max-width: 1023px) min(100vw - 18rem, min(100vw - 18rem, 74svh) * ${ratio})`,
    `min(100vw - 20rem, 74svh * ${ratio})`,
  ].join(", ");
};

const controlClass =
  "whitespace-nowrap text-muted transition-colors hover:text-accent max-md:min-h-11 max-md:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11";

type HomeSlideshowProps = {
  slides: readonly HomeSlide[];
};

export default function HomeSlideshow({ slides }: HomeSlideshowProps) {
  const [{ index: requested, manual }, setRequest] = useState({
    index: 0,
    manual: false,
  });
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const isPaused = hovered || focusWithin;
  const allowsMotion =
    useMediaQuery("(prefers-reduced-motion: no-preference)") === true;
  const isPageVisible = usePageVisible();
  // `shown` trails `requested` until that photo has downloaded, so slides
  // cross-fade between two finished photos and never through a blank frame.
  const { shown, previous, clearPrevious } = useLoadedSlide(
    slides,
    requested,
    homeSizes,
  );

  const stepSlide = useCallback(
    (delta: number) =>
      setRequest(({ index }) => ({
        index: wrapIndex(index + delta, slides.length),
        manual: true,
      })),
    [slides.length],
  );

  const swipeHandlers = useSwipe(stepSlide);

  useSlideKeys(stepSlide, slides.length > 1);

  // The clock starts once a photo is actually on screen, so a slow connection
  // never makes autoplay skip ahead; it also rests while the tab is hidden.
  useEffect(() => {
    if (
      isPaused ||
      !allowsMotion ||
      !isPageVisible ||
      slides.length <= 1 ||
      requested !== shown
    ) {
      return;
    }

    const timeoutId = window.setTimeout(
      () => setRequest({ index: wrapIndex(shown + 1, slides.length), manual: false }),
      AUTOPLAY_INTERVAL_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [allowsMotion, isPageVisible, isPaused, requested, shown, slides.length]);

  if (slides.length === 0) {
    return null;
  }

  const currentSlide = slides[shown];
  const previousSlide =
    allowsMotion && previous !== null ? slides[previous] : null;

  return (
    <section
      className="flex h-full flex-col justify-center"
      aria-labelledby="home-title"
    >
      <h1 id="home-title" className="sr-only">
        Ivan Badanjak Photography
      </h1>
      {/* Announce requested photos once displayed, never the autoplay cycle. */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {manual && requested === shown
          ? `Homepage photo ${shown + 1} of ${slides.length}: ${currentSlide.series ?? currentSlide.alt}`
          : null}
      </span>
      <figure
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocusWithin(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setFocusWithin(false);
          }
        }}
      >
        <div className="photo-stage photo-stage-home" {...swipeHandlers}>
          {/* Keyed by photo, so the outgoing one keeps its element while it
              fades and the incoming one starts its own fade. */}
          <Image
            key={currentSlide.src}
            src={currentSlide.src}
            alt={currentSlide.alt}
            fill
            sizes={homeSizes(currentSlide)}
            className={`home-slide-layer object-contain ${
              previousSlide ? "home-slide-enter" : ""
            }`}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          {previousSlide ? (
            <Image
              key={previousSlide.src}
              src={previousSlide.src}
              alt=""
              fill
              sizes={homeSizes(previousSlide)}
              aria-hidden="true"
              className="home-slide-layer home-slide-exit object-contain"
              loading="eager"
              decoding="async"
              onAnimationEnd={clearPrevious}
            />
          ) : null}
        </div>

        {/* A fixed width, so the controls stay put whatever the photo's shape. */}
        <figcaption className="mx-auto mt-1 flex w-full max-w-[36rem] items-center justify-between gap-3 text-sm md:mt-4 md:gap-4">
          <Link
            href={currentSlide.href}
            className="inline-flex items-center text-balance text-muted transition-colors hover:text-accent max-md:min-h-11 pointer-coarse:min-h-11"
          >
            {currentSlide.albumLabel}
          </Link>
          <div className="flex shrink-0 items-center gap-1 text-muted md:gap-2">
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              className={controlClass}
              aria-label="Previous homepage image"
              aria-keyshortcuts="ArrowLeft"
            >
              <span className="hidden md:inline" aria-hidden="true">← </span>Previous
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => stepSlide(1)}
              className={controlClass}
              aria-label="Next homepage image"
              aria-keyshortcuts="ArrowRight"
            >
              Next<span className="hidden md:inline" aria-hidden="true"> →</span>
            </button>
          </div>
        </figcaption>
      </figure>
    </section>
  );
}
