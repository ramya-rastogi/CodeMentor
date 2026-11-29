// End-to-end smoke test for a RUNNING CodeMentor API. Node 18+.  Usage: node scripts/smoke-test.mjs
// Creates two throw-away students and checks auth, validation, scoring, persistence, ownership and analytics.
const BASE = process.env.API_URL ?? "http://localhost:5080";
let failed = 0;

const check = (name, ok, detail = "") => {
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`);
  if (!ok) failed++;
};

async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, json };
}

const LINQ_CODE = `using System.Linq;
var top = people.Where(p => p.Age > 18).OrderBy(p => p.Name).Select(p => p.Name).ToList();
var avg = people.Average(p => p.Age);`;
const OOP_CODE = `public interface IShape { double Area(); }
public abstract class Shape : IShape { private readonly string _n; protected Shape(string n) { _n = n; } public abstract double Area(); }
public class Circle : Shape { private readonly double _r; public Circle(double r) : base("c") { _r = r; } public override double Area() => Math.PI * _r * _r; }`;

const stamp = Date.now();
const password = "Sup3r-secret-pass";
const reg = async (n) => (await call("POST", "/api/auth/register", { body: { email: `smoke.${n}.${stamp}@example.com`, password, displayName: `Smoke ${n}` } }));

console.log(`Smoke test against ${BASE}`);

const health = await fetch(BASE + "/health").then(r => r.status).catch(() => 0);
check("health endpoint reachable", health === 200, `status ${health}`);
if (health !== 200) { console.log("API not reachable - aborting."); process.exit(1); }

const rules = await call("GET", "/api/rules");
check("rules catalog lists 5 topics", rules.json?.data?.rules?.length === 5, JSON.stringify(rules.json));

const a = await reg("a"), b = await reg("b");
check("register A -> 201 with token", a.status === 201 && !!a.json?.data?.token, JSON.stringify(a.json));
check("register B -> 201 with token", b.status === 201 && !!b.json?.data?.token, JSON.stringify(b.json));
const A = a.json?.data?.token, B = b.json?.data?.token;

const dup = await reg("a");
check("duplicate email -> 409", dup.status === 409, `status ${dup.status}`);
const weak = await call("POST", "/api/auth/register", { body: { email: `weak.${stamp}@example.com`, password: "short", displayName: "x" } });
check("weak password -> 400", weak.status === 400, `status ${weak.status}`);
const bad = await call("POST", "/api/auth/login", { body: { email: `smoke.a.${stamp}@example.com`, password: "wrong-password-123" } });
check("wrong password -> 401", bad.status === 401, `status ${bad.status}`);

const anon = await call("POST", "/api/submissions", { body: { title: "x", language: "csharp", sourceCode: "class A{}", topicTags: ["OOP"] } });
check("submit without token -> 401", anon.status === 401, `status ${anon.status}`);

const s1 = await call("POST", "/api/submissions", { token: A, body: { title: "LINQ practice", language: "csharp", sourceCode: LINQ_CODE, topicTags: ["linq"] } });
const d1 = s1.json?.data;
check("valid submission -> 201", s1.status === 201 && !!d1?.id, JSON.stringify(s1.json));
check("tag 'linq' canonicalised to 'LINQ' and only LINQ rule ran", d1?.topicTags?.[0] === "LINQ" && d1?.ruleResults?.length === 1 && d1.ruleResults[0].topic === "LINQ", JSON.stringify(d1?.ruleResults?.map(r => r.topic)));
check("score is a number 0..100", typeof d1?.overallScore === "number" && d1.overallScore >= 0 && d1.overallScore <= 100, String(d1?.overallScore));
check("execution honestly reported as NotExecuted, no test results", d1?.executionStatus === "NotExecuted" && d1?.testResults?.length === 0, d1?.executionStatus);
check("per-check feedback persisted & returned", (d1?.ruleResults?.[0]?.checks?.length ?? 0) > 0, "");
check("limitations state static-only analysis", (d1?.limitations ?? []).some(l => /static/i.test(l)), JSON.stringify(d1?.limitations));

const s2 = await call("POST", "/api/submissions", { token: A, body: { title: "Shapes", language: "csharp", sourceCode: OOP_CODE, topicTags: ["OOP", "LINQ"] } });
const s3 = await call("POST", "/api/submissions", { token: A, body: { title: "More LINQ", language: "csharp", sourceCode: LINQ_CODE + "\nif (people.Count() > 0) {}", topicTags: ["LINQ"] } });
check("two more submissions -> 201", s2.status === 201 && s3.status === 201, `${s2.status}/${s3.status}`);

const big = await call("POST", "/api/submissions", { token: A, body: { title: "big", language: "csharp", sourceCode: "// " + "x".repeat(60_000), topicTags: ["OOP"] } });
check("oversize source -> 400 validation_failed", big.status === 400 && big.json?.error?.code === "validation_failed", `status ${big.status}`);
const notags = await call("POST", "/api/submissions", { token: A, body: { title: "t", language: "csharp", sourceCode: "class A{}", topicTags: [] } });
check("no topic tags -> 400", notags.status === 400, `status ${notags.status}`);
const nomatch = await call("POST", "/api/submissions", { token: A, body: { title: "t", language: "csharp", sourceCode: "class A{}", topicTags: ["Recursion"] } });
check("only unknown tag -> 400 no_matching_rules", nomatch.status === 400 && nomatch.json?.error?.code === "no_matching_rules", JSON.stringify(nomatch.json));
const lang = await call("POST", "/api/submissions", { token: A, body: { title: "t", language: "java", sourceCode: "class A{}", topicTags: ["OOP"] } });
check("unsupported language -> 400", lang.status === 400, `status ${lang.status}`);

const own = await call("GET", `/api/submissions/${d1?.id}`, { token: A });
check("owner can read own submission", own.status === 200 && own.json?.data?.id === d1?.id, `status ${own.status}`);
const list = await call("GET", "/api/submissions?page=1&pageSize=10", { token: A });
check("owner list has 3 items, newest first", list.json?.data?.totalCount === 3 && list.json.data.items[0].title === "More LINQ", JSON.stringify(list.json?.data?.items?.map(i => i.title)));

// ---- ownership: student B must not see or modify A's data ----
const xr = await call("GET", `/api/submissions/${d1?.id}`, { token: B });
check("OWNERSHIP: B cannot read A's submission (404)", xr.status === 404, `status ${xr.status}`);
const xd = await call("DELETE", `/api/submissions/${d1?.id}`, { token: B });
check("OWNERSHIP: B cannot delete A's submission (404)", xd.status === 404, `status ${xd.status}`);
const bl = await call("GET", "/api/submissions", { token: B });
check("OWNERSHIP: B's list is empty", bl.json?.data?.totalCount === 0, JSON.stringify(bl.json?.data));
const still = await call("GET", `/api/submissions/${d1?.id}`, { token: A });
check("A's submission survived B's delete attempt", still.status === 200, `status ${still.status}`);

// ---- analytics from stored data ----
const dash = (await call("GET", "/api/analytics/dashboard", { token: A })).json?.data;
check("dashboard totalSubmissions = 3", dash?.totalSubmissions === 3, String(dash?.totalSubmissions));
const subs = [s1, s2, s3].map(s => s.json.data.overallScore);
const expectedAvg = Math.round((subs.reduce((x, y) => x + y, 0) / 3) * 100) / 100;
check("dashboard averageScore matches stored scores", Math.abs((dash?.averageScore ?? -1) - expectedAvg) < 0.02, `${dash?.averageScore} vs ${expectedAvg}`);
check("most attempted topic is LINQ with 3 attempts", dash?.mostAttemptedTopics?.[0]?.topic === "LINQ" && dash.mostAttemptedTopics[0].attempts === 3, JSON.stringify(dash?.mostAttemptedTopics));
check("weakest skills present", (dash?.weakestSkills?.length ?? 0) > 0, JSON.stringify(dash?.weakestSkills));
check("trend direction reported (3 submissions)", !!dash?.trend?.direction && dash.trend.direction !== "InsufficientData", JSON.stringify(dash?.trend?.direction));
const bdash = (await call("GET", "/api/analytics/dashboard", { token: B })).json?.data;
check("OWNERSHIP: B's dashboard is empty (no data leakage)", bdash?.totalSubmissions === 0 && bdash?.averageScore === null, JSON.stringify(bdash));

const del = await call("DELETE", `/api/submissions/${d1?.id}`, { token: A });
const gone = await call("GET", `/api/submissions/${d1?.id}`, { token: A });
check("owner can delete; then 404", del.status === 200 && gone.status === 404, `${del.status}/${gone.status}`);

console.log(failed === 0 ? "\nALL SMOKE CHECKS PASSED" : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
