import { Router } from 'express';
import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { config } from '../config';
import { pool } from '../db';
import { HttpError } from '../middleware/error';
import { authenticate, requireRole } from '../middleware/auth';
import { wrap } from '../middleware/wrap';
import { datesInOrder, datesMessage, discountFields, UPDATE_FIELDS_SQL } from '../validation';

export const adminRouter = Router();

// Every route below requires a valid token AND the admin role.
adminRouter.use(authenticate, requireRole('admin'));

const businessBody = z.object({
  name: z.string().trim().min(1).max(150),
  city: z.string().trim().min(1).max(100),
  address: z.string().trim().max(250).optional(),
});

const discountBody = z
  .object({ businessId: z.number().int().positive(), ...discountFields, approve: z.boolean().default(false) })
  .refine(datesInOrder, datesMessage);

// Partial update: only the fields that are sent change.
const discountPatch = z
  .object({
    businessId: z.number().int().positive().optional(),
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

const accountBody = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(72),
  businessId: z.number().int().positive(),
});

const statusBody = z.object({ status: z.enum(['approved', 'rejected']) });
const statusQuery = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
});
const idParam = z.coerce.number().int().positive();

adminRouter.get(
  '/businesses',
  wrap(async (_req, res) => {
    const { rows } = await pool.query('SELECT id, name, city, address FROM businesses ORDER BY name');
    res.json(rows);
  }),
);

adminRouter.post(
  '/businesses',
  wrap(async (req, res) => {
    const b = businessBody.parse(req.body);
    const { rows } = await pool.query(
      'INSERT INTO businesses (name, city, address) VALUES ($1, $2, $3) RETURNING id, name, city, address',
      [b.name, b.city, b.address ?? null],
    );
    res.status(201).json(rows[0]);
  }),
);

// Creates a login for a business so it can submit its own offers. The admin passes the password on.
adminRouter.post(
  '/business-accounts',
  wrap(async (req, res) => {
    const a = accountBody.parse(req.body);
    const hash = await bcrypt.hash(a.password, config.bcryptCost);
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, role, business_id) VALUES ($1, $2, 'business', $3)
       RETURNING id, email, business_id AS "businessId"`,
      [a.email, hash, a.businessId],
    );
    res.status(201).json(rows[0]);
  }),
);

adminRouter.get(
  '/discounts',
  wrap(async (req, res) => {
    const { status } = statusQuery.parse(req.query);
    const { rows } = await pool.query(
      `SELECT d.id, d.title, d.description, d.conditions, d.value_text AS "valueText", d.status,
              d.start_date AS "startDate", d.end_date AS "endDate",
              d.created_at AS "createdAt",
              c.id AS "categoryId", c.name AS category,
              b.id AS "businessId", b.name AS business, b.city
         FROM discounts d
         JOIN businesses b ON b.id = d.business_id
         JOIN categories c ON c.id = d.category_id
        WHERE d.status = $1
        ORDER BY d.created_at DESC, d.id DESC
        LIMIT 200`,
      [status],
    );
    res.json(rows);
  }),
);

adminRouter.post(
  '/discounts',
  wrap(async (req, res) => {
    const d = discountBody.parse(req.body);
    const adminId = req.user!.id;
    const { rows } = await pool.query(
      `INSERT INTO discounts
         (business_id, category_id, title, description, conditions, value_text,
          start_date, end_date, status, created_by, approved_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, title, status`,
      [
        d.businessId, d.categoryId, d.title, d.description, d.conditions, d.valueText,
        d.startDate, d.endDate,
        d.approve ? 'approved' : 'pending',
        adminId,
        d.approve ? adminId : null,
      ],
    );
    res.status(201).json(rows[0]);
  }),
);

// Edit an existing discount. The status is left as it is (use the status route to approve or reject).
adminRouter.patch(
  '/discounts/:id',
  wrap(async (req, res) => {
    const id = idParam.parse(req.params.id);
    const p = discountPatch.parse(req.body);
    const { rows } = await pool.query(
      `UPDATE discounts SET business_id = COALESCE($2::int, business_id), ${UPDATE_FIELDS_SQL}
        WHERE id = $1
        RETURNING id, title, status`,
      [id, p.businessId ?? null, p.categoryId ?? null, p.title ?? null, p.description ?? null,
       p.conditions ?? null, p.valueText ?? null, p.startDate ?? null, p.endDate ?? null],
    );
    if (!rows[0]) throw new HttpError(404, 'Discount not found');
    res.json(rows[0]);
  }),
);

adminRouter.patch(
  '/discounts/:id/status',
  wrap(async (req, res) => {
    const id = idParam.parse(req.params.id);
    const { status } = statusBody.parse(req.body);
    const { rows } = await pool.query(
      `UPDATE discounts SET status = $2, approved_by = $3
        WHERE id = $1
        RETURNING id, title, status`,
      [id, status, status === 'approved' ? req.user!.id : null],
    );
    if (!rows[0]) throw new HttpError(404, 'Discount not found');
    res.json(rows[0]);
  }),
);
