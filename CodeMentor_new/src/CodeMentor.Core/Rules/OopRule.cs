using System.Text.RegularExpressions;
using CodeMentor.Core.Models;

namespace CodeMentor.Core.Rules;

public sealed class OopRule : CheckBasedRule
{
    private const string TypeKeyword = @"\b(?:class|record(?!\s+struct))\b";

    public override string Id => "oop";
    public override string Topic => "OOP";
    public override string Description => "Classes, constructors, encapsulation, inheritance/interfaces and polymorphism.";

    private static IReadOnlyList<string> TypeNames(CodeView v) =>
        v.Matches(@"\b(?:class|record(?!\s+struct))\s+(\w+)").Select(m => m.Groups[1].Value).Distinct().ToList();

    private static bool HasState(CodeView v) => v.Has(
        @"\b(?:public|private|protected|internal)\s+(?!(?:partial|abstract|sealed|static|unsafe|extern|readonly)?\s*(?:class|record|interface|struct|enum|delegate|event|void|async)\b)(?:(?:readonly|static|required|new)\s+)*[\w<>\[\],.?]+\s+\w+\s*(?:;|=(?!>)|\{\s*(?:get|set|init)\b)");

    private static bool ImplementsInterface(CodeView v)
    {
        var typeNames = TypeNames(v).ToHashSet(StringComparer.Ordinal);
        var publicMembers = v.Matches(
            @"\bpublic\s+(?!(?:partial|abstract|sealed|static|unsafe|extern)?\s*(?:class|interface|record|struct|enum)\b)(?:(?:override|virtual|async|static|new|sealed|extern)\s+)*[\w<>\[\],.?]+\s+(\w+)\s*(?:<[^>]*>)?\s*(\(|=>|\{)");
        bool hasPublicMember = publicMembers.Cast<Match>().Any(m => !typeNames.Contains(m.Groups[1].Value));
        if (!hasPublicMember) return false;

        if (v.Has(@"\b(class|record|struct)\s+\w+(<[^>]*>)?(\s*\([^)]*\))?\s*:\s*[^;{]*\bI[A-Z]\w*"))
            return true;

        var declaredInterfaces = v.Matches(@"\binterface\s+(\w+)").Select(m => m.Groups[1].Value).Distinct();
        return declaredInterfaces.Any(iface =>
            v.Has($@"\b(class|record|struct)\s+\w+(<[^>]*>)?(\s*\([^)]*\))?\s*:\s*[^;{{]*\b{Regex.Escape(iface)}\b"));
    }

    protected override IReadOnlyList<CodeCheck> Checks { get; } = new[]
    {
        CodeCheck.Present("class-declaration", "Declares at least one class or record", 2, @"\b(?:class|record(?!\s+struct))\s+\w+",
            "A class/record is declared.", "No class declaration found; model the problem with classes."),

        new CodeCheck("constructor", "Defines a constructor for a declared class", 1,
            v => TypeNames(v).Any(n =>
                v.Has($@"\b(public|protected|internal|private)\s+{Regex.Escape(n)}\s*\(") ||
                v.Has($@"\b(?:class|record(?!\s+struct))\s+{Regex.Escape(n)}(<[^>]*>)?\s*\(")),
            "A constructor is defined.",
            "No explicit constructor found; initialise state through a constructor.",
            FailFeedbackFor: v => v.Has(TypeKeyword) && !HasState(v)
                ? "Not demonstrated: stateless class has no instance state to initialise in a constructor."
                : "No explicit constructor found; initialise state through a constructor."),

        new CodeCheck("encapsulation", "Hides state (private fields or private/init-only setters)", 2,
            v => v.Has(@"(\bprivate\s+(readonly\s+)?[\w<>\[\],.? ]+\s+\w+\s*(;|=))|(\{\s*get\s*;\s*(private\s+set|init)\s*;?\s*\})"),
            "State is encapsulated.",
            "No private state found; expose behaviour and keep fields/setters private.",
            FailFeedbackFor: v => v.Has(TypeKeyword) && !HasState(v)
                ? "Not demonstrated: stateless class has no fields or properties to encapsulate."
                : "No private state found; expose behaviour and keep fields/setters private."),

        CodeCheck.Present("inheritance-or-implementation", "Inherits from a base type or implements an interface", 2,
            @"\b(class|record|struct|interface)\s+\w+(<[^>]*>)?(\s*\([^)]*\))?\s*:\s*\w",
            "Inheritance or interface implementation is used.",
            "Not demonstrated: no base type or interface relationship found (simple utility classes do not always require inheritance)."),

        CodeCheck.Present("abstraction", "Declares an interface or abstract class", 2,
            @"\b(interface|abstract\s+class)\s+\w+",
            "An abstraction (interface/abstract class) is declared.",
            "Not demonstrated: no interface or abstract class found (only needed when modeling abstract contracts)."),

        new CodeCheck("polymorphism", "Demonstrates polymorphism (overrides a member or implements an interface)", 2,
            v => v.Has(@"\boverride\b") || ImplementsInterface(v),
            "Polymorphism is demonstrated via member overriding or interface implementation.",
            "Not demonstrated: no 'override' or interface implementation with public members found (only needed when polymorphic behaviour is required)."),

        CodeCheck.Absent("no-public-fields", "Avoids public mutable fields", 1,
            @"\bpublic\s+(?!(static|const|readonly|required|class|record|struct|interface|enum|abstract|sealed|override|virtual|async|partial|delegate|event|void|new|unsafe|extern)\b)[\w<>\[\],.? ]+\s+\w+\s*(=(?!>)[^;]*)?;",
            TypeKeyword + @"\s+\w+",
            "No public fields detected.", "Public field detected; prefer properties or private fields."),
    };

    protected override string FormatSummary(int earned, int available, IReadOnlyList<CheckOutcome> outcomes, CodeView view) =>
        BuildSummary(
            $"{earned}/{available} points (OOP assessment).",
            outcomes.Where(o => o.Passed).Select(o => o.CheckId),
            notDemonstrated: outcomes.Where(o => !o.Passed && o.Feedback.StartsWith("Not demonstrated:", StringComparison.OrdinalIgnoreCase)).Select(o => o.CheckId),
            deficiencies: outcomes.Where(o => !o.Passed && !o.Feedback.StartsWith("Not demonstrated:", StringComparison.OrdinalIgnoreCase)).Select(o => o.CheckId));
}
