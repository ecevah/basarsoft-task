using Microsoft.AspNetCore.Mvc;
using PointsApp.Application.Domain;
using PointsApp.Infrastructure.Persistence;

namespace PointsApp.Api.Controllers;

[ApiController]
[Route("api")]
[Produces("application/json")]
public sealed class MetaController : ControllerBase
{
    [HttpGet("meta/categories")]
    [ProducesResponseType<IReadOnlyList<string>>(StatusCodes.Status200OK)]
    public IReadOnlyList<string> Categories() => Application.Domain.Categories.All;

    /// <summary>Liveness + database reachability.</summary>
    [HttpGet("health")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> Health([FromServices] AppDbContext db, CancellationToken ct) =>
        await db.Database.CanConnectAsync(ct)
            ? Ok(new { status = "ok" })
            : Problem(title: "Veritabanına ulaşılamıyor", statusCode: StatusCodes.Status503ServiceUnavailable);
}
