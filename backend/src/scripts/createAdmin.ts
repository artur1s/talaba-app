import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { config } from '../config';
import { pool } from '../db';

// Usage: npm run create-admin -- admin@example.test "a-strong-password"
// Administrators can only be created here (or by the seed); public registration makes students.
async function main() {
  const [emailArg, passwordArg] = process.argv.slice(2);
  const { email, password } = z
    .object({
      email: z.string().trim().toLowerCase().email(),
      password: z.string().min(8).max(72),
    })
    .parse({ email: emailArg, password: passwordArg });

  const hash = await bcrypt.hash(password, config.bcryptCost);
  await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin')
     ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = EXCLUDED.password_hash`,
    [email, hash],
  );
  console.log(`Admin account ready: ${email}`);
}

main()
  .then(() => pool.end())
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
