import type { Photo, Trip } from "./types";

export const DEFAULT_TRIPS: Trip[] = [
  {
    id: "t1",
    title: "Ninh Binh Waterways",
    location: "Ninh Binh",
    year: 2025,
    order: 6,
    dateRange: "April 2025",
    description:
      "Rowing through Tam Coc, weaving between limestone cliffs mirrored on the river.",
  },
  {
    id: "t2",
    title: "Old Town Hoi An",
    location: "Hoi An",
    year: 2025,
    order: 5,
    dateRange: "January 2025",
    description:
      "Lanterns, the walking street, and slow evenings along the Hoai River.",
  },
  {
    id: "t3",
    title: "Misty Sa Pa",
    location: "Sa Pa",
    year: 2024,
    order: 4,
    dateRange: "March 2024",
    description:
      "Rice terraces lost in cloud, and a trek through Cat Cat village.",
  },
  {
    id: "t4",
    title: "Dong Van Karst Plateau",
    location: "Ha Giang",
    year: 2023,
    order: 3,
    dateRange: "November 2023",
    description:
      "Ma Pi Leng Pass, jagged limestone highlands, and winding mountain roads.",
  },
  {
    id: "t5",
    title: "Phu Quoc Nights",
    location: "Phu Quoc",
    year: 2023,
    order: 2,
    dateRange: "June 2023",
    description: "Sunset at Sao Beach and night markets lit up till late.",
  },
  {
    id: "t6",
    title: "Da Lat in Bloom",
    location: "Da Lat",
    year: 2022,
    order: 1,
    dateRange: "December 2022",
    description:
      "Morning mist, pine hills, and gardens bursting with color on the plateau.",
  },
];

const TRIP_PHOTO_COUNTS: Record<string, number> = {
  t1: 6,
  t2: 5,
  t3: 8,
  t4: 10,
  t5: 6,
  t6: 7,
};

/** The seed photo set: placeholder (url-less) photos per trip + standalone tagged photos. */
export function buildSeedPhotos(): Photo[] {
  const photos: Photo[] = [];
  let n = 1;
  DEFAULT_TRIPS.forEach((trip) => {
    const count = TRIP_PHOTO_COUNTS[trip.id] || 0;
    for (let i = 1; i <= count; i++) {
      photos.push({
        id: "p" + n++,
        url: "",
        caption: "",
        date: trip.dateRange,
        tags: [trip.location],
        tripId: trip.id,
      });
    }
  });
  const standalone: [string, number][] = [
    ["sky", 4],
    ["cats", 4],
    ["sea", 4],
  ];
  standalone.forEach(([tag, count]) => {
    for (let i = 1; i <= count; i++) {
      photos.push({
        id: "p" + n++,
        url: "",
        caption: "",
        date: "",
        tags: [tag],
        tripId: null,
      });
    }
  });
  return photos;
}
