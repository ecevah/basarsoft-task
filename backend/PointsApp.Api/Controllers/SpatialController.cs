using Microsoft.AspNetCore.Mvc;
using PointsApp.Application.Points;

namespace PointsApp.Api.Controllers;

[ApiController]
[Route("api/spatial")]
[Produces("application/json")]
public sealed class SpatialController(PointService service) : ControllerBase
{
    /// <summary>Points within 500 / 1000 / 5000 geodesic metres of a location, nearest first.</summary>
    [HttpPost("buffer")]
    [ProducesResponseType<ItemsResult<BufferResultItem>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ItemsResult<BufferResultItem>> Buffer([FromBody] BufferRequest request, CancellationToken ct) =>
        new(await service.BufferAsync(request, ct));

    /// <summary>Points inside a GeoJSON Polygon (EPSG:4326), boundary included. A rectangle is sent as a 5-position polygon.</summary>
    [HttpPost("within")]
    [ProducesResponseType<ItemsResult<PointDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ItemsResult<PointDto>> Within([FromBody] WithinRequest request, CancellationToken ct) =>
        new(await service.WithinAsync(request, ct));
}
