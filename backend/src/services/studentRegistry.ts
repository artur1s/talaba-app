import { pool } from '../db';

export type RegistryRecord = { university: string; active: boolean };

// The app only depends on this interface. A real HEMIS integration would be a new class that
// implements it. Whether HEMIS offers such access to third parties is NOT confirmed; it is
// investigated in the thesis. Until then the prototype uses the mock below.
export interface StudentRegistry {
  lookup(studentNumber: string): Promise<RegistryRecord | null>;
}

// Reads the synthetic student_registry table that the seed script fills.
class MockRegistry implements StudentRegistry {
  async lookup(studentNumber: string): Promise<RegistryRecord | null> {
    const { rows } = await pool.query<RegistryRecord>(
      'SELECT university, active FROM student_registry WHERE student_number = $1',
      [studentNumber],
    );
    return rows[0] ?? null;
  }
}

export function getRegistry(): StudentRegistry {
  const kind = process.env.STUDENT_REGISTRY ?? 'mock';
  if (kind === 'mock') return new MockRegistry();
  throw new Error(`Unsupported STUDENT_REGISTRY "${kind}". Only "mock" is implemented; real HEMIS access is not confirmed.`);
}
