import { Router } from 'express';
import { z } from 'zod';
import { pool, TODAY_SQL } from '../db';
import { HttpError } from '../middleware/error';
import { wrap } from '../middleware/wrap';

export const publicRouter = Router();

// A discount is visible only if an administrator approved it and today is inside its dates.
// Expired offers disappear automatically, because the date is checked on every query.
export const ACTIVE = `d.status = 'approved' AND d.start_date <= ${TODAY_SQL} AND d.end_date >= ${TODAY_SQL}`;

export const SUMMARY_COLUMNS = `
  d.id,
  d.title,
  d.value_text AS "valueText",
  d.start_date AS "startDate",
  d.end_date AS "endDate",
  c.id AS "categoryId",
  c.name AS category,
  b.name AS business,
  b.city`;

const listQuery = z.object({
  category: z.coerce.number().int().positive().optional(),
  city: z.string().trim().min(1).max(100).optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

const idParam = z.coerce.number().int().positive();

// Escapes the LIKE wildcards so that "%" or "_" typed by a user are matched literally.
export function likePattern(q: string): string {
  return '%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
}

publicRouter.get(
  '/categories',
  wrap(async (_req, res) => {
    const { rows } = await pool.query('SELECT id, name FROM categories ORDER BY name');
    res.json(rows);
  }),
);

publicRouter.get(
  '/cities',
  wrap(async (_req, res) => {
    const { rows } = await pool.query<{ city: string }>(
      `SELECT DISTINCT b.city
         FROM discounts d JOIN businesses b ON b.id = d.business_id
        WHERE ${ACTIVE}
        ORDER BY b.city`,
    );
    res.json(rows.map((r) => r.city));
  }),
);

publicRouter.get(
  '/discounts',
  wrap(async (req, res) => {
    const { category, city, q } = listQuery.parse(req.query);
    const { rows } = await pool.query(
      `SELECT ${SUMMARY_COLUMNS}
         FROM discounts d
         JOIN businesses b ON b.id = d.business_id
         JOIN categories c ON c.id = d.category_id
        WHERE ${ACTIVE}
          AND ($1::int IS NULL OR d.category_id = $1::int)
          AND ($2::text IS NULL OR lower(b.city) = lower($2::text))
          AND ($3::text IS NULL
               OR d.title ILIKE $3::text ESCAPE '\\'
               OR b.name ILIKE $3::text ESCAPE '\\'
               OR d.description ILIKE $3::text ESCAPE '\\')
        ORDER BY d.end_date ASC, d.id DESC
        LIMIT 100`,
      [category ?? null, city ?? null, q ? likePattern(q) : null],
    );
    res.json(rows);
  }),
);

publicRouter.get(
  '/discounts/:id',
  wrap(async (req, res) => {
    const id = idParam.parse(req.params.id);
    const { rows } = await pool.query(
      `SELECT ${SUMMARY_COLUMNS}, d.description, d.conditions, b.address
         FROM discounts d
         JOIN businesses b ON b.id = d.business_id
         JOIN categories c ON c.id = d.category_id
        WHERE d.id = $1 AND ${ACTIVE}`,
      [id],
    );
    if (!rows[0]) throw new HttpError(404, 'Discount not found');
    res.json(rows[0]);
  }),
);
