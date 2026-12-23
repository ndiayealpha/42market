import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { NotificationStatusFilter } from "@/src/domain/notifications";

export interface NotificationsHeaderProps {
  unreadCount: number;
  statusFilter: NotificationStatusFilter;
  getStatusHref: (status: NotificationStatusFilter) => string;
  onMarkAllAsRead: () => void;
  isMarkingAllAsRead: boolean;
}

const STATUS_OPTIONS: { value: NotificationStatusFilter; label: string }[] = [
  { value: "all", label: "Toutes" },
  { value: "unread", label: "Non lues" },
];

/** N2 — the unread pastille is hidden entirely at 0 (not shown as "0 non lues") and announced via `aria-live`. Square Figma header, ruled underneath. */
export function NotificationsHeader({ unreadCount, statusFilter, getStatusHref, onMarkAllAsRead, isMarkingAllAsRead }: NotificationsHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-mk-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-[28px] leading-tight font-bold text-mk-brown sm:text-[34px]">Notifications</h1>
          <span aria-live="polite">
            {unreadCount > 0 && (
              <span className="inline-flex items-center bg-mk-red-soft px-2.5 py-1 text-xs font-bold text-mk-red">
                {unreadCount} non lue{unreadCount > 1 ? "s" : ""}
              </span>
            )}
          </span>
        </div>
        <p className="mt-2 text-sm text-mk-cocoa sm:text-base">
          Suivi direct des arrivages, réservations Click &amp; Collect et actualités de vos épiceries de quartier.
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap items-stretch gap-2">
        <nav aria-label="Filtrer par statut">
          <SegmentedControlLinks statusFilter={statusFilter} getStatusHref={getStatusHref} />
        </nav>
        <button
          type="button"
          onClick={onMarkAllAsRead}
          disabled={unreadCount === 0 || isMarkingAllAsRead}
          className="inline-flex h-9 items-center gap-2 border border-mk-line bg-white px-4 text-sm font-bold text-mk-brown transition-colors hover:bg-mk-page disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Icon name="check-circle" size={15} />
          Tout marquer comme lu
        </button>
      </div>
    </div>
  );
}

/** `SegmentedControl` filters content in place via `onChange`, but this control must be a real URL-driven link (rule 3) — same `role="radiogroup"` shape, built from `<a>`s instead. */
function SegmentedControlLinks({
  statusFilter,
  getStatusHref,
}: {
  statusFilter: NotificationStatusFilter;
  getStatusHref: (status: NotificationStatusFilter) => string;
}) {
  return (
    <div role="radiogroup" aria-label="Statut des notifications" className="inline-flex h-9 border border-mk-line bg-white">
      {STATUS_OPTIONS.map((option) => {
        const isSelected = option.value === statusFilter;
        return (
          <a
            key={option.value}
            href={getStatusHref(option.value)}
            role="radio"
            aria-checked={isSelected}
            className={`flex items-center px-4 text-sm transition-colors ${
              isSelected ? "bg-mk-page font-bold text-mk-brown" : "text-mk-muted hover:text-mk-brown"
            }`}
          >
            {option.label}
          </a>
        );
      })}
    </div>
  );
}
