# Database Backup Handling

This directory is reserved for **non-sensitive, schema-only backup artifacts and backup documentation**.

## Safety rules

- Never commit Supabase passwords, API keys, service-role keys, connection strings, or other credentials.
- Never commit production database exports or unencrypted exports containing personal data.
- Keep test and production backups completely separate.
- Store full database dumps that may contain personal data in encrypted storage with access restricted to the project owner. Do not put those dumps in this Git repository, even if it is private.
- Record the project name, Supabase project reference, export date, export type (schema-only or data), and restore-test status in a separate backup manifest. Do not record secrets.
- Before a database migration, confirm that a usable backup exists and that the restore method is understood. A saved SQL query is not a database backup.

## Current status (2026-12-19)

- Test project: `jtd-test`
- Production project: separate Supabase project; do not run test migrations against it.
- Supabase Free plan does not provide the managed backup option needed for this workflow.
- A verified database dump has **not** yet been created.
- Migration `202612190001_interview_turn_idempotency.sql` remains pending until a safe backup/export path is established.

## Planned backup layout

Use dated folders for schema-only artifacts that have been reviewed and confirmed safe to commit:

```text
database-backups/
  README.md
  manifest-template.md
  schema-only/
    YYYY-MM-DD/
      schema.sql
```

Full data dumps, if needed, must be encrypted and stored outside this repository. Do not add them here.
