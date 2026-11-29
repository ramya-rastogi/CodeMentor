namespace CodeMentor.Api.Common;

/// <summary>Every response (success or failure) uses this envelope.</summary>
public sealed class ApiResponse<T>
{
    public bool Success { get; init; }
    public T? Data { get; init; }
    public ApiError? Error { get; init; }
}

public sealed record ApiError(string Code, string Message, IDictionary<string, string[]>? Details = null);

public static class ApiResponse
{
    public static ApiResponse<T> Ok<T>(T data) => new() { Success = true, Data = data };

    public static ApiResponse<object> Fail(string code, string message, IDictionary<string, string[]>? details = null) =>
        new() { Success = false, Error = new ApiError(code, message, details) };
}
