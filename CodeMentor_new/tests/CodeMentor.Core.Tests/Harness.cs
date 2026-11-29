namespace CodeMentor.Core.Tests;

public static class T
{
    public static int Passed, Failed;

    public static void Run(string name, Action body)
    {
        try { body(); Passed++; Console.WriteLine($"  PASS  {name}"); }
        catch (Exception ex) { Failed++; Console.WriteLine($"  FAIL  {name}\n        {ex.Message}"); }
    }

    public static void True(bool condition, string message) { if (!condition) throw new Exception(message); }
    public static void Eq<TV>(TV expected, TV actual, string what) =>
        True(EqualityComparer<TV>.Default.Equals(expected, actual), $"{what}: expected <{expected}> but was <{actual}>");
    public static void Near(double expected, double actual, string what, double tol = 0.01) =>
        True(Math.Abs(expected - actual) <= tol, $"{what}: expected ~{expected} but was {actual}");
    public static void Throws<TEx>(Action a, string what) where TEx : Exception
    {
        try { a(); } catch (TEx) { return; }
        throw new Exception($"{what}: expected {typeof(TEx).Name}");
    }
}
