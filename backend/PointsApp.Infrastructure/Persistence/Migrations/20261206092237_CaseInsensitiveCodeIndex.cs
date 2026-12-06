using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PointsApp.Infrastructure.Persistence.Migrations
{
    /// <summary>
    /// Code uniqueness ignores case: the plain unique index on <c>code</c> is replaced by one on <c>lower(code)</c>,
    /// under the same name, so the repository's unique-violation handling (ConstraintName "ix_points_code") still
    /// applies. EF cannot model an expression index, so it is created with SQL. Fails if the table already holds codes
    /// that differ only in case; resolve those first.
    /// </summary>
    public partial class CaseInsensitiveCodeIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_points_code",
                table: "points");

            migrationBuilder.Sql("CREATE UNIQUE INDEX ix_points_code ON points (lower(code));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX ix_points_code;");

            migrationBuilder.CreateIndex(
                name: "ix_points_code",
                table: "points",
                column: "code",
                unique: true);
        }
    }
}
