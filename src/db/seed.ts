import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_CATEGORIES } from '@/constants/categories';

/**
 * Seeds the 8 built-in Keeply categories idempotently on first launch, and ensures
 * built-in category icon keys & Y2K accent colors stay synchronized across updates.
 */
export async function seedDefaultCategories(db: SQLiteDatabase): Promise<void> {
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const statement = await db.prepareAsync(
      `INSERT INTO categories (id, name, icon, color, is_default, created_at)
       VALUES ($id, $name, $icon, $color, $is_default, $created_at)
       ON CONFLICT(id) DO UPDATE SET
         icon = excluded.icon,
         color = excluded.color
       WHERE categories.is_default = 1;`
    );

    try {
      for (const category of DEFAULT_CATEGORIES) {
        await statement.executeAsync({
          $id: category.id,
          $name: category.name,
          $icon: category.icon,
          $color: category.color,
          $is_default: category.is_default,
          $created_at: now,
        });
      }
    } finally {
      await statement.finalizeAsync();
    }
  });
}
