using CodeMentor.Api.Common;
using CodeMentor.Api.Dtos;
using CodeMentor.Api.Options;
using CodeMentor.Core.Engine;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace CodeMentor.Api.Controllers;

/// <summary>Public catalog so the frontend can render topic pickers and limits without hardcoding them.</summary>
[ApiController, Route("api/rules"), AllowAnonymous]
public sealed class RulesController(RuleEngine engine, IOptions<SubmissionLimits> limits) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<RulesCatalogDto>), StatusCodes.Status200OK)]
    public IActionResult Get() => Ok(ApiResponse.Ok(new RulesCatalogDto(
        engine.Rules.Select(r => new RuleInfoDto(r.Id, r.Topic, r.Description, r.Weight, "StaticAnalysis")).ToList(),
        limits.Value.MaxSourceBytes,
        limits.Value.MaxTopicTags,
        new[] { "csharp" },
        ScoringPolicies.WeightedAverageDescription,
        RuleEngine.StandardLimitations)));
}
