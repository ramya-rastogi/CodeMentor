namespace CodeMentor.Api.Common;

public sealed class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Client went away; nothing to write.
        }
        catch (AppException ex)
        {
            await Write(context, ex.StatusCode, ApiResponse.Fail(ex.Code, ex.Message, ex.Details));
        }
        catch (BadHttpRequestException ex)
        {
            await Write(context, ex.StatusCode, ApiResponse.Fail("bad_request", "The request was malformed or exceeded the allowed size."));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled exception. TraceId={TraceId}", context.TraceIdentifier);
            await Write(context, StatusCodes.Status500InternalServerError,
                ApiResponse.Fail("server_error", $"An unexpected error occurred. Reference: {context.TraceIdentifier}"));
        }
    }

    private static Task Write(HttpContext context, int status, ApiResponse<object> body)
    {
        if (context.Response.HasStarted) return Task.CompletedTask;
        context.Response.StatusCode = status;
        return context.Response.WriteAsJsonAsync(body);
    }
}
