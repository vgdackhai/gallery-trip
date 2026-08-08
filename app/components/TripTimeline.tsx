"use client";

import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  ClockCounterClockwise,
  Compass,
  Gear,
  Image as ImageIcon,
  Images,
  SquaresFour,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toDirectImageUrl } from "../data/driveUrl";
import type { Photo, Trip } from "../data/types";
import { fetchPhotos, fetchTrips } from "../lib/api";
import PhotoTile from "./PhotoTile";

interface LightboxState {
  title: string;
  photos: Photo[];
  index: number;
}

interface TripTimelineProps {
  /** How many photo thumbnails to preview per trip card (2–6). */
  photosPerPreview?: number;
}

const MUTED = "text-[color-mix(in_srgb,var(--color-text)_50%,transparent)]";
const TAG_BASE =
  "inline-flex items-center text-[11px] tracking-[0.02em] px-[10px] py-[3px] rounded-[6px]";
const RATIOS = [1, 1.3, 0.75, 1.15];

// ── animation variants ──────────────────────────────────────────────────────
const SPRING = { type: "spring", stiffness: 300, damping: 26 } as const;

const tabPanel: Variants = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0, transition: SPRING },
  exit: { opacity: 0, x: -16, transition: { duration: 0.15 } },
};

const listContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
const rowItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: SPRING },
};
const dotPop: Variants = {
  hidden: { scale: 0 },
  show: { scale: 1, transition: { type: "spring", stiffness: 500, damping: 16 } },
};
const galleryItem: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  show: { opacity: 1, scale: 1, transition: SPRING },
};
const tileHover = { scale: 1.06 };
const tileTap = { scale: 0.97 };

// Direction-aware slide for the lightbox photo (+1 next, -1 prev).
const slide: Variants = {
  enter: (d: number) => ({ x: d > 0 ? 90 : -90, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: d > 0 ? -90 : 90, opacity: 0 }),
};

/** Placeholder rows that mirror the trip-row layout while data loads. */
function TimelineSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex animate-pulse flex-col" aria-hidden="true">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-3 sm:gap-6">
          {/* marker */}
          <div className="flex w-[16px] shrink-0 flex-col items-center sm:w-[24px]">
            <div className="mt-[6px] h-[11px] w-[11px] shrink-0 rounded-full bg-neutral-700" />
            <div className="mt-2 w-px flex-1 bg-neutral-800" />
          </div>
          {/* card */}
          <div className="mb-8 flex-1 rounded-md bg-surface p-4 shadow-sm sm:p-6">
            <div className="mb-2 flex items-center gap-2">
              <div className="h-[18px] w-[52px] rounded-[6px] bg-neutral-800" />
              <div className="h-[18px] w-[76px] rounded-[6px] bg-neutral-800" />
            </div>
            <div className="h-[22px] w-1/2 rounded bg-neutral-800" />
            <div className="mt-2 h-[12px] w-2/5 rounded bg-neutral-800" />
            <div className="mt-3 h-[12px] w-[90%] rounded bg-neutral-800" />
            <div className="mt-2 h-[12px] w-3/4 rounded bg-neutral-800" />
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-square rounded-sm bg-neutral-800" />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function TripTimeline({
  photosPerPreview = 4,
}: TripTimelineProps) {
  const [allTrips, setAllTrips] = useState<Trip[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [yearFilter, setYearFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<"timeline" | "gallery">("timeline");
  const [galleryTag, setGalleryTag] = useState<string>("all");
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [dir, setDir] = useState(0);

  // Trips and photos live in Postgres (shared with the Gallery Manager page).
  useEffect(() => {
    let active = true;
    Promise.all([fetchTrips(), fetchPhotos()])
      .then(([t, p]) => {
        if (!active) return;
        setAllTrips(t);
        setPhotos(p);
      })
      .catch((err) => console.error("Failed to load timeline data", err))
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Stable handlers so memoized derived lists (and the keyboard effect) don't
  // churn on unrelated re-renders.
  const openLightbox = useCallback(
    (title: string, list: Photo[], index: number) => {
      setDir(0);
      setLightbox({ title, photos: list, index });
    },
    [],
  );
  const goPrev = useCallback(() => {
    setDir(-1);
    setLightbox((s) =>
      s ? { ...s, index: (s.index - 1 + s.photos.length) % s.photos.length } : s,
    );
  }, []);
  const goNext = useCallback(() => {
    setDir(1);
    setLightbox((s) =>
      s ? { ...s, index: (s.index + 1) % s.photos.length } : s,
    );
  }, []);

  // Keyboard controls + scroll lock — re-subscribe only when the lightbox
  // opens/closes, not on every photo navigation.
  const lightboxOpen = lightbox !== null;
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxOpen, goPrev, goNext]);

  const years = useMemo(
    () => [...new Set(allTrips.map((t) => t.year))].sort((a, b) => b - a),
    [allTrips],
  );
  const locations = useMemo(
    () => [...new Set(allTrips.map((t) => t.location))].sort(),
    [allTrips],
  );

  const filtered = useMemo(
    () =>
      allTrips
        .filter(
          (t) => yearFilter === "all" || String(t.year) === String(yearFilter),
        )
        .filter((t) => locationFilter === "all" || t.location === locationFilter)
        .sort((a, b) => b.year - a.year || (b.order || 0) - (a.order || 0)),
    [allTrips, yearFilter, locationFilter],
  );

  // Group photos by trip once (O(n)) instead of filtering the whole array per trip.
  const photosByTrip = useMemo(() => {
    const m = new Map<string, Photo[]>();
    for (const p of photos) {
      if (!p.tripId) continue;
      const arr = m.get(p.tripId);
      if (arr) arr.push(p);
      else m.set(p.tripId, [p]);
    }
    return m;
  }, [photos]);

  const trips = useMemo(
    () =>
      filtered.map((trip, i) => {
        const tripPhotos = photosByTrip.get(trip.id) ?? [];
        const showCount = Math.min(photosPerPreview, tripPhotos.length);
        const previewPhotos = tripPhotos.slice(0, showCount).map((p, idx) => {
          const isLast = idx === showCount - 1;
          const isMore = isLast && tripPhotos.length > showCount;
          return {
            ...p,
            isMore,
            moreCount: tripPhotos.length - showCount,
            onOpen: () => openLightbox(trip.title, tripPhotos, idx),
          };
        });
        return {
          ...trip,
          photoCount: tripPhotos.length,
          previewPhotos,
          lineGradient:
            i === filtered.length - 1
              ? "linear-gradient(to bottom, var(--color-neutral-600), transparent)"
              : "var(--color-neutral-600)",
        };
      }),
    [filtered, photosByTrip, photosPerPreview, openLightbox],
  );

  const totalPhotoCount = photos.length;
  const tripCount = allTrips.length;
  const hasActiveFilter = yearFilter !== "all" || locationFilter !== "all";
  const noResults = loaded && filtered.length === 0;
  const resetFilters = () => {
    setYearFilter("all");
    setLocationFilter("all");
  };

  const allTags = useMemo(
    () => [...new Set(photos.flatMap((p) => p.tags || []))].sort(),
    [photos],
  );
  const galleryChips = useMemo(
    () =>
      ["all", ...allTags].map((tag) => ({
        key: tag,
        label: tag === "all" ? "All" : tag,
        active: galleryTag === tag,
        onClick: () => setGalleryTag(tag),
      })),
    [allTags, galleryTag],
  );

  const filteredGalleryPhotos = useMemo(
    () =>
      photos.filter(
        (p) => galleryTag === "all" || (p.tags || []).includes(galleryTag),
      ),
    [photos, galleryTag],
  );
  const galleryItems = useMemo(
    () =>
      filteredGalleryPhotos.map((p, idx) => ({
        ...p,
        ratio: RATIOS[idx % RATIOS.length],
        onOpen: () =>
          openLightbox(
            p.tags && p.tags[0] ? p.tags[0] : "Photo",
            filteredGalleryPhotos,
            idx,
          ),
      })),
    [filteredGalleryPhotos, openLightbox],
  );
  const galleryEmpty = photos.length > 0 && filteredGalleryPhotos.length === 0;

  const lbPhoto = lightbox ? lightbox.photos[lightbox.index] : null;

  const tabClass = (active: boolean) =>
    `inline-flex items-center justify-center gap-[6px] cursor-pointer font-heading font-medium text-[14px] leading-[1.2] rounded-md ${
      active ? "py-2 px-[10px] border border-divider" : "py-2 px-1 text-accent"
    }`;

  const iconBtn =
    "inline-flex items-center justify-center w-[36px] h-[36px] p-0 rounded-md text-accent cursor-pointer hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]";

  // Floating prev/next controls overlaid on the full-screen viewer.
  const viewerNav =
    "inline-flex items-center justify-center rounded-md text-accent cursor-pointer w-[36px] h-[36px] sm:w-[44px] sm:h-[44px] text-[20px] bg-[rgba(22,24,38,0.55)] hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]";

  return (
    <div className="min-h-screen bg-bg text-text font-body">
      {/* — top nav — */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap sm:py-0 lg:px-8">
        <div className="flex items-center gap-3 font-heading text-[18px] font-medium">
          <Compass size={20} className="text-accent-300" />
          <span>My Journeys</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-neutral-300 sm:text-[13px]">
            <Images />
            <span>
              {totalPhotoCount} photos · {tripCount} trips
            </span>
          </div>
          <Link
            href="/manage"
            className="inline-flex h-[32px] items-center gap-[6px] rounded-md px-1 font-heading text-[14px] font-medium text-accent no-underline hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)] hover:no-underline"
          >
            <Gear /> Manage
          </Link>
        </div>
      </div>

      <div className="w-full px-4 py-6 lg:p-8">
        {/* — tab switch — */}
        <div className="mb-6 flex gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            className={tabClass(activeTab === "timeline")}
            onClick={() => setActiveTab("timeline")}
          >
            <ClockCounterClockwise /> Timeline
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            className={tabClass(activeTab === "gallery")}
            onClick={() => setActiveTab("gallery")}
          >
            <SquaresFour /> Gallery
          </motion.button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {/* ============================ TIMELINE ========================= */}
          {activeTab === "timeline" && (
            <motion.div
              key="timeline"
              variants={tabPanel}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h1 className="m-0 font-heading text-[22px] font-medium sm:text-[28px]">
                  Trip timeline
                </h1>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label="Year"
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="min-h-[36px] w-full rounded-md border border-divider bg-surface px-[10px] py-[6px] text-[14px] text-text sm:w-[130px] sm:flex-none"
                  >
                    <option value="all">Year: All</option>
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Location"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    className="min-h-[36px] w-full rounded-md border border-divider bg-surface px-[10px] py-[6px] text-[14px] text-text sm:w-[170px] sm:flex-none"
                  >
                    <option value="all">Location: All</option>
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  <AnimatePresence>
                    {hasActiveFilter && (
                      <motion.button
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={resetFilters}
                        className="inline-flex h-[36px] cursor-pointer items-center justify-center gap-[6px] rounded-md px-1 font-heading text-[14px] font-medium text-accent hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]"
                      >
                        <X /> Clear
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <p className="m-0 mb-6 max-w-[520px] text-[15px] text-neutral-300">
                Every trip, every moment, in order.
              </p>

              {!loaded && <TimelineSkeleton />}

              {noResults && (
                <div className="rounded-md bg-surface p-8 text-center text-neutral-300">
                  No trips match these filters.
                </div>
              )}

              {loaded && (
                <motion.div
                  key={`${yearFilter}-${locationFilter}`}
                  className="flex flex-col"
                  variants={listContainer}
                  initial="hidden"
                  animate="show"
                >
                  {trips.map((trip) => (
                    <motion.div
                      key={trip.id}
                      variants={rowItem}
                      className="flex gap-3 sm:gap-6"
                    >
                      {/* timeline marker */}
                      <div className="flex w-[16px] shrink-0 flex-col items-center sm:w-[24px]">
                        <motion.div
                          variants={dotPop}
                          className="mt-[6px] h-[11px] w-[11px] shrink-0 rounded-full bg-accent shadow-[0_0_10px_var(--color-accent-500)]"
                        />
                        <div
                          className="mt-2 w-px flex-1"
                          style={{ background: trip.lineGradient }}
                        />
                      </div>

                      {/* trip card */}
                      <div className="mb-8 flex-1 rounded-md bg-surface p-4 shadow-sm sm:p-6">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="mb-2 flex items-center gap-2">
                              <span className={`${TAG_BASE} bg-accent-800 text-accent-100`}>
                                {trip.year}
                              </span>
                              <span
                                className={`${TAG_BASE} whitespace-nowrap border border-accent text-accent`}
                              >
                                {trip.location}
                              </span>
                            </div>
                            <div className="font-heading text-[20px] font-medium leading-[1.2]">
                              {trip.title}
                            </div>
                            <div
                              className={`mt-[2px] flex items-center gap-[6px] text-[11px] ${MUTED}`}
                            >
                              <CalendarBlank /> {trip.dateRange}
                              <span className="px-1">·</span>
                              <ImageIcon /> {trip.photoCount} photos
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 mb-4 text-[13px] opacity-80">
                          {trip.description}
                        </p>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                          {trip.previewPhotos.map((photo) => (
                            <div
                              key={photo.id}
                              className="relative aspect-square cursor-pointer overflow-hidden rounded-sm"
                              onClick={photo.onOpen}
                            >
                              <motion.div
                                className="h-full w-full"
                                whileHover={tileHover}
                                whileTap={tileTap}
                                transition={SPRING}
                              >
                                <PhotoTile url={photo.url} caption={photo.caption} />
                              </motion.div>
                              {photo.isMore && (
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[15px] font-medium text-text bg-[rgba(22,24,38,0.72)]">
                                  +{photo.moreCount}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </motion.div>
          )}

          {/* ============================= GALLERY ========================= */}
          {activeTab === "gallery" && (
            <motion.div
              key="gallery"
              variants={tabPanel}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <h1 className="m-0 mb-2 font-heading text-[22px] font-medium sm:text-[28px]">
                Gallery
              </h1>
              <p className="m-0 mb-4 max-w-[520px] text-[15px] text-neutral-300">
                Every photo, searchable by tag.
              </p>
              <div className="mb-6 flex flex-wrap gap-2">
                {galleryChips.map((chip) => (
                  <motion.button
                    key={chip.key}
                    whileTap={{ scale: 0.94 }}
                    onClick={chip.onClick}
                    className={`${TAG_BASE} cursor-pointer ${
                      chip.active ? "bg-accent-800 text-accent-100" : "text-accent"
                    }`}
                  >
                    {chip.label}
                  </motion.button>
                ))}
              </div>

              {galleryEmpty && (
                <div className="rounded-md bg-surface p-8 text-center text-neutral-300">
                  No photos with this tag yet.
                </div>
              )}

              {!loaded && (
                <div className="rounded-md bg-surface p-8 text-center text-neutral-300">
                  Loading…
                </div>
              )}

              {loaded && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={galleryTag}
                    className="columns-2 gap-3 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6 2xl:columns-7"
                    variants={listContainer}
                    initial="hidden"
                    animate="show"
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  >
                    {galleryItems.map((item) => (
                      <motion.div
                        key={item.id}
                        variants={galleryItem}
                        className="mb-3 cursor-pointer overflow-hidden rounded-sm break-inside-avoid"
                        style={{ aspectRatio: String(item.ratio) }}
                        onClick={item.onOpen}
                      >
                        <motion.div
                          className="h-full w-full"
                          whileHover={tileHover}
                          whileTap={tileTap}
                          transition={SPRING}
                        >
                          <PhotoTile url={item.url} caption={item.caption} />
                        </motion.div>
                      </motion.div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ===================== LIGHTBOX (full-screen viewer) ============== */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            className="fixed inset-0 z-[1000] flex flex-col bg-[rgba(10,11,18,0.94)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setLightbox(null)}
          >
            {/* top bar */}
            <motion.div
              className="flex shrink-0 items-center justify-between px-6 py-4"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05, duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex min-w-0 items-center gap-3 text-[14px] text-text">
                <ImageIcon className="text-neutral-300" />
                <span className="overflow-hidden text-ellipsis whitespace-nowrap">
                  {lightbox.title}
                </span>
                <span className="shrink-0 text-neutral-400">
                  {lightbox.index + 1} / {lightbox.photos.length}
                </span>
              </div>
              <motion.button
                whileTap={{ scale: 0.9 }}
                className={iconBtn}
                onClick={() => setLightbox(null)}
                aria-label="Close"
              >
                <X />
              </motion.button>
            </motion.div>

            {/* image stage */}
            <div
              className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center px-8 pb-8"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.button
                whileTap={{ scale: 0.9 }}
                className={`${viewerNav} absolute left-4 top-1/2 z-10 -translate-y-1/2`}
                onClick={goPrev}
                aria-label="Previous photo"
              >
                <CaretLeft />
              </motion.button>

              <motion.div
                className="relative flex max-h-full max-w-full items-center justify-center"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
              >
                <AnimatePresence custom={dir} mode="popLayout" initial={false}>
                  <motion.div
                    key={lightbox.index}
                    custom={dir}
                    variants={slide}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{
                      x: { type: "spring", stiffness: 300, damping: 30 },
                      opacity: { duration: 0.2 },
                    }}
                    className="flex items-center justify-center text-neutral-500"
                  >
                    {lbPhoto?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={toDirectImageUrl(lbPhoto.url)}
                        alt={lbPhoto.caption}
                        decoding="async"
                        className="max-h-[calc(100vh-160px)] max-w-full rounded-sm object-contain shadow-lg"
                      />
                    ) : (
                      <ImageIcon size={48} className="text-neutral-500" />
                    )}
                  </motion.div>
                </AnimatePresence>
              </motion.div>

              <motion.button
                whileTap={{ scale: 0.9 }}
                className={`${viewerNav} absolute right-4 top-1/2 z-10 -translate-y-1/2`}
                onClick={goNext}
                aria-label="Next photo"
              >
                <CaretRight />
              </motion.button>
            </div>

            {/* caption */}
            {lbPhoto?.caption && (
              <motion.div
                className="shrink-0 px-6 pb-4 text-center text-[13px] text-neutral-300"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05, duration: 0.25 }}
                onClick={(e) => e.stopPropagation()}
              >
                {lbPhoto.caption}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
