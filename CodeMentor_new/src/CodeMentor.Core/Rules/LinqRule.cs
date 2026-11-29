using CodeMentor.Core.Models;

namespace CodeMentor.Core.Rules;

public sealed class LinqRule : CheckBasedRule
{
    private const string FilterProject =
        @"(\.(Where|Select|SelectMany|OfType)\s*(<[^>]*>)?\s*\()|(\bfrom\s+\w+\s+in\s+[\s\S]+?\bselect\b)";
    private const string OrderGroup =
        @"(\.(OrderBy|OrderByDescending|ThenBy|ThenByDescending|GroupBy|Join|GroupJoin|Distinct|Zip)\s*(<[^>]*>)?\s*\()|(\b(orderby|join)\b)|(\bgroup\s+\w+\s+by\b)";
    private const string Aggregation =
        @"\.(Sum|Average|Min|Max|Count|LongCount|Any|All|First|FirstOrDefault|Single|SingleOrDefault|Last|LastOrDefault|Aggregate|ToLookup)\s*(<[^>]*>)?\s*\(";
    private const string Materialised =
        @"\.(ToList|ToListAsync|ToArray|ToArrayAsync|ToDictionary|ToDictionaryAsync|ToHashSet)\s*(<[^>]*>)?\s*\(";
    private const string Deferred = FilterProject + "|" + OrderGroup;
    private const string ChainedImmediateTerminal =
        @"\.(Where|Select|SelectMany|OfType|OrderBy|OrderByDescending|ThenBy|ThenByDescending|GroupBy|Join|GroupJoin|Distinct|Zip)\b[^;]{0,200}?\)\s*\.\s*(Sum|Average|Min|Max|Count|LongCount|Any|All|First|FirstOrDefault|Single|SingleOrDefault|Last|LastOrDefault|Aggregate|ToLookup)\s*\(";
    private const string ConsumedInForeach =
        @"\bforeach\s*\([^)]*\bin\b[^)]*\.(Where|Select|SelectMany|OfType|OrderBy|OrderByDescending|GroupBy|Distinct)\s*\(";

    private static bool HasAnyLinq(CodeView v) =>
        v.Has(FilterProject) || v.Has(OrderGroup) || v.Has(Aggregation) || v.Has(Materialised);

    public override string Id => "linq";
    public override string Topic => "LINQ";
    public override string Description => "LINQ capability coverage: filtering/projection, ordering/grouping, aggregation and deferred-query materialisation.";

    protected override IReadOnlyList<CodeCheck> Checks { get; } = new[]
    {
        new CodeCheck("linq-usage", "Demonstrates LINQ operators or query syntax", 3,
            HasAnyLinq,
            "LINQ operators or query syntax demonstrated.",
            "No LINQ operators or query expressions were found."),

        CodeCheck.Present("filter-project", "Filtering or projection (Where/Select/query syntax)", 2, FilterProject,
            "Filtering/projection with LINQ demonstrated.",
            "Not demonstrated: no Where/Select/query expression found in this snippet (only needed when filtering or projecting)."),

        CodeCheck.Present("order-group", "Ordering, grouping or joining (OrderBy/GroupBy/Join)", 2, OrderGroup,
            "Ordering/grouping demonstrated.",
            "Not demonstrated: no OrderBy/GroupBy/Join found in this snippet (only needed when sorting or grouping)."),

        CodeCheck.Present("aggregation", "Aggregation or quantifiers (Sum, Average, Any, ...)", 2, Aggregation,
            "Aggregation/quantifier operators demonstrated.",
            "Not demonstrated: no Sum/Average/Any/All/Count operators found in this snippet."),

        new CodeCheck("materialisation", "Materialises deferred LINQ queries deliberately (ToList/ToArray/ToDictionary)", 1,
            v => v.Has(Materialised),
            "Deferred query results are materialised explicitly.",
            "Deferred query found without ToList/ToArray/ToDictionary; be aware of deferred execution.",
            v => v.Has(Materialised) || (v.Has(Deferred) && !v.Has(ChainedImmediateTerminal) && !v.Has(ConsumedInForeach))),

        CodeCheck.Absent("any-over-count", "Uses Any() rather than Count() > 0", 1,
            @"\.Count\s*\(\s*\)\s*(>\s*0|==\s*0|!=\s*0|>=\s*1)", FilterProject + @"|\.Count\s*\(",
            "No Count() > 0 existence checks.", "Prefer Any() over Count() > 0; it can stop at the first element."),
    };

    protected override string FormatSummary(int earned, int available, IReadOnlyList<CheckOutcome> outcomes, CodeView view)
    {
        if (!HasAnyLinq(view))
            return $"Not demonstrated: {earned}/{available} points; no LINQ operators or query syntax found.";

        return BuildSummary(
            $"{earned}/{available} points (LINQ capability coverage).",
            outcomes.Where(o => o.Passed).Select(o => o.CheckId),
            notDemonstrated: outcomes.Where(o => !o.Passed && o.CheckId is "filter-project" or "order-group" or "aggregation").Select(o => o.CheckId),
            notApplicable: NotApplicableIds(outcomes),
            deficiencies: outcomes.Where(o => !o.Passed && o.CheckId is "materialisation" or "any-over-count").Select(o => o.CheckId));
    }
}
