using CodeMentor.Core.Models;

namespace CodeMentor.Core.Rules;

public sealed class CollectionsRule : CheckBasedRule
{
    private const string CollectionTypeNames = "List|Dictionary|HashSet|Queue|Stack|SortedSet|SortedDictionary|SortedList|LinkedList|ConcurrentDictionary|ConcurrentQueue|ConcurrentBag";
    private const string Generic = $@"\b({CollectionTypeNames})\s*<";
    private const string Keyed = @"\b(Dictionary|HashSet|SortedDictionary|SortedSet|ConcurrentDictionary)\s*<";
    private const string CollectionOperationsPattern =
        @"\.(Add|AddRange|Remove|RemoveAll|Contains|ContainsKey|TryGetValue|Push|Pop|Enqueue|Dequeue|Insert|Clear)\s*\(" +
        $@"|\bnew\s+(?:{CollectionTypeNames})\s*<[^>]+>\s*(?:\([^)]*\))?\s*\{{" +
        @"|(?:=|\breturn)\s*\[[^\]\r\n;]+(?:,|\bnew\b)";

    public override string Id => "collections";
    public override string Topic => "Collections";
    public override string Description => "Generic collections, optional key/set lookups, iteration and collection operations.";

    protected override IReadOnlyList<CodeCheck> Checks { get; } = new[]
    {
        CodeCheck.Present("generic-collection", "Uses a generic collection type", 3, Generic,
            "A generic collection is used.", "No generic collection (List<T>, Dictionary<K,V>, ...) found."),

        new CodeCheck("keyed-or-unique", "Uses Dictionary or HashSet when keyed/unique data is modeled", 2,
            v => v.Has(Keyed),
            "A Dictionary/HashSet is used for keyed or unique data.",
            "Optional: consider Dictionary or HashSet when keyed lookup or uniqueness is required.",
            v => v.Has(Keyed)),

        CodeCheck.Present("iteration", "Iterates a collection with foreach", 2, @"\bforeach\s*\(",
            "foreach iteration found.", "No foreach loop found."),

        CodeCheck.Present("collection-operations", "Populates or manipulates collections (initializers or Add/Remove/...)", 1,
            CollectionOperationsPattern,
            "Collection initialization or operations are used.",
            "No collection initializers or operations (Add, Remove, TryGetValue, ...) found."),

        new CodeCheck("safe-lookup", "Looks up dictionary keys safely (TryGetValue/ContainsKey)", 1,
            v => v.Has(@"\.(TryGetValue|ContainsKey|GetValueOrDefault)\b"),
            "Dictionary lookups are guarded.", "Dictionary used without TryGetValue/ContainsKey; indexer access throws on a missing key.",
            v => v.Has(@"\bDictionary\s*<") && (v.Has(@"\.(TryGetValue|ContainsKey|GetValueOrDefault)\b") || v.Has(@"\w+\s*\[[^\]\r\n]+\]\s*(?!=)"))),

        CodeCheck.Absent("no-nongeneric", "Avoids non-generic ArrayList/Hashtable", 2,
            @"\b(ArrayList|Hashtable)\b", Generic + @"|\b(ArrayList|Hashtable)\b",
            "No non-generic collections used.", "ArrayList/Hashtable found; use List<T>/Dictionary<K,V> for type safety."),
    };

    protected override string FormatSummary(int earned, int available, IReadOnlyList<CheckOutcome> outcomes, CodeView view) =>
        BuildSummary(
            $"{earned}/{available} points (Collections assessment).",
            outcomes.Where(o => o.Passed).Select(o => o.CheckId),
            notApplicable: NotApplicableIds(outcomes),
            deficiencies: outcomes.Where(o => !o.Passed).Select(o => o.CheckId));
}
