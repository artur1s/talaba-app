// Runs before every test file, so these values are in place before src/config.ts is imported.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-test-secret-test-secret-1234';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://app:app_dev_password@localhost:5432/discounts_test';
