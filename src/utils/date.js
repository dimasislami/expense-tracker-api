/**
 * Format Date ke string "YYYY-MM-DD HH:MM:SS"
 * @param {Date} date
 * @returns {string}
 */
export function formatDate(date = new Date()) {
  const pad = (n) => n.toString().padStart(2, '0');

  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1); // getMonth() dimulai dari 0
  const day = pad(date.getDate());
  const hour = pad(date.getHours());
  const minute = pad(date.getMinutes());
  const second = pad(date.getSeconds());

  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}