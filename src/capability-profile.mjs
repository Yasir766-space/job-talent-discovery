const DIMENSIONS=["theory","reasoning","practical","responsibility"];
export function buildCapabilityProfile(state={}){
 const skills=Array.isArray(state.skills)?state.skills:[];
 return skills.map(skill=>{
  const dimensions={};
  for(const key of DIMENSIONS){const value=skill?.dimensions?.[key]||{};const evidence=Array.isArray(value.evidence)?value.evidence:[];dimensions[key]={level:Number.isInteger(value.level)?value.level:null,evidence_count:evidence.length,coverage:evidence.length?"evidenced":"unassessed",past_work_evidence:evidence.filter(x=>x.source_type==="past_work").length,scenario_evidence:evidence.filter(x=>x.source_type==="scenario").length};}
  return {skill_key:skill.skill_key,skill_name:skill.skill_name,involvement:skill.involvement||"unknown",dimensions,confidence:typeof skill.confidence==="number"?skill.confidence:0,assessment_status:skill.assessment_status||"early_evidence"};
 });
}
