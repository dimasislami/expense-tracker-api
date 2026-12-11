import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.ts';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

function wrapQueryable(target) {
  const originalQuery = target.query.bind(target);
  target.query = (...args) => {
    const [first, second] = args;
    if (typeof first === 'string') {
      logger.setLastQuery({
        query: first,
        params: Array.isArray(second) ? second : [],
      });
    } else if (first && typeof first === 'object' && first.text) {
      logger.setLastQuery({
        query: first.text,
        params: first.values ?? [],
      });
    }

    const result = originalQuery(...args);
    if (result && typeof result.then === 'function') {
      return result.catch((err) => {
        logger.markLastQueryFailed();
        throw err;
      });
    }
    return result;
  };
  return target;
}

const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  // @prisma/adapter-pg mengirim DateTime dalam UTC tanpa offset dan menormalisasi
  // timestamptz ke +00:00, sehingga session harus UTC agar konsisten dengan timezone server.
  options: '-c timezone=UTC',
});

wrapQueryable(pool);
const originalConnect = pool.connect.bind(pool);
pool.connect = async (...args) => {
  if (typeof args[0] === 'function') {
    return originalConnect(...args);
  }
  const client = await originalConnect(...args);
  if (!client.__queryTracked) {
    wrapQueryable(client);
    client.__queryTracked = true;
  }
  return client;
};

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
  log: ['error', 'warn'],
});

export default prisma;