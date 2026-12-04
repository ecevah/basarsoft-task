# Build: restore first from the project files only, so the restore layer is cached until a .csproj changes.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY PointsApp.Api/PointsApp.Api.csproj PointsApp.Api/
COPY PointsApp.Application/PointsApp.Application.csproj PointsApp.Application/
COPY PointsApp.Infrastructure/PointsApp.Infrastructure.csproj PointsApp.Infrastructure/
RUN dotnet restore PointsApp.Api/PointsApp.Api.csproj
COPY PointsApp.Api/ PointsApp.Api/
COPY PointsApp.Application/ PointsApp.Application/
COPY PointsApp.Infrastructure/ PointsApp.Infrastructure/
RUN dotnet publish PointsApp.Api/PointsApp.Api.csproj -c Release -o /app --no-restore

# Runtime: ASP.NET only (no SDK), runs as the image's non-root "app" user and listens on 8080.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
USER app
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "PointsApp.Api.dll"]
