/**
 * Normalize an image URL for use in an `<img>` tag.
 *
 * Google Drive *share* links (e.g. `https://drive.google.com/file/d/FILE_ID/view?usp=sharing`)
 * point at a viewer page, not the raw image, so they don't render in an `<img>`. This extracts
 * the file id from the common Drive link forms and returns a direct-image endpoint:
 *   `https://drive.google.com/thumbnail?id=FILE_ID&sz=w1600`
 *
 * Non-Drive URLs (picsum, imgur, direct links, …) are returned unchanged. The function is
 * idempotent — re-running it on an already-converted `thumbnail?id=...` URL yields the same
 * result — so it's safe to apply both on input and at render time.
 */
export function toDirectImageUrl(raw: string): string {
  const url = (raw || "").trim();
  if (!url) return url;
  if (!/(?:drive|docs)\.google\.com/i.test(url)) return url;

  const id =
    url.match(/\/file\/d\/([-\w]{10,})/)?.[1] ??
    url.match(/[?&]id=([-\w]{10,})/)?.[1] ??
    url.match(/\/d\/([-\w]{10,})/)?.[1];

  if (!id) return url;
  return `https://drive.google.com/thumbnail?id=${id}&sz=w1600`;
}
