const LOCALES=new Set(["fa-IR","az-IR","tr-TR","en-US","en-GB","de-DE","hi-IN","pt-BR"]);
const STYLES=new Set(["friendly","formal","casual","direct","humorous"]);
export function resolveCommunicationStyle({locale,preferredStyle,observedPreference}={}){
 const normalized=LOCALES.has(locale)?locale:"en-US";
 const style=STYLES.has(preferredStyle)?preferredStyle:STYLES.has(observedPreference)?observedPreference:"friendly";
 const guidance={
  friendly:"Use warm, natural, respectful professional language. Avoid forced familiarity.",
  formal:"Use composed professional language while remaining approachable.",
  casual:"Use everyday conversational language without excessive slang.",
  direct:"Be clear and concise, without unnecessary praise or filler.",
  humorous:"Use gentle humour only when the candidate welcomes it; never mock uncertainty or mistakes."
 }[style];
 return {locale:normalized,style,guidance,source:preferredStyle?"candidate_preference":observedPreference?"tentative_observation":"safe_default",assessment_impact:"none"};
}
