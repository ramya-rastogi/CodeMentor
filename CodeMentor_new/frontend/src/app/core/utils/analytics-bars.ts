import { DashboardAnalytics } from '../models/api.models';
import { bandFor } from './score';

export interface BarItem {
  label: string;
  value: number;
  display: string;
  tone?: 'good' | 'fair' | 'weak' | 'accent';
  hint?: string;
}

/** Converts backend most-attempted topic counts into BarList items. */
export function toAttemptedTopicBars(analytics: DashboardAnalytics): BarItem[] {
  return analytics.mostAttemptedTopics.map((t) => ({
    label: t.topic,
    value: t.attempts,
    display: `${t.attempts} ${t.attempts === 1 ? 'submission' : 'submissions'}`,
    tone: 'accent',
  }));
}

/** Converts backend weakest-skill averages into BarList items. */
export function toWeakestSkillBars(analytics: DashboardAnalytics): BarItem[] {
  return analytics.weakestSkills.map((s) => ({
    label: s.topic,
    value: s.averageScore,
    display: `${Math.round(s.averageScore)}/100 · ${s.evaluations} ${s.evaluations === 1 ? 'review' : 'reviews'}`,
    tone: bandFor(s.averageScore),
  }));
}
