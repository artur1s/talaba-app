import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { HttpError } from '../middleware/error';
import { authenticate, requireRole } from '../middleware/auth';
import { wrap } from '../middleware/wrap';
import { datesInOrder, datesMessage, discountFields, UPDATE_FIELDS_SQL } from '../validation';

export const businessRouter = Router();

// Only accounts with the business role may use these routes, and only for their own business.
businessRouter.use(authenticate, requireRole('business'));

const createBody = z.object(discountFields).refine(datesInOrder, datesMessage);

const patchBody = z
  .object({
    categoryId: discountFields.categoryId.optional(),
    title: discountFields.title.optional(),
    description: z.string().trim().max(2000).optional(),
    conditions: z.string().trim().max(2000).optional(),
    valueText: discountFields.valueText.optional(),
    startDate: discountFields.startDate.optional(),
    endDate: discountFields.endDate.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' })
  .refine(datesInOrder, datesMessage);

const idParam = z.coerce.number().int().positive();

async function ownBusinessId(userId: number): Promise<number> {
  const { rows } = await pool.query<{ business_id: number | null }>(
    'SELECT business_id FROM users WHERE id = $1',
    [userId],
  );
  const id = rows[0]?.business_id;
  if (!id) throw new HttpError(403, 'This account is not linked to a business');
  return id;
}

businessRouter.get(
  '/discounts',
  wrap(async (req, res) => {
    const businessId = await ownBusinessId(req.user!.id);
    const { rows } = await pool.query(
      `SELECT d.id, d.title, d.description, d.conditions, d.value_text AS "valueText", d.status,
              d.start_date AS "startDate", d.end_date AS "endDate", d.created_at AS "createdAt",
              c.id AS "categoryId", c.name AS category,
              b.id AS "businessId", b.name AS business, b.city
         FROM discounts d
         JOIN businesses b ON b.id = d.business_id
         JOIN categories c ON c.id = d.category_id
        WHERE d.business_id = $1
        ORDER BY d.created_at DESC, d.id DESC
        LIMIT 200`,
      [businessId],
    );
    res.json(rows);
  }),
);

// A submitted offer always starts as "pending": an administrator must approve it before students see it.
businessRouter.post(
  '/discounts',
  wrap(async (req, res) => {
    const businessId = await ownBusinessId(req.user!.id);
    const d = createBody.parse(req.body);
    const { rows } = await pool.query(
      `INSERT INTO discounts
         (business_id, category_id, title, description, conditions, value_text, start_date, end_date, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9)
       RETURNING id, title, status`,
      [businessId, d.categoryId, d.title, d.description, d.conditions, d.valueText, d.startDate, d.endDate, req.user!.id],
    );
    res.status(201).json(rows[0]);
  }),
);

// Editing an offer sends it back to review, so a business cannot change an approved offer unnoticed.
businessRouter.patch(
  '/discounts/:id',
  wrap(async (req, res) => {
    const businessId = await ownBusinessId(req.user!.id);
    const id = idParam.parse(req.params.id);
    const p = patchBody.parse(req.body);
    const { rows } = await pool.query(
      `UPDATE discounts SET ${UPDATE_FIELDS_SQL}, status = 'pending', approved_by = NULL
        WHERE id = $1 AND business_id = $2
        RETURNING id, title, status`,
      [id, businessId, p.categoryId ?? null, p.title ?? null, p.description ?? null,
       p.conditions ?? null, p.valueText ?? null, p.startDate ?? null, p.endDate ?? null],
    );
    // 404 (not 403) also when the discount belongs to another business: its existence is not revealed.
    if (!rows[0]) throw new HttpError(404, 'Discount not found');
    res.json(rows[0]);
  }),
);
