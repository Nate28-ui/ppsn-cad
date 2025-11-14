import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { pool } from './index';

async function runMigrations() {
  // Always load migrations from the source folder, not dist
  const migrationsDir = path.join(process.cwd(), 'src', 'db', 'migrations');

  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const fullPath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(fullPath, 'utf-8');
    console.log(`Running migration: ${file}`);
    await pool.query(sql);
  }
}

runMigrations()
  .then(() => {
    console.log('Migrations complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Migration error:', err);
    process.exit(1);
  });
