// Unit tests: no database needed.
import jwt from 'jsonwebtoken';
import { authenticate, requireRole, signToken, type AuthedRequest } from '../src/middleware/auth';
import { HttpError } from '../src/middleware/error';
import { likePattern } from '../src/routes/public';

function run(mw: (req: AuthedRequest, res: never, next: (e?: unknown) => void) => void, req: Partial<AuthedRequest>) {
  let result: unknown = 'not-called';
  mw(req as AuthedRequest, {} as never, (e) => {
    result = e;
  });
  return result;
}

describe('authenticate', () => {
  it('rejects a request without a token', () => {
    const err = run(authenticate, { headers: {} });
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(401);
  });

  it('rejects a malformed token', () => {
    const err = run(authenticate, { headers: { authorization: 'Bearer not-a-token' } });
    expect((err as HttpError).status).toBe(401);
  });

  it('rejects a token signed with another secret', () => {
    const bad = jwt.sign({ role: 'admin' }, 'another-secret-another-secret-123456', { subject: '1' });
    const err = run(authenticate, { headers: { authorization: `Bearer ${bad}` } });
    expect((err as HttpError).status).toBe(401);
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign({ role: 'student' }, process.env.JWT_SECRET as string, { subject: '1', expiresIn: -10 });
    const err = run(authenticate, { headers: { authorization: `Bearer ${expired}` } });
    expect((err as HttpError).status).toBe(401);
  });

  it('accepts a valid token and sets req.user', () => {
    const req: Partial<AuthedRequest> = { headers: { authorization: `Bearer ${signToken({ id: 7, role: 'student' })}` } };
    const err = run(authenticate, req);
    expect(err).toBeUndefined();
    expect(req.user).toEqual({ id: 7, role: 'student' });
  });
});

describe('requireRole', () => {
  it('returns 401 when there is no user', () => {
    const err = run(requireRole('admin'), {});
    expect((err as HttpError).status).toBe(401);
  });

  it('returns 403 for a student on an admin route', () => {
    const err = run(requireRole('admin'), { user: { id: 1, role: 'student' } });
    expect((err as HttpError).status).toBe(403);
  });

  it('lets an admin through', () => {
    const err = run(requireRole('admin'), { user: { id: 1, role: 'admin' } });
    expect(err).toBeUndefined();
  });
});

describe('likePattern', () => {
  it('escapes LIKE wildcards', () => {
    expect(likePattern('50%')).toBe('%50\\%%');
    expect(likePattern('a_b')).toBe('%a\\_b%');
    expect(likePattern('plain')).toBe('%plain%');
  });
});
