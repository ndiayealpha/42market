import { sortFaqItems, type FaqItem } from "@/src/domain/faq";
import { buildFaqItems, type FaqRules } from "@/src/data/faq.mock";

export interface FaqRepository {
  /** The answers quote the platform rules in force (pickup lead time, express time…), hence the `rules` argument. */
  list(rules: FaqRules, category?: string | null): Promise<FaqItem[]>;
}

export const mockFaqRepository: FaqRepository = {
  async list(rules, category) {
    const items = buildFaqItems(rules);
    return sortFaqItems(category ? items.filter((item) => item.category === category) : items);
  },
};
