export type RangeKey = '7d' | '30d' | '90d' | '12m';
export type Bucket = 'day' | 'week' | 'month';

export const RANGES: { key: RangeKey; label: string; long: string }[] = [
  { key: '7d', label: '7D', long: 'Last 7 days' },
  { key: '30d', label: '30D', long: 'Last 30 days' },
  { key: '90d', label: '90D', long: 'Last 90 days' },
  { key: '12m', label: '12M', long: 'Last 12 months' },
];

export interface DateRange {
  key: RangeKey;
  from: Date;
  to: Date;
  bucket: Bucket;
}

/**
 * Ranges end at the start of tomorrow (local time) so today is included and
 * the query key stays the same for the whole day, which keeps the cache useful.
 */
export function makeRange(key: RangeKey, now: Date = new Date()): DateRange {
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const from = new Date(to);
  let bucket: Bucket = 'day';
  switch (key) {
    case '7d':
      from.setDate(from.getDate() - 7);
      break;
    case '30d':
      from.setDate(from.getDate() - 30);
      break;
    case '90d':
      from.setDate(from.getDate() - 90);
      bucket = 'week';
      break;
    case '12m':
      from.setMonth(from.getMonth() - 12);
      from.setDate(1);
      bucket = 'month';
      break;
  }
  return { key, from, to, bucket };
}

export function isRangeKey(v: unknown): v is RangeKey {
  return v === '7d' || v === '30d' || v === '90d' || v === '12m';
}
