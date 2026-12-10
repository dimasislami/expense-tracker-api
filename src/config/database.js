import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.ts';
import { env } from './env.js';

const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  // @prisma/adapter-pg mengirim DateTime dalam UTC tanpa offset dan menormalisasi
  // timestamptz ke +00:00, sehingga session harus UTC agar konsisten dengan timezone server.
  options: '-c timezone=UTC',
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
  log: ['error', 'warn'],
});

export default prisma;