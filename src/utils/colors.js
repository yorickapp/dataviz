export const CATEGORY_COLORS = {
  'Habitat Restoration': '#f08080',
  'Planning & Assessment': '#92c1ed',
  'Research & Monitoring': '#f2ab3a',
  'Hatcheries & Harvest': '#4abfbf',
}

export const CATEGORIES = Object.keys(CATEGORY_COLORS)

export function categoryColor(category) {
  return CATEGORY_COLORS[category] ?? '#888'
}
