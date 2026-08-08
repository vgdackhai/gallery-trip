import type { Metadata } from "next";
import ManagePhotos from "./ManagePhotos";

export const metadata: Metadata = {
  title: "Manage Photos — My Journeys",
  description: "Add, tag, and organize the photos in your trip timeline.",
};

export default function ManagePage() {
  return <ManagePhotos />;
}
