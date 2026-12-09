import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { HttpError } from '../middleware/error';
import { authenticate } from '../middleware/auth';
import { wrap } from '../middleware/wrap';
import { ACTIVE, SUMMARY_COLUMNS } from './public';

export const favouritesRouter = Router();
favouritesRouter.use(authenticate);

const idParam = z.coerce.number().int().positive();

// Favourites that are still visible (approved and inside their dates), newest first.
favouritesRouter.get(
  '/',
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT ${SUMMARY_COLUMNS}
         FROM favourites f
         JOIN discounts d ON d.id = f.discount_id
         JOIN businesses b ON b.id = d.business_id
         JOIN categories c ON c.id = d.category_id
        WHERE f.user_id = $1 AND ${ACTIVE}
        ORDER BY f.created_at DESC`,
      [req.user!.id],
    );
    res.json(rows);
  }),
);

favouritesRouter.put(
  '/:discountId',
  wrap(async (req, res) => {
    const discountId = idParam.parse(req.params.discountId);
    const visible = await pool.query(`SELECT 1 FROM discounts d WHERE d.id = $1 AND ${ACTIVE}`, [discountId]);
    if (visible.rowCount === 0) throw new HttpError(404, 'Discount not found');
    await pool.query(
      'INSERT INTO favourites (user_id, discount_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user!.id, discountId],
    );
    res.status(204).end();
  }),
);

favouritesRouter.delete(
  '/:discountId',
  wrap(async (req, res) => {
    const discountId = idParam.parse(req.params.discountId);
    await pool.query('DELETE FROM favourites WHERE user_id = $1 AND discount_id = $2', [req.user!.id, discountId]);
    res.status(204).end();
  }),
);
