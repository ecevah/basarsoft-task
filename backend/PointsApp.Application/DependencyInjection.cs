using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using PointsApp.Application.Points;

namespace PointsApp.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssemblyContaining<PointRequestValidator>(includeInternalTypes: false);
        services.AddScoped<PointService>();
        return services;
    }
}
