using System;
using Microsoft.EntityFrameworkCore.Migrations;
using NetTopologySuite.Geometries;

#nullable disable

namespace PointsApp.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:postgis", ",,");

            migrationBuilder.CreateTable(
                name: "points",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    code = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    category = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    location = table.Column<Point>(type: "geometry(Point,4326)", nullable: false),
                    x3857 = table.Column<double>(type: "double precision", nullable: false, computedColumnSql: "ST_X(ST_Transform(location, 3857))", stored: true),
                    y3857 = table.Column<double>(type: "double precision", nullable: false, computedColumnSql: "ST_Y(ST_Transform(location, 3857))", stored: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_points", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_points_category",
                table: "points",
                column: "category");

            migrationBuilder.CreateIndex(
                name: "ix_points_code",
                table: "points",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_points_location",
                table: "points",
                column: "location")
                .Annotation("Npgsql:IndexMethod", "gist");

            // Metre-based queries (buffer, near-duplicate) run on location::geography. A GIST index on the geometry
            // column cannot serve that cast expression, so it gets its own expression index. EF cannot model
            // expression indexes, hence raw SQL. Queries must spell the expression exactly as `location::geography`.
            migrationBuilder.Sql("CREATE INDEX ix_points_location_geog ON points USING gist ((location::geography));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_points_location_geog;");

            migrationBuilder.DropTable(
                name: "points");
        }
    }
}
