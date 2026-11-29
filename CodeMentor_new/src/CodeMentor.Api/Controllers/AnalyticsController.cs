using CodeMentor.Api.Common;
using CodeMentor.Api.Services;
using CodeMentor.Core.Analytics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CodeMentor.Api.Controllers;

[ApiController, Route("api/analytics"), Authorize]
public sealed class AnalyticsController(IAnalyticsService analytics, ICurrentUser user) : ControllerBase
{
    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(ApiResponse<DashboardAnalytics>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Dashboard(CancellationToken ct) =>
        Ok(ApiResponse.Ok(await analytics.GetDashboardAsync(user.StudentId, ct)));
}
