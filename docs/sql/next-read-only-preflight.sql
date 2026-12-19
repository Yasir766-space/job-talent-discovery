-- READ-ONLY preflight for the next application/data migration design.
-- Run in Supabase SQL Editor only when requested. This script makes no changes.
-- It reports counts and integrity exceptions; it does not expose profile values.

-- 1) Assessment/session ownership mismatches (must be zero before composite FK).
select
  count(*) as mismatched_assessment_session_owners
from public.candidate_skill_assessments a
join public.interview_sessions s on s.id = a.session_id
where a.user_id is distinct from s.user_id;

-- 2) Assessment rows whose referenced session is unexpectedly absent.
-- The declared FK should make this zero; retained as a defensive check.
select count(*) as assessments_without_session
from public.candidate_skill_assessments a
left join public.interview_sessions s on s.id = a.session_id
where s.id is null;

-- 3) Assessment payload shape and status summary (counts only).
select
  assessment_status,
  count(*) as row_count,
  count(*) filter (where jsonb_typeof(evidence) <> 'array') as non_array_evidence_rows,
  count(*) filter (where jsonb_array_length(
    case when jsonb_typeof(evidence) = 'array' then evidence else '[]'::jsonb end
  ) = 0) as empty_evidence_rows
from public.candidate_skill_assessments
group by assessment_status
order by assessment_status;

-- 4) Candidate profile and skill table population (do not select personal fields).
select 'candidate_profiles' as table_name, count(*) as row_count
from public.candidate_profiles
union all
select 'candidate_skills', count(*)
from public.candidate_skills;

-- 5) Auth metadata migration inventory without returning any metadata values.
-- This counts accounts with a jtd_profile object; it does not reveal its contents.
select
  count(*) as auth_users_total,
  count(*) filter (
    where coalesce(raw_user_meta_data, '{}'::jsonb) ? 'jtd_profile'
  ) as users_with_jtd_profile_metadata
from auth.users;

-- 6) Existing interview and employer records by status.
select 'interview_sessions' as table_name, status, count(*) as row_count
from public.interview_sessions
group by status
union all
select 'employer_needs', status, count(*)
from public.employer_needs
group by status
order by table_name, status;

-- 7) Candidate assessment rows by session owner relation.
-- A zero mismatch count in query 1 is a prerequisite, not a substitute for
-- application-side ownership validation on every write.
select
  count(*) as total_assessment_rows,
  count(distinct a.session_id) as sessions_with_assessments,
  count(distinct a.user_id) as candidate_users_with_assessments
from public.candidate_skill_assessments a;
