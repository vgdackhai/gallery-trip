import { Image as ImageIcon } from "@phosphor-icons/react";
import { memo } from "react";
import { toDirectImageUrl } from "../data/driveUrl";

type Shape = "rect" | "rounded" | "circle" | "pill";

interface PhotoTileProps {
  /** When set, the image is shown; otherwise a placeholder glyph. */
  url?: string;
  caption?: string;
  /** Placeholder icon size in px (22 in grids, 32 in the lightbox). */
  iconSize?: number;
  shape?: Shape;
  /** Corner radius in px for the "rounded" shape. */
  radius?: number;
  className?: string;
}

function radiusFor(shape: Shape, radius: number): string {
  switch (shape) {
    case "rect":
      return "0";
    case "circle":
      return "50%";
    case "pill":
      return "9999px";
    case "rounded":
    default:
      return `${radius}px`;
  }
}

/**
 * A photo tile — the React counterpart of the design's `.rt-photo-tile`.
 * Shows the image when a url is present, otherwise a centered placeholder
 * glyph on a surface-toned tile. Fills its (sized) container.
 */
function PhotoTile({
  url,
  caption = "",
  iconSize = 22,
  shape = "rect",
  radius = 4,
  className = "",
}: PhotoTileProps) {
  const borderRadius = radiusFor(shape, radius);
  const src = url ? toDirectImageUrl(url) : "";

  return (
    <div
      className={`flex h-full w-full items-center justify-center overflow-hidden bg-surface ${className}`}
      style={{ borderRadius }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={caption}
          className="h-full w-full object-cover"
          draggable={false}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <ImageIcon size={iconSize} className="text-neutral-500" weight="regular" />
      )}
    </div>
  );
}

// Props are primitives, so memo skips re-render when the parent re-renders
// (e.g. opening the lightbox or switching tabs) but this tile's props are unchanged.
export default memo(PhotoTile);
