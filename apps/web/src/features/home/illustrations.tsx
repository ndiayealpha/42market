/**
 * The home's illustrations, drawn for 42 markets: flat colors with the
 * brand's thick brown outline (like the basket logo). Purely decorative:
 * every one is `aria-hidden`; the text next to it carries the meaning.
 */

const INK = "#210D0B";
const BUTTER = "#FFF7D6";
const YELLOW = "#F6C343";
const ORANGE = "#F2994A";
const RED = "#D7352B";
const PINK = "#FFDAD6";
const GREEN = "#5FA052";
const LEAF = "#2D4B2A";
const SKY = "#BAE6FD";
const SAND = "#F0E9E2";

interface IllustrationProps {
  className?: string;
}

const stroke = { stroke: INK, strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** A red chili, stem up-left. */
export function Chili({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <path d="M18 20c10 2 26 10 30 26 1 5-3 8-6 5-6-8-15-17-26-22-4-2-3-10 2-9z" fill={RED} {...stroke} />
      <path d="M17 21c-2-4-1-8 3-10" fill="none" {...stroke} />
      <path d="M14 18c3-3 8-3 10 1" fill={GREEN} {...stroke} />
      <path d="M26 27c6 3 11 8 14 13" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" opacity={0.6} />
    </svg>
  );
}

/** A ripe mango with its leaf. */
export function Mango({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <path d="M33 16c13 0 22 11 20 24-2 12-14 17-24 14C17 51 10 40 13 29c3-9 11-13 20-13z" fill={ORANGE} {...stroke} />
      <path d="M40 22c4 2 7 6 8 11" fill="none" stroke={YELLOW} strokeWidth={4} strokeLinecap="round" />
      <path d="M33 16c0-4 2-7 5-9" fill="none" {...stroke} />
      <path d="M37 9c6-4 14-3 18 1-5 4-13 5-18-1z" fill={GREEN} {...stroke} />
    </svg>
  );
}

/** A single leaf, for scattering. */
export function Leaf({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <path d="M10 52C10 28 26 12 54 10c0 28-16 44-44 42z" fill={GREEN} {...stroke} />
      <path d="M12 50L44 20M24 38l-2-10M32 30l8 1" fill="none" {...stroke} strokeWidth={2.5} />
    </svg>
  );
}

/** Two plantains. */
export function Plantain({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <path d="M8 22c6 20 24 32 46 26 3-1 3-5 0-6-18 3-32-6-40-22-2-3-7-2-6 2z" fill={YELLOW} {...stroke} />
      <path d="M12 14c10 18 26 26 44 22 3-1 4 3 1 5-20 7-40-3-50-22-2-4 3-7 5-5z" fill={YELLOW} {...stroke} />
      <path d="M54 42l5-2M56 36l5-3" fill="none" {...stroke} />
    </svg>
  );
}

/** A tomato. */
export function Tomato({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <circle cx="32" cy="36" r="20" fill={RED} {...stroke} />
      <path d="M22 20l6 4 4-7 4 7 6-4-2 8H24z" fill={GREEN} {...stroke} />
      <path d="M20 34c1-5 4-8 8-9" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
    </svg>
  );
}

/** Hero: the 42 basket filled with produce from everywhere. */
export function HeroBasket({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 200 170" className={className} aria-hidden focusable="false">
      {/* Produce sticking out of the basket. */}
      <path d="M58 70c-4-20 6-38 24-44 4 14-2 34-16 46z" fill={GREEN} {...stroke} />
      <path d="M62 66L78 34" fill="none" {...stroke} strokeWidth={2.5} />
      <path d="M118 30c14 2 26 14 26 30l-36 8c-4-14 0-30 10-38z" fill={ORANGE} {...stroke} />
      <path d="M118 30c1-6 5-10 10-12" fill="none" {...stroke} />
      <path d="M126 18c6-5 15-5 20 0-6 5-14 5-20 0z" fill={GREEN} {...stroke} />
      <path d="M84 72c-2-22 10-38 26-44 6 10 4 30-6 44z" fill={YELLOW} {...stroke} />
      <circle cx="146" cy="70" r="14" fill={RED} {...stroke} />
      <path d="M140 57l6 3 6-3-2 6h-8z" fill={GREEN} {...stroke} strokeWidth={2.5} />
      <path d="M40 56c10-2 20 4 24 16l-20 4c-6-6-8-14-4-20z" fill={RED} {...stroke} />
      {/* The basket, after the brand mark: wide rim, deep bowl. */}
      <path d="M22 78h156c4 0 6 4 4 8l-4 6H22l-4-6c-2-4 0-8 4-8z" fill={INK} />
      <path d="M28 92h144c-6 38-34 62-72 62S34 130 28 92z" fill="#fff" {...stroke} strokeWidth={4} />
      <path d="M38 100h124c-6 28-30 44-62 44s-56-16-62-44z" fill={INK} />
      <path d="M60 112c10 10 22 14 40 14s30-4 40-14" fill="none" stroke={BUTTER} strokeWidth={3} strokeLinecap="round" opacity={0.35} />
    </svg>
  );
}

/** Step 1: a neighborhood map with a pin. */
export function StepLocate({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden focusable="false">
      <rect x="14" y="14" width="132" height="76" fill={SKY} {...stroke} />
      <path d="M14 58h132M62 14v76M108 14l-20 76" fill="none" stroke="#fff" strokeWidth={7} />
      <rect x="24" y="24" width="28" height="22" fill={GREEN} {...stroke} strokeWidth={2.5} />
      <rect x="118" y="66" width="20" height="16" fill={YELLOW} {...stroke} strokeWidth={2.5} />
      <path d="M118 66l10-8 10 8" fill={ORANGE} {...stroke} strokeWidth={2.5} />
      <path d="M80 72c-12-14-18-22-18-32a18 18 0 0136 0c0 10-6 18-18 32z" fill={RED} {...stroke} />
      <circle cx="80" cy="40" r="7" fill="#fff" {...stroke} strokeWidth={2.5} />
    </svg>
  );
}

/** Step 2: a shop stall with its awning and crates. */
export function StepBrowse({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden focusable="false">
      <rect x="28" y="36" width="104" height="54" fill={SAND} {...stroke} />
      <path d="M22 18h116l8 22H14z" fill="#fff" {...stroke} />
      {/* Every other stripe red, cut from the same trapezoid (top 22→138, bottom 14→146). */}
      {[0, 2, 4].map((index) => {
        const top = (i: number) => 22 + (i * 116) / 6;
        const bottom = (i: number) => 14 + (i * 132) / 6;
        return <path key={index} d={`M${top(index)} 18H${top(index + 1)}L${bottom(index + 1)} 40H${bottom(index)}z`} fill={RED} />;
      })}
      <path d="M22 18h116l8 22H14z" fill="none" {...stroke} />
      <path d="M14 40c0 6 8 6 8 0 0 6 8 6 8 0 0 6 8 6 8 0" fill="none" {...stroke} strokeWidth={2.5} />
      <rect x="38" y="62" width="36" height="22" fill={ORANGE} {...stroke} strokeWidth={2.5} />
      <rect x="86" y="62" width="36" height="22" fill={GREEN} {...stroke} strokeWidth={2.5} />
      <circle cx="46" cy="58" r="6" fill={RED} {...stroke} strokeWidth={2.5} />
      <circle cx="58" cy="57" r="6" fill={YELLOW} {...stroke} strokeWidth={2.5} />
      <circle cx="96" cy="57" r="6" fill={ORANGE} {...stroke} strokeWidth={2.5} />
      <circle cx="110" cy="58" r="6" fill={RED} {...stroke} strokeWidth={2.5} />
    </svg>
  );
}

/** Step 3: a phone with the confirmed order and its time slot. */
export function StepReserve({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden focusable="false">
      <rect x="56" y="8" width="48" height="86" rx="8" fill="#fff" {...stroke} />
      <rect x="63" y="20" width="34" height="56" fill={BUTTER} />
      <circle cx="80" cy="40" r="11" fill={GREEN} {...stroke} strokeWidth={2.5} />
      <path d="M75 40l4 4 7-8" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <rect x="67" y="58" width="26" height="6" fill={INK} opacity={0.8} />
      <rect x="70" y="68" width="20" height="4" fill={INK} opacity={0.35} />
      <circle cx="122" cy="62" r="18" fill={YELLOW} {...stroke} />
      <path d="M122 52v10l7 5" fill="none" {...stroke} />
      <path d="M24 30l8 4M22 46h9M26 62l7-4" fill="none" stroke={RED} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

/** Step 4: a full shopping bag, ready to take home. */
export function StepPickup({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden focusable="false">
      <path d="M58 36c-6-14 2-26 12-28 4 10 0 22-8 30z" fill={GREEN} {...stroke} strokeWidth={2.5} />
      <path d="M74 38c-2-16 6-28 18-30 4 12-2 24-12 32z" fill={YELLOW} {...stroke} strokeWidth={2.5} />
      <circle cx="98" cy="34" r="10" fill={RED} {...stroke} strokeWidth={2.5} />
      <path d="M44 38h72l-6 54H50z" fill={ORANGE} {...stroke} />
      <path d="M64 38c0-12 32-12 32 0" fill="none" {...stroke} />
      <rect x="60" y="56" width="40" height="18" fill="#fff" {...stroke} strokeWidth={2.5} />
      <text x="80" y="69" textAnchor="middle" fontSize="11" fontWeight="800" fill={INK} fontFamily="sans-serif">
        42
      </text>
      <path d="M126 70l8-6M128 82h10M22 70l-8-6M20 82h-10" fill="none" stroke={RED} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

/** The network banner: a neighborhood épicerie, awning and all. */
export function Shopfront({ className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 180 130" className={className} aria-hidden focusable="false">
      <rect x="20" y="30" width="140" height="92" fill="#fff" {...stroke} />
      <rect x="34" y="12" width="112" height="22" fill={INK} />
      <text x="90" y="27" textAnchor="middle" fontSize="11" fontWeight="800" fill={BUTTER} fontFamily="sans-serif" letterSpacing="1">
        ÉPICERIE
      </text>
      <path d="M14 34h152l-6 18H20z" fill={GREEN} {...stroke} />
      <path d="M20 52c0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0 0 7 10 7 10 0" fill={BUTTER} {...stroke} strokeWidth={2.5} />
      <rect x="32" y="68" width="62" height="34" fill={SKY} {...stroke} strokeWidth={2.5} />
      <circle cx="46" cy="96" r="7" fill={ORANGE} {...stroke} strokeWidth={2} />
      <circle cx="60" cy="96" r="7" fill={RED} {...stroke} strokeWidth={2} />
      <circle cx="74" cy="96" r="7" fill={YELLOW} {...stroke} strokeWidth={2} />
      <rect x="108" y="68" width="38" height="54" fill={PINK} {...stroke} strokeWidth={2.5} />
      <circle cx="138" cy="96" r="2.5" fill={INK} />
      <rect x="26" y="108" width="74" height="14" fill={ORANGE} {...stroke} strokeWidth={2.5} />
      <path d="M36 108c0-8 6-12 10-12M62 108c0-8 6-12 10-12" fill="none" stroke={LEAF} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
