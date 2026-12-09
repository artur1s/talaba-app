// Integration tests: need a PostgreSQL database whose name contains "test" (see README).
import request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { pool, TODAY_SQL } from '../src/db';
import { migrate } from '../src/scripts/migrate';

const app = createApp();

let foodId: number;
let bookId: number;
let tashkentBizId: number;
let samarkandBizId: number;
let adminToken: string;
let studentToken: string;

async function insertDiscount(o: {
  title: string; businessId: number; categoryId: number;
  status?: string; startOffset?: number; endOffset?: number; description?: string;
}): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO discounts (business_id, category_id, title, description, value_text, start_date, end_date, status)
     VALUES ($1, $2, $3, $4, '10%', ${TODAY_SQL} + $5::int, ${TODAY_SQL} + $6::int, $7) RETURNING id`,
    [o.businessId, o.categoryId, o.title, o.description ?? '', o.startOffset ?? -1, o.endOffset ?? 10, o.status ?? 'approved'],
  );
  return rows[0].id;
}

const ids: Record<string, number> = {};

beforeAll(async () => {
  const dbName = new URL(process.env.DATABASE_URL as string).pathname;
  if (!dbName.includes('test')) {
    throw new Error(`Refusing to run: database "${dbName}" does not look like a test database`);
  }
  await migrate();
  await pool.query('TRUNCATE users, discounts, businesses, categories, student_registry RESTART IDENTITY CASCADE');
  await pool.query(`INSERT INTO student_registry (student_number, university, active) VALUES
    ('STU-1001', 'Demo University', true), ('STU-1002', 'Demo University', true), ('STU-9999', 'Demo University', false)`);

  foodId = (await pool.query('INSERT INTO categories (name) VALUES ($1) RETURNING id', ['Food'])).rows[0].id;
  bookId = (await pool.query('INSERT INTO categories (name) VALUES ($1) RETURNING id', ['Books'])).rows[0].id;
  tashkentBizId = (await pool.query("INSERT INTO businesses (name, city) VALUES ('Cafe T', 'Tashkent') RETURNING id")).rows[0].id;
  samarkandBizId = (await pool.query("INSERT INTO businesses (name, city) VALUES ('Shop S', 'Samarkand') RETURNING id")).rows[0].id;

  ids.coffee = await insertDiscount({ title: 'Coffee deal', businessId: tashkentBizId, categoryId: foodId });
  ids.book = await insertDiscount({ title: 'Book deal 50%', businessId: samarkandBizId, categoryId: bookId, description: 'half price' });
  ids.expired = await insertDiscount({ title: 'Old deal', businessId: tashkentBizId, categoryId: foodId, startOffset: -20, endOffset: -1 });
  ids.future = await insertDiscount({ title: 'Future deal', businessId: tashkentBizId, categoryId: foodId, startOffset: 5, endOffset: 20 });
  ids.pending = await insertDiscount({ title: 'Pending deal', businessId: tashkentBizId, categoryId: foodId, status: 'pending' });
  ids.rejected = await insertDiscount({ title: 'Rejected deal', businessId: tashkentBizId, categoryId: foodId, status: 'rejected' });

  await pool.query(`INSERT INTO users (email, password_hash, role) VALUES ('admin@test.example', $1, 'admin')`, [
    bcrypt.hashSync('AdminPass123', 4),
  ]);
  const login = await request(app).post('/auth/login').send({ email: 'admin@test.example', password: 'AdminPass123' });
  adminToken = login.body.token;

  const reg = await request(app).post('/auth/register').send({ email: 'Student@Test.Example', password: 'StudentPass1' });
  studentToken = reg.body.token;
});

afterAll(async () => {
  await pool.end();
});

describe('public discounts', () => {
  it('lists only approved, currently valid discounts', async () => {
    const res = await request(app).get('/discounts');
    expect(res.status).toBe(200);
    const titles = res.body.map((d: { title: string }) => d.title).sort();
    expect(titles).toEqual(['Book deal 50%', 'Coffee deal']);
  });

  it('filters by category, city and text, and combines filters', async () => {
    const byCategory = await request(app).get(`/discounts?category=${foodId}`);
    expect(byCategory.body.map((d: { title: string }) => d.title)).toEqual(['Coffee deal']);

    const byCity = await request(app).get('/discounts?city=samarkand');
    expect(byCity.body.map((d: { title: string }) => d.title)).toEqual(['Book deal 50%']);

    const byText = await request(app).get('/discounts?q=coffee');
    expect(byText.body).toHaveLength(1);

    const none = await request(app).get(`/discounts?category=${foodId}&city=Samarkand`);
    expect(none.body).toEqual([]);
  });

  it('treats % in a search as a literal character', async () => {
    const res = await request(app).get('/discounts?q=' + encodeURIComponent('50%'));
    expect(res.body).toHaveLength(1);
    const all = await request(app).get('/discounts?q=' + encodeURIComponent('%'));
    expect(all.body).toHaveLength(1); // only the title that really contains "%"
  });

  it('rejects an invalid category value', async () => {
    const res = await request(app).get('/discounts?category=abc');
    expect(res.status).toBe(400);
  });

  it('returns details of a visible discount and 404 for hidden ones', async () => {
    const ok = await request(app).get(`/discounts/${ids.coffee}`);
    expect(ok.status).toBe(200);
    expect(ok.body).toHaveProperty('conditions');
    for (const key of ['expired', 'future', 'pending', 'rejected']) {
      const res = await request(app).get(`/discounts/${ids[key]}`);
      expect(res.status).toBe(404);
    }
  });

  it('lists categories and cities of visible discounts', async () => {
    const cats = await request(app).get('/categories');
    expect(cats.body.map((c: { name: string }) => c.name)).toEqual(['Books', 'Food']);
    const cities = await request(app).get('/cities');
    expect(cities.body).toEqual(['Samarkand', 'Tashkent']);
  });
});

describe('authentication', () => {
  it('registers a student with a normalised email and logs in', async () => {
    const login = await request(app).post('/auth/login').send({ email: 'student@test.example', password: 'StudentPass1' });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('student');
    const me = await request(app).get('/auth/me').set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe('student@test.example');
  });

  it('does not let a client choose its own role', async () => {
    const res = await request(app).post('/auth/register').send({ email: 'sneaky@test.example', password: 'SneakyPass1', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');
  });

  it('rejects duplicate emails, weak passwords and wrong credentials', async () => {
    const dup = await request(app).post('/auth/register').send({ email: 'student@test.example', password: 'StudentPass1' });
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/auth/register').send({ email: 'x@test.example', password: 'short' });
    expect(weak.status).toBe(400);
    const wrong = await request(app).post('/auth/login').send({ email: 'student@test.example', password: 'WrongPass123' });
    expect(wrong.status).toBe(401);
    const unknown = await request(app).post('/auth/login').send({ email: 'nobody@test.example', password: 'WrongPass123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error).toBe(wrong.body.error);
  });

  it('protects /auth/me', async () => {
    expect((await request(app).get('/auth/me')).status).toBe(401);
  });
});

describe('admin API and approval workflow', () => {
  it('requires a token and the admin role', async () => {
    expect((await request(app).get('/admin/discounts')).status).toBe(401);
    const asStudent = await request(app).get('/admin/discounts').set('Authorization', `Bearer ${studentToken}`);
    expect(asStudent.status).toBe(403);
    const asAdmin = await request(app).get('/admin/discounts').set('Authorization', `Bearer ${adminToken}`);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.map((d: { title: string }) => d.title)).toEqual(['Pending deal']);
  });

  it('a student cannot create or approve discounts', async () => {
    const create = await request(app).post('/admin/discounts').set('Authorization', `Bearer ${studentToken}`).send({});
    expect(create.status).toBe(403);
    const approve = await request(app).patch(`/admin/discounts/${ids.pending}/status`).set('Authorization', `Bearer ${studentToken}`).send({ status: 'approved' });
    expect(approve.status).toBe(403);
  });

  it('a new discount stays hidden until an admin approves it', async () => {
    const auth = { Authorization: `Bearer ${adminToken}` };
    const created = await request(app).post('/admin/discounts').set(auth).send({
      businessId: tashkentBizId, categoryId: foodId, title: 'Admin-created deal', valueText: '25%',
      startDate: '2020-01-01', endDate: '2099-12-31',
    });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('pending');

    const before = await request(app).get(`/discounts/${created.body.id}`);
    expect(before.status).toBe(404);

    const approved = await request(app).patch(`/admin/discounts/${created.body.id}/status`).set(auth).send({ status: 'approved' });
    expect(approved.status).toBe(200);
    const after = await request(app).get(`/discounts/${created.body.id}`);
    expect(after.status).toBe(200);

    const rejected = await request(app).patch(`/admin/discounts/${created.body.id}/status`).set(auth).send({ status: 'rejected' });
    expect(rejected.status).toBe(200);
    expect((await request(app).get(`/discounts/${created.body.id}`)).status).toBe(404);
  });

  it('validates input and returns 404 for unknown discounts', async () => {
    const auth = { Authorization: `Bearer ${adminToken}` };
    const badDates = await request(app).post('/admin/discounts').set(auth).send({
      businessId: tashkentBizId, categoryId: foodId, title: 'Bad dates', valueText: '5%',
      startDate: '2026-02-10', endDate: '2026-02-01',
    });
    expect(badDates.status).toBe(400);
    const badBusiness = await request(app).post('/admin/discounts').set(auth).send({
      businessId: 99999, categoryId: foodId, title: 'No business', valueText: '5%',
      startDate: '2026-01-01', endDate: '2026-02-01',
    });
    expect(badBusiness.status).toBe(400);
    const missing = await request(app).patch('/admin/discounts/99999/status').set(auth).send({ status: 'approved' });
    expect(missing.status).toBe(404);
  });

  it('lets an admin create a business', async () => {
    const res = await request(app).post('/admin/businesses').set('Authorization', `Bearer ${adminToken}`).send({ name: 'New Biz', city: 'Bukhara' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('New Biz');
  });
});

describe('student verification', () => {
  const auth = () => ({ Authorization: `Bearer ${studentToken}` });

  it('requires a login', async () => {
    expect((await request(app).post('/auth/verify-student').send({ studentNumber: 'STU-1001' })).status).toBe(401);
  });

  it('rejects unknown, inactive and badly formatted numbers with the same message for the first two', async () => {
    const unknown = await request(app).post('/auth/verify-student').set(auth()).send({ studentNumber: 'STU-0000' });
    const inactive = await request(app).post('/auth/verify-student').set(auth()).send({ studentNumber: 'STU-9999' });
    expect(unknown.status).toBe(422);
    expect(inactive.status).toBe(422);
    expect(inactive.body.error).toBe(unknown.body.error);
    const bad = await request(app).post('/auth/verify-student').set(auth()).send({ studentNumber: "x'; DROP" });
    expect(bad.status).toBe(400);
  });

  it('verifies a valid number, shows it in /auth/me and never exposes the number', async () => {
    const res = await request(app).post('/auth/verify-student').set(auth()).send({ studentNumber: 'stu-1001' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ verified: true, university: 'Demo University' });
    expect(JSON.stringify(res.body)).not.toContain('STU-1001');
    const me = await request(app).get('/auth/me').set(auth());
    expect(me.body.verified).toBe(true);
  });

  it('does not let a second account use the same student number', async () => {
    const other = await request(app).post('/auth/register').send({ email: 'other@test.example', password: 'OtherPass123' });
    const res = await request(app).post('/auth/verify-student').set('Authorization', `Bearer ${other.body.token}`).send({ studentNumber: 'STU-1001' });
    expect(res.status).toBe(409);
  });
});

describe('favourites', () => {
  const auth = () => ({ Authorization: `Bearer ${studentToken}` });

  it('requires a login', async () => {
    expect((await request(app).get('/favourites')).status).toBe(401);
  });

  it('adds, lists and removes favourites (adding twice is harmless)', async () => {
    expect((await request(app).put(`/favourites/${ids.coffee}`).set(auth())).status).toBe(204);
    expect((await request(app).put(`/favourites/${ids.coffee}`).set(auth())).status).toBe(204);
    const list = await request(app).get('/favourites').set(auth());
    expect(list.body.map((d: { id: number }) => d.id)).toEqual([ids.coffee]);
    expect((await request(app).delete(`/favourites/${ids.coffee}`).set(auth())).status).toBe(204);
    expect((await request(app).get('/favourites').set(auth())).body).toEqual([]);
  });

  it('cannot favourite hidden discounts', async () => {
    expect((await request(app).put(`/favourites/${ids.pending}`).set(auth())).status).toBe(404);
    expect((await request(app).put(`/favourites/${ids.expired}`).set(auth())).status).toBe(404);
  });
});

describe('account deletion', () => {
  it('requires the correct password and then removes the account', async () => {
    const reg = await request(app).post('/auth/register').send({ email: 'todelete@test.example', password: 'DeleteMe1234' });
    const token = reg.body.token;
    const wrong = await request(app).delete('/auth/me').set('Authorization', `Bearer ${token}`).send({ password: 'WrongPass123' });
    expect(wrong.status).toBe(403);
    const ok = await request(app).delete('/auth/me').set('Authorization', `Bearer ${token}`).send({ password: 'DeleteMe1234' });
    expect(ok.status).toBe(204);
    const login = await request(app).post('/auth/login').send({ email: 'todelete@test.example', password: 'DeleteMe1234' });
    expect(login.status).toBe(401);
    expect((await request(app).get('/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });
});

describe('admin editing', () => {
  const auth = () => ({ Authorization: `Bearer ${adminToken}` });

  it('edits only the fields that are sent and keeps the status', async () => {
    const res = await request(app).patch(`/admin/discounts/${ids.coffee}`).set(auth()).send({ title: 'Coffee deal (edited)' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Coffee deal (edited)', status: 'approved' });
    const detail = await request(app).get(`/discounts/${ids.coffee}`);
    expect(detail.body.title).toBe('Coffee deal (edited)');
    expect(detail.body.valueText).toBe('10%'); // untouched
  });

  it('rejects empty edits, bad dates and unknown discounts; students cannot edit', async () => {
    expect((await request(app).patch(`/admin/discounts/${ids.coffee}`).set(auth()).send({})).status).toBe(400);
    expect((await request(app).patch(`/admin/discounts/${ids.coffee}`).set(auth()).send({ startDate: '2090-01-01' })).status).toBe(400); // DB check: end before start
    expect((await request(app).patch('/admin/discounts/99999').set(auth()).send({ title: 'x' })).status).toBe(404);
    const asStudent = await request(app).patch(`/admin/discounts/${ids.coffee}`).set('Authorization', `Bearer ${studentToken}`).send({ title: 'x' });
    expect(asStudent.status).toBe(403);
  });
});

describe('business accounts and submissions', () => {
  let bizToken: string;
  const biz = () => ({ Authorization: `Bearer ${bizToken}` });
  const admin = () => ({ Authorization: `Bearer ${adminToken}` });

  it('only an admin can create a business account', async () => {
    const body = { email: 'biz@test.example', password: 'BizPass1234', businessId: tashkentBizId };
    expect((await request(app).post('/admin/business-accounts').set('Authorization', `Bearer ${studentToken}`).send(body)).status).toBe(403);
    const created = await request(app).post('/admin/business-accounts').set(admin()).send(body);
    expect(created.status).toBe(201);
    expect(created.body.businessId).toBe(tashkentBizId);
    expect((await request(app).post('/admin/business-accounts').set(admin()).send(body)).status).toBe(409);
    const login = await request(app).post('/auth/login').send({ email: body.email, password: body.password });
    expect(login.body.user).toMatchObject({ role: 'business', businessId: tashkentBizId });
    bizToken = login.body.token;
  });

  it('students and anonymous users cannot use the business routes', async () => {
    expect((await request(app).get('/business/discounts')).status).toBe(401);
    expect((await request(app).get('/business/discounts').set('Authorization', `Bearer ${studentToken}`)).status).toBe(403);
  });

  it('a business cannot use the admin routes', async () => {
    expect((await request(app).get('/admin/discounts').set(biz())).status).toBe(403);
  });

  it('a submitted offer is pending and hidden until an admin approves it', async () => {
    const created = await request(app).post('/business/discounts').set(biz()).send({
      categoryId: foodId, title: 'Business offer', valueText: '12%', startDate: '2020-01-01', endDate: '2099-12-31',
    });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('pending');
    expect((await request(app).get(`/discounts/${created.body.id}`)).status).toBe(404);

    const mine = await request(app).get('/business/discounts').set(biz());
    expect(mine.body.map((d: { id: number }) => d.id)).toContain(created.body.id);

    await request(app).patch(`/admin/discounts/${created.body.id}/status`).set(admin()).send({ status: 'approved' });
    expect((await request(app).get(`/discounts/${created.body.id}`)).status).toBe(200);
  });

  it('a business cannot choose another business or set its own status', async () => {
    const res = await request(app).post('/business/discounts').set(biz()).send({
      categoryId: foodId, title: 'Sneaky', valueText: '99%', startDate: '2020-01-01', endDate: '2099-12-31',
      businessId: samarkandBizId, status: 'approved',
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    const mine = await request(app).get('/business/discounts').set(biz());
    const sneaky = mine.body.find((d: { id: number }) => d.id === res.body.id);
    expect(sneaky.businessId).toBe(tashkentBizId);
  });

  it('editing sends an approved offer back to review, and other businesses’ offers are off limits', async () => {
    // ids.book belongs to the Samarkand business, not to this account
    expect((await request(app).patch(`/business/discounts/${ids.book}`).set(biz()).send({ title: 'Hijack' })).status).toBe(404);
    // ids.coffee belongs to this business and is approved
    expect((await request(app).get(`/discounts/${ids.coffee}`)).status).toBe(200);
    const edited = await request(app).patch(`/business/discounts/${ids.coffee}`).set(biz()).send({ valueText: '20%' });
    expect(edited.status).toBe(200);
    expect(edited.body.status).toBe('pending');
    expect((await request(app).get(`/discounts/${ids.coffee}`)).status).toBe(404);
    await request(app).patch(`/admin/discounts/${ids.coffee}/status`).set(admin()).send({ status: 'approved' });
    expect((await request(app).get(`/discounts/${ids.coffee}`)).body.valueText).toBe('20%');
  });

  it('validates submitted offers', async () => {
    const res = await request(app).post('/business/discounts').set(biz()).send({
      categoryId: foodId, title: 'Bad dates', valueText: '5%', startDate: '2026-02-10', endDate: '2026-02-01',
    });
    expect(res.status).toBe(400);
  });
});
