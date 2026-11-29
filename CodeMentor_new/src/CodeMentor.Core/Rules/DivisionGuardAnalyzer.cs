using System.Text.RegularExpressions;

namespace CodeMentor.Core.Rules;

/// <summary>
/// Heuristic static analyzer for potential unguarded division-by-zero risks in sanitized C# code.
/// Extracted from <see cref="ExceptionHandlingRule"/> so the rule class stays concise and declarative.
/// </summary>
internal static class DivisionGuardAnalyzer
{
    private const string HasCatch = @"\bcatch\b";
    private const string LiteralZeroDivisionPattern = @"(?<!/)(?:/=|/(?!=))\s*\(?\s*0+(?:\.0+)?[mMdDfFlLuU]*(?![.\d\w])";
    private const string IdentifierDivisionPattern = @"(?<!/)(?:/=|/(?!=))\s*\(?\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\b(?!\s*\()";
    private const string ZeroLiteral = @"0+(?:\.0+)?[mMdDfFlLuU]*(?![.\d\w])";

    private static readonly HashSet<string> NonMethodKeywords = new(StringComparer.Ordinal)
        { "if", "while", "for", "foreach", "switch", "catch", "using", "lock", "new", "return", "else", "try" };

    public static bool Applies(CodeView v) =>
        v.Has(LiteralZeroDivisionPattern) || FindDivisorIdentifiers(v).Count > 0;

    public static string AnalyzeRisk(CodeView v)
    {
        if (v.Has(LiteralZeroDivisionPattern))
            return "Potential division-by-zero risk: direct division by literal zero detected.";

        var divisors = FindDivisorIdentifiers(v);
        var zeroAssigned = divisors.FirstOrDefault(d => !d.Contains('.') &&
            v.Has($@"\b{Regex.Escape(d)}\s*=\s*{ZeroLiteral}\s*;"));
        if (zeroAssigned is not null)
            return $"Potential division-by-zero risk: '{zeroAssigned}' appears assigned literal 0 before division.";

        var zeroCall = FindZeroCallToDividingMethod(v);
        var unguarded = divisors.Where(d => !AreAllDivisionsGuarded(v, d)).ToList();

        if (zeroCall is not null && unguarded.Count > 0)
            return $"Potential division-by-zero risk: unguarded division by '{string.Join(", ", unguarded)}' and call '{zeroCall}' passes literal 0 without handling DivideByZeroException.";
        if (zeroCall is not null)
            return $"Potential division-by-zero risk: call '{zeroCall}' passes literal 0 to a dividing method without a catch or fallback return.";
        if (unguarded.Count > 0)
            return $"Potential division-by-zero risk: division by '{string.Join(", ", unguarded)}' without an evident zero guard (e.g. ThrowIfZero, throwing/returning zero check, or DivideByZeroException handler).";

        return "";
    }

    private static IReadOnlyList<string> FindDivisorIdentifiers(CodeView v)
    {
        var list = new List<string>();
        foreach (Match m in v.Matches(IdentifierDivisionPattern))
        {
            var id = m.Groups[1].Value;
            if (id is "true" or "false" or "null" or "default") continue;
            // Skip const fields initialized with an obvious non-zero numeric literal.
            if (!id.Contains('.') && v.Has($@"\bconst\s+[\w.]+\s+{Regex.Escape(id)}\s*=\s*(?!{ZeroLiteral})\d"))
                continue;
            if (!list.Contains(id, StringComparer.Ordinal)) list.Add(id);
        }
        return list;
    }

    private static IReadOnlyList<(int Start, int Length)> FindMethodBodyRanges(string code)
    {
        var ranges = new List<(int Start, int Length)>();
        foreach (Match m in CodeView.Matches(code, @"\b(\w+)\s*\(([^()]*)\)\s*(?:\{|=>)"))
        {
            if (NonMethodKeywords.Contains(m.Groups[1].Value)) continue;
            var body = ExtractMethodBody(code, m.Index + m.Length - 1);
            if (body.Length > 0) ranges.Add((m.Index + m.Length - 1, body.Length));
        }
        return ranges;
    }

    private static string MaskRanges(string code, IReadOnlyList<(int Start, int Length)> ranges)
    {
        if (ranges.Count == 0) return code;
        var chars = code.ToCharArray();
        foreach (var (start, length) in ranges)
            Array.Fill(chars, ' ', start, Math.Min(length, chars.Length - start));
        return new string(chars);
    }

    private static bool AreAllDivisionsGuarded(CodeView v, string divisor)
    {
        var code = v.Code;
        var methodRanges = FindMethodBodyRanges(code);
        string? topLevelCode = null;
        var divPattern = $@"(?<!/)(?:/=|/(?!=))\s*\(?\s*\b{Regex.Escape(divisor)}\b(?!\s*\()";
        var divisions = CodeView.Matches(code, divPattern);
        if (divisions.Count == 0) return true;

        foreach (Match div in divisions)
        {
            var enclosing = methodRanges
                .Where(r => div.Index >= r.Start && div.Index < r.Start + r.Length)
                .OrderBy(r => r.Length)
                .ToList();

            string scopeCode;
            int localDivIndex;
            if (enclosing.Count > 0)
            {
                var r = enclosing[0];
                scopeCode = code.Substring(r.Start, r.Length);
                localDivIndex = div.Index - r.Start;
            }
            else
            {
                topLevelCode ??= MaskRanges(code, methodRanges);
                scopeCode = topLevelCode;
                localDivIndex = div.Index;
            }

            if (!IsDivisionGuardedAt(scopeCode, localDivIndex, divisor))
                return false;
        }
        return true;
    }

    private static bool IsDivisionGuardedAt(string scopeCode, int divIndex, string divisor)
    {
        var esc = Regex.Escape(divisor);

        // 1. Preceding ThrowIfZero / ThrowIfNegativeOrZero statement (not after the division).
        foreach (Match g in CodeView.Matches(scopeCode, $@"\b\w*ThrowIf(?:NegativeOr)?Zero\s*\(\s*{esc}\s*\)\s*;"))
        {
            if (g.Index + g.Length <= divIndex)
                return true;
        }

        // 2. Preceding terminating zero-check (if (b == 0) throw/return/break/continue;), excluding else-if.
        foreach (Match g in CodeView.Matches(scopeCode,
            $@"(?<!\belse\s+)\bif\s*\([^)]*(?:\b{esc}\s*(?:==|<=|<)\s*{ZeroLiteral}|\b{ZeroLiteral}\s*(?:==|>=|>)\s*{esc}\b|\b{esc}\s+is\s+{ZeroLiteral})[^)]*\)\s*(?:\{{[^}}]*\b(?:throw|return|break|continue)\b[^}}]*\}}|[^;]*\b(?:throw|return|break|continue)\b[^;]*;)"))
        {
            if (g.Index + g.Length <= divIndex)
                return true;
        }

        // 3. Enclosing positive conditional block (if (b != 0) { ... / b ... }).
        foreach (Match g in CodeView.Matches(scopeCode,
            $@"\bif\s*\([^)]*(?:\b{esc}\s*(?:!=|>)\s*{ZeroLiteral}|\b{ZeroLiteral}\s*(?:!=|<)\s*{esc}\b|\b{esc}\s+is\s+not\s+{ZeroLiteral})[^)]*\)\s*(?:\{{|[^;]*;)"))
        {
            int spanEnd;
            if (scopeCode[g.Index + g.Length - 1] == '{')
            {
                var block = ExtractMethodBody(scopeCode, g.Index + g.Length - 1);
                if (block.Length == 0) continue;
                spanEnd = g.Index + g.Length - 1 + block.Length;
            }
            else
            {
                spanEnd = g.Index + g.Length;
            }
            if (g.Index + g.Length - 1 <= divIndex && divIndex < spanEnd)
                return true;
        }

        // 4. Enclosing ternary guard (b == 0 ? fallback : a / b  or  b != 0 ? a / b : fallback).
        foreach (Match g in CodeView.Matches(scopeCode,
            $@"(?:\b{esc}\s*(?:==|<=|<)\s*{ZeroLiteral}|\b{ZeroLiteral}\s*(?:==|>=|>)\s*{esc}\b|\b{esc}\s+is\s+{ZeroLiteral})[^;?]*\?[^:;]*:[^;]*;"))
        {
            int colon = scopeCode.IndexOf(':', g.Index);
            if (colon > g.Index && divIndex > colon && divIndex < g.Index + g.Length)
                return true;
        }
        foreach (Match g in CodeView.Matches(scopeCode,
            $@"(?:\b{esc}\s*(?:!=|>)\s*{ZeroLiteral}|\b{ZeroLiteral}\s*(?:!=|<)\s*{esc}\b|\b{esc}\s+is\s+not\s+{ZeroLiteral})[^;?]*\?[^:;]*:[^;]*;"))
        {
            int q = scopeCode.IndexOf('?', g.Index);
            int colon = q > g.Index ? scopeCode.IndexOf(':', q) : -1;
            if (q > g.Index && colon > q && divIndex > q && divIndex < colon)
                return true;
        }

        // 5. Enclosing try { ... } catch (DivideByZeroException) block.
        foreach (Match g in CodeView.Matches(scopeCode, @"\btry\s*\{"))
        {
            int braceIdx = g.Index + g.Length - 1;
            var block = ExtractMethodBody(scopeCode, braceIdx);
            if (block.Length == 0) continue;
            int blockEnd = braceIdx + block.Length;
            if (braceIdx < divIndex && divIndex < blockEnd)
            {
                var afterTry = scopeCode[blockEnd..];
                if (CodeView.IsMatch(afterTry, @"^\s*(?:catch\s*(?:\([^)]*\))?\s*\{[^}]*\}\s*)*catch\s*\([^)]*\bDivideByZeroException\b"))
                    return true;
            }
        }

        return false;
    }

    private static string? FindZeroCallToDividingMethod(CodeView v)
    {
        var code = v.Code;
        foreach (Match m in CodeView.Matches(code, @"\b(\w+)\s*\(([^()]*)\)\s*(?:\{|=>)"))
        {
            var name = m.Groups[1].Value;
            if (NonMethodKeywords.Contains(name)) continue;

            var paramParts = m.Groups[2].Value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            if (paramParts.Length == 0) continue;

            var paramNames = paramParts.Select(p =>
            {
                var beforeDefault = p.Split('=')[0].Trim();
                var tokens = CodeView.Matches(beforeDefault, @"\w+");
                return tokens.Count > 0 ? tokens[^1].Value : "";
            }).ToArray();

            string body = ExtractMethodBody(code, m.Index + m.Length - 1);
            if (string.IsNullOrEmpty(body)) continue;

            for (int idx = 0; idx < paramNames.Length; idx++)
            {
                var pName = paramNames[idx];
                if (string.IsNullOrEmpty(pName)) continue;
                if (!CodeView.IsMatch(body, $@"(?:/=|/(?!=))\s*\(?\s*\b{Regex.Escape(pName)}\b"))
                    continue;

                bool bodyHasGuard = AreAllDivisionsGuarded(new CodeView(body), pName);
                bool bodyReturnsFallback = CodeView.IsMatch(body,
                    $@"\bif\s*\([^)]*\b{Regex.Escape(pName)}\b[^)]*\)\s*(?:\{{[^}}]*\breturn\b[^}}]*\}}|\breturn\b)");

                foreach (Match call in CodeView.Matches(code, $@"(?<!\.\s*)\b{Regex.Escape(name)}\s*\(([^()]*)\)|(?<=\.)\b{Regex.Escape(name)}\s*\(([^()]*)\)"))
                {
                    int after = call.Index + call.Length;
                    var tail = after < code.Length ? code[after..].TrimStart() : "";
                    if (tail.StartsWith('{') || tail.StartsWith("=>", StringComparison.Ordinal)) continue;

                    var argText = call.Groups[1].Success ? call.Groups[1].Value : call.Groups[2].Value;
                    var args = argText.Split(',', StringSplitOptions.TrimEntries);
                    if (idx < args.Length && CodeView.IsMatch(args[idx], $"^{ZeroLiteral}$"))
                    {
                        if (!bodyHasGuard || (!bodyReturnsFallback && !v.Has(HasCatch)))
                            return $"{name}(..., 0)";
                    }
                }
            }
        }
        return null;
    }

    private static string ExtractMethodBody(string code, int openerIndex)
    {
        if (openerIndex < 0 || openerIndex >= code.Length) return "";
        if (code[openerIndex] == '>')
        {
            int semi = code.IndexOf(';', openerIndex);
            return semi > openerIndex ? code[openerIndex..(semi + 1)] : "";
        }
        if (code[openerIndex] != '{') return "";
        int depth = 0;
        for (int i = openerIndex; i < code.Length; i++)
        {
            if (code[i] == '{') depth++;
            else if (code[i] == '}')
            {
                depth--;
                if (depth == 0) return code[openerIndex..(i + 1)];
            }
        }
        return "";
    }
}
