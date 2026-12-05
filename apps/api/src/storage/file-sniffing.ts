/**
 * The declared Content-Type of an upload is the client's word; the first
 * bytes are not. Only these formats are ever accepted.
 */
const SIGNATURES: Array<{ mimeType: string; extension: string; matches: (bytes: Buffer) => boolean }> = [
  { mimeType: "image/jpeg", extension: "jpg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mimeType: "image/png", extension: "png", matches: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mimeType: "image/webp", extension: "webp", matches: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
  { mimeType: "application/pdf", extension: "pdf", matches: (b) => b.subarray(0, 5).toString("ascii") === "%PDF-" },
];

/** The real type of the file, if it's one of `allowed` — null otherwise. */
export function sniffFileType(bytes: Buffer, allowed: readonly string[]): { mimeType: string; extension: string } | null {
  const match = SIGNATURES.find((signature) => allowed.includes(signature.mimeType) && signature.matches(bytes));
  return match ? { mimeType: match.mimeType, extension: match.extension } : null;
}
