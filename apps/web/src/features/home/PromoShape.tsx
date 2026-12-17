import type { ReactNode } from "react";

import type { PromoShapeKind } from "./promo-designs";

/**
 * The decorative shapes of the Figma "Bannières" text models, redrawn from
 * the exported outlines so their three lines stay editable (the exports
 * had the sample text baked in). Purely decorative for layout; the lines
 * themselves are real text, read in order after the tile's content.
 */
export interface PromoShapeLines {
  top?: string;
  value?: string;
  bottom?: string;
}

const BROWN = "#210D0B";
const CREAM = "#FFF7D6";

function Lines({ lines, top, value, bottom, valueClass = "text-[22px] leading-6" }: { lines: PromoShapeLines; top: string; value: string; bottom: string; valueClass?: string }) {
  return (
    <span className="relative flex flex-col items-center px-1 text-center">
      {lines.top && (
        <span className="max-w-full text-[8px] leading-[11px] font-bold tracking-[0.4px] uppercase" style={{ color: top }}>
          {lines.top}
        </span>
      )}
      {lines.value && (
        <span className={`max-w-full font-heading font-bold break-words ${valueClass}`} style={{ color: value }}>
          {lines.value}
        </span>
      )}
      {lines.bottom && (
        <span className="max-w-full text-[8px] leading-[11px] font-semibold" style={{ color: bottom }}>
          {lines.bottom}
        </span>
      )}
    </span>
  );
}

const Clock = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={BROWN} strokeWidth="2.5" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

const Plane = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill={CREAM} aria-hidden>
    <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
  </svg>
);

const Party = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={CREAM} strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M4 20 9 7l8 8z" />
    <path d="M14 4v2M18 6l-1.5 1.5M20 10h-2M12 3l.5 1" />
  </svg>
);

function Frame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`relative flex h-[100px] w-[86px] shrink-0 items-center justify-center ${className}`}>{children}</div>;
}

export function PromoShape({ kind, lines }: { kind: PromoShapeKind; lines: PromoShapeLines }) {
  switch (kind) {
    case "star":
      return (
        <Frame>
          <svg viewBox="0 0 84 84" className="absolute size-[84px] drop-shadow-[0_2px_3px_rgba(0,0,0,.2)]" aria-hidden>
            <path
              fill={CREAM}
              d="M42 2.6 50.8 15.4 65.2 9 66 24.2 80.4 29 72.4 41 80.4 53 66 57.8 65.2 73 50.8 66.6 42 79.4 33.2 66.6 18.8 73 18 57.8 3.6 53 11.6 41 3.6 29 18 24.2 18.8 9 33.2 15.4Z"
            />
          </svg>
          <Lines lines={lines} top={BROWN} value={BROWN} bottom={BROWN} valueClass="text-[19px] leading-5" />
        </Frame>
      );
    case "stamp":
      return (
        <Frame>
          <div
            className="absolute h-[84px] w-[78px] rotate-[3deg] border-[3px] border-dashed border-[#2D4B2A] bg-[#2D4B2A] bg-clip-padding"
            aria-hidden
          />
          <span className="relative flex flex-col items-center gap-0.5">
            <Plane />
            <Lines lines={lines} top={CREAM} value={CREAM} bottom={CREAM} valueClass="text-[16px] leading-5" />
          </span>
        </Frame>
      );
    case "seal":
      return (
        <Frame>
          <svg viewBox="0 0 84 84" className="absolute size-[84px] drop-shadow-[0_2px_3px_rgba(0,0,0,.25)]" aria-hidden>
            <circle cx="42" cy="41" r="40" fill="#FFFFFF" />
            <circle cx="42" cy="41" r="38" fill="none" stroke={CREAM} strokeWidth="4" strokeDasharray="8 4" />
          </svg>
          <Lines lines={lines} top="#9E2A2B" value="#2D4B2A" bottom={BROWN} />
        </Frame>
      );
    case "stack":
      return (
        <Frame>
          <div className="absolute size-[70px] translate-x-1 rotate-6 bg-[#FFF7D6]" aria-hidden />
          <div className="absolute size-[78px] -rotate-3 border border-white bg-[#BA1A1A]" aria-hidden />
          <span className="-rotate-3">
            <Lines lines={lines} top="#FFFFFF" value="#FFFFFF" bottom="#FFFFFF" valueClass="text-[24px] leading-7" />
          </span>
        </Frame>
      );
    case "coupon":
      return (
        <Frame>
          <div
            className="absolute h-[80px] w-[80px] border-y-[3px] border-dashed border-[#4A044E] bg-white"
            style={{
              mask: "radial-gradient(circle at 0 50%, transparent 6px, #000 6.5px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 50%, transparent 6px, #000 6.5px) right / 51% 100% no-repeat",
            }}
            aria-hidden
          />
          <span className="relative flex flex-col items-center gap-0.5 px-1 text-center">
            {lines.top && <span className="text-[8px] leading-[11px] font-bold tracking-[0.4px] text-[#4A044E] uppercase">{lines.top}</span>}
            {lines.value && <span className="max-w-[72px] truncate bg-[#FFF7D6] px-1 font-heading text-[12px] leading-4 font-bold text-[#210D0B]">{lines.value}</span>}
            {lines.bottom && <span className="text-[8px] leading-[11px] text-[#4A044E]">{lines.bottom}</span>}
          </span>
        </Frame>
      );
    case "arch":
      return (
        <Frame>
          <svg viewBox="0 0 80 96" className="absolute h-[96px] w-[80px]" aria-hidden>
            <path d="M0 40a40 40 0 0 1 80 0v56H0z" fill="#FFFFFF" />
            <rect y="92" width="80" height="4" fill={CREAM} />
          </svg>
          <span className="relative flex flex-col items-center pt-2">
            <Clock />
            <Lines lines={lines} top={BROWN} value="#9E2A2B" bottom={BROWN} />
          </span>
        </Frame>
      );
    case "bag":
      return (
        <Frame>
          <svg viewBox="0 0 80 89" className="absolute h-[89px] w-[80px]" aria-hidden>
            <path d="M20 12a12 12 0 0 1 12-12h16a12 12 0 0 1 12 12" fill="none" stroke="#FFFFFF" strokeWidth="4" />
            <path d="M0 12h80v69a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" fill="#FFFFFF" />
          </svg>
          <span className="relative pt-3">
            <Lines lines={lines} top="#161E2D" value="#161E2D" bottom="#161E2D" valueClass="text-[24px] leading-7" />
          </span>
        </Frame>
      );
    case "card":
      return (
        <Frame>
          <div className="absolute h-[82px] w-[80px] rounded-lg border-2 border-white/30 bg-[#FFF7D6]" aria-hidden />
          <span className="relative flex flex-col items-center gap-1">
            {lines.top && <span className="text-[8px] leading-[11px] font-bold tracking-[0.4px] text-[#210D0B] uppercase">{lines.top}</span>}
            <span className="grid grid-cols-3 gap-1" aria-hidden>
              {[0, 1, 2, 3].map((index) => (
                <span key={index} className="flex size-[18px] items-center justify-center rounded-full bg-[#2D4B2A] text-[9px] text-white">
                  ✓
                </span>
              ))}
              {lines.value && <span className="col-span-2 flex h-[18px] items-center justify-center rounded-full bg-[#9E2A2B] px-1 text-[7px] font-bold text-white uppercase">★{lines.value}</span>}
            </span>
            {lines.bottom && <span className="text-[8px] leading-[11px] text-[#210D0B]">{lines.bottom}</span>}
          </span>
        </Frame>
      );
    case "pennant":
      return (
        <Frame>
          <svg viewBox="0 0 80 96" className="absolute h-[96px] w-[80px]" aria-hidden>
            <path d="M0 0h80v78.72L40 96 0 78.72z" fill="#FFDAD6" />
          </svg>
          <span className="relative -mt-3">
            <Lines lines={lines} top="#93000A" value="#93000A" bottom="#93000A" />
          </span>
        </Frame>
      );
    case "bubble":
      return (
        <Frame>
          <svg viewBox="0 18 86 106" className="absolute h-[100px] w-[82px]" aria-hidden>
            <path
              d="M3.9 43.1C4.3 29.9 15.4 19.5 28.7 20l32 1.1c13.2.5 23.6 11.6 23.1 24.8l-2.7 77-56-2c-13.2-.5-23.6-11.6-23.1-24.8z"
              fill="#9E2A2B"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          </svg>
          <span className="relative flex rotate-2 flex-col items-center gap-0.5">
            <Party />
            <Lines lines={lines} top={CREAM} value={CREAM} bottom={CREAM} valueClass="text-[15px] leading-[17px]" />
          </span>
        </Frame>
      );
    case "tilted":
      return (
        <Frame>
          <div className="absolute h-[110px] w-[70px] rotate-[5.5deg] rounded-[10px] bg-[#39211F]" aria-hidden />
          <span className="relative rotate-[5.5deg]">
            <Lines lines={lines} top={CREAM} value={CREAM} bottom={CREAM} valueClass="text-[26px] leading-8" />
          </span>
        </Frame>
      );
  }
}
