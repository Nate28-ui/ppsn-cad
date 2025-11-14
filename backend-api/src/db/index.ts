import 'dotenv/config';
import { Pool } from 'pg';

// Load connection string from .env
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL not set');
}

// Create a connection pool
export const pool = new Pool({
  connectionString
});

// Simple wrapper for running SQL queries
export async function query(text: string, params?: any[]) {
  return pool.query(text, params);
}
