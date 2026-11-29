using CodeMentor.Core.Analytics;
using CodeMentor.Core.Security;

namespace CodeMentor.Core.Tests;

public static class AnalyticsAndSecurityTests
{
    private static readonly DateTime D0 = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    private static List<SubmissionPoint> Series(params double[] scores) =>
        scores.Select((s, i) => new SubmissionPoint(Guid.NewGuid(), D0.AddDays(i), s)).ToList();

    public static void All()
    {
        Console.WriteLine("Analytics");

        T.Run("Empty data: zero total, null average, no invented numbers", () =>
        {
            var d = AnalyticsCalculator.Compute(Array.Empty<SubmissionPoint>(), Array.Empty<TopicAttempt>(), Array.Empty<TopicScore>());
            T.Eq(0, d.TotalSubmissions, "total");
            T.True(d.AverageScore is null, "average must be null");
            T.True(d.MostAttemptedTopics.Count == 0 && d.WeakestSkills.Count == 0, "no topics expected");
            T.True(d.Trend.Direction == TrendDirection.InsufficientData, "trend");
        });
        T.Run("Total and average from stored scores", () =>
        {
            var d = AnalyticsCalculator.Compute(Series(50, 70, 90), Array.Empty<TopicAttempt>(), Array.Empty<TopicScore>());
            T.Eq(3, d.TotalSubmissions, "total");
            T.Near(70, d.AverageScore!.Value, "average");
        });
        T.Run("Most attempted topics: distinct submissions, case-insensitive, ordered", () =>
        {
            var s1 = Guid.NewGuid(); var s2 = Guid.NewGuid(); var s3 = Guid.NewGuid();
            var attempts = new[]
            {
                new TopicAttempt(s1, D0, "LINQ"), new TopicAttempt(s2, D0, "linq"), new TopicAttempt(s3, D0, "LINQ"),
                new TopicAttempt(s1, D0, "OOP"), new TopicAttempt(s2, D0, "OOP"),
                new TopicAttempt(s3, D0, "Async Programming"),
            };
            var d = AnalyticsCalculator.Compute(Series(1), attempts, Array.Empty<TopicScore>());
            T.Eq("LINQ:3|OOP:2|Async Programming:1", string.Join("|", d.MostAttemptedTopics.Select(t => $"{t.Topic}:{t.Attempts}")), "ranking");
        });
        T.Run("Weakest skills: lowest average rule score first", () =>
        {
            var id = Guid.NewGuid();
            var scores = new[]
            {
                new TopicScore(id, D0, "OOP", 90), new TopicScore(id, D0, "OOP", 70),
                new TopicScore(id, D0, "LINQ", 20), new TopicScore(id, D0, "LINQ", 40),
                new TopicScore(id, D0, "Collections", 60),
            };
            var d = AnalyticsCalculator.Compute(Series(1), Array.Empty<TopicAttempt>(), scores);
            T.Eq("LINQ|Collections|OOP", string.Join("|", d.WeakestSkills.Select(s => s.Topic)), "order");
            T.Near(30, d.WeakestSkills[0].AverageScore, "LINQ avg");
        });
        T.Run("Weakest skills: not-demonstrated evaluations are excluded from weak-skill averages", () =>
        {
            var id = Guid.NewGuid();
            var scores = new[]
            {
                new TopicScore(id, D0, "OOP", 90, IsDemonstrated: true),
                new TopicScore(id, D0, "Async Programming", 0, IsDemonstrated: false),
            };
            var d = AnalyticsCalculator.Compute(Series(45), Array.Empty<TopicAttempt>(), scores);
            T.Eq(1, d.WeakestSkills.Count, "not-demonstrated score must not be flagged as weak skill");
            T.Eq("OOP", d.WeakestSkills[0].Topic, "only demonstrated topic included");
        });
        T.Run("Trend: fewer than 3 submissions -> InsufficientData", () =>
            T.True(AnalyticsCalculator.ComputeTrend(Series(10, 90)).Direction == TrendDirection.InsufficientData, "direction"));
        T.Run("Trend: rising scores -> Improving with positive slope", () =>
        {
            var t = AnalyticsCalculator.ComputeTrend(Series(40, 50, 55, 70, 80, 90));
            T.True(t.Direction == TrendDirection.Improving && t.SlopePerSubmission > 1, $"{t.Direction} slope {t.SlopePerSubmission}");
            T.True(t.RecentAverage > t.FirstAverage, "recent should exceed first");
        });
        T.Run("Trend: falling scores -> Declining", () =>
            T.True(AnalyticsCalculator.ComputeTrend(Series(90, 80, 70, 60)).Direction == TrendDirection.Declining, "direction"));
        T.Run("Trend: flat-ish scores -> Stable", () =>
            T.True(AnalyticsCalculator.ComputeTrend(Series(70, 71, 70, 69, 70)).Direction == TrendDirection.Stable, "direction"));
        T.Run("Trend: uses submission time order, not input order", () =>
        {
            var pts = Series(40, 60, 80, 100); pts.Reverse();
            var d = AnalyticsCalculator.Compute(pts, Array.Empty<TopicAttempt>(), Array.Empty<TopicScore>());
            T.True(d.Trend.Direction == TrendDirection.Improving, $"{d.Trend.Direction}");
        });

        Console.WriteLine("Security");

        T.Run("Hasher: round trip, wrong password rejected", () =>
        {
            var h = new Pbkdf2PasswordHasher(iterations: 1_000);
            var hash = h.Hash("correct horse battery");
            T.True(h.Verify("correct horse battery", hash), "correct password should verify");
            T.True(!h.Verify("wrong", hash), "wrong password should fail");
        });
        T.Run("Hasher: salted (same password -> different hashes) and password not stored", () =>
        {
            var h = new Pbkdf2PasswordHasher(iterations: 1_000);
            var a = h.Hash("secret-password"); var b = h.Hash("secret-password");
            T.True(a != b, "hashes must differ");
            T.True(!a.Contains("secret-password"), "plaintext must not appear");
        });
        T.Run("Hasher: malformed stored hashes return false (no exception)", () =>
        {
            var h = new Pbkdf2PasswordHasher(iterations: 1_000);
            foreach (var bad in new[] { "", "garbage", "v1.x.y.z", "v2.1.AAAA.AAAA", "v1.1000.!!!.!!!" })
                T.True(!h.Verify("x", bad), $"'{bad}' should not verify");
        });
        T.Run("Hasher: default cost is 600k iterations and verifies across instances", () =>
        {
            var hash = new Pbkdf2PasswordHasher().Hash("pw-123456789");
            T.True(hash.StartsWith("v1.600000."), "default iterations");
            T.True(new Pbkdf2PasswordHasher(iterations: 5).Verify("pw-123456789", hash), "iterations are read from the stored hash");
        });
    }
}
