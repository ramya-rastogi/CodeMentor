// TypeScript mirrors of the REAL backend contracts (see docs/API.md and docs/FRONTEND_API_INTEGRATION.md).
// Source of truth: src/CodeMentor.Api/Dtos/Dtos.cs and src/CodeMentor.Core/Analytics/AnalyticsModels.cs.
// Do not add fields here that the API does not return.

// ---- Envelope used by every response ----
export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, string[]> | null;
}
export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  error: ApiErrorBody | null;
}

// ---- Auth ----
export interface RegisterRequest { email: string; password: string; displayName: string }
export interface LoginRequest { email: string; password: string }
export interface Student { id: string; email: string; displayName: string }
export interface AuthResponse { token: string; expiresAtUtc: string; student: Student }

// ---- Rules catalog (public) ----
export interface RuleInfo { id: string; topic: string; description: string; weight: number; kind: string }
export interface RulesCatalog {
  rules: RuleInfo[];
  maxSourceBytes: number;
  maxTopicTags: number;
  supportedLanguages: string[];
  scoringMethod: string;
  limitations: string[];
}

// ---- Submissions ----
export interface SubmitCodeRequest { title: string; language: string; sourceCode: string; topicTags: string[] }

export interface CheckResult {
  checkId: string; description: string; passed: boolean;
  pointsAwarded: number; maxPoints: number; feedback: string;
}
export interface RuleResult {
  ruleId: string; topic: string; score: number; weight: number; kind: string;
  summary: string; errored: boolean; checks: CheckResult[];
}
export interface TestResult { name: string; status: string; message: string | null }

export interface SubmissionSummary {
  id: string; title: string; language: string; topicTags: string[];
  overallScore: number; executionStatus: string; submittedAtUtc: string;
}
export interface SubmissionDetail extends SubmissionSummary {
  sourceCode: string; scoringMethod: string; limitations: string[];
  ruleResults: RuleResult[]; testResults: TestResult[];
}
export interface PagedResult<T> { items: T[]; page: number; pageSize: number; totalCount: number }

// ---- Analytics (GET /api/analytics/dashboard) ----
export type TrendDirection = 'InsufficientData' | 'Improving' | 'Stable' | 'Declining';
export interface TopicCount { topic: string; attempts: number }
export interface SkillScore { topic: string; averageScore: number; evaluations: number }
export interface TrendPoint { submittedAtUtc: string; score: number }
export interface ImprovementTrend {
  direction: TrendDirection;
  slopePerSubmission: number;
  firstAverage: number | null;
  recentAverage: number | null;
  points: TrendPoint[];
}
export interface DashboardAnalytics {
  totalSubmissions: number;
  averageScore: number | null;
  mostAttemptedTopics: TopicCount[];
  weakestSkills: SkillScore[];
  trend: ImprovementTrend;
}
