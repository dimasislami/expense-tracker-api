/**
 * Parse query parameters untuk pagination
 * @param {object} query - req.query
 * @param {object} options - opsi default { defaultLimit: 10, maxLimit: 100 }
 * @returns {{ page: number, limit: number, skip: number }}
 */
export function getPaginationParams(query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(Math.max(1, rawLimit), maxLimit);
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

/**
 * Format metadata pagination standar (snake_case)
 * @param {{ totalItems: number, page: number, limit: number }} params
 * @returns {object}
 */
export function buildPaginationMeta({ totalItems, page, limit }) {
  const totalPages = Math.ceil(totalItems / limit) || 1;

  return {
    current_page: page,
    per_page: limit,
    total_items: totalItems,
    total_pages: totalPages,
    has_next_page: page < totalPages,
    has_prev_page: page > 1,
  };
}