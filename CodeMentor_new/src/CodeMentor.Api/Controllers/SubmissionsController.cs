using CodeMentor.Api.Common;
using CodeMentor.Api.Dtos;
using CodeMentor.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CodeMentor.Api.Controllers;

[ApiController, Route("api/submissions"), Authorize]
public sealed class SubmissionsController(ISubmissionService submissions, ICurrentUser user) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<SubmissionDetailDto>), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] SubmitCodeRequest request, CancellationToken ct)
    {
        var result = await submissions.CreateAsync(user.StudentId, request, ct);
        return CreatedAtAction(nameof(Get), new { id = result.Id }, ApiResponse.Ok(result));
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<SubmissionSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> List([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default) =>
        Ok(ApiResponse.Ok(await submissions.ListAsync(user.StudentId, page, pageSize, ct)));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<SubmissionDetailDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) =>
        Ok(ApiResponse.Ok(await submissions.GetAsync(user.StudentId, id, ct)));

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await submissions.DeleteAsync(user.StudentId, id, ct);
        return Ok(new ApiResponse<object> { Success = true });
    }
}
