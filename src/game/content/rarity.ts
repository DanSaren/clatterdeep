export const RARITIES = ['common', 'fine', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

export const RARITY_NAME: Record<Rarity, string> = {
  common: 'Common',
  fine: 'Fine',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};
/** How much stronger the same blessing is at each rarity. */
export const RARITY_POWER: Record<Rarity, number> = { common: 1, fine: 1.25, rare: 1.6, epic: 2.1, legendary: 2.6 };
