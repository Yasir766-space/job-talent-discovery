-- Source-backed initial mechanic knowledge candidates for the TEST project.
-- These records intentionally remain pending_review and are not available to runtime retrieval
-- until a qualified reviewer approves them.

with existing_profile as (
  select id
  from public.role_profiles
  where role_family='automotive mechanic'
    and specialty='passenger vehicle petrol engine diagnosis'
    and country is null
    and work_setting='general repair workshop'
    and version=1
  order by created_at
  limit 1
),
inserted_profile as (
  insert into public.role_profiles(role_family,specialty,country,work_setting,version,lifecycle_status)
  select 'automotive mechanic','passenger vehicle petrol engine diagnosis',null,'general repair workshop',1,'pending_review'
  where not exists (select 1 from existing_profile)
  returning id
),
profile as (
  select id from existing_profile
  union all
  select id from inserted_profile
)
insert into public.knowledge_items(
  role_profile_id,role_family,specialty,country,work_setting,title,summary,knowledge_type,source_type,source_url,source_publisher,source_date,
  review_status,confidence,tags
)
select id,'automotive mechanic','passenger vehicle petrol engine diagnosis',null,'general repair workshop','ASE engine-repair diagnosis and test selection',
 'The ASE 2025 Automobile Study Guide A1 task list covers verifying the customer concern or road-testing the vehicle; consulting technical service information and specifications; distinguishing engine mechanical faults from other vehicle subsystems; inspecting leaks, noises and vibrations; interpreting vacuum or pressure, power-balance, compression and leak-down tests; and diagnosing mechanical, electrical, electronic, fuel and ignition problems with suitable instruments such as an oscilloscope, DMM or scan tool. This is a task framework, not a mandatory sequence for every vehicle; select tests according to the concern and applicable service information.',
 'verified_knowledge','standards_body','https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025_V2.pdf#page=5','Automotive Service Excellence (ASE)',date '2025-01-01',
 'pending_review',0.82,array['automotive','petrol_engine','diagnosis','service_information','test_selection']
from profile p
where not exists (select 1 from public.knowledge_items ki where ki.role_profile_id=p.id and ki.title='Structured engine diagnosis and repair verification')
union all
select id,'automotive mechanic','passenger vehicle petrol engine diagnosis',null,'general repair workshop','OBD-II diagnostic information and fault indication',
 'OBD-II monitors powertrain and emissions-control components and systems for malfunctions. When a fault is detected, the vehicle stores a diagnostic trouble code (DTC); a scan tool can retrieve DTCs and other available diagnostic information. For confirmed codes, a snapshot of engine operating conditions at the time the code was set (freeze-frame data) may also be stored and can provide clues for diagnosis. DTCs and freeze-frame data support diagnosis but must be interpreted in the context of the vehicle and the relevant system; a code should not be treated as automatic proof that a named component must be replaced.',
 'verified_knowledge','official','https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100KPTW.TXT','United States Environmental Protection Agency (EPA)',date '2014-03-01',
 'pending_review',0.88,array['automotive','obd_ii','dtc','scan_tool','emissions']
from profile p
where not exists (select 1 from public.knowledge_items ki where ki.role_profile_id=p.id and ki.title='OBD-II diagnostic information and fault indication')
union all
select id,'automotive mechanic','passenger vehicle petrol engine diagnosis',null,'general repair workshop','Root-cause diagnosis across engine systems',
 'ASE task lists for Engine Repair (A1) and Engine Performance (A8) cover diagnosis across mechanical engine condition, electrical and electronic controls, fuel delivery, ignition, air induction, exhaust and emissions systems. They include interpreting diagnostic trouble codes and scan-tool data, using appropriate tests, consulting vehicle-specific service information, identifying root causes and determining the needed action. The candidate should narrow the system using symptoms and test evidence rather than assume a component failure from a symptom or code alone.',
 'verified_knowledge','standards_body','https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025_V2.pdf#page=43','Automotive Service Excellence (ASE)',date '2025-01-01',
 'pending_review',0.78,array['automotive','root_cause','engine_performance','diagnostic_reasoning','dtc']
from profile p
where not exists (select 1 from public.knowledge_items ki where ki.role_profile_id=p.id and ki.title='Distinguishing engine mechanical and control-system faults');
