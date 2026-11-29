using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using CodeMentor.Api.Common;
using CodeMentor.Api.Data;
using CodeMentor.Api.Options;
using CodeMentor.Api.Services;
using CodeMentor.Core.Abstractions;
using CodeMentor.Core.Engine;
using CodeMentor.Core.Execution;
using CodeMentor.Core.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

namespace CodeMentor.Api.Extensions;

/// <summary>
/// Organizes ASP.NET Core service registration by concern so Program.cs stays easy to read.
/// </summary>
public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddCodeMentorPersistence(this IServiceCollection services, IConfiguration config)
    {
        var connectionString = config.GetConnectionString("Default") ?? config.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("ConnectionStrings:Default (or ConnectionStrings:DefaultConnection) is missing. Set it with user-secrets or the ConnectionStrings__Default environment variable.");

        services.AddDbContext<AppDbContext>(o => o.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure()));
        return services;
    }

    public static IServiceCollection AddCodeMentorRuleEngine(this IServiceCollection services, IConfiguration config)
    {
        services.Configure<SubmissionLimits>(config.GetSection("Submissions"));

        // Every concrete IEvaluationRule in Core (and this assembly) is discovered and registered automatically.
        foreach (var assembly in new[] { typeof(IEvaluationRule).Assembly, typeof(Program).Assembly }.Distinct())
            foreach (var type in RuleDiscovery.FindRuleTypes(assembly))
                services.AddSingleton(typeof(IEvaluationRule), type);

        services.AddSingleton(sp => new RuleEngine(sp.GetServices<IEvaluationRule>()));
        services.AddSingleton<ICodeExecutor, NotConfiguredCodeExecutor>();   // swap for a sandboxed executor later
        return services;
    }

    public static IServiceCollection AddCodeMentorApplicationServices(this IServiceCollection services)
    {
        services.AddSingleton<IPasswordHasher, Pbkdf2PasswordHasher>();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();
        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ISubmissionService, SubmissionService>();
        services.AddScoped<IAnalyticsService, AnalyticsService>();
        return services;
    }

    public static IServiceCollection AddCodeMentorAuth(this IServiceCollection services, IConfiguration config)
    {
        var jwt = config.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
        var jwtKey = string.IsNullOrEmpty(jwt.Key) ? config["Jwt:SecretKey"] ?? "" : jwt.Key;
        if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
            throw new InvalidOperationException("Jwt:Key (or Jwt:SecretKey) is missing or shorter than 32 bytes. Set it with user-secrets or the Jwt__Key environment variable.");

        services.Configure<JwtOptions>(config.GetSection("Jwt"));
        services.PostConfigure<JwtOptions>(o =>
        {
            if (string.IsNullOrEmpty(o.Key))
                o.Key = config["Jwt:SecretKey"] ?? "";
        });

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(o =>
            {
                o.MapInboundClaims = false;   // keep 'sub' as 'sub'
                o.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwt.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwt.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
                    ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 },
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    NameClaimType = "name",
                };
                o.Events = new JwtBearerEvents
                {
                    OnChallenge = async ctx =>
                    {
                        ctx.HandleResponse();
                        ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                        await ctx.Response.WriteAsJsonAsync(ApiResponse.Fail("unauthorized", "Authentication is required or the token is invalid or expired."));
                    },
                    OnForbidden = async ctx =>
                    {
                        ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                        await ctx.Response.WriteAsJsonAsync(ApiResponse.Fail("forbidden", "You do not have access to this resource."));
                    },
                };
            });

        services.AddAuthorization(o =>
            o.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

        return services;
    }

    public static IServiceCollection AddCodeMentorCorsAndRateLimiting(this IServiceCollection services, IConfiguration config)
    {
        services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.OnRejected = async (ctx, ct) =>
            {
                ctx.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                await ctx.HttpContext.Response.WriteAsJsonAsync(ApiResponse.Fail("rate_limited", "Too many requests. Please try again shortly."), ct);
            };
            o.AddPolicy("auth", http => RateLimitPartition.GetFixedWindowLimiter(
                http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
        });

        var origins = config.GetSection("Cors:AllowedOrigins").Get<string[]>() is { Length: > 0 } configured
            ? configured
            : new[] { "http://localhost:5173" };
        services.AddCors(o => o.AddPolicy("Frontend", p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));
        return services;
    }

    public static IServiceCollection AddCodeMentorApiControllers(this IServiceCollection services)
    {
        services.AddControllers()
            .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()))
            .ConfigureApiBehaviorOptions(o => o.InvalidModelStateResponseFactory = ctx =>
            {
                var details = ctx.ModelState
                    .Where(e => e.Value?.Errors.Count > 0)
                    .ToDictionary(e => e.Key, e => e.Value!.Errors.Select(x => string.IsNullOrEmpty(x.ErrorMessage) ? "Invalid value." : x.ErrorMessage).ToArray());
                return new BadRequestObjectResult(ApiResponse.Fail("validation_failed", "One or more fields are invalid.", details));
            });

        return services;
    }

    public static IServiceCollection AddCodeMentorSwagger(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(c =>
        {
            c.SwaggerDoc("v1", new OpenApiInfo { Title = "CodeMentor AI API", Version = "v1" });
            c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                In = ParameterLocation.Header,
                Description = "Paste the token from /api/auth/login or /api/auth/register.",
            });
            c.AddSecurityRequirement(new OpenApiSecurityRequirement
            {
                { new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, Array.Empty<string>() },
            });
        });

        return services;
    }
}
