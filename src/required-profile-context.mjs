const QUESTIONS = {
  fa: {
    work_country: "در کدام کشور این سابقهٔ کاری را به دست آورده‌اید؟",
    experience_years: "چند سال سابقهٔ کاری مرتبط با این شغل دارید؟"
  },
  tr: {
    work_country: "Bu iş deneyimini hangi ülkede kazandınız?",
    experience_years: "Bu işle ilgili kaç yıllık deneyiminiz var?"
  },
  ar: {
    work_country: "في أي بلد اكتسبت هذه الخبرة العملية؟",
    experience_years: "كم سنة من الخبرة العملية ذات الصلة بهذا العمل لديك؟"
  },
  en: {
    work_country: "In which country did you gain this work experience?",
    experience_years: "How many years of relevant work experience do you have in this role?"
  }
};

export function getMissingRequiredProfileField({
  workCountry,
  experienceYears,
  countryDeclined = false,
  experienceDeclined = false
} = {}) {
  if (!String(workCountry || "").trim() && !countryDeclined) return "work_country";
  if (!String(experienceYears || "").trim() && !experienceDeclined) return "experience_years";
  return null;
}

export function getRequiredProfileQuestion(field, language = "en") {
  const key = ["fa", "tr", "ar", "en"].includes(language) ? language : "en";
  return QUESTIONS[key][field] || QUESTIONS.en.experience_years;
}
