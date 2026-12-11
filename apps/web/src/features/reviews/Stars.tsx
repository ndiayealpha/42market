import { Icon } from "@/src/components/atoms/Icon/Icon";

export interface StarsProps {
  /** 0 to 5; rounded to the nearest whole star. */
  value: number;
  size?: number;
  className?: string;
}

/** Read-only row of 5 stars (decorative — the caller states the rating in text). */
export function Stars({ value, size = 16, className = "" }: StarsProps) {
  const filled = Math.round(value);
  return (
    <span aria-hidden className={`inline-flex items-center gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Icon key={star} name="star" size={size} className={star <= filled ? "text-warning" : "text-border"} decorative />
      ))}
    </span>
  );
}
