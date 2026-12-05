import { publicApiUrl } from "@/src/lib/backend/public-fetch";

/**
 * Public photos (`/media/public/…`, as returned by the upload endpoints) —
 * served from apps/api's storage under this site's own origin, so
 * `next/image` and the `imageUrl` rules ("starts with /") just work.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  if (key[0] !== "public" || key.some((segment) => segment === ".." || segment === "")) {
    return new Response("Not found", { status: 404 });
  }
  const response = await fetch(publicApiUrl(`/media/${key.map(encodeURIComponent).join("/")}`));
  if (!response.ok) return new Response("Not found", { status: 404 });
  return new Response(response.body, {
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
