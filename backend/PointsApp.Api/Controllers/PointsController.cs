using Microsoft.AspNetCore.Mvc;
using PointsApp.Application.Geo;
using PointsApp.Application.Points;

namespace PointsApp.Api.Controllers;

[ApiController]
[Route("api/points")]
[Produces("application/json")]
public sealed class PointsController(PointService service) : ControllerBase
{
    /// <summary>Table data: server-side filtering, sorting and paging.</summary>
    [HttpGet]
    [ProducesResponseType<PagedResult<PointDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public Task<PagedResult<PointDto>> List([FromQuery] PointQuery query, CancellationToken ct) =>
        service.ListAsync(query, ct);

    [HttpGet("{id:guid}")]
    [ProducesResponseType<PointDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<PointDto> Get(Guid id, CancellationToken ct) => service.GetAsync(id, ct);

    /// <summary>Creates a point. Returns 409 near-duplicate when another point is within the threshold, unless force=true.</summary>
    [HttpPost]
    [ProducesResponseType<PointDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PointDto>> Create([FromBody] PointRequest request, [FromQuery] bool force, CancellationToken ct)
    {
        var created = await service.CreateAsync(request, force, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType<PointDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public Task<PointDto> Update(Guid id, [FromBody] PointRequest request, [FromQuery] bool force, CancellationToken ct) =>
        service.UpdateAsync(id, request, force, ct);

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return NoContent();
    }

    /// <summary>Map layer source for OpenLayers' bbox strategy. bbox = minLon,minLat,maxLon,maxLat in EPSG:4326.</summary>
    [HttpGet("features")]
    [Produces("application/geo+json")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Features([FromQuery] string? bbox, CancellationToken ct)
    {
        var points = await service.FeaturesAsync(bbox, ct);
        return File(GeoJsonWriter.WriteFeatureCollection(points), "application/geo+json");
    }

    /// <summary>Exports what the table shows (same filters and order, no paging) as GeoJSON or CSV.</summary>
    [HttpGet("export")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Export([FromQuery] PointQuery query, [FromQuery] string? format, CancellationToken ct)
    {
        var file = await service.ExportAsync(query, format, ct);
        return File(file.Content, file.ContentType, file.FileName);
    }

    /// <summary>Exports the given points (e.g. a buffer/rectangle/polygon result) as GeoJSON, in the given order. At most 10 000 ids.</summary>
    [HttpPost("export")]
    [Consumes("application/json")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ExportSelection([FromBody] ExportByIdsRequest request, CancellationToken ct)
    {
        var file = await service.ExportByIdsAsync(request, ct);
        return File(file.Content, file.ContentType, file.FileName);
    }
}
