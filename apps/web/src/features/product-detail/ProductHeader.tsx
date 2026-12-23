import { RatingChip } from "@/src/components/atoms/RatingChip/RatingChip";

export interface ProductHeaderProps {
  /** `aisleLabelLong` — the small-caps eyebrow, e.g. "CÉRÉALES & RIZ D'ÉPICERIE FINE". */
  eyebrow: string;
  name: string;
  hasFreshnessGuarantee: boolean;
  rating?: { average: number; reviewCount: number };
}

/** P4 — boxed aisle eyebrow + optional freshness chip on one row, H1, rating line only when real reviews exist. "avis" has no plural form in French. */
export function ProductHeader({ eyebrow, name, hasFreshnessGuarantee, rating }: ProductHeaderProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Small caps are a CSS `uppercase` class, not a JS `.toUpperCase()` on the string — the source casing never matters. */}
        <p className="border border-mk-line px-3 py-1 text-xs font-semibold tracking-[0.08em] text-mk-ink uppercase">{eyebrow}</p>

        {hasFreshnessGuarantee && (
          <p className="flex items-center gap-1.5 bg-mk-butter px-2.5 py-1 text-xs font-semibold text-mk-forest">
            <span aria-hidden className="size-1.5 rounded-full bg-mk-forest" />
            Contrôle fraîcheur garanti
          </p>
        )}
      </div>

      <h1 className="text-2xl font-bold text-mk-brown sm:text-[32px] sm:leading-tight">{name}</h1>

      {rating && (
        <p className="flex flex-wrap items-center gap-1 text-sm text-mk-muted">
          <RatingChip average={rating.average} />
          <span>• {rating.reviewCount} avis vérifiés de clients de quartier</span>
        </p>
      )}
    </div>
  );
}
