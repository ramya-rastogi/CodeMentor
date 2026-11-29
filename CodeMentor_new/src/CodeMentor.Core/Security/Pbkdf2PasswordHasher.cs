using System.Security.Cryptography;

namespace CodeMentor.Core.Security;

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string storedHash);
    /// <summary>A valid hash of a random value, used to equalise login timing for unknown emails.</summary>
    string DummyHash { get; }
}

/// <summary>PBKDF2-HMAC-SHA256, random 16-byte salt, constant-time comparison. Stored as "v1.iterations.salt.hash" (base64).</summary>
public sealed class Pbkdf2PasswordHasher : IPasswordHasher
{
    public const int DefaultIterations = 600_000;   // OWASP guidance for PBKDF2-HMAC-SHA256
    private const int SaltSize = 16, KeySize = 32;

    private readonly int _iterations;
    private readonly Lazy<string> _dummy;

    public Pbkdf2PasswordHasher(int iterations = DefaultIterations)
    {
        if (iterations < 1) throw new ArgumentOutOfRangeException(nameof(iterations));
        _iterations = iterations;
        _dummy = new Lazy<string>(() => Hash(Convert.ToBase64String(RandomNumberGenerator.GetBytes(24))));
    }

    public string DummyHash => _dummy.Value;

    public string Hash(string password)
    {
        ArgumentNullException.ThrowIfNull(password);
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var key = Rfc2898DeriveBytes.Pbkdf2(password, salt, _iterations, HashAlgorithmName.SHA256, KeySize);
        return $"v1.{_iterations}.{Convert.ToBase64String(salt)}.{Convert.ToBase64String(key)}";
    }

    public bool Verify(string password, string storedHash)
    {
        if (password is null || string.IsNullOrEmpty(storedHash)) return false;
        var parts = storedHash.Split('.');
        if (parts.Length != 4 || parts[0] != "v1" || !int.TryParse(parts[1], out var iterations) || iterations < 1) return false;

        try
        {
            var salt = Convert.FromBase64String(parts[2]);
            var expected = Convert.FromBase64String(parts[3]);
            var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
            return CryptographicOperations.FixedTimeEquals(actual, expected);
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
