import { DashboardAnalytics, RulesCatalog, SubmissionDetail } from '../core/models/api.models';

export const API = 'http://api.test';
export const ok = <T>(data: T) => ({ success: true, data, error: null });
export const fail = (code: string, message: string, details: Record<string, string[]> | null = null) =>
  ({ success: false, data: null, error: { code, message, details } });

export const CATALOG: RulesCatalog = {
  rules: [
    { id: 'oop', topic: 'OOP', description: 'Classes and inheritance.', weight: 1, kind: 'StaticAnalysis' },
    { id: 'collections', topic: 'Collections', description: 'Generic collections.', weight: 1, kind: 'StaticAnalysis' },
    { id: 'linq', topic: 'LINQ', description: 'Queries.', weight: 1, kind: 'StaticAnalysis' },
  ],
  maxSourceBytes: 100,
  maxTopicTags: 2,
  supportedLanguages: ['csharp'],
  scoringMethod: 'Weighted average of static checks.',
  limitations: ['Static analysis only.'],
};

export const emptyDashboard = (): DashboardAnalytics => ({
  totalSubmissions: 0, averageScore: null, mostAttemptedTopics: [], weakestSkills: [],
  trend: { direction: 'InsufficientData', slopePerSubmission: 0, firstAverage: null, recentAverage: null, points: [] },
});

export const dashboard = (over: Partial<DashboardAnalytics> = {}): DashboardAnalytics => ({
  ...emptyDashboard(), totalSubmissions: 4, averageScore: 61.5, ...over,
});

export const detail = (over: Partial<SubmissionDetail> = {}): SubmissionDetail => ({
  id: 'id-1', title: 'Shapes', language: 'csharp', topicTags: ['OOP'], overallScore: 71.43, executionStatus: 'NotExecuted',
  submittedAtUtc: '2026-11-20T10:00:00Z', sourceCode: 'class A {}', scoringMethod: 'x', limitations: ['Static analysis only.'],
  ruleResults: [{
    ruleId: 'oop', topic: 'OOP', score: 71.43, weight: 1, kind: 'StaticAnalysis', summary: '10/14 points', errored: false,
    checks: [
      { checkId: 'class-declaration', description: 'Declares a class', passed: true, pointsAwarded: 2, maxPoints: 2, feedback: 'A class is declared.' },
      { checkId: 'polymorphism', description: 'Overrides a member', passed: false, pointsAwarded: 0, maxPoints: 2, feedback: 'No override found.' },
    ],
  }],
  testResults: [], ...over,
});
