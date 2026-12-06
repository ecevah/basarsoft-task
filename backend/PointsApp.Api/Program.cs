using System.Diagnostics;
using System.Text.Json.Serialization;
using PointsApp.Api.ErrorHandling;
using PointsApp.Application;
using PointsApp.Application.Common;
using PointsApp.Infrastructure;
using PointsApp.Infrastructure.Persistence;
using Serilog;
using Serilog.Events;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSerilog((services, lc) => lc
    .ReadFrom.Configuration(builder.Configuration)
    .ReadFrom.Services(services)
    .Enrich.FromLogContext()
    .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {SourceContext}: {Message:lj}{NewLine}{Exception}"));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.Configure<PointsOptions>(builder.Configuration.GetSection(PointsOptions.SectionName));
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services
    .AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.Never)
    .ConfigureApiBehaviorOptions(o => o.InvalidModelStateResponseFactory = InvalidRequestBody.Create);

builder.Services.AddProblemDetails(o => o.CustomizeProblemDetails = ctx =>
    ctx.ProblemDetails.Extensions["traceId"] = Activity.Current?.Id ?? ctx.HttpContext.TraceIdentifier);
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    var xml = Path.Combine(AppContext.BaseDirectory, "PointsApp.Api.xml");
    if (File.Exists(xml)) o.IncludeXmlComments(xml);
});

var app = builder.Build();

// Request logging wraps the exception handler, so it sees the final status code (400/409 -> Warning, 5xx -> Error)
// instead of the raw exception.
app.UseSerilogRequestLogging(o => o.GetLevel = (ctx, _, ex) =>
    ex is not null || ctx.Response.StatusCode >= 500 ? LogEventLevel.Error
    : ctx.Response.StatusCode >= 400 ? LogEventLevel.Warning
    : LogEventLevel.Information);

app.UseExceptionHandler();
app.UseStatusCodePages(); // bodiless 404/405 from routing also become ProblemDetails

// Swagger stays on in every environment: it is part of how the assignment is reviewed.
app.UseSwagger();
app.UseSwaggerUI();

app.MapControllers();
app.MapHealthChecks("/api/health"); // 200 "Healthy" / 503 "Unhealthy"

var seedDemoData = app.Configuration.GetValue<bool>($"{PointsOptions.SectionName}:{nameof(PointsOptions.SeedDemoData)}");
await DatabaseInitializer.InitializeAsync(app.Services, seed: seedDemoData);

await app.RunAsync();

public partial class Program;
