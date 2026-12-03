import { INITIAL_CATEGORIES } from '@superapp/config';
import type { CategorySummary } from '@superapp/types';

function buildDemoCategoryTree(): CategorySummary[] {
  const items = INITIAL_CATEGORIES.map((category) => ({
    ...category,
    children: [] as CategorySummary[],
  }));
  const byId = new Map(items.map((category) => [category.id, category]));
  const roots: CategorySummary[] = [];

  for (const category of items) {
    if (category.parentId && byId.has(category.parentId)) {
      byId.get(category.parentId)!.children!.push(category);
    } else {
      roots.push(category);
    }
  }

  for (const root of roots) {
    root.children?.sort((a, b) => a.displayOrder - b.displayOrder);
  }
  return roots.sort((a, b) => a.displayOrder - b.displayOrder);
}

export const DEMO_CATEGORY_TREE = buildDemoCategoryTree();

