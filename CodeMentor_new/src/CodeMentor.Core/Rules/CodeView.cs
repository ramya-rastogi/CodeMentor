using System.Text;
using System.Text.RegularExpressions;

namespace CodeMentor.Core.Rules;

/// <summary>
/// Read-only view over student source used by static checks. Regexes run against sanitised
/// code (comments and literal contents removed) with a timeout, so keywords in comments or
/// strings do not count and hostile input cannot trigger catastrophic backtracking.
/// </summary>
public sealed class CodeView
{
    private static readonly TimeSpan RegexTimeout = TimeSpan.FromMilliseconds(250);
    private const RegexOptions Opts = RegexOptions.CultureInvariant;

    static CodeView() => Regex.CacheSize = 128;

    public string Raw { get; }
    public string Code { get; }

    public CodeView(string raw)
    {
        Raw = raw ?? string.Empty;
        Code = CodeSanitizer.Strip(Raw);
    }

    public bool Has(string pattern) => Regex.IsMatch(Code, pattern, Opts, RegexTimeout);

    public int Count(string pattern) => Regex.Matches(Code, pattern, Opts, RegexTimeout).Count;

    public MatchCollection Matches(string pattern) => Regex.Matches(Code, pattern, Opts, RegexTimeout);

    public static bool IsMatch(string input, string pattern) => Regex.IsMatch(input, pattern, Opts, RegexTimeout);

    public static MatchCollection Matches(string input, string pattern) => Regex.Matches(input, pattern, Opts, RegexTimeout);

    public IReadOnlyList<string> ClassNames() =>
        Matches(@"\bclass\s+(\w+)").Select(m => m.Groups[1].Value).Distinct().ToList();
}

/// <summary>Blanks comments and the contents of string/char literals. Newlines are preserved.</summary>
public static class CodeSanitizer
{
    public static string Strip(string src)
    {
        var sb = new StringBuilder(src.Length);
        int n = src.Length, i = 0;

        while (i < n)
        {
            char c = src[i];
            char nx = i + 1 < n ? src[i + 1] : '\0';

            if (c == '/' && nx == '/')                       // line comment
            {
                while (i < n && src[i] != '\n') i++;
                continue;
            }

            if (c == '/' && nx == '*')                       // block comment
            {
                i += 2;
                while (i < n && !(src[i] == '*' && i + 1 < n && src[i + 1] == '/'))
                {
                    if (src[i] == '\n') sb.Append('\n');
                    i++;
                }
                i = Math.Min(n, i + 2);
                sb.Append(' ');
                continue;
            }

            if (c == '"')
            {
                int q = 0;
                while (i + q < n && src[i + q] == '"') q++;

                if (q >= 3)                                   // raw string literal """ ... """
                {
                    i += q;
                    while (i < n)
                    {
                        if (src[i] == '"')
                        {
                            int r = 0;
                            while (i + r < n && src[i + r] == '"') r++;
                            i += r;
                            if (r >= q) break;
                            continue;
                        }
                        if (src[i] == '\n') sb.Append('\n');
                        i++;
                    }
                    sb.Append("\"\"");
                    continue;
                }

                bool verbatim = (i > 0 && src[i - 1] == '@') || (i > 1 && src[i - 1] == '$' && src[i - 2] == '@');
                i++;
                while (i < n)
                {
                    char d = src[i];
                    if (verbatim)
                    {
                        if (d == '"')
                        {
                            if (i + 1 < n && src[i + 1] == '"') { i += 2; continue; }
                            i++;
                            break;
                        }
                    }
                    else
                    {
                        if (d == '\\') { i += 2; continue; }
                        if (d == '"') { i++; break; }
                        if (d == '\n') break;                 // unterminated: stop at end of line
                    }
                    if (d == '\n') sb.Append('\n');
                    i++;
                }
                sb.Append("\"\"");
                continue;
            }

            if (c == '\'')                                    // char literal
            {
                i++;
                while (i < n && src[i] != '\'' && src[i] != '\n')
                {
                    if (src[i] == '\\') i++;
                    i++;
                }
                if (i < n && src[i] == '\'') i++;
                sb.Append("''");
                continue;
            }

            sb.Append(c);
            i++;
        }
        return sb.ToString();
    }
}
