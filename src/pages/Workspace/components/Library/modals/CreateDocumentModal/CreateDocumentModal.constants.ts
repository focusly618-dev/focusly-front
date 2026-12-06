import type { HeaderColor } from '@/utils/colors/colors.types';

/** The icons offered at a click; "More icons" opens the full picker. */
export const QUICK_EMOJIS = [
  '📄',
  '📝',
  '🚀',
  '💡',
  '🎯',
  '📌',
  '📊',
  '🧠',
  '🛠️',
  '📅',
  '✅',
  '🔥',
] as const;

/** The covers offered here, from the editor's palette (it has them all). */
export const QUICK_COVERS: HeaderColor[] = [
  'aurora',
  'sunset',
  'ocean',
  'forest',
  'golden',
  'ember',
  'neon',
  'midnight',
  'pastel_peach',
  'pastel_mint',
  'pastel_lavender',
  'pastel_sand',
  'solid_emerald',
  'solid_navy',
  'solid_plum',
  'solid_terracotta',
  'solid_charcoal',
];
