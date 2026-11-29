using CodeMentor.Core.Models;
using CodeMentor.Core.Rules;

namespace CodeMentor.Core.Tests;

public static class RuleTests
{
    private static RuleResult Run(CheckBasedRule rule, string code) => rule.Evaluate(RuleContext.ForCode(code));
    private static CheckOutcome Check(RuleResult r, string id) => r.Checks.Single(c => c.CheckId == id);

    public static void All()
    {
        Console.WriteLine("Rules");

        T.Run("OOP: well-designed code scores 100", () =>
        {
            var r = Run(new OopRule(), Samples.GoodOop);
            T.Near(100, r.Score, "score");
            T.True(r.Kind == EvaluationKind.StaticAnalysis, "kind should be StaticAnalysis");
        });
        T.Run("OOP: public fields flagged and score is low", () =>
        {
            var r = Run(new OopRule(), Samples.PoorOop);
            T.True(!Check(r, "no-public-fields").Passed, "public fields should be flagged");
            T.True(r.Score < 35, $"expected low score, got {r.Score}");
        });
        T.Run("OOP: no classes -> anti-pattern check does not apply and score is 0", () =>
        {
            var r = Run(new OopRule(), Samples.NoClasses);
            T.True(r.Checks.All(c => c.CheckId != "no-public-fields"), "anti-pattern must not give free points");
            T.Near(0, r.Score, "score");
        });

        T.Run("Collections: good usage scores 100", () => T.Near(100, Run(new CollectionsRule(), Samples.GoodCollections).Score, "score"));
        T.Run("Collections: ArrayList flagged, score low", () =>
        {
            var r = Run(new CollectionsRule(), Samples.BadCollections);
            T.True(!Check(r, "no-nongeneric").Passed, "ArrayList should be flagged");
            T.True(r.Score < 25, $"expected low score, got {r.Score}");
        });

        T.Run("LINQ: good usage scores 100", () => T.Near(100, Run(new LinqRule(), Samples.GoodLinq).Score, "score"));
        T.Run("LINQ: Count() > 0 flagged", () =>
        {
            var r = Run(new LinqRule(), Samples.BadLinq);
            T.True(!Check(r, "any-over-count").Passed, "Count()>0 should be flagged");
            T.True(Check(r, "filter-project").Passed, "Where should still be credited");
        });
        T.Run("LINQ: query syntax is recognised", () =>
        {
            var r = Run(new LinqRule(), "var q = from p in people where p.Age > 1 orderby p.Name select p.Name;");
            T.True(Check(r, "filter-project").Passed && Check(r, "order-group").Passed, "query syntax checks should pass");
        });

        T.Run("Exceptions: good usage scores 100", () => T.Near(100, Run(new ExceptionHandlingRule(), Samples.GoodExceptions).Score, "score"));
        T.Run("Exceptions: empty catch + general catch flagged", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.BadExceptions);
            T.True(!Check(r, "no-empty-catch").Passed, "empty catch should be flagged");
            T.True(!Check(r, "specific-exception").Passed, "general Exception should not count as specific");
        });
        T.Run("Exceptions: 'throw ex;' flagged, 'throw;' not", () =>
        {
            T.True(!Check(Run(new ExceptionHandlingRule(), Samples.ThrowEx), "no-throw-ex").Passed, "throw ex; should be flagged");
            T.True(Check(Run(new ExceptionHandlingRule(), Samples.GoodExceptions), "no-throw-ex").Passed, "throw; should be fine");
        });

        T.Run("Async: good usage scores 100", () => T.Near(100, Run(new AsyncRule(), Samples.GoodAsync).Score, "score"));
        T.Run("Async: .Result and async void flagged", () =>
        {
            var r = Run(new AsyncRule(), Samples.BadAsync);
            T.True(!Check(r, "no-blocking").Passed, ".Result should be flagged");
            T.True(!Check(r, "no-async-void").Passed, "async void should be flagged");
        });

        T.Run("Sanitizer: keywords in comments/strings earn nothing in any rule", () =>
        {
            foreach (CheckBasedRule rule in new CheckBasedRule[] { new OopRule(), new CollectionsRule(), new LinqRule(), new ExceptionHandlingRule(), new AsyncRule() })
            {
                var r = Run(rule, Samples.KeywordsOnlyInCommentsAndStrings);
                T.Near(0, r.Score, $"{rule.Topic} score for keyword-only-in-comments/strings code");
            }
        });
        T.Run("Sanitizer: code after strings/chars is still analysed", () =>
        {
            var view = new CodeView("var a = \"x // not a comment\"; var b = 'c'; list.Where(x => x);");
            T.True(view.Has(@"\.Where\s*\("), "code after literals must survive sanitising");
            T.True(!view.Has("not a comment"), "string contents must be blanked");
        });
        T.Run("Rules: pathological input does not hang (regex timeout/size)", () =>
        {
            var hostile = "try {" + new string('a', 200_000) + " catch";
            var sw = System.Diagnostics.Stopwatch.StartNew();
            try { new ExceptionHandlingRule().Evaluate(RuleContext.ForCode(hostile)); } catch (System.Text.RegularExpressions.RegexMatchTimeoutException) { }
            T.True(sw.ElapsedMilliseconds < 5000, $"took {sw.ElapsedMilliseconds}ms");
        });

        // ---- Regression tests from rule-engine audit ----
        T.Run("OOP regression: interface implementation without override passes polymorphism", () =>
        {
            var r = Run(new OopRule(), Samples.InterfaceOop);
            T.True(Check(r, "polymorphism").Passed, "interface implementation is valid polymorphism");
            T.Near(100, r.Score, "interface OOP score");
        });
        T.Run("OOP regression: primary constructor with interface passes constructor/inheritance/polymorphism", () =>
        {
            var r = Run(new OopRule(), Samples.PrimaryCtorOop);
            T.True(Check(r, "constructor").Passed && Check(r, "inheritance-or-implementation").Passed && Check(r, "polymorphism").Passed,
                "primary ctor OOP checks should pass");
        });
        T.Run("OOP negative: concrete subclass without override or interface fails polymorphism", () =>
        {
            var r = Run(new OopRule(), Samples.ConcreteInheritanceWithoutOverride);
            T.True(Check(r, "inheritance-or-implementation").Passed, "inheritance should pass");
            T.True(!Check(r, "polymorphism").Passed, "no override and no interface must fail polymorphism");
        });
        T.Run("OOP negative: empty interface implementation with no public member fails polymorphism", () =>
        {
            var r = Run(new OopRule(), Samples.EmptyInterfaceImplOop);
            T.True(!Check(r, "polymorphism").Passed, "empty body without public member must not pass polymorphism");
        });

        T.Run("Collections regression: collection initializer List<T> without Dictionary/HashSet scores 100", () =>
        {
            var r = Run(new CollectionsRule(), Samples.CollectionInitializerList);
            T.True(Check(r, "collection-operations").Passed, "collection initializer should count as collection operation");
            T.True(r.Checks.All(c => c.CheckId != "keyed-or-unique"), "Dictionary/HashSet should be optional when absent");
            T.Near(100, r.Score, "score");
        });
        T.Run("Collections negative: empty List<T>() declaration fails operations and iteration", () =>
        {
            var r = Run(new CollectionsRule(), Samples.EmptyListDeclaration);
            T.True(!Check(r, "collection-operations").Passed && !Check(r, "iteration").Passed, "empty list needs operations/iteration");
            T.True(r.Score < 100, "empty list must not score 100");
        });

        T.Run("LINQ regression: Sum() only is not 100/100 and does not require ToList()", () =>
        {
            var r = Run(new LinqRule(), Samples.LinqSumOnly);
            T.True(Check(r, "linq-usage").Passed && Check(r, "aggregation").Passed, "Sum() should credit usage + aggregation");
            T.True(r.Checks.All(c => c.CheckId != "materialisation"), "immediate scalar Sum() must not require materialisation");
            T.True(r.Score > 50 && r.Score < 100, $"Sum() alone should reflect partial breadth, got {r.Score}");
            T.True(r.Summary.Contains("Demonstrated:") && r.Summary.Contains("Not demonstrated:") && r.Summary.Contains("Not applicable:"),
                $"summary should explain coverage transparently: {r.Summary}");
        });
        T.Run("LINQ regression: Where(...).Sum(...) does not falsely require materialisation", () =>
        {
            var r = Run(new LinqRule(), Samples.LinqWhereSum);
            T.True(Check(r, "filter-project").Passed && Check(r, "aggregation").Passed, "Where and Sum should pass");
            T.True(r.Checks.All(c => c.CheckId != "materialisation"), "chained scalar terminal should not demand ToList()");
        });
        T.Run("LINQ negative: deferred Where without materialisation fails materialisation", () =>
        {
            var r = Run(new LinqRule(), Samples.BadLinq);
            T.True(!Check(r, "materialisation").Passed, "unmaterialised deferred Where should fail materialisation");
        });
        T.Run("LINQ negative: Count() > 0 without Where is still flagged", () =>
        {
            var r = Run(new LinqRule(), Samples.LinqCountWithoutWhere);
            T.True(!Check(r, "any-over-count").Passed, "Count() > 0 without Where must still be flagged");
        });

        T.Run("Exceptions regression: standard exceptions without disposables score 100", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.StandardExceptionsOnly);
            T.True(r.Checks.All(c => c.CheckId != "cleanup" && c.CheckId != "custom-exception"),
                "cleanup and custom-exception should not be required when inapplicable");
            T.Near(100, r.Score, "score");
        });
        T.Run("Exceptions negative: StreamReader without using/finally fails cleanup", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.DisposableWithoutCleanup);
            T.True(!Check(r, "cleanup").Passed, "disposable without using/finally must fail cleanup");
        });

        T.Run("Async regression: synchronous payroll is labelled Not demonstrated with zero false deficiencies", () =>
        {
            var r = Run(new AsyncRule(), Samples.SyncPayroll);
            T.Near(0, r.Score, "not-demonstrated numeric score preserves contract");
            T.Eq(0, r.Checks.Count, "sync code must not emit false async deficiency checks");
            T.True(r.Summary.StartsWith("Not demonstrated:", StringComparison.Ordinal), $"expected 'Not demonstrated:' prefix, got: {r.Summary}");
            T.True(r.Summary.Contains("do not require async/await", StringComparison.OrdinalIgnoreCase), "should not demand async/await for sync code");
        });
        T.Run("Async regression: minimal valid async method scores 100 without Task.WhenAll", () =>
        {
            var r = Run(new AsyncRule(), Samples.MinimalValidAsync);
            T.True(r.Checks.All(c => c.CheckId != "task-composition"), "Task.WhenAll/ConfigureAwait should be optional");
            T.Near(100, r.Score, "minimal valid async score");
        });
        T.Run("Async negative: async method without await fails async-await", () =>
        {
            var r = Run(new AsyncRule(), Samples.AsyncWithoutAwait);
            T.True(!Check(r, "async-await").Passed, "async method without await should fail async-await");
        });

        T.Run("SyncPayroll multi-topic: OOP + Collections 100, Exceptions skips inapplicable, LINQ partial, Async Not demonstrated", () =>
        {
            var oop = Run(new OopRule(), Samples.SyncPayroll);
            var col = Run(new CollectionsRule(), Samples.SyncPayroll);
            var linq = Run(new LinqRule(), Samples.SyncPayroll);
            var exc = Run(new ExceptionHandlingRule(), Samples.SyncPayroll);
            var asy = Run(new AsyncRule(), Samples.SyncPayroll);
            T.Near(100, oop.Score, "SyncPayroll OOP");
            T.Near(100, col.Score, "SyncPayroll Collections");
            T.True(exc.Score >= 80 && exc.Checks.All(c => c.CheckId != "cleanup" && c.CheckId != "custom-exception"),
                $"SyncPayroll Exceptions should skip cleanup/custom-exception, got {exc.Score}");
            T.True(linq.Score > 50 && linq.Score < 100, $"SyncPayroll LINQ partial coverage, got {linq.Score}");
            T.True(asy.Summary.StartsWith("Not demonstrated:", StringComparison.Ordinal) && asy.Checks.Count == 0, "SyncPayroll Async");
        });

        // ---- Phase 2/3 regression tests: division-by-zero & contextual OOP feedback ----
        T.Run("Exceptions division: unguarded Calculator with Divide(10, 0) flags potential division-by-zero risk", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorWithZeroCall);
            var div = Check(r, "division-zero-guard");
            T.True(!div.Passed, "unguarded a / b with Divide(10, 0) must fail");
            T.True(div.Feedback.Contains("potential division-by-zero risk", StringComparison.OrdinalIgnoreCase), div.Feedback);
            T.True(!div.Feedback.StartsWith("Not demonstrated:", StringComparison.OrdinalIgnoreCase), "must be deficiency, not Not demonstrated");
        });
        T.Run("Exceptions division: direct literal zero division fails", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorLiteralZero);
            T.True(!Check(r, "division-zero-guard").Passed, "10 / 0 must fail");
        });
        T.Run("Exceptions division: non-throwing if (b == 0) is NOT accepted as a safe guard", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorFakeZeroIf);
            T.True(!Check(r, "division-zero-guard").Passed, "non-halting if (b == 0) must still fail");
        });
        T.Run("Exceptions division: explicit throwing zero check passes", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorGuardedThrow);
            T.True(Check(r, "division-zero-guard").Passed, "if (b == 0) throw must pass");
        });
        T.Run("Exceptions division: ThrowIfZero passes", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorGuardedThrowIfZero);
            T.True(Check(r, "division-zero-guard").Passed, "ThrowIfZero must pass");
        });
        T.Run("Exceptions division: non-zero literal division (total / 2.0) is not flagged", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorNonZeroLiteral);
            T.True(r.Checks.All(c => c.CheckId != "division-zero-guard"), "non-zero literal division should not trigger division-zero-guard");
        });
        T.Run("Exceptions division: guard after division (if b == 0 throw) must FAIL", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorGuardAfterDivision);
            T.True(!Check(r, "division-zero-guard").Passed, "guard appearing after a / b must not pass");
        });
        T.Run("Exceptions division: ThrowIfZero after division must FAIL", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorThrowIfZeroAfterDivision);
            T.True(!Check(r, "division-zero-guard").Passed, "ThrowIfZero appearing after a / b must not pass");
        });
        T.Run("Exceptions division: guard in another method must NOT protect unguarded method", () =>
        {
            var r = Run(new ExceptionHandlingRule(), Samples.CalculatorGuardInOtherMethod);
            T.True(!Check(r, "division-zero-guard").Passed, "guard in SafeDivide must not protect UnsafeDivide");
        });
        T.Run("Exceptions division: enclosing if (b != 0) and try/catch DivideByZeroException pass", () =>
        {
            T.True(Check(Run(new ExceptionHandlingRule(), Samples.CalculatorEnclosingPositiveGuard), "division-zero-guard").Passed,
                "enclosing positive guard should pass");
            T.True(Check(Run(new ExceptionHandlingRule(), Samples.CalculatorTryCatchDivideByZero), "division-zero-guard").Passed,
                "enclosing try/catch DivideByZeroException should pass");
        });

        T.Run("OOP contextual: stateless Calculator keeps score uninflated and uses Not demonstrated for optional pillars", () =>
        {
            var r = Run(new OopRule(), Samples.CalculatorWithZeroCall);
            T.True(r.Score < 50, $"score must not be artificially inflated, got {r.Score}");
            T.True(Check(r, "class-declaration").Passed && Check(r, "no-public-fields").Passed, "class and no-public-fields pass");
            foreach (var id in new[] { "constructor", "encapsulation", "inheritance-or-implementation", "abstraction", "polymorphism" })
            {
                var c = Check(r, id);
                T.True(!c.Passed && c.Feedback.StartsWith("Not demonstrated:", StringComparison.Ordinal), $"{id} should be Not demonstrated for stateless class");
            }
            T.True(r.Summary.Contains("Not demonstrated:") && !r.Summary.Contains("Deficiencies:"), $"stateless Calculator should have no OOP deficiencies: {r.Summary}");
        });
        T.Run("OOP contextual: PoorOop public fields and unencapsulated state remain Needs improvement (not Not demonstrated)", () =>
        {
            var r = Run(new OopRule(), Samples.PoorOop);
            foreach (var id in new[] { "constructor", "encapsulation", "no-public-fields" })
            {
                var c = Check(r, id);
                T.True(!c.Passed && !c.Feedback.StartsWith("Not demonstrated:", StringComparison.Ordinal), $"{id} must remain a real deficiency on stateful PoorOop");
            }
            T.True(r.Summary.Contains("Deficiencies:"), $"PoorOop summary should list deficiencies: {r.Summary}");
        });
    }
}
