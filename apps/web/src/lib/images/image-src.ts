/**
 * Whether `next/image` can resize/convert this source: a site-relative path
 * ("/media/public/…" uploads, files in public/). Remote hosts aren't declared
 * in next.config, and blob:/data: URLs (local previews) can't be fetched by
 * the optimizer — those are shown as they are.
 */
export function isOptimizableSrc(src: string): boolean {
  return src.startsWith("/") && !src.startsWith("//");
}
