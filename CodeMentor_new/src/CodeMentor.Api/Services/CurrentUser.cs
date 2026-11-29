using CodeMentor.Api.Common;

namespace CodeMentor.Api.Services;

/// <summary>The authenticated student's id, taken ONLY from the validated JWT 'sub' claim - never from request input.</summary>
public interface ICurrentUser { Guid StudentId { get; } }

public sealed class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public Guid StudentId
    {
        get
        {
            var sub = accessor.HttpContext?.User.FindFirst("sub")?.Value;
            return Guid.TryParse(sub, out var id)
                ? id
                : throw AppException.Unauthorized("unauthorized", "Authentication is required.");
        }
    }
}
