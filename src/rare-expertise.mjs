const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function assessRareExpertise(patterns, cohort={}){
 const denominator=Number(cohort.denominator);
 if(!Number.isInteger(denominator)||denominator<1)throw new Error("A positive cohort denominator is required.");
 const rows=(Array.isArray(patterns)?patterns:[]).filter(x=>x&&typeof x.problem_key==="string");
 const dedup=new Map();
 for(const row of rows){
  const person=typeof row.person_key==="string"?row.person_key:"unknown";
  const key=String(row.problem_key)+"|"+person;
  const existing=dedup.get(key);
  if(!existing||(!existing.credible_solver&&row.credible_solver))dedup.set(key,row);
 }
 const unique=[...dedup.values()];
 const grouped=new Map();
 for(const row of unique){
  const key=String(row.problem_key);
  if(!grouped.has(key))grouped.set(key,[]);
  grouped.get(key).push(row);
 }
 const problems=[...grouped.entries()].map(([problem_key,items])=>{
  const reporters=new Set(items.map(x=>x.person_key).filter(x=>typeof x==="string"));
  const solvers=new Set(items.filter(x=>x.credible_solver===true).map(x=>x.person_key).filter(x=>typeof x==="string"));
  const reportCount=reporters.size;
  const solverCount=solvers.size;
  const criticality=clamp(Number(items.reduce((m,x)=>Math.max(m,Number(x.criticality)||0),Number(cohort.criticality)||0)),0,5)/5;
  const evidenceStrength=items.length?clamp(items.filter(x=>x.credible_solver===true&&x.evidence_strength==="strong").length/items.length,0,1):0;
  return {problem_key,distinct_reports:reportCount,distinct_credible_solvers:solverCount,problem_prevalence:clamp(reportCount/denominator,0,1),solver_scarcity:1-clamp(solverCount/denominator,0,1),criticality,evidence_strength:evidenceStrength,rarity_signal:clamp((1-clamp(solverCount/denominator,0,1))*0.5+evidenceStrength*0.25+criticality*0.25,0,1)};
 }).sort((a,b)=>b.rarity_signal-a.rarity_signal);
 const distinctPeople=new Set(unique.map(x=>x.person_key).filter(x=>typeof x==="string"));
 const totalReports=unique.length;
 const totalSolvers=new Set(unique.filter(x=>x.credible_solver===true).map(x=>x.person_key).filter(x=>typeof x==="string")).size;
 return {cohort:{role_family:cohort.role_family||null,specialty:cohort.specialty||null,country:cohort.country||null,period:cohort.period||null,denominator},distinct_people_observed:distinctPeople.size,distinct_problem_reports:totalReports,distinct_credible_solvers:totalSolvers,problems,interpretation:"Each problem is measured separately. Prevalence, solver scarcity, criticality, and evidence strength are independent signals; rarity alone is not a value judgement."};
}
