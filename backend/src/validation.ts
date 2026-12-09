import { z } from 'zod';

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');

// Fields shared by administrators and businesses when they describe a discount.
export const discountFields = {
  categoryId: z.number().int().positive(),
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).default(''),
  conditions: z.string().trim().max(2000).default(''),
  valueText: z.string().trim().min(1).max(50),
  startDate: isoDate,
  endDate: isoDate,
};

export const datesInOrder = (v: { startDate?: string; endDate?: string }) =>
  !v.startDate || !v.endDate || v.endDate >= v.startDate;

export const datesMessage = { message: 'endDate must not be before startDate', path: ['endDate'] };

// SQL for updating only the fields that were sent (COALESCE keeps the old value for NULL).
export const UPDATE_FIELDS_SQL = `
  category_id = COALESCE($3::int, category_id),
  title       = COALESCE($4::text, title),
  description = COALESCE($5::text, description),
  conditions  = COALESCE($6::text, conditions),
  value_text  = COALESCE($7::text, value_text),
  start_date  = COALESCE($8::date, start_date),
  end_date    = COALESCE($9::date, end_date)`;
