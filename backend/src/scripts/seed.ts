import * as bcrypt from 'bcryptjs';
import { config } from '../config';
import { pool, TODAY_SQL } from '../db';
import { migrate } from './migrate';

// Synthetic development data only: no real businesses, no real students.
const CATEGORIES = [
  'Food and cafes', 'Clothing', 'Books and study materials', 'Electronics',
  'Transport', 'Sports', 'Educational courses',
];

const BUSINESSES: Array<[string, string, string]> = [
  ['Demo Cafe', 'Tashkent', 'Sample Street 1'],
  ['Sample Canteen', 'Tashkent', 'Sample Street 2'],
  ['Sample Bookshop', 'Tashkent', 'Sample Street 3'],
  ['Demo Transit', 'Tashkent', 'Sample Street 4'],
  ['Sample Electronics', 'Tashkent', 'Sample Street 5'],
  ['Sample Language Center', 'Tashkent', 'Sample Street 6'],
  ['Demo Gym', 'Samarkand', 'Sample Avenue 1'],
  ['Sample Clothing', 'Samarkand', 'Sample Avenue 2'],
  ['Sample Gadgets', 'Samarkand', 'Sample Avenue 3'],
];

type Seed = {
  business: string; category: string; title: string; value: string;
  description: string; conditions: string;
  startOffset: number; endOffset: number; status: 'approved' | 'pending' | 'rejected';
};

// Offsets are days relative to today, so the data stays valid whenever you run the seed.
const DISCOUNTS: Seed[] = [
  { business: 'Demo Cafe', category: 'Food and cafes', title: '15% off all drinks', value: '15%', description: 'Coffee, tea and cold drinks.', conditions: 'Show a student ID. Not combined with other offers.', startOffset: -10, endOffset: 30, status: 'approved' },
  { business: 'Sample Canteen', category: 'Food and cafes', title: 'Student lunch set', value: '20%', description: 'Soup, main course and a drink.', conditions: 'Weekdays 12:00-15:00.', startOffset: -5, endOffset: 20, status: 'approved' },
  { business: 'Sample Bookshop', category: 'Books and study materials', title: '10% off books', value: '10%', description: 'All books in the store.', conditions: 'Student ID required.', startOffset: -30, endOffset: 60, status: 'approved' },
  { business: 'Sample Bookshop', category: 'Books and study materials', title: 'Notebooks and stationery', value: '20%', description: 'Notebooks, pens and folders.', conditions: 'While stock lasts.', startOffset: -3, endOffset: 10, status: 'approved' },
  { business: 'Demo Transit', category: 'Transport', title: 'Student monthly pass', value: '30%', description: 'City bus pass for one month.', conditions: 'Valid student ID and passport.', startOffset: -20, endOffset: 90, status: 'approved' },
  { business: 'Sample Electronics', category: 'Electronics', title: '5% off laptops', value: '5%', description: 'Selected laptop models.', conditions: 'One laptop per student.', startOffset: -5, endOffset: 30, status: 'approved' },
  { business: 'Sample Gadgets', category: 'Electronics', title: '10% off headphones', value: '10%', description: 'All headphones and earbuds.', conditions: 'Student ID required.', startOffset: -1, endOffset: 15, status: 'approved' },
  { business: 'Demo Gym', category: 'Sports', title: 'First month half price', value: '50%', description: 'Gym membership, first month.', conditions: 'New members only.', startOffset: -7, endOffset: 45, status: 'approved' },
  { business: 'Sample Clothing', category: 'Clothing', title: '12% off clothing', value: '12%', description: 'Regular-priced items.', conditions: 'Not valid on sale items.', startOffset: -2, endOffset: 14, status: 'approved' },
  { business: 'Sample Language Center', category: 'Educational courses', title: 'English course discount', value: '30%', description: 'Group courses, all levels.', conditions: 'Register with a student ID.', startOffset: -15, endOffset: 25, status: 'approved' },
  // Not visible to students: expired, not started yet, pending and rejected.
  { business: 'Demo Cafe', category: 'Food and cafes', title: 'Winter coffee promo (expired)', value: '25%', description: 'Ended yesterday.', conditions: '', startOffset: -40, endOffset: -1, status: 'approved' },
  { business: 'Sample Bookshop', category: 'Books and study materials', title: 'Spring book fair (not started)', value: '15%', description: 'Starts in ten days.', conditions: '', startOffset: 10, endOffset: 40, status: 'approved' },
  { business: 'Sample Canteen', category: 'Food and cafes', title: 'Pizza night (pending review)', value: '25%', description: 'Waiting for admin approval.', conditions: '', startOffset: 0, endOffset: 30, status: 'pending' },
  { business: 'Demo Gym', category: 'Sports', title: 'Yoga pass (pending review)', value: '40%', description: 'Waiting for admin approval.', conditions: '', startOffset: 0, endOffset: 30, status: 'pending' },
  { business: 'Sample Clothing', category: 'Clothing', title: 'Rejected example', value: '70%', description: 'Rejected by an admin.', conditions: '', startOffset: 0, endOffset: 30, status: 'rejected' },
];

async function main() {
  if (config.nodeEnv === 'production') {
    throw new Error('Refusing to seed demo data in production.');
  }
  await migrate();
  // Users are kept; only the catalogue tables are reset. DELETE (not TRUNCATE ... CASCADE) is used on purpose:
  // users reference businesses, and CASCADE would wipe the users table too.
  await pool.query('DELETE FROM discounts');
  await pool.query('DELETE FROM businesses');
  await pool.query('DELETE FROM categories');
  await pool.query('DELETE FROM student_registry');

  // Synthetic student numbers for the mock registry (used by the verification screen).
  await pool.query(
    `INSERT INTO student_registry (student_number, university, active) VALUES
       ('STU-1001', 'Demo University', true),
       ('STU-1002', 'Demo University', true),
       ('STU-1003', 'Sample Institute', true),
       ('STU-9999', 'Demo University', false)`,
  );

  const categoryIds = new Map<string, number>();
  for (const name of CATEGORIES) {
    const { rows } = await pool.query<{ id: number }>('INSERT INTO categories (name) VALUES ($1) RETURNING id', [name]);
    categoryIds.set(name, rows[0].id);
  }
  const businessIds = new Map<string, number>();
  for (const [name, city, address] of BUSINESSES) {
    const { rows } = await pool.query<{ id: number }>(
      'INSERT INTO businesses (name, city, address) VALUES ($1, $2, $3) RETURNING id', [name, city, address]);
    businessIds.set(name, rows[0].id);
  }
  for (const d of DISCOUNTS) {
    await pool.query(
      `INSERT INTO discounts (business_id, category_id, title, description, conditions, value_text, start_date, end_date, status)
       VALUES ($1, $2, $3, $4, $5, $6, ${TODAY_SQL} + $7::int, ${TODAY_SQL} + $8::int, $9)`,
      [businessIds.get(d.business), categoryIds.get(d.category), d.title, d.description, d.conditions,
       d.value, d.startOffset, d.endOffset, d.status],
    );
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const hash = await bcrypt.hash(adminPassword, config.bcryptCost);
    await pool.query(
      `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin')
       ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = EXCLUDED.password_hash`,
      [adminEmail, hash],
    );
    console.log(`Development admin ready: ${adminEmail}`);
  }
  const bizEmail = process.env.SEED_BUSINESS_EMAIL?.trim().toLowerCase();
  const bizPassword = process.env.SEED_BUSINESS_PASSWORD;
  if (bizEmail && bizPassword) {
    const hash = await bcrypt.hash(bizPassword, config.bcryptCost);
    await pool.query(
      `INSERT INTO users (email, password_hash, role, business_id) VALUES ($1, $2, 'business', $3)
       ON CONFLICT (email) DO UPDATE SET role = 'business', business_id = EXCLUDED.business_id, password_hash = EXCLUDED.password_hash`,
      [bizEmail, hash, businessIds.get('Demo Cafe')],
    );
    console.log(`Development business account ready (Demo Cafe): ${bizEmail}`);
  }
  console.log(`Seeded ${CATEGORIES.length} categories, ${BUSINESSES.length} businesses, ${DISCOUNTS.length} discounts.`);
}

main()
  .then(() => pool.end())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
