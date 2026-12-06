using Microsoft.AspNetCore.Mvc;
using PointsApp.Application.Domain;

namespace PointsApp.Api.Controllers;

[ApiController]
[Route("api")]
[Produces("application/json")]
public sealed class MetaController : ControllerBase
{
    [HttpGet("meta/categories")]
    [ProducesResponseType<IReadOnlyList<string>>(StatusCodes.Status200OK)]
    public IReadOnlyList<string> Categories() => Application.Domain.Categories.All;
}
