/**
 * Mengambil komponen waktu sesuai zona waktu Asia/Jakarta (WIB / UTC+7)
 */
function getJakartaParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map(({ type, value }) => [type, value])
  );

  // Antisipasi edge-case jam '24' pada tengah malam di beberapa versi Node.js
  if (parts.hour === '24') parts.hour = '00';

  return parts;
}

/**
 * Format tampilan untuk JSON Response: "YYYY-MM-DD HH:mm:ss" (WIB)
 */
export function formatDate(date = new Date()) {
  const { year, month, day, hour, minute, second } = getJakartaParts(date);
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

/**
 * Format ISO-8601 dengan offset +07:00 untuk kolom DateTime Prisma:
 * "YYYY-MM-DDTHH:mm:ss+07:00"
 */
export function formatJakartaISO(date = new Date()) {
  const { year, month, day, hour, minute, second } = getJakartaParts(date);
  return `${year}-${month}-${day}T${hour}:${minute}:${second}+07:00`;
}