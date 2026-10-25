import azkarJson from '../data/azkar.json';
import type { Thikr } from '../types';

const all = azkarJson as Thikr[];

export function azkarFor(categoryId: string): Thikr[] {
  return all.filter((t) => t.categoryId === categoryId);
}
