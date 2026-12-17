# Job Talent Discovery — AI Interview Prototype

## Current capabilities
- Candidate interview is conversational and adapts follow-up questions.
- Interview sessions are saved to Supabase and can be resumed on the same account.
- After each interview turn, the server attempts to organise discussed skills into four separate evidence dimensions:
  1. Theoretical knowledge
  2. Diagnosis and reasoning
  3. Practical execution
  4. Results and responsibility
- Evidence is provisional, based on candidate statements, and is not externally verified.
- Candidate-facing UI displays saved skill evidence when the database migration has been applied.
- Employer briefs are still local drafts only. Employer accounts, secure hiring-brief storage, candidate consent workflow, and matching are not active yet.

## Netlify environment variables
Configure these in Netlify Site configuration → Environment variables:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `GROQ_API_KEY`

Never put secret keys in browser code, public commits, or chat messages. The Supabase anon key is intended for browser use but must be protected by Row Level Security policies.

## One-time Supabase database setup
1. Open Supabase → SQL Editor.
2. Open the repository file:
   `supabase/migrations/202612170001_candidate_skill_assessments.sql`
3. Copy its full contents into SQL Editor and run it once.
4. The migration creates `public.candidate_skill_assessments`, enables Row Level Security, and restricts each signed-in candidate to their own evidence rows.

The interview chat continues to work if the assessment table has not yet been created, but structured evidence will not be saved or displayed until the migration succeeds.

## Deploy and test
- The repository is connected to Netlify; a push to `main` should trigger a deploy.
- Test with a non-sensitive sample interview first.
- Confirm that the chat continues to respond and that skill evidence appears below the conversation after several relevant answers.
- The Android app is a Capacitor wrapper around the hosted Netlify site. Website updates appear after the app reloads; native changes require a new APK build.

## Privacy and limitations
- Interview text is sent to the configured AI provider and stored in the candidate's Supabase interview session.
- Structured evidence is stored in a separate RLS-protected table.
- Assessment levels are provisional indicators, not a hiring decision, credential verification, or proof of ability.
- Do not enter passwords, identity numbers, financial details, or other highly sensitive information.
- Candidate-controlled sharing/consent, employer-side AI analysis, secure employer records, and candidate matching must be built before real recruitment use.
