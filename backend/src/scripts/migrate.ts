import fs from 'fs';
import path from 'path';
import { pool } from '../db';

export async function migrate(): Promise<void> {
  const sql = fs.readFileSync(path.resolve(__dirname, '../../sql/schema.sql'), 'utf8');
  await pool.query(sql);
}

if (require.main === module) {
  migrate()
    .then(() => {
      console.log('Schema applied.');
      return pool.end();
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
