import type { Photo, Trip } from "../data/types";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json() as Promise<T>;
}

// ── trips ────────────────────────────────────────────────────────────────
export type NewTripInput = Omit<Trip, "id" | "order">;

export function fetchTrips(): Promise<Trip[]> {
  return fetch("/api/trips", { cache: "no-store" }).then(json<Trip[]>);
}

export function createTrip(input: NewTripInput): Promise<Trip> {
  return fetch("/api/trips", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).then(json<Trip>);
}

export function updateTrip(trip: Trip): Promise<Trip> {
  return fetch(`/api/trips/${trip.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(trip),
  }).then(json<Trip>);
}

export function deleteTrip(id: string): Promise<void> {
  return fetch(`/api/trips/${id}`, { method: "DELETE" }).then(() => undefined);
}

// ── photos ───────────────────────────────────────────────────────────────
export type NewPhotoInput = Omit<Photo, "id">;

export function fetchPhotos(): Promise<Photo[]> {
  return fetch("/api/photos", { cache: "no-store" }).then(json<Photo[]>);
}

export function createPhoto(input: NewPhotoInput): Promise<Photo> {
  return fetch("/api/photos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).then(json<Photo>);
}

export function updatePhoto(photo: Photo): Promise<Photo> {
  return fetch(`/api/photos/${photo.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(photo),
  }).then(json<Photo>);
}

export function deletePhoto(id: string): Promise<void> {
  return fetch(`/api/photos/${id}`, { method: "DELETE" }).then(() => undefined);
}
