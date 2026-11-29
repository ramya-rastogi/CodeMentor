namespace CodeMentor.Core.Tests;

public static class Samples
{
    public const string GoodOop = """
        public interface IShape { double Area(); }
        public abstract class Shape : IShape
        {
            private readonly string _name;
            protected Shape(string name) { _name = name; }
            public string Name => _name;
            public abstract double Area();
        }
        public class Circle : Shape
        {
            private readonly double _r;
            public Circle(double r) : base("circle") { _r = r; }
            public override double Area() => Math.PI * _r * _r;
        }
        """;

    public const string PoorOop = """
        class P { public int X; public string Name; }
        """;

    public const string NoClasses = """
        static void Main() { Console.WriteLine("hello"); }
        """;

    public const string GoodCollections = """
        var scores = new Dictionary<string, List<int>>();
        if (!scores.TryGetValue("a", out var list)) { list = new List<int>(); scores["a"] = list; }
        list.Add(5);
        foreach (var kv in scores) Console.WriteLine(kv.Key);
        var seen = new HashSet<int>();
        """;

    public const string BadCollections = """
        var a = new ArrayList();
        a.Add(1);
        """;

    public const string GoodLinq = """
        var top = people.Where(p => p.Age > 18).OrderBy(p => p.Name).Select(p => p.Name).ToList();
        var avg = people.Average(p => p.Age);
        if (people.Any()) { }
        """;

    public const string BadLinq = """
        var n = items.Where(x => x > 1);
        if (items.Count() > 0) { }
        """;

    public const string GoodExceptions = """
        class InvalidOrderException : Exception { public InvalidOrderException(string m) : base(m) {} }
        class S {
            void Run() {
                try { Process(); }
                catch (InvalidOrderException ex) { Log(ex); throw; }
                finally { Cleanup(); }
                throw new InvalidOrderException("bad");
            }
        }
        """;

    public const string BadExceptions = """
        try { x(); } catch (Exception) { }
        """;

    public const string ThrowEx = """
        try { x(); } catch (IOException ex) { Log(ex); throw ex; }
        """;

    public const string GoodAsync = """
        public async Task<string> FetchAsync(HttpClient http, string url, CancellationToken ct)
        {
            var r = await http.GetStringAsync(url, ct).ConfigureAwait(false);
            return r;
        }
        public async Task RunAsync(CancellationToken ct) { await Task.WhenAll(FetchAsync(h, "a", ct), FetchAsync(h, "b", ct)); }
        """;

    public const string BadAsync = """
        public Task<string> FetchAsync() => Task.FromResult("x");
        public void Run() { var x = FetchAsync().Result; }
        public async void Handler() { await Task.Delay(1); }
        """;

    // Every keyword lives only in comments/strings: must score as if the code were empty of them.
    public const string KeywordsOnlyInCommentsAndStrings = """"
        // class Foo : Bar { override }  async await Task CancellationToken .Where( try { } catch
        /* interface IThing; abstract class A; foreach (var x in list) */
        var s = "class Foo : Bar { public override void X() {} } .Where(x => x) try { } catch (IOException e) { }";
        var v = @"async Task await CancellationToken
                  foreach (var x in y)";
        var r = """
                class A : B { override }
                """;
        char c = '"';
        """";

    // ---- Regression samples for Phase 2/3 audit ----
    public const string InterfaceOop = """
        public interface IPayrollRule { decimal Compute(decimal basePay); }
        public class SalariedPayroll : IPayrollRule
        {
            private readonly decimal _bonus;
            public SalariedPayroll(decimal bonus) { _bonus = bonus; }
            public decimal Compute(decimal basePay) => basePay + _bonus;
        }
        """;

    public const string PrimaryCtorOop = """
        public interface IGrader { int Grade(); }
        public class SimpleGrader(int score) : IGrader
        {
            private readonly int _score = score;
            public int Grade() => _score;
        }
        """;

    public const string ConcreteInheritanceWithoutOverride = """
        public abstract class BaseEntity { private readonly int _id; protected BaseEntity(int id) { _id = id; } }
        public class DerivedEntity : BaseEntity
        {
            private readonly string _name;
            public DerivedEntity(int id, string name) : base(id) { _name = name; }
        }
        """;

    public const string EmptyInterfaceImplOop = """
        public interface IPayable { decimal Pay(); }
        public class EmptyPayable : IPayable
        {
            private readonly int _x = 1;
            public EmptyPayable() { }
        }
        """;

    public const string CollectionInitializerList = """
        var employees = new List<string> { "Ada", "Grace" };
        foreach (var e in employees) Console.WriteLine(e);
        """;

    public const string EmptyListDeclaration = """
        var employees = new List<string>();
        """;

    public const string LinqSumOnly = """
        decimal total = employees.Sum(e => e.Salary);
        """;

    public const string LinqWhereSum = """
        decimal total = employees.Where(e => e.Active).Sum(e => e.Salary);
        """;

    public const string LinqCountWithoutWhere = """
        if (items.Count() > 0) Console.WriteLine("non-empty");
        """;

    public const string StandardExceptionsOnly = """
        class Validator
        {
            void Check(string? s)
            {
                try { Parse(s); }
                catch (FormatException ex) { Log(ex); throw; }
                throw new ArgumentException("invalid");
            }
        }
        """;

    public const string DisposableWithoutCleanup = """
        var reader = new StreamReader("payroll.csv");
        try { Console.WriteLine(reader.ReadLine()); }
        catch (IOException ex) { Log(ex); }
        """;

    public const string SyncPayroll = """
        using System;
        using System.Collections.Generic;
        using System.Linq;

        public interface IPayCalculator { decimal Calculate(); }
        public class EmployeePay : IPayCalculator
        {
            private readonly decimal _salary;
            public EmployeePay(decimal salary) { _salary = salary; }
            public decimal Calculate() => _salary;
        }
        public static class Payroll
        {
            public static decimal Total()
            {
                var staff = new List<EmployeePay> { new EmployeePay(1000m), new EmployeePay(1500m) };
                foreach (var e in staff) Console.WriteLine(e.Calculate());
                try { return staff.Sum(e => e.Calculate()); }
                catch (ArgumentException ex) { Console.WriteLine(ex.Message); throw; }
            }
        }
        """;

    public const string MinimalValidAsync = """
        public async Task<string> FetchAsync(HttpClient http, string url, CancellationToken ct)
            => await http.GetStringAsync(url, ct);
        """;

    public const string AsyncWithoutAwait = """
        public async Task<int> ComputeAsync(CancellationToken ct) { return 42; }
        """;

    public const string CalculatorWithZeroCall = """
        public class Calculator
        {
            public int Add(int a, int b) => a + b;
            public int Divide(int a, int b)
            {
                return a / b;
            }
        }
        public static class Program
        {
            public static void Main()
            {
                var calc = new Calculator();
                Console.WriteLine(calc.Divide(10, 0));
            }
        }
        """;

    public const string CalculatorLiteralZero = """
        public static class MathOps { public static int Broken() => 10 / 0; }
        """;

    public const string CalculatorNonZeroLiteral = """
        public static class MathOps { public static double Half(double total) => total / 2.0; }
        """;

    public const string CalculatorFakeZeroIf = """
        public class Calculator
        {
            public int Divide(int a, int b)
            {
                if (b == 0) Console.WriteLine("divisor is zero");
                return a / b;
            }
        }
        """;

    public const string CalculatorGuardedThrow = """
        public class Calculator
        {
            public int Divide(int a, int b)
            {
                if (b == 0) throw new DivideByZeroException("b cannot be zero.");
                return a / b;
            }
        }
        """;

    public const string CalculatorGuardedThrowIfZero = """
        public class Calculator
        {
            public int Divide(int a, int b)
            {
                ArgumentOutOfRangeException.ThrowIfZero(b);
                return a / b;
            }
        }
        """;

    public const string CalculatorGuardAfterDivision = """
        public class Calculator
        {
            public int Divide(int a, int b)
            {
                int r = a / b;
                if (b == 0) throw new DivideByZeroException();
                return r;
            }
        }
        """;

    public const string CalculatorThrowIfZeroAfterDivision = """
        public class Calculator
        {
            public int Divide(int a, int b)
            {
                int r = a / b;
                ArgumentOutOfRangeException.ThrowIfZero(b);
                return r;
            }
        }
        """;

    public const string CalculatorGuardInOtherMethod = """
        public class Calculator
        {
            public int SafeDivide(int a, int b)
            {
                if (b == 0) throw new DivideByZeroException();
                return a / b;
            }
            public int UnsafeDivide(int a, int b)
            {
                return a / b;
            }
        }
        """;

    public const string CalculatorEnclosingPositiveGuard = """
        public class Calculator
        {
            public int Divide(int a, int b)
            {
                if (b != 0)
                {
                    return a / b;
                }
                throw new DivideByZeroException();
            }
        }
        """;

    public const string CalculatorTryCatchDivideByZero = """
        public class Calculator
        {
            public int Divide(int a, int b)
            {
                try { return a / b; }
                catch (DivideByZeroException) { return 0; }
            }
        }
        """;
}
