import pg from 'pg';

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://pingboard:pingboard@localhost:5432/pingboard';

export const pool = new pg.Pool({ connectionString });

pool.on('error', (error) => {
  console.error('Database connection error:', error.message);
});

export const checkDatabase = async (): Promise<boolean> => {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
};