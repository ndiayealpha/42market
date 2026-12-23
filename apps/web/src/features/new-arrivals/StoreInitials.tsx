import { getStoreInitials } from "@/src/domain/store-avatar";

export type StoreInitialsTone = "dark" | "butter" | "blush" | "page";

const TONE_CLASSES: Record<StoreInitialsTone, string> = {
  dark: "bg-mk-cocoa text-white",
  butter: "border border-mk-line/70 bg-mk-butter text-mk-brown",
  blush: "border border-mk-line/70 bg-mk-blush text-mk-brown",
  page: "border border-mk-line/70 bg-mk-page text-mk-brown",
};

/** The Figma's square initials tile ("LI", "SA"), neutral tones only; several shops of a combined section share one tile ("NS"). */
export function StoreInitials({ names, tone, size = 32 }: { names: string[]; tone: StoreInitialsTone; size?: number }) {
  const initials = names.length > 1 ? names.map((name) => getStoreInitials(name).charAt(0)).join("") : getStoreInitials(names[0] ?? "");
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center text-xs font-bold ${TONE_CLASSES[tone]}`} style={{ width: size, height: size }}>
      {initials}
    </span>
  );
}
