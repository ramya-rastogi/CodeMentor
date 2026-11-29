using System.ComponentModel.DataAnnotations;

namespace CodeMentor.Api.Dtos;

public sealed class RegisterRequest
{
    [Required, EmailAddress, StringLength(256)] public string Email { get; init; } = "";
    [Required, StringLength(128, MinimumLength = 10)] public string Password { get; init; } = "";
    [Required, StringLength(100, MinimumLength = 1)] public string DisplayName { get; init; } = "";
}

public sealed class LoginRequest
{
    [Required, EmailAddress, StringLength(256)] public string Email { get; init; } = "";
    [Required, StringLength(128)] public string Password { get; init; } = "";
}

public sealed record StudentDto(Guid Id, string Email, string DisplayName);

public sealed record AuthResponse(string Token, DateTime ExpiresAtUtc, StudentDto Student);
