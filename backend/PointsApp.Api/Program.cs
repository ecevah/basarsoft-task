using PointsApp.Infrastructure;
using PointsApp.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddControllers();

var app = builder.Build();

app.MapControllers();

await DatabaseInitializer.InitializeAsync(app.Services, seed: app.Environment.IsDevelopment());

await app.RunAsync();

public partial class Program;
