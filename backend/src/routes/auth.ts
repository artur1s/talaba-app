import { Router } from 'express';
import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { config } from '../config';
import { pool } from '../db';
import { HttpError } from '../middleware/error';
import { authenticate, signToken, type Role } from '../middleware/auth';
import { wrap } from '../middleware/wrap';
import { getRegistry } from '../services/studentRegistry';

export const authRouter = Router();

// bcrypt only uses the first 72 bytes of a password, so longer passwords are rejected.
const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

type UserRow = {
  id: number; email: string; role: Role; password_hash: string;
  university: string | null; verified_at: Date | null; business_id: number | null;
};

// What the API shows about a user. Never includes the password hash or the student number.
function publicUser(u: Pick<UserRow, 'id' | 'email' | 'role' | 'university' | 'verified_at' | 'business_id'>) {
  return {
    id: u.id, email: u.email, role: u.role,
    verified: u.verified_at !== null, university: u.university, businessId: u.business_id,
  };
}

const USER_COLUMNS = 'id, email, role, university, verified_at, business_id';

// Compared against when the email is unknown, so response time does not reveal whether it exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', config.bcryptCost);

// Built once. Replace the registry here when real HEMIS access exists.
const registry = getRegistry();

authRouter.post(
  '/register',
  wrap(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const hash = await bcrypt.hash(password, config.bcryptCost);
    // The role is never taken from the request: public registration always creates a student.
    const { rows } = await pool.query<UserRow>(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING ${USER_COLUMNS}`,
      [email, hash],
    );
    const user = publicUser(rows[0]);
    res.status(201).json({ token: signToken({ id: user.id, role: user.role }), user });
  }),
);

authRouter.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const { rows } = await pool.query<UserRow>(
      `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE email = $1`,
      [email],
    );
    const found = rows[0];
    const ok = await bcrypt.compare(password, found ? found.password_hash : DUMMY_HASH);
    if (!found || !ok) throw new HttpError(401, 'Invalid email or password');
    const user = publicUser(found);
    res.json({ token: signToken({ id: user.id, role: user.role }), user });
  }),
);

authRouter.get(
  '/me',
  authenticate,
  wrap(async (req, res) => {
    const { rows } = await pool.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [req.user!.id]);
    if (!rows[0]) throw new HttpError(401, 'Account no longer exists');
    res.json(publicUser(rows[0]));
  }),
);

// Links the account to a student number found in the (mock) register.
authRouter.post(
  '/verify-student',
  authenticate,
  wrap(async (req, res) => {
    const { studentNumber } = z
      .object({ studentNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,30}$/, 'Invalid student number format') })
      .parse(req.body);

    const record = await registry.lookup(studentNumber);
    // One message for "unknown" and "inactive" so the answer does not reveal which numbers exist.
    if (!record || !record.active) throw new HttpError(422, 'Student number could not be verified');

    try {
      const { rows } = await pool.query<UserRow>(
        `UPDATE users SET student_number = $2, university = $3, verified_at = now()
          WHERE id = $1 RETURNING ${USER_COLUMNS}`,
        [req.user!.id, studentNumber, record.university],
      );
      if (!rows[0]) throw new HttpError(401, 'Account no longer exists');
      res.json(publicUser(rows[0]));
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw new HttpError(409, 'This student number is already linked to another account');
      }
      throw err;
    }
  }),
);

// Account deletion (data minimisation): requires the password; favourites are removed with it.
authRouter.delete(
  '/me',
  authenticate,
  wrap(async (req, res) => {
    const { password } = z.object({ password: z.string().min(1).max(72) }).parse(req.body);
    const { rows } = await pool.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [req.user!.id]);
    if (!rows[0]) throw new HttpError(401, 'Account no longer exists');
    if (!(await bcrypt.compare(password, rows[0].password_hash))) throw new HttpError(403, 'Wrong password');
    await pool.query('DELETE FROM users WHERE id = $1', [req.user!.id]);
    res.status(204).end();
  }),
);
