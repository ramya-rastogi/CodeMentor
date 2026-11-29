import { DashboardAnalytics, SkillScore } from '../models/api.models';

/**
 * WHAT THE BACKEND PROVIDES vs WHAT IS DERIVED HERE
 * -------------------------------------------------
 * GET /api/analytics/dashboard returns:
 *   - mostAttemptedTopics: top 5 topics by attempts  (so a topic missing from a 5-item list may just be cut off)
 *   - weakestSkills:       the 3 LOWEST average rule scores (AnalyticsCalculator default weakestCount = 3)
 * It does NOT return averages for every topic. These helpers derive only what can be derived
 * correctly from that data, and return `null` ("unknown") otherwise. Never guess.
 * If the backend later exposes a full per-topic breakdown, replace these helpers with that field.
 */
export const WEAKEST_LIMIT = 3;
export const MOST_ATTEMPTED_LIMIT = 5;

export const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface TopicMeta {
  key: 'oop' | 'collections' | 'linq' | 'exceptions' | 'async' | 'other';
  shortLabel: string;
  pastelBg: string;
  pastelInk: string;
  accentHex: string;
}

const TOPIC_META_MAP: Record<string, TopicMeta> = {
  oop: { key: 'oop', shortLabel: 'OOP', pastelBg: 'var(--cm-lavender)', pastelInk: 'var(--cm-lavender-ink)', accentHex: '#A99BFF' },
  collections: { key: 'collections', shortLabel: 'Collections', pastelBg: 'var(--cm-blue)', pastelInk: 'var(--cm-blue-ink)', accentHex: '#78B7FF' },
  linq: { key: 'linq', shortLabel: 'LINQ', pastelBg: 'var(--cm-mint)', pastelInk: 'var(--cm-mint-ink)', accentHex: '#7BE3E0' },
  exceptionhandling: { key: 'exceptions', shortLabel: 'Exceptions', pastelBg: 'var(--cm-peach)', pastelInk: 'var(--cm-peach-ink)', accentHex: '#FF8AA0' },
  asyncprogramming: { key: 'async', shortLabel: 'Async', pastelBg: 'var(--cm-butter)', pastelInk: 'var(--cm-butter-ink)', accentHex: '#F7B955' },
};

const DEFAULT_TOPIC_META: TopicMeta = {
  key: 'other',
  shortLabel: 'Topic',
  pastelBg: 'var(--cm-accent-soft)',
  pastelInk: 'var(--cm-accent-strong)',
  accentHex: '#A99BFF',
};

export function topicMeta(topic: string): TopicMeta {
  return TOPIC_META_MAP[norm(topic)] ?? { ...DEFAULT_TOPIC_META, shortLabel: topic };
}

/**
 * True when weakestSkills is known to contain EVERY evaluated topic:
 *  - the backend returned fewer than its limit of 3, or
 *  - the attempted-topics list is complete (fewer than 5 entries, so not truncated) and each attempted topic that is
 *    scored (a catalog topic when `catalogTopics` is given, otherwise any topic) already appears in weakestSkills.
 * Otherwise a higher-scoring topic may be hidden, so callers must treat "strongest" as unknown.
 */
export function hasAllSkillAverages(d: DashboardAnalytics, catalogTopics?: string[]): boolean {
  if (d.weakestSkills.length < WEAKEST_LIMIT) return true;
  if (d.mostAttemptedTopics.length >= MOST_ATTEMPTED_LIMIT) return false;
  const inCatalog = (topic: string) => !catalogTopics || catalogTopics.some((c) => norm(c) === norm(topic));
  return d.mostAttemptedTopics
    .filter((t) => inCatalog(t.topic))
    .every((t) => d.weakestSkills.some((s) => norm(s.topic) === norm(t.topic)));
}

export interface SkillView {
  topic: string;
  attempts: number | null;        // null = unknown (list may be truncated)
  average: number | null;         // null = not provided by the backend for this topic
  evaluations: number | null;
  isWeakest: boolean;
}

export function buildSkillViews(topics: string[], d: DashboardAnalytics): SkillView[] {
  const attemptsKnownAbsent = d.mostAttemptedTopics.length < MOST_ATTEMPTED_LIMIT;
  const weakestTopic = d.weakestSkills[0]?.topic;
  return topics.map((topic) => {
    const attempted = d.mostAttemptedTopics.find((t) => norm(t.topic) === norm(topic));
    const skill = d.weakestSkills.find((s) => norm(s.topic) === norm(topic));
    return {
      topic,
      attempts: attempted ? attempted.attempts : attemptsKnownAbsent ? 0 : null,
      average: skill ? skill.averageScore : null,
      evaluations: skill ? skill.evaluations : null,
      isWeakest: !!weakestTopic && norm(weakestTopic) === norm(topic),
    };
  });
}

/** Lowest average across all evaluated topics. Always correct: the backend sorts ascending. */
export const weakestSkill = (d: DashboardAnalytics): SkillScore | null => d.weakestSkills[0] ?? null;

/** Highest average - only knowable when the backend returned every evaluated topic, and there are at least two. */
export function strongestSkill(d: DashboardAnalytics, catalogTopics?: string[]): SkillScore | null {
  if (!hasAllSkillAverages(d, catalogTopics) || d.weakestSkills.length < 2) return null;
  return d.weakestSkills.reduce((best, s) => (s.averageScore > best.averageScore ? s : best));
}

export interface PracticeSuggestion { topic: string; reason: string }

/** FRONTEND-DERIVED suggestion: an untouched topic first, otherwise the weakest one. */
export function suggestNextTopic(topics: string[], d: DashboardAnalytics): PracticeSuggestion | null {
  if (d.totalSubmissions === 0) return null;
  const untried = buildSkillViews(topics, d).find((v) => v.attempts === 0);
  if (untried) return { topic: untried.topic, reason: `You haven't practised ${untried.topic} yet.` };
  const weakest = weakestSkill(d);
  if (!weakest) return null;
  return { topic: weakest.topic, reason: `Lowest average so far (${Math.round(weakest.averageScore)}/100).` };
}
