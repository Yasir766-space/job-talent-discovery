const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function assessRareExpertise(patterns, cohort={}){
 const prevalenceDenominator=Number(cohort.denominator);
 if(!Number.isInteger(prevalenceDenominator)||prevalenceDenominator<1)throw new Error("A positive cohort denominator is required.");
 const people=new Set((Array.isArray(patterns)?patterns:[]).filter(x=>x&&x.credible_solver===true&&typeof x.person_key==="string").map(x=>x.person_key));
 const reports=(Array.isArray(patterns)?patterns:[]).filter(x=>x&&x.problem_key);
 const uniqueProblems=[...new Set(reports.map(x=>String(x.problem_key)))];
 const problemCount=uniqueProblems.length;
 const reportCount=reports.length;
 const solverCount=people.size;
 const prevalence=clamp(problemCount/prevalenceDenominator,0,1);
 const solverScarcity=1-clamp(solverCount/prevalenceDenominator,0,1);
 const criticality=clamp(Number(cohort.criticality)||0,0,5)/5;
 const evidenceStrength=reports.length?clamp(reports.filter(x=>x.credible_solver===true&&x.evidence_strength==="strong").length/reports.length,0,1):0;
 return {cohort:{role_family:cohort.role_family||null,specialty:cohort.specialty||null,country:cohort.country||null,period:cohort.period||null,denominator:prevalenceDenominator},problem_count:problemCount,report_count:reportCount,distinct_credible_solvers:solverCount,problem_prevalence:prevalence,solver_scarcity:solverScarcity,criticality,evidence_strength:evidenceStrength,rarity_signal:clamp((solverScarcity*0.5+evidenceStrength*0.25+criticality*0.25),0,1),interpretation:"Prevalence, solver scarcity, criticality, and evidence strength are independent signals; rarity alone is not a value judgement."};
}
