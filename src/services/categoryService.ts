import { getDatabase, runInTransaction } from '@/db/database';
import type {
  Category,
  CategoryRow,
  CategoryWithCount,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '@/types';
import { generateId } from '@/utils/idGenerator';

export class CategoryError extends Error {
  readonly code:
    | 'NOT_FOUND'
    | 'DUPLICATE_NAME'
    | 'INVALID_NAME'
    | 'DEFAULT_PROTECTED'
    | 'HAS_DOCUMENTS';

  constructor(
    code:
      | 'NOT_FOUND'
      | 'DUPLICATE_NAME'
      | 'INVALID_NAME'
      | 'DEFAULT_PROTECTED'
      | 'HAS_DOCUMENTS',
    message: string
  ) {
    super(message);
    this.name = 'CategoryError';
    this.code = code;
  }
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    ...row,
    is_default: row.is_default === 1,
  };
}

/**
 * Lists all categories ordered with default categories first, including live document counts.
 */
export async function getAllCategories(): Promise<CategoryWithCount[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<CategoryRow & { document_count: number }>(`
    SELECT
      c.id,
      c.name,
      c.icon,
      c.color,
      c.is_default,
      c.created_at,
      COUNT(d.id) AS document_count
    FROM categories c
    LEFT JOIN documents d ON d.category_id = c.id
    GROUP BY c.id
    ORDER BY c.is_default DESC, c.created_at ASC, c.name ASC;
  `);

  return rows.map((row) => ({
    ...mapCategoryRow(row),
    document_count: Number(row.document_count ?? 0),
  }));
}

export async function getCategoryById(id: string): Promise<Category | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<CategoryRow>(
    `SELECT id, name, icon, color, is_default, created_at FROM categories WHERE id = ?;`,
    [id]
  );
  return row ? mapCategoryRow(row) : null;
}

/**
 * Creates a new custom category (`is_default = 0`).
 */
export async function createCategory(input: CreateCategoryInput): Promise<Category> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new CategoryError('INVALID_NAME', 'Category name cannot be empty.');
  }

  const id = generateId('cat');
  const createdAt = new Date().toISOString();

  await runInTransaction(async (db) => {
    const existing = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM categories WHERE name = ? COLLATE NOCASE;`,
      [trimmedName]
    );
    if (existing) {
      throw new CategoryError(
        'DUPLICATE_NAME',
        `A category named "${trimmedName}" already exists.`
      );
    }

    await db.runAsync(
      `INSERT INTO categories (id, name, icon, color, is_default, created_at)
       VALUES (?, ?, ?, ?, 0, ?);`,
      [id, trimmedName, input.icon.trim() || 'Folder', input.color.trim() || '#64748B', createdAt]
    );
  });

  return {
    id,
    name: trimmedName,
    icon: input.icon.trim() || 'Folder',
    color: input.color.trim() || '#64748B',
    is_default: false,
    created_at: createdAt,
  };
}

/**
 * Updates a custom category's name, icon, or color.
 */
export async function updateCategory(id: string, input: UpdateCategoryInput): Promise<Category> {
  return runInTransaction(async (db) => {
    const current = await db.getFirstAsync<CategoryRow>(
      `SELECT id, name, icon, color, is_default, created_at FROM categories WHERE id = ?;`,
      [id]
    );

    if (!current) {
      throw new CategoryError('NOT_FOUND', 'Category not found.');
    }

    if (current.is_default === 1 && input.name !== undefined && input.name.trim() !== current.name) {
      throw new CategoryError('DEFAULT_PROTECTED', 'Default categories cannot be renamed.');
    }

    const nextName = input.name !== undefined ? input.name.trim() : current.name;
    if (!nextName) {
      throw new CategoryError('INVALID_NAME', 'Category name cannot be empty.');
    }

    if (nextName.toLowerCase() !== current.name.toLowerCase()) {
      const duplicate = await db.getFirstAsync<{ id: string }>(
        `SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id != ?;`,
        [nextName, id]
      );
      if (duplicate) {
        throw new CategoryError(
          'DUPLICATE_NAME',
          `A category named "${nextName}" already exists.`
        );
      }
    }

    const nextIcon = input.icon !== undefined ? input.icon.trim() || current.icon : current.icon;
    const nextColor =
      input.color !== undefined ? input.color.trim() || current.color : current.color;

    await db.runAsync(
      `UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ?;`,
      [nextName, nextIcon, nextColor, id]
    );

    return {
      id,
      name: nextName,
      icon: nextIcon,
      color: nextColor,
      is_default: current.is_default === 1,
      created_at: current.created_at,
    };
  });
}

/**
 * Deletes a custom category while enforcing BR-06:
 * - Built-in categories (`is_default = 1`) cannot be deleted.
 * - Categories containing documents cannot be deleted (`ON DELETE RESTRICT` + explicit check).
 */
export async function deleteCategory(id: string): Promise<void> {
  await runInTransaction(async (db) => {
    const current = await db.getFirstAsync<CategoryRow>(
      `SELECT id, name, icon, color, is_default, created_at FROM categories WHERE id = ?;`,
      [id]
    );

    if (!current) {
      throw new CategoryError('NOT_FOUND', 'Category not found.');
    }

    if (current.is_default === 1) {
      throw new CategoryError('DEFAULT_PROTECTED', 'Default categories cannot be deleted.');
    }

    const usage = await db.getFirstAsync<{ doc_count: number }>(
      `SELECT COUNT(*) AS doc_count FROM documents WHERE category_id = ?;`,
      [id]
    );

    if ((usage?.doc_count ?? 0) > 0) {
      throw new CategoryError(
        'HAS_DOCUMENTS',
        'Category cannot be deleted while it still contains documents.'
      );
    }

    await db.runAsync(`DELETE FROM categories WHERE id = ?;`, [id]);
  });
}
