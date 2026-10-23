import type { Category, Period } from '../types';

export const categories: Category[] = [
  { id: 'waking', period: 'waking', title: 'Upon Waking Up', titleAr: 'أذكار الاستيقاظ', order: 1, icon: '🌅' },
  { id: 'morning', period: 'morning', title: 'Morning Azkar', titleAr: 'أذكار الصباح', order: 2, icon: '☀️' },
  { id: 'post_prayer', period: 'post_prayer', title: 'After Salah', titleAr: 'الأذكار بعد السلام من الصلاة', order: 3, icon: '🕌' },
  { id: 'evening', period: 'evening', title: 'Evening Azkar', titleAr: 'أذكار المساء', order: 4, icon: '🌇' },
  { id: 'sleep', period: 'sleep', title: 'Before Sleep', titleAr: 'أذكار النوم', order: 5, icon: '🌙' },
  { id: 'anytime', period: 'anytime', title: 'General Thikr', titleAr: 'أذكار عامة', order: 6, icon: '📿' },
];

export function getCategory(id: string): Category | undefined {
  return categories.find((c) => c.id === id);
}

export function categoryForPeriod(p: Period): Category {
  return categories.find((c) => c.period === p) as Category;
}
