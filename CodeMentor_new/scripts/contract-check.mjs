// Verifies that a RUNNING CodeMentor API returns exactly the response shapes the Angular app expects
// (frontend/src/app/core/models/api.models.ts). Node 18+.   Usage: node scripts/contract-check.mjs
// Creates one throw-away student, submits one snippet, reads it back, then deletes it.
const BASE = process.env.API_URL ?? 'http://localhost:5080';

// Schema mini-language: 'string' | 'number' | 'boolean' | 'T?' (nullable) | [schema] (array, may be empty) | {object} (exact keys)
const student = { id: 'string', email: 'string', displayName: 'string' };
const check = { checkId: 'string', description: 'string', passed: 'boolean', pointsAwarded: 'number', maxPoints: 'number', feedback: 'string' };
const ruleResult = { ruleId: 'string', topic: 'string', score: 'number', weight: 'number', kind: 'string', summary: 'string', errored: 'boolean', checks: [check] };
const summary = { id: 'string', title: 'string', language: 'string', topicTags: ['string'], overallScore: 'number', executionStatus: 'string', submittedAtUtc: 'string' };
const detail = { ...summary, sourceCode: 'string', scoringMethod: 'string', limitations: ['string'], ruleResults: [ruleResult], testResults: [{ name: 'string', status: 'string', message: 'string?' }] };
const SCHEMAS = {
  auth: { token: 'string', expiresAtUtc: 'string', student },
  rules: { rules: [{ id: 'string', topic: 'string', description: 'string', weight: 'number', kind: 'string' }], maxSourceBytes: 'number', maxTopicTags: 'number', supportedLanguages: ['string'], scoringMethod: 'string', limitations: ['string'] },
  detail,
  page: { items: [summary], page: 'number', pageSize: 'number', totalCount: 'number' },
  dashboard: {
    totalSubmissions: 'number', averageScore: 'number?',
    mostAttemptedTopics: [{ topic: 'string', attempts: 'number' }],
    weakestSkills: [{ topic: 'string', averageScore: 'number', evaluations: 'number' }],
    trend: { direction: 'string', slopePerSubmission: 'number', firstAverage: 'number?', recentAverage: 'number?', points: [{ submittedAtUtc: 'string', score: 'number' }] },
  },
};

function diff(value, schema, path = '$') {
  const problems = [];
  if (Array.isArray(schema)) {
    if (!Array.isArray(value)) return [`${path}: expected array, got ${typeof value}`];
    value.forEach((v, i) => problems.push(...diff(v, schema[0], `${path}[${i}]`)));
  } else if (typeof schema === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return [`${path}: expected object`];
    for (const k of Object.keys(schema)) if (!(k in value)) problems.push(`${path}.${k}: MISSING (frontend expects it)`);
    for (const k of Object.keys(value)) if (!(k in schema)) problems.push(`${path}.${k}: EXTRA (frontend model does not know it)`);
    for (const k of Object.keys(schema)) if (k in value) problems.push(...diff(value[k], schema[k], `${path}.${k}`));
  } else {
    const nullable = schema.endsWith('?'); const t = nullable ? schema.slice(0, -1) : schema;
    if (value === null || value === undefined) { if (!nullable) problems.push(`${path}: null but expected ${t}`); }
    else if (typeof value !== t) problems.push(`${path}: expected ${t}, got ${typeof value}`);
  }
  return problems;
}

let failed = 0;
async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => null) };
}
function expect(name, res, wantStatus, schema) {
  const env = res.json;
  const problems = [];
  if (res.status !== wantStatus) problems.push(`HTTP ${res.status}, expected ${wantStatus}`);
  if (!env || typeof env.success !== 'boolean' || !('data' in env) || !('error' in env)) problems.push('response is not a { success, data, error } envelope');
  else if (schema) problems.push(...diff(env.data, schema, 'data'));
  console.log(`${problems.length ? '  FAIL' : '  PASS'}  ${name}`);
  problems.forEach((p) => console.log(`          ${p}`));
  if (problems.length) failed++;
  return env?.data;
}

console.log(`Contract check against ${BASE}`);
const email = `contract.${Date.now()}@example.com`;
expect('GET /api/rules', await call('GET', '/api/rules'), 200, SCHEMAS.rules);
const reg = expect('POST /api/auth/register', await call('POST', '/api/auth/register', { body: { email, password: 'Contract-check-1', displayName: 'Contract Check' } }), 201, SCHEMAS.auth);
expect('POST /api/auth/login', await call('POST', '/api/auth/login', { body: { email, password: 'Contract-check-1' } }), 200, SCHEMAS.auth);
const token = reg?.token;
expect('GET /api/analytics/dashboard (empty student)', await call('GET', '/api/analytics/dashboard', { token }), 200, SCHEMAS.dashboard);
const created = expect('POST /api/submissions', await call('POST', '/api/submissions', { token, body: { title: 'contract', language: 'csharp', sourceCode: 'class A { private int _x; public A() {} }', topicTags: ['OOP'] } }), 201, SCHEMAS.detail);
expect('GET /api/submissions?page=1&pageSize=5', await call('GET', '/api/submissions?page=1&pageSize=5', { token }), 200, SCHEMAS.page);
expect('GET /api/submissions/{id}', await call('GET', `/api/submissions/${created?.id}`, { token }), 200, SCHEMAS.detail);
expect('GET /api/analytics/dashboard (with data)', await call('GET', '/api/analytics/dashboard', { token }), 200, SCHEMAS.dashboard);
const err = await call('POST', '/api/auth/login', { body: { email, password: 'wrong-password-1' } });
const errProblems = err.status === 401 && err.json?.success === false && typeof err.json?.error?.code === 'string' && typeof err.json?.error?.message === 'string' ? [] : ['error envelope malformed'];
console.log(`${errProblems.length ? '  FAIL' : '  PASS'}  error envelope { success:false, error:{code,message} } on 401`); if (errProblems.length) failed++;
expect('DELETE /api/submissions/{id}', await call('DELETE', `/api/submissions/${created?.id}`, { token }), 200, null);

console.log(failed ? `\n${failed} CONTRACT MISMATCH(ES): update docs/FRONTEND_API_INTEGRATION.md and frontend/src/app/core/models/api.models.ts` : '\nContract matches the Angular models.');
process.exit(failed ? 1 : 0);
