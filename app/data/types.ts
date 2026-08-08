export interface Trip {
  id: string;
  title: string;
  location: string;
  year: number;
  /** Tie-breaker within a year; higher sorts first (newest). */
  order: number;
  dateRange: string;
  description: string;
}

export interface Photo {
  id: string;
  /** Image URL; empty string renders the placeholder tile. */
  url: string;
  caption: string;
  date: string;
  tags: string[];
  /** Trip this photo belongs to, or null for standalone gallery photos. */
  tripId: string | null;
}
