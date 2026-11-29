import { TrendDirection } from '../models/api.models';

/**
 * Presentation-only banding of a 0-100 static-check score. These thresholds are a UI choice,
 * NOT backend data, and are labelled as such wherever they are shown.
 */
export type ScoreBand = 'good' | 'fair' | 'weak';
export const bandFor = (score: number): ScoreBand => (score >= 80 ? 'good' : score >= 50 ? 'fair' : 'weak');
export const bandLabel = (band: ScoreBand): string =>
  band === 'good' ? 'Strong' : band === 'fair' ? 'Developing' : 'Needs work';
export const bandClass = (score: number): string => `score-${bandFor(score)}`;

// Defensive lookups: an unexpected value from the API must degrade to a neutral label, never render blank.
const TREND_LABELS: Record<string, string> = { Improving: 'Improving', Stable: 'Stable', Declining: 'Declining', InsufficientData: 'Not enough data yet' };
const TREND_BADGES: Record<string, string> = { Improving: 'good', Stable: 'neutral', Declining: 'bad', InsufficientData: 'neutral' };
export const trendLabel = (d: TrendDirection | string): string => TREND_LABELS[String(d)] ?? 'Trend unavailable';
export const trendBadge = (d: TrendDirection | string): string => TREND_BADGES[String(d)] ?? 'neutral';
