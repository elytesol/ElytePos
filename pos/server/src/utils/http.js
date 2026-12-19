import dayjs from 'dayjs';

export class AppError extends Error {
  constructor(message, status = 400, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function parsePagination(query, defaultLimit = 50, maxLimit = 500) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export function dateRange(query) {
  const to = query.to ? dayjs(query.to).endOf('day') : dayjs().endOf('day');
  const from = query.from ? dayjs(query.from).startOf('day') : to.subtract(30, 'day').startOf('day');
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    fromLabel: from.format('YYYY-MM-DD'),
    toLabel: to.format('YYYY-MM-DD')
  };
}

export function money(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function asBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

export function today() {
  return dayjs().format('YYYY-MM-DD');
}
