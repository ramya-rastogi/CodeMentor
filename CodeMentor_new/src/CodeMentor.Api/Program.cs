using CodeMentor.Api.Common;
using CodeMentor.Api.Data;
using CodeMentor.Api.Extensions;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 256 * 1024);   // hard cap above the 50 KB source limit

builder.Services
    .AddCodeMentorPersistence(config)
    .AddCodeMentorRuleEngine(config)
    .AddCodeMentorApplicationServices()
    .AddCodeMentorAuth(config)
    .AddCodeMentorCorsAndRateLimiting(config)
    .AddCodeMentorApiControllers()
    .AddCodeMentorSwagger();

var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHttpsRedirection();
}

app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapControllers();

// Dev convenience: apply EF migrations on startup.
if (config.GetValue<bool>("Database:MigrateOnStartup"))
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

app.Run();

public partial class Program { }
