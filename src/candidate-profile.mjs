function valueOf(item) {
  return item && typeof item.value === "string" ? item.value.trim() : "";
}

export function buildCandidateProfile(state) {
  const context = state?.candidate_context && typeof state.candidate_context === "object"
    ? state.candidate_context
    : {};
  const skills = Array.isArray(state?.skills) ? state.skills : [];
  const responsibilities = Array.isArray(context.responsibilities)
    ? context.responsibilities.map(item => valueOf(item)).filter(Boolean)
    : [];
  const skillAreas = skills.map(item => ({
    name: typeof item?.skill_name === "string" ? item.skill_name.trim() : "",
    involvement: item?.involvement || "unknown",
    assessment_status: item?.assessment_status || "early_evidence"
  })).filter(item => item.name);

  const currentWork = valueOf(context.current_work);
  const targetRole = valueOf(context.target_role);
  const profile = {
    primary_role: currentWork || targetRole,
    research_role: targetRole || currentWork,
    current_work: currentWork || null,
    target_role: targetRole || null,
    specialty: valueOf(context.specialty) || null,
    years_experience: valueOf(context.years_experience) || null,
    seniority: valueOf(context.seniority) || null,
    industry: valueOf(context.industry) || null,
    work_country: valueOf(context.work_country) || null,
    target_country: valueOf(context.target_country) || null,
    work_setting: valueOf(context.work_setting) || null,
    responsibilities,
    decision_authority: valueOf(context.decision_authority) || null,
    team_scope: valueOf(context.team_scope) || null,
    work_scale: valueOf(context.work_scale) || null,
    achievements: valueOf(context.achievements) || null,
    skill_areas: skillAreas
  };
  const missing = [];
  if (!profile.primary_role) missing.push("professional_role");
  if (!profile.specialty && !profile.skill_areas.length) missing.push("specialty_or_skill_areas");
  if (!profile.years_experience && !profile.seniority) missing.push("experience_level");
  if (!profile.work_country && !profile.target_country) missing.push("work_country_or_target_country");
  if (!profile.responsibilities.length) missing.push("responsibilities");
  return {
    ...profile,
    readiness: !profile.primary_role ? "not_identified" :
      missing.length <= 2 ? "usable" : "incomplete",
    missing_information: missing
  };
}
