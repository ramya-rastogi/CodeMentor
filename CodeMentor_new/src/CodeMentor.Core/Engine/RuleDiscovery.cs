using System.Reflection;
using CodeMentor.Core.Abstractions;

namespace CodeMentor.Core.Engine;

/// <summary>Finds concrete IEvaluationRule types in an assembly so new rules register themselves by existing.</summary>
public static class RuleDiscovery
{
    public static IReadOnlyList<Type> FindRuleTypes(Assembly assembly) =>
        assembly.GetTypes()
            .Where(t => t is { IsClass: true, IsAbstract: false }
                        && typeof(IEvaluationRule).IsAssignableFrom(t)
                        && t.GetConstructor(Type.EmptyTypes) is not null)
            .OrderBy(t => t.FullName, StringComparer.Ordinal)
            .ToList();

    public static IReadOnlyList<IEvaluationRule> CreateRules(Assembly assembly) =>
        FindRuleTypes(assembly).Select(t => (IEvaluationRule)Activator.CreateInstance(t)!).ToList();
}
