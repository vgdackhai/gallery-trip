"use client";

import {
  ArrowLeft,
  CaretLeft,
  CaretRight,
  Gear,
  Image as ImageIcon,
  Images,
  MapPin,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toDirectImageUrl } from "../data/driveUrl";
import type { Photo, Trip } from "../data/types";
import {
  createPhoto,
  createTrip,
  deletePhoto as apiDeletePhoto,
  deleteTrip as apiDeleteTrip,
  fetchPhotos,
  fetchTrips,
  updatePhoto as apiUpdatePhoto,
  updateTrip as apiUpdateTrip,
} from "../lib/api";

const INPUT_BASE =
  "box-border min-h-[36px] rounded-md border border-divider bg-surface px-[10px] py-[6px] text-[14px] text-text";
const INPUT = `w-full ${INPUT_BASE}`;
const LABEL =
  "block text-[12px] mb-[5px] text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]";
const TH =
  "px-2 py-2 text-left text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-400";
const ROW =
  "border-b border-[color-mix(in_srgb,var(--color-text)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-text)_4%,transparent)]";
const ICON_BTN =
  "inline-flex h-[36px] w-[36px] items-center justify-center rounded-md text-accent cursor-pointer hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)] disabled:cursor-not-allowed disabled:opacity-45";
const GHOST_BTN =
  "inline-flex h-[36px] cursor-pointer items-center justify-center gap-[6px] rounded-md px-1 font-heading text-[14px] font-medium text-accent hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]";
const PRIMARY_BTN =
  "inline-flex h-[36px] cursor-pointer items-center justify-center gap-[6px] rounded-md border border-accent px-[10px] font-heading text-[14px] font-medium text-accent hover:bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)]";
const DIALOG_BACKDROP =
  "fixed inset-0 z-50 flex items-center justify-center p-4 bg-[color-mix(in_srgb,var(--color-neutral-900)_50%,transparent)]";
const DIALOG =
  "flex w-[min(640px,92vw)] flex-col gap-3 rounded-lg bg-surface p-4 shadow-lg";

const PHOTO_PAGE_SIZE = 8;
const logError = (err: unknown) => console.error("Save failed", err);

const SPRING = { type: "spring", stiffness: 300, damping: 26 } as const;
const tabPanel: Variants = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0, transition: SPRING },
  exit: { opacity: 0, x: -16, transition: { duration: 0.15 } },
};
const dialogPop: Variants = {
  initial: { opacity: 0, scale: 0.95, y: 12 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: "spring", stiffness: 320, damping: 28 },
  },
  exit: { opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.15 } },
};

interface NewPhoto {
  url: string;
  caption: string;
  date: string;
  tags: string;
  tripId: string;
}
const EMPTY_PHOTO: NewPhoto = { url: "", caption: "", date: "", tags: "", tripId: "" };

interface NewTrip {
  title: string;
  location: string;
  year: string;
  dateRange: string;
  description: string;
}
const EMPTY_TRIP: NewTrip = {
  title: "",
  location: "",
  year: "",
  dateRange: "",
  description: "",
};

export default function ManagePhotos() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<"trips" | "photos">("trips");
  const [photoDraft, setPhotoDraft] = useState<NewPhoto>(EMPTY_PHOTO);
  const [tripDraft, setTripDraft] = useState<NewTrip>(EMPTY_TRIP);
  const [tripFormOpen, setTripFormOpen] = useState(false);
  const [photoFormOpen, setPhotoFormOpen] = useState(false);

  // Photo library filters + pagination.
  const [photoTagFilter, setPhotoTagFilter] = useState("all");
  const [photoTripFilter, setPhotoTripFilter] = useState("all");
  const [photoPage, setPhotoPage] = useState(1);

  useEffect(() => {
    let active = true;
    Promise.all([fetchTrips(), fetchPhotos()])
      .then(([t, p]) => {
        if (!active) return;
        setTrips(t);
        setPhotos(p);
      })
      .catch((err) => console.error("Failed to load manager data", err))
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // ── trips: local edits (onChange) commit to the DB on blur ────────────────
  const patchTripLocal = (id: string, field: keyof Trip, value: string | number) =>
    setTrips((ts) => ts.map((t) => (t.id === id ? { ...t, [field]: value } : t)));

  const commitTrip = (trip: Trip) => {
    apiUpdateTrip(trip).catch(logError);
  };

  const deleteTrip = (id: string) => {
    apiDeleteTrip(id).catch(logError);
    setTrips((ts) => ts.filter((t) => t.id !== id));
    // Mirror the server's ON DELETE SET NULL for the affected photos.
    setPhotos((ps) =>
      ps.map((p) => (p.tripId === id ? { ...p, tripId: null } : p)),
    );
  };

  const addTrip = () => {
    if (!tripDraft.title.trim()) return;
    const parsedYear = parseInt(tripDraft.year, 10);
    createTrip({
      title: tripDraft.title.trim(),
      location: tripDraft.location.trim(),
      year: Number.isNaN(parsedYear) ? new Date().getFullYear() : parsedYear,
      dateRange: tripDraft.dateRange.trim(),
      description: tripDraft.description.trim(),
    })
      .then((trip) => setTrips((ts) => [...ts, trip]))
      .catch(logError);
    setTripDraft(EMPTY_TRIP);
    setTripFormOpen(false);
  };

  // ── photos: local edits (onChange) commit to the DB on blur ───────────────
  const patchPhotoLocal = (id: string, patch: Partial<Photo>) =>
    setPhotos((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const commitPhoto = (photo: Photo) => {
    apiUpdatePhoto(photo).catch(logError);
  };

  const deletePhoto = (id: string) => {
    apiDeletePhoto(id).catch(logError);
    setPhotos((ps) => ps.filter((p) => p.id !== id));
  };

  const addPhoto = () => {
    if (!photoDraft.url.trim()) return;
    const tags = photoDraft.tags.split(",").map((t) => t.trim()).filter(Boolean);
    createPhoto({
      url: toDirectImageUrl(photoDraft.url.trim()),
      caption: photoDraft.caption.trim(),
      date: photoDraft.date.trim(),
      tags,
      tripId: photoDraft.tripId || null,
    })
      .then((photo) => setPhotos((ps) => [...ps, photo]))
      .catch(logError);
    setPhotoDraft(EMPTY_PHOTO);
    setPhotoFormOpen(false);
  };

  // Closing (Cancel / X / backdrop) clears the draft, same as a submit does.
  const closeTripForm = () => {
    setTripFormOpen(false);
    setTripDraft(EMPTY_TRIP);
  };
  const closePhotoForm = () => {
    setPhotoFormOpen(false);
    setPhotoDraft(EMPTY_PHOTO);
  };

  const noTrips = loaded && trips.length === 0;

  // ── photo filtering + pagination (derived) ────────────────────────────────
  const allTags = [...new Set(photos.flatMap((p) => p.tags || []))].sort();
  const filteredPhotos = photos
    .filter((p) => photoTagFilter === "all" || (p.tags || []).includes(photoTagFilter))
    .filter((p) =>
      photoTripFilter === "all"
        ? true
        : photoTripFilter === "none"
          ? !p.tripId
          : p.tripId === photoTripFilter,
    );
  const totalPages = Math.max(1, Math.ceil(filteredPhotos.length / PHOTO_PAGE_SIZE));
  const page = Math.min(photoPage, totalPages);
  const pageStart = (page - 1) * PHOTO_PAGE_SIZE;
  const pagePhotos = filteredPhotos.slice(pageStart, pageStart + PHOTO_PAGE_SIZE);
  const hasPhotoFilter = photoTagFilter !== "all" || photoTripFilter !== "all";
  const noPhotos =
    loaded && photos.length === 0 && photoTagFilter === "all" && photoTripFilter === "all";
  const noFilteredPhotos =
    loaded && filteredPhotos.length === 0 && photos.length > 0;

  const changeTagFilter = (v: string) => {
    setPhotoTagFilter(v);
    setPhotoPage(1);
  };
  const changeTripFilter = (v: string) => {
    setPhotoTripFilter(v);
    setPhotoPage(1);
  };
  const clearPhotoFilters = () => {
    setPhotoTagFilter("all");
    setPhotoTripFilter("all");
    setPhotoPage(1);
  };

  const tabClass = (active: boolean) =>
    `inline-flex items-center justify-center gap-[6px] cursor-pointer font-heading font-medium text-[14px] leading-[1.2] rounded-md ${
      active ? "py-2 px-[10px] border border-divider" : "py-2 px-1 text-accent"
    }`;
  const pageBtnClass = (active: boolean) =>
    `inline-flex h-[36px] min-w-[36px] items-center justify-center rounded-md px-0 font-heading text-[14px] font-medium cursor-pointer ${
      active
        ? "border border-divider"
        : "text-accent hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]"
    }`;

  return (
    <div className="min-h-screen bg-bg text-text font-body">
      {/* — top nav — */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap sm:py-0 wide:px-8">
        <div className="flex items-center gap-3 font-heading text-[18px] font-medium">
          <Gear size={20} className="text-accent-300" />
          <span>Manage Photos</span>
        </div>
        <Link
          href="/"
          className="inline-flex h-[32px] items-center gap-[6px] rounded-md px-1 font-heading text-[14px] font-medium text-accent no-underline hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)] hover:no-underline"
        >
          <ArrowLeft /> Back to timeline
        </Link>
      </div>

      <div className="w-full px-4 py-6 wide:p-8">
        {/* — tab switch — */}
        <div className="mb-6 flex gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            className={tabClass(activeTab === "trips")}
            onClick={() => setActiveTab("trips")}
          >
            <MapPin /> Trips
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            className={tabClass(activeTab === "photos")}
            onClick={() => setActiveTab("photos")}
          >
            <Images /> Photos
          </motion.button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {/* ============================== TRIPS ========================== */}
          {activeTab === "trips" && (
            <motion.div
              key="trips"
              variants={tabPanel}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="mb-6 flex items-start justify-between gap-4">
                <p className="m-0 max-w-[520px] text-[15px] text-neutral-300">
                  Create and edit the trips that show up on the timeline.
                </p>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  className={`${PRIMARY_BTN} shrink-0`}
                  onClick={() => setTripFormOpen(true)}
                >
                  <Plus /> Add trip
                </motion.button>
              </div>

              {/* — trip table — */}
              <div className="mb-8 overflow-x-auto rounded-md bg-surface shadow-sm">
                <table className="w-full min-w-[820px] text-[12px] wide:text-[14px]">
                  <thead>
                    <tr className="border-b border-divider">
                      <th className={`min-w-[160px] ${TH}`}>Title</th>
                      <th className={`min-w-[120px] ${TH}`}>Location</th>
                      <th className={`w-[90px] ${TH}`}>Year</th>
                      <th className={`min-w-[130px] ${TH}`}>Date range</th>
                      <th className={`min-w-[220px] ${TH}`}>Description</th>
                      <th className="w-[44px] px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {loaded && (
                      <AnimatePresence initial={false}>
                        {trips.map((trip) => (
                          <motion.tr
                            key={trip.id}
                            className={ROW}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="text"
                                value={trip.title}
                                onChange={(e) => patchTripLocal(trip.id, "title", e.target.value)}
                                onBlur={() => commitTrip(trip)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="text"
                                value={trip.location}
                                onChange={(e) =>
                                  patchTripLocal(trip.id, "location", e.target.value)
                                }
                                onBlur={() => commitTrip(trip)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="number"
                                value={trip.year}
                                onChange={(e) => {
                                  const n = parseInt(e.target.value, 10);
                                  patchTripLocal(trip.id, "year", Number.isNaN(n) ? 0 : n);
                                }}
                                onBlur={() => commitTrip(trip)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="text"
                                value={trip.dateRange}
                                onChange={(e) =>
                                  patchTripLocal(trip.id, "dateRange", e.target.value)
                                }
                                onBlur={() => commitTrip(trip)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="text"
                                value={trip.description}
                                onChange={(e) =>
                                  patchTripLocal(trip.id, "description", e.target.value)
                                }
                                onBlur={() => commitTrip(trip)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <motion.button
                                whileTap={{ scale: 0.9 }}
                                onClick={() => deleteTrip(trip.id)}
                                title="Delete"
                                aria-label="Delete trip"
                                className={ICON_BTN}
                              >
                                <Trash />
                              </motion.button>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    )}
                  </tbody>
                </table>
                {noTrips && (
                  <div className="p-8 text-center text-neutral-300">
                    No trips yet — add one above.
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ============================== PHOTOS ========================= */}
          {activeTab === "photos" && (
            <motion.div
              key="photos"
              variants={tabPanel}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="mb-6 flex items-start justify-between gap-4">
                <p className="m-0 max-w-[520px] text-[15px] text-neutral-300">
                  Paste an image link, tag it, and optionally attach it to a trip.
                  Changes save automatically.
                </p>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  className={`${PRIMARY_BTN} shrink-0`}
                  onClick={() => setPhotoFormOpen(true)}
                >
                  <Plus /> Add photo
                </motion.button>
              </div>

              {/* — filter bar — */}
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <select
                  aria-label="Tag filter"
                  className={`${INPUT_BASE} w-[150px] flex-none`}
                  value={photoTagFilter}
                  onChange={(e) => changeTagFilter(e.target.value)}
                >
                  <option value="all">All tags</option>
                  {allTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Trip filter"
                  className={`${INPUT_BASE} w-[180px] flex-none`}
                  value={photoTripFilter}
                  onChange={(e) => changeTripFilter(e.target.value)}
                >
                  <option value="all">All trips</option>
                  <option value="none">No trip</option>
                  {trips.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.title}
                    </option>
                  ))}
                </select>
                <AnimatePresence>
                  {hasPhotoFilter && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      whileTap={{ scale: 0.95 }}
                      className={GHOST_BTN}
                      onClick={clearPhotoFilters}
                    >
                      <X /> Clear
                    </motion.button>
                  )}
                </AnimatePresence>
                <span className="text-[13px] text-neutral-300">
                  {filteredPhotos.length} photos
                </span>
              </div>

              {/* — photo table — */}
              <div className="overflow-x-auto rounded-md bg-surface shadow-sm">
                <table className="w-full min-w-[820px] text-[12px] wide:text-[14px]">
                  <thead>
                    <tr className="border-b border-divider">
                      <th className="w-[60px] px-2 py-2" />
                      <th className={`min-w-[180px] ${TH}`}>Image URL</th>
                      <th className={`min-w-[140px] ${TH}`}>Caption</th>
                      <th className={`min-w-[110px] ${TH}`}>Date</th>
                      <th className={`min-w-[140px] ${TH}`}>Tags</th>
                      <th className={`min-w-[150px] ${TH}`}>Trip</th>
                      <th className="w-[44px] px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {loaded && (
                      <AnimatePresence initial={false}>
                        {pagePhotos.map((row) => (
                          <motion.tr
                            key={row.id}
                            className={ROW}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            <td className="px-2 py-2">
                              <div className="flex h-[44px] w-[44px] shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface text-neutral-500">
                                {row.url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={toDirectImageUrl(row.url)}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <ImageIcon />
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="url"
                                placeholder="https://…"
                                value={row.url}
                                onChange={(e) => patchPhotoLocal(row.id, { url: e.target.value })}
                                onBlur={() => {
                                  const converted = toDirectImageUrl(row.url);
                                  const next =
                                    converted !== row.url ? { ...row, url: converted } : row;
                                  if (converted !== row.url)
                                    patchPhotoLocal(row.id, { url: converted });
                                  commitPhoto(next);
                                }}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="text"
                                value={row.caption}
                                onChange={(e) =>
                                  patchPhotoLocal(row.id, { caption: e.target.value })
                                }
                                onBlur={() => commitPhoto(row)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="text"
                                value={row.date}
                                onChange={(e) => patchPhotoLocal(row.id, { date: e.target.value })}
                                onBlur={() => commitPhoto(row)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                className={INPUT}
                                type="text"
                                value={(row.tags || []).join(", ")}
                                onChange={(e) =>
                                  patchPhotoLocal(row.id, {
                                    tags: e.target.value
                                      .split(",")
                                      .map((t) => t.trim())
                                      .filter(Boolean),
                                  })
                                }
                                onBlur={() => commitPhoto(row)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <select
                                className={INPUT}
                                value={row.tripId || ""}
                                onChange={(e) => {
                                  const tripId = e.target.value || null;
                                  patchPhotoLocal(row.id, { tripId });
                                  commitPhoto({ ...row, tripId });
                                }}
                              >
                                <option value="">None</option>
                                {trips.map((trip) => (
                                  <option key={trip.id} value={trip.id}>
                                    {trip.title}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-2">
                              <motion.button
                                whileTap={{ scale: 0.9 }}
                                onClick={() => deletePhoto(row.id)}
                                title="Delete"
                                aria-label="Delete photo"
                                className={ICON_BTN}
                              >
                                <Trash />
                              </motion.button>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    )}
                  </tbody>
                </table>

                {!loaded && (
                  <div className="p-8 text-center text-neutral-300">Loading…</div>
                )}
                {noPhotos && (
                  <div className="p-8 text-center text-neutral-300">
                    No photos yet — add one above.
                  </div>
                )}
                {noFilteredPhotos && (
                  <div className="p-8 text-center text-neutral-300">
                    No photos match these filters.
                  </div>
                )}
              </div>

              {/* — pagination — */}
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    className={ICON_BTN}
                    onClick={() => setPhotoPage(Math.max(1, page - 1))}
                    disabled={page <= 1}
                    aria-label="Previous page"
                  >
                    <CaretLeft />
                  </motion.button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <motion.button
                      key={num}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setPhotoPage(num)}
                      className={pageBtnClass(num === page)}
                    >
                      {num}
                    </motion.button>
                  ))}
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    className={ICON_BTN}
                    onClick={() => setPhotoPage(Math.min(totalPages, page + 1))}
                    disabled={page >= totalPages}
                    aria-label="Next page"
                  >
                    <CaretRight />
                  </motion.button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ===================== ADD-TRIP DIALOG ============================ */}
      <AnimatePresence>
        {tripFormOpen && (
          <motion.div
            className={DIALOG_BACKDROP}
            onClick={closeTripForm}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <motion.div
              className={DIALOG}
              onClick={(e) => e.stopPropagation()}
              variants={dialogPop}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="flex items-center justify-between font-heading text-[20px] font-medium">
                <span>Add a trip</span>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  className={ICON_BTN}
                  onClick={closeTripForm}
                  aria-label="Close"
                >
                  <X />
                </motion.button>
              </div>
              <div className="flex flex-col gap-3">
                <div>
                  <label className={LABEL}>Title</label>
                  <input
                    className={INPUT}
                    type="text"
                    placeholder="Trip name"
                    value={tripDraft.title}
                    onChange={(e) => setTripDraft({ ...tripDraft, title: e.target.value })}
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className={LABEL}>Location</label>
                    <input
                      className={INPUT}
                      type="text"
                      placeholder="City / region"
                      value={tripDraft.location}
                      onChange={(e) =>
                        setTripDraft({ ...tripDraft, location: e.target.value })
                      }
                    />
                  </div>
                  <div className="w-[110px]">
                    <label className={LABEL}>Year</label>
                    <input
                      className={INPUT}
                      type="number"
                      placeholder="2025"
                      value={tripDraft.year}
                      onChange={(e) => setTripDraft({ ...tripDraft, year: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className={LABEL}>Date range</label>
                  <input
                    className={INPUT}
                    type="text"
                    placeholder="e.g. June 2025"
                    value={tripDraft.dateRange}
                    onChange={(e) =>
                      setTripDraft({ ...tripDraft, dateRange: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={LABEL}>Description</label>
                  <input
                    className={INPUT}
                    type="text"
                    placeholder="Short description"
                    value={tripDraft.description}
                    onChange={(e) =>
                      setTripDraft({ ...tripDraft, description: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="mt-2 flex justify-end gap-3">
                <motion.button whileTap={{ scale: 0.96 }} className={GHOST_BTN} onClick={closeTripForm}>
                  Cancel
                </motion.button>
                <motion.button whileTap={{ scale: 0.96 }} className={PRIMARY_BTN} onClick={addTrip}>
                  <Plus /> Add trip
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================== ADD-PHOTO DIALOG =========================== */}
      <AnimatePresence>
        {photoFormOpen && (
          <motion.div
            className={DIALOG_BACKDROP}
            onClick={closePhotoForm}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <motion.div
              className={DIALOG}
              onClick={(e) => e.stopPropagation()}
              variants={dialogPop}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="flex items-center justify-between font-heading text-[20px] font-medium">
                <span>Add a photo</span>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  className={ICON_BTN}
                  onClick={closePhotoForm}
                  aria-label="Close"
                >
                  <X />
                </motion.button>
              </div>
              <div className="flex flex-col gap-3">
                <div>
                  <label className={LABEL}>Image URL</label>
                  <input
                    className={INPUT}
                    type="url"
                    placeholder="https://…"
                    value={photoDraft.url}
                    onChange={(e) => setPhotoDraft({ ...photoDraft, url: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL}>Caption</label>
                  <input
                    className={INPUT}
                    type="text"
                    placeholder="Optional"
                    value={photoDraft.caption}
                    onChange={(e) =>
                      setPhotoDraft({ ...photoDraft, caption: e.target.value })
                    }
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className={LABEL}>Date</label>
                    <input
                      className={INPUT}
                      type="text"
                      placeholder="e.g. June 2024"
                      value={photoDraft.date}
                      onChange={(e) =>
                        setPhotoDraft({ ...photoDraft, date: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex-1">
                    <label className={LABEL}>Tags</label>
                    <input
                      className={INPUT}
                      type="text"
                      placeholder="sky, sunset"
                      value={photoDraft.tags}
                      onChange={(e) =>
                        setPhotoDraft({ ...photoDraft, tags: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className={LABEL}>Trip</label>
                  <select
                    className={INPUT}
                    value={photoDraft.tripId}
                    onChange={(e) =>
                      setPhotoDraft({ ...photoDraft, tripId: e.target.value })
                    }
                  >
                    <option value="">None</option>
                    {trips.map((trip) => (
                      <option key={trip.id} value={trip.id}>
                        {trip.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-2 flex justify-end gap-3">
                <motion.button whileTap={{ scale: 0.96 }} className={GHOST_BTN} onClick={closePhotoForm}>
                  Cancel
                </motion.button>
                <motion.button whileTap={{ scale: 0.96 }} className={PRIMARY_BTN} onClick={addPhoto}>
                  <Plus /> Add photo
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
