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
select id,'automotive mechanic','passenger vehicle petrol engine diagnosis',null,'general repair workshop','Structured engine diagnosis and repair verification',
 'A sound engine-diagnosis workflow begins by verifying the reported concern and identifying the exact vehicle/system information. Use applicable manufacturer service information and diagnostic procedures; determine whether the concern is mechanical, electrical/electronic, fuel, ignition, air-induction, cooling, lubrication, exhaust, or an interaction between systems. Depending on the symptom and vehicle specification, evidence may include visual inspection, leak checks, noise/vibration isolation, scan-tool data, compression, relative compression, cylinder leak-down, vacuum/pressure, and electrical measurements. Select tests based on the actual symptom and service information rather than applying every test to every vehicle. After repair, verify that the original concern is resolved and that the repair is effective.',
 'verified_knowledge','standards_body','https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025.pdf#page=5','Automotive Service Excellence (ASE)',date '2025-01-01',
 'pending_review',0.82,array['automotive','petrol_engine','diagnosis','service_information','repair_verification']
from profile p
where not exists (select 1 from public.knowledge_items ki where ki.role_profile_id=p.id and ki.title='Structured engine diagnosis and repair verification')
union all
select id,'automotive mechanic','passenger vehicle petrol engine diagnosis',null,'general repair workshop','OBD-II diagnostic information and fault indication',
 'OBD-II monitors powertrain and emissions-related systems/components and can store diagnostic trouble codes and operating-condition information when a monitored malfunction is detected. A stored code is a diagnostic clue about a detected system condition; it should be interpreted with vehicle-specific service information, relevant freeze-frame or snapshot data, live data and appropriate circuit/system tests. Do not assume that a code alone proves that the named component has failed.',
 'verified_knowledge','official','https://www.epa.gov/sites/default/files/2018-02/documents/table_e_ut_section_x_vehicle_inspection_and_maintenance_program.pdf#page=387','United States Environmental Protection Agency (EPA)',date '2018-02-01',
 'pending_review',0.88,array['automotive','obd_ii','dtc','scan_tool','emissions']
from profile p
where not exists (select 1 from public.knowledge_items ki where ki.role_profile_id=p.id and ki.title='OBD-II diagnostic information and fault indication')
union all
select id,'automotive mechanic','passenger vehicle petrol engine diagnosis',null,'general repair workshop','Distinguishing engine mechanical and control-system faults',
 'A performance concern may originate in mechanical engine condition, electrical/electronic controls, fuel delivery, ignition, air induction, exhaust, cooling or lubrication. A diagnosis should use the symptom, operating conditions, vehicle-specific information and test results to narrow the system before replacing parts. Where available, compare measured results with manufacturer specifications and verify the root cause, especially for repeat or multiple failures.',
 'verified_knowledge','standards_body','https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025.pdf#page=5','Automotive Service Excellence (ASE)',date '2025-01-01',
 'pending_review',0.78,array['automotive','root_cause','engine_performance','diagnostic_reasoning']
from profile p
where not exists (select 1 from public.knowledge_items ki where ki.role_profile_id=p.id and ki.title='Distinguishing engine mechanical and control-system faults');
