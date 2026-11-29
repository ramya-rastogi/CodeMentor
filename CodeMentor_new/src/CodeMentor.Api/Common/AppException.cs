namespace CodeMentor.Api.Common;

/// <summary>Expected, client-facing failure. Mapped to the ApiResponse envelope by the exception middleware.</summary>
public sealed class AppException : Exception
{
    public int StatusCode { get; }
    public string Code { get; }
    public IDictionary<string, string[]>? Details { get; }

    public AppException(int statusCode, string code, string message, IDictionary<string, string[]>? details = null)
        : base(message)
    {
        StatusCode = statusCode;
        Code = code;
        Details = details;
    }

    public static AppException BadRequest(string code, string message, IDictionary<string, string[]>? details = null) => new(400, code, message, details);
    public static AppException Unauthorized(string code, string message) => new(401, code, message);
    public static AppException NotFound(string code, string message) => new(404, code, message);
    public static AppException Conflict(string code, string message) => new(409, code, message);
}
