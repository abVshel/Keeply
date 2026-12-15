import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import { DATABASE_NAME, SCHEMA_DDL_STATEMENTS } from './schema';
import { seedDefaultCategories } from './seed';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let transactionQueue: Promise<unknown> = Promise.resolve();

/**
 * Opens and initializes the singleton Keeply SQLite database.
 * Enforces `PRAGMA foreign_keys = ON`, applies schema DDL, and seeds the 8 default categories.
 * Concurrent calls share the same initialization promise.
 */
export async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

    // Must be executed per-connection outside any explicit transaction
    await db.execAsync('PRAGMA foreign_keys = ON;');

    if (Platform.OS !== 'web') {
      await db.execAsync('PRAGMA journal_mode = WAL;');
    }

    await db.withTransactionAsync(async () => {
      for (const ddl of SCHEMA_DDL_STATEMENTS) {
        await db.execAsync(ddl);
      }
    });

    await seedDefaultCategories(db);

    dbInstance = db;
    return db;
  })();

  try {
    return await initPromise;
  } catch (error) {
    initPromise = null;
    throw error;
  }
}

/**
 * Returns the initialized SQLite database instance, initializing it on first access.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  return initDatabase();
}

/**
 * Executes an async database operation inside a serialized transaction on the primary
 * connection (preserving `PRAGMA foreign_keys = ON` and preventing interleaved async writes).
 */
export async function runInTransaction<T>(
  task: (db: SQLite.SQLiteDatabase) => Promise<T>
): Promise<T> {
  const db = await getDatabase();

  const run = async (): Promise<T> => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await task(db);
    });
    return result;
  };

  const nextOperation = transactionQueue.then(run, run);
  transactionQueue = nextOperation.catch(() => undefined);
  return nextOperation;
}

/**
 * Closes the active database connection and resets internal state (useful for tests/reset).
 */
export async function closeDatabase(): Promise<void> {
  if (initPromise) {
    try {
      await initPromise;
    } catch {
      // Ignore failed initialization when closing
    }
  }

  if (dbInstance) {
    await dbInstance.closeAsync();
    dbInstance = null;
  }
  initPromise = null;
}
