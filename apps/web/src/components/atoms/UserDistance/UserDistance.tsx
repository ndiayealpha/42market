"use client";

import type { ReactNode } from "react";

import { type Coordinates, distanceFromUser } from "@/src/domain/geolocation";
import { useGrantedUserPosition } from "@/src/hooks/useGrantedUserPosition";
import { formatDistance } from "@/src/lib/format";

export interface UserDistanceProps {
  /** The store's coordinates — null when unknown. */
  to: Coordinates | null | undefined;
  /** Wraps the formatted distance ("À 1,2 km"), e.g. to add "de chez vous". */
  children?: (formatted: string) => ReactNode;
}

/**
 * A real distance from the visitor to a store, or nothing: rendered only
 * when the visitor already shared their position (see
 * `useGrantedUserPosition`) and the store's coordinates are known — never
 * measured from a default city centre.
 */
export function UserDistance({ to, children = (formatted) => formatted }: UserDistanceProps) {
  const position = useGrantedUserPosition();
  const meters = distanceFromUser(position, to);
  if (meters === null) return null;
  return <>{children(formatDistance(meters))}</>;
}
