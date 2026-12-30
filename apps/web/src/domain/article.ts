import type { Media } from "@/src/domain/store-merchandising";
import { foldAccents } from "@/src/lib/text";

export type ArticleKind = "recette" | "guide" | "portrait" | "anti-gaspi";

export const ARTICLE_KIND_CONFIG: Record<ArticleKind, { label: string; badgeLabel: string }> = {
  recette: { label: "Secrets de Recettes", badgeLabel: "Secrets de Recettes" },
  guide: { label: "Guide des Épices", badgeLabel: "Guide des Épices" },
  portrait: { label: "Portraits d'Épiciers", badgeLabel: "Portraits d'Épiciers" },
  "anti-gaspi": { label: "Anti-Gaspi & Saison", badgeLabel: "Anti-Gaspi & Saison" },
};

export interface ArticleAuthor {
  name: string;
  role: string;
  avatarUrl?: string;
}

/** A run of editorial text — the only inline formats the Carnet uses, no HTML. */
export interface RichSegment {
  text: string;
  em?: boolean;
  strong?: boolean;
}

export type RichText = RichSegment[];

export interface ArticleStep {
  title: string;
  /** Right-aligned note, e.g. "180°C · 15 min". */
  meta?: string;
  description: RichText;
}

export type ArticleBlock =
  | { kind: "paragraph"; text: RichText }
  /** Opens a chapter: separator, "CHAPITRE I" and the title. `meta` sits top right. */
  | { kind: "chapter"; kicker: string; title: string; meta?: string }
  | { kind: "quote"; text: string; attribution: string }
  | { kind: "figures"; figures: { image: Media; caption: RichText }[] }
  /** Numbered in order of appearance. */
  | { kind: "steps"; steps: ArticleStep[] };

/**
 * The shopping block of an article. Its lines always come from real products:
 * the linked recipe's ingredients, or a catalog search for `searchTerms`.
 */
export interface ArticleBasketConfig {
  /** Title of the sticky bar, e.g. "Cuisiner le Thiéboudienne". */
  name: string;
  kicker: string;
  /** Completed with "chez <épicerie>". */
  heading: string;
  noun: "ingrédient" | "épice";
  /** One line per term found, for an article without a linked recipe. */
  searchTerms?: string[];
}

export interface ArticleLinkedProduct {
  id: string;
  name: string;
  price: number;
  packagingLabel: string;
  image: Media;
  storeSlug: string;
  storeName: string;
  /** Units the shop has (apps/api's `stockQuantity`), so the cabas never goes above it. */
  stockQuantity?: number;
}

export interface Article {
  id: string;
  slug: string;
  kind: ArticleKind;
  title: string;
  excerpt: string;
  /** Short forms used by the breadcrumb and the "Poursuivre la lecture" cards. */
  breadcrumbTitle: string;
  cardTitle: string;
  cardLabel: string;
  teaser: string;
  heroImage: Media;
  heroCaption?: { quote: string; credit: string };
  /** Opening text under the title — `excerpt` when absent. */
  lead?: RichText;
  /** Editorial content; portraits and anti-gaspi articles still have their own layout instead. */
  body?: ArticleBlock[];
  basket?: ArticleBasketConfig;
  /** Only for an article without `body` — otherwise computed (`getReadingMinutes`). */
  readingMinutes?: number;
  publishedAtIso: string;
  author: ArticleAuthor;
  tags: string[];
  /** The recipe this article pre-fills a basket for, if any — a real `Recipe.slug`, never a fabricated link. */
  linkedRecipeSlug?: string;
  /** Other real `Article.slug`s — cross-links are always explicit, never derived by guessing at "similar" content. */
  relatedArticleSlugs: string[];
  linkedProducts?: ArticleLinkedProduct[];
}

export function getArticlesByKind(articles: Article[], kind: ArticleKind | "all"): Article[] {
  if (kind === "all") return articles;
  return articles.filter((article) => article.kind === kind);
}

export interface ArticleKindCount {
  kind: ArticleKind | "all";
  label: string;
  count: number;
}

export function getArticleKindCounts(articles: Article[]): ArticleKindCount[] {
  const kinds = (Object.keys(ARTICLE_KIND_CONFIG) as ArticleKind[])
    .map((kind) => ({ kind, label: ARTICLE_KIND_CONFIG[kind].label, count: getArticlesByKind(articles, kind).length }))
    .filter((entry) => entry.count > 0);
  return [{ kind: "all" as const, label: "Tous les articles", count: articles.length }, ...kinds];
}

export function parseArticleKindFilter(value: string | string[] | undefined): ArticleKind | "all" {
  const candidates: ArticleKind[] = ["recette", "guide", "portrait", "anti-gaspi"];
  return candidates.includes(value as ArticleKind) ? (value as ArticleKind) : "all";
}

/** Accent-folded both sides so "epices" matches "Épices" — a user typing without accents is the common case, not an edge case, for a French-language search. */
export function searchArticles(articles: Article[], query: string): Article[] {
  const normalized = foldAccents(query.trim());
  if (!normalized) return articles;
  return articles.filter(
    (article) => foldAccents(article.title).includes(normalized) || foldAccents(article.excerpt).includes(normalized)
  );
}

export function getArticleBySlug(articles: Article[], slug: string): Article | null {
  return articles.find((article) => article.slug === slug) ?? null;
}

export function getRelatedArticles(article: Article, allArticles: Article[]): Article[] {
  return article.relatedArticleSlugs.map((slug) => getArticleBySlug(allArticles, slug)).filter((candidate): candidate is Article => candidate !== null);
}

const WORDS_PER_MINUTE = 200;

function blockTexts(block: ArticleBlock): string[] {
  const plain = (text: RichText) => text.map((segment) => segment.text).join("");
  switch (block.kind) {
    case "paragraph":
      return [plain(block.text)];
    case "chapter":
      return [block.title];
    case "quote":
      return [block.text, block.attribution];
    case "figures":
      return block.figures.map((figure) => plain(figure.caption));
    case "steps":
      return block.steps.flatMap((step) => [step.title, plain(step.description)]);
  }
}

/** Reading time of the article's own text; the declared value when it has no block body. */
export function getReadingMinutes(article: Pick<Article, "lead" | "body" | "readingMinutes">): number {
  if (!article.body) return article.readingMinutes ?? 1;
  const texts = [(article.lead ?? []).map((segment) => segment.text).join(""), ...article.body.flatMap(blockTexts)];
  const words = texts.join(" ").split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** "5 min de lecture" / "1 min de lecture". */
export function formatReadingTime(minutes: number): string {
  return minutes === 1 ? "1 min de lecture" : `${minutes} min de lecture`;
}
