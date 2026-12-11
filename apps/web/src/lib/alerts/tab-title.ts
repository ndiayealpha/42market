const COUNT_PREFIX = /^\(\d+\+?\) /;

/**
 * The browser tab's title with the number of orders waiting for the shop's
 * answer in front — "(2) Commandes | …" — so it shows from another tab. Any
 * earlier count is replaced; 0 removes it.
 */
export function titleWithCount(title: string, count: number): string {
  const bare = title.replace(COUNT_PREFIX, "");
  if (count <= 0) return bare;
  return `(${count > 99 ? "99+" : count}) ${bare}`;
}
