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

/** Parse a start/end boundary that accepts dates, ISO datetimes or HH:mm time overrides. */
export function parseBoundary(value, isEnd = false, timeOverride = undefined) {
  if (!value) return null;
  const text = String(value);
  if (text.includes('T')) {
    const parsed = dayjs(text);
    return parsed.isValid() ? (isEnd ? parsed.endOf('minute') : parsed) : null;
  }
  let parsed = dayjs(text);
  if (!parsed.isValid()) return null;
  if (timeOverride) {
    const [hours, minutes] = String(timeOverride).split(':').map(Number);
    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      parsed = parsed.hour(hours).minute(minutes).second(isEnd ? 59 : 0).millisecond(isEnd ? 999 : 0);
    }
  } else {
    parsed = isEnd ? parsed.endOf('day') : parsed.startOf('day');
  }
  return parsed;
}

export function dateRange(query = {}, defaultDays = 30) {
  const to = parseBoundary(query.to, true, query.to_time) || dayjs().endOf('day');
  const from = parseBoundary(query.from, false, query.from_time) || to.subtract(defaultDays - 1, 'day').startOf('day');
  const hasTime = Boolean(query.from_time || query.to_time || String(query.from || '').includes('T') || String(query.to || '').includes('T'));
  const format = hasTime ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD';
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    fromLabel: from.format(format),
    toLabel: to.format(format),
    fromRaw: query.from || from.format('YYYY-MM-DD'),
    toRaw: query.to || to.format('YYYY-MM-DD'),
    fromTime: query.from_time || (String(query.from || '').includes('T') ? from.format('HH:mm') : ''),
    toTime: query.to_time || (String(query.to || '').includes('T') ? to.format('HH:mm') : ''),
    hasTime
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
