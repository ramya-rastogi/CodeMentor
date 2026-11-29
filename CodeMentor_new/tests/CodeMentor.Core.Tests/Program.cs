using CodeMentor.Core.Tests;

RuleTests.All();
EngineTests.All();
AnalyticsAndSecurityTests.All();

Console.WriteLine($"\n{T.Passed} passed, {T.Failed} failed");
return T.Failed == 0 ? 0 : 1;
