using CodeMentor.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace CodeMentor.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Submission> Submissions => Set<Submission>();
    public DbSet<SubmissionTopic> SubmissionTopics => Set<SubmissionTopic>();
    public DbSet<RuleResultEntity> RuleResults => Set<RuleResultEntity>();
    public DbSet<FeedbackItem> FeedbackItems => Set<FeedbackItem>();
    public DbSet<TestResultEntity> TestResults => Set<TestResultEntity>();

    // SQL Server returns DateTimeKind.Unspecified; mark as UTC so JSON carries a 'Z'.
    protected override void ConfigureConventions(ModelConfigurationBuilder builder) =>
        builder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Student>(e =>
        {
            e.ToTable("Students");
            e.Property(x => x.Email).IsRequired().HasMaxLength(256);
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.DisplayName).IsRequired().HasMaxLength(100);
            e.Property(x => x.PasswordHash).IsRequired().HasMaxLength(256);
        });

        m.Entity<Submission>(e =>
        {
            e.ToTable("Submissions");
            e.Property(x => x.Title).IsRequired().HasMaxLength(200);
            e.Property(x => x.Language).IsRequired().HasMaxLength(20);
            e.Property(x => x.SourceCode).IsRequired();
            e.Property(x => x.ExecutionStatus).IsRequired().HasMaxLength(30);
            e.HasOne(x => x.Student).WithMany(s => s.Submissions).HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.StudentId, x.SubmittedAtUtc });
        });

        m.Entity<SubmissionTopic>(e =>
        {
            e.ToTable("SubmissionTopics");
            e.Property(x => x.Topic).IsRequired().HasMaxLength(64);
            e.HasOne(x => x.Submission).WithMany(s => s.Topics).HasForeignKey(x => x.SubmissionId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.Topic);
        });

        m.Entity<RuleResultEntity>(e =>
        {
            e.ToTable("RuleResults");
            e.Property(x => x.RuleId).IsRequired().HasMaxLength(64);
            e.Property(x => x.Topic).IsRequired().HasMaxLength(64);
            e.Property(x => x.Kind).IsRequired().HasMaxLength(30);
            e.Property(x => x.Summary).IsRequired().HasMaxLength(500);
            e.HasOne(x => x.Submission).WithMany(s => s.RuleResults).HasForeignKey(x => x.SubmissionId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.Topic);
        });

        m.Entity<FeedbackItem>(e =>
        {
            e.ToTable("FeedbackItems");
            e.Property(x => x.CheckId).IsRequired().HasMaxLength(64);
            e.Property(x => x.Description).IsRequired().HasMaxLength(300);
            e.Property(x => x.Message).IsRequired().HasMaxLength(500);
            e.HasOne(x => x.RuleResult).WithMany(r => r.Feedback).HasForeignKey(x => x.RuleResultId).OnDelete(DeleteBehavior.Cascade);
        });

        m.Entity<TestResultEntity>(e =>
        {
            e.ToTable("TestResults");
            e.Property(x => x.TestName).IsRequired().HasMaxLength(200);
            e.Property(x => x.Status).IsRequired().HasMaxLength(30);
            e.Property(x => x.Message).HasMaxLength(1000);
            e.HasOne(x => x.Submission).WithMany(s => s.TestResults).HasForeignKey(x => x.SubmissionId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}

public sealed class UtcDateTimeConverter : ValueConverter<DateTime, DateTime>
{
    public UtcDateTimeConverter() : base(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc)) { }
}
