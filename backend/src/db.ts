import { Pool, types } from 'pg';
import { config } from './config';

// Return DATE columns as plain 'YYYY-MM-DD' strings. Without this, node-postgres converts
// them to JS Date objects in the server's time zone and dates can shift by one day.
types.setTypeParser(1082, (value: string) => value);

export const pool = new Pool({ connectionString: config.databaseUrl });

// "Today" for discount validity is always the date in Uzbekistan (Asia/Tashkent).
export const TODAY_SQL = "(now() AT TIME ZONE 'Asia/Tashkent')::date";
