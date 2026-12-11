import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { formatDate } from './date.js';
import { env } from '../config/env.js';

const LOG_DIR = path.resolve('logs');
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const LOG_FILE_PATTERN = /^error-(\d{4}-\d{2}-\d{2})\.log$/;
const requestContext = new AsyncLocalStorage();

let lastCleanupDate = null;

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

function getTodayDateStr() {
  return formatDate().slice(0, 10); // YYYY-MM-DD (WIB)
}

function getLogFilePath(dateStr = getTodayDateStr()) {
  return path.join(LOG_DIR, `error-${dateStr}.log`);
}

function parseDateUTC(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const ms = Date.UTC(year, month - 1, day);
  // Validasi tanggal kalender agar input seperti 2026-02-31 tidak dianggap valid
  const d = new Date(ms);
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() + 1 !== month ||
    d.getUTCDate() !== day
  ) {
    return NaN;
  }
  return ms;
}

async function cleanupOldLogs(todayStr = getTodayDateStr()) {
  if (lastCleanupDate === todayStr) return;
  lastCleanupDate = todayStr;

  const todayMs = parseDateUTC(todayStr);
  if (Number.isNaN(todayMs)) return;

  try {
    const files = await fs.promises.readdir(LOG_DIR);
    await Promise.all(
      files.map(async (file) => {
        const match = LOG_FILE_PATTERN.exec(file);
        if (!match) return;

        const fileMs = parseDateUTC(match[1]);
        if (Number.isNaN(fileMs)) return;

        const ageDays = Math.floor((todayMs - fileMs) / MS_PER_DAY);
        if (ageDays >= env.LogRetentionDays) {
          await fs.promises.unlink(path.join(LOG_DIR, file)).catch((err) => {
            if (err.code !== 'ENOENT') {
              console.error('Failed to delete old log file:', err);
            }
          });
        }
      })
    );
  } catch (err) {
    console.error('Failed to clean up old log files:', err);
  }
}

cleanupOldLogs();

function writeLog(level, content) {
  const todayStr = getTodayDateStr();
  cleanupOldLogs(todayStr);

  const timestamp = formatDate();
  const entry = `[${timestamp}] [${level}] ${content}\n`;
  fs.appendFile(getLogFilePath(todayStr), entry, (err) => {
    if (err) console.error('Failed to write log file:', err);
  });
}

export function requestLogMiddleware(req, res, next) {
  requestContext.run({ lastQuery: null, failedQuery: null }, next);
}

function getClientIp(req) {
  if (!req) return '-';
  const forwarded = req.headers?.['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null) ||
    req.ip ||
    req.socket?.remoteAddress ||
    '-';
  return rawIp.replace(/^::ffff:/, '');
}

function getClientAgent(req) {
  if (!req) return '-';
  return req.headers?.['user-agent'] || '-';
}

export const logger = {
  setLastQuery({ query, params }) {
    const store = requestContext.getStore();
    if (store) {
      store.lastQuery = { query, params };
    }
  },

  markLastQueryFailed() {
    const store = requestContext.getStore();
    if (store?.lastQuery) {
      store.failedQuery = store.lastQuery;
    }
  },

  /**
   * Mencatat detail error beserta query SQL (jika error berasal dari query) ke 1 file log & mengembalikan logId unik
   */
  error(err, req = null) {
    const dateCompact = formatDate().slice(0, 10).replace(/-/g, '');
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    const logId = `LOG-${dateCompact}-${randomHex}`;

    const routeInfo = req ? `${req.method} ${req.originalUrl}` : 'SYSTEM';
    const userId = req?.user?.id || 'GUEST';
    const message = String(err?.message || err).trim();
    const failedQuery = requestContext.getStore()?.failedQuery;

    const lines = [
      `LogID: ${logId}`,
      `Route: ${routeInfo}`,
      `User: ${userId}`,
      `IP: ${getClientIp(req)}`,
      `Client: ${getClientAgent(req)}`,
      `Message: ${message}`,
    ];

    if (failedQuery?.query) {
      lines.push(`Query: ${failedQuery.query}`);
      lines.push(`Bindings: ${JSON.stringify(failedQuery.params ?? [])}`);
    } else {
      lines.push('Query: - (tidak ada SQL gagal; error terjadi sebelum query dikirim ke database)');
    }

    lines.push('------------------------------------------------------------');

    writeLog('ERROR', lines.join('\n'));
    return logId;
  },
};