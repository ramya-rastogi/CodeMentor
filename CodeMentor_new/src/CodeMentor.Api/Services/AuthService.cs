using CodeMentor.Api.Common;
using CodeMentor.Api.Data;
using CodeMentor.Api.Domain;
using CodeMentor.Api.Dtos;
using CodeMentor.Core.Security;
using Microsoft.EntityFrameworkCore;

namespace CodeMentor.Api.Services;

public interface IAuthService
{
    Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct);
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct);
}

public sealed class AuthService(AppDbContext db, IPasswordHasher hasher, ITokenService tokens) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Trim().Length < 10)
            throw AppException.BadRequest("validation_failed", "Password must contain at least 10 non-whitespace characters.");

        if (await db.Students.AnyAsync(s => s.Email == email, ct))
            throw AppException.Conflict("email_taken", "An account with this email already exists.");

        var student = new Student
        {
            Id = Guid.NewGuid(),
            Email = email,
            DisplayName = request.DisplayName.Trim(),
            PasswordHash = hasher.Hash(request.Password),
            CreatedAtUtc = DateTime.UtcNow,
        };

        db.Students.Add(student);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Lost a race against the unique email index.
            throw AppException.Conflict("email_taken", "An account with this email already exists.");
        }

        return ToResponse(student);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var student = await db.Students.FirstOrDefaultAsync(s => s.Email == email, ct);

        // Always run one hash verification so response time does not reveal whether the email exists.
        var ok = hasher.Verify(request.Password, student?.PasswordHash ?? hasher.DummyHash);
        if (student is null || !ok)
            throw AppException.Unauthorized("invalid_credentials", "Invalid email or password.");

        return ToResponse(student);
    }

    private AuthResponse ToResponse(Student s)
    {
        var (token, expires) = tokens.Create(s);
        return new AuthResponse(token, expires, new StudentDto(s.Id, s.Email, s.DisplayName));
    }
}
