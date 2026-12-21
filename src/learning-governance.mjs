const clean=(v,n=500)=>typeof v==="string"?v.trim().slice(0,n):"";
const EMAIL=/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE=/(?:\+?\d[\d\s().-]{7,}\d)/g;
const URL=/https?:\/\/\S+/gi;
const SENSITIVE_LABELS=/(?:name|phone|email|address|employer|company|passport|national id|نام|شماره|تلفن|ایمیل|آدرس|شرکت|کارفرما)\s*[:：=]\s*[^,;\n]+/gi;
export function deidentifyLearningText(value){
 let text=clean(value,4000);
 text=text.replace(EMAIL,"[redacted-email]").replace(PHONE,"[redacted-phone]").replace(URL,"[redacted-url]").replace(SENSITIVE_LABELS,"[redacted-personal-field]");
 return text;
}
export function createLearningObservation(input={}, options={}){
 const consent=options.sharedLearningConsent===true;
 if(!consent)return {accepted:false,reason:"shared_learning_consent_missing"};
 const quote=deidentifyLearningText(input.evidence_quote);
 const observation=deidentifyLearningText(input.observation);
 const role=clean(input.role_family,100), specialty=clean(input.specialty,120), country=clean(input.country,80);
 if(!quote||!observation||!role)return {accepted:false,reason:"insufficient_observation"};
 const fingerprint=[role.toLowerCase(),specialty.toLowerCase(),country.toLowerCase(),observation.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()].join("|");
 return {accepted:true,observation:{schema_version:1,fingerprint,role_family:role,specialty:specialty||null,country:country||null,observation,evidence_excerpt:quote,learning_stream:["occupational_knowledge","interview_method","answer_elicitation","system_error"].includes(input.learning_stream)?input.learning_stream:"occupational_knowledge",validation_status:"pending_validation",review_status:"pending_review",source_session_ref:clean(input.source_session_ref,120)||null,created_at:clean(input.created_at,40)||new Date().toISOString(),published:false}};
}
export function deduplicateLearningObservations(items){
 const map=new Map();
 for(const item of Array.isArray(items)?items:[]){if(!item||typeof item.fingerprint!=="string")continue;const old=map.get(item.fingerprint);if(!old)map.set(item.fingerprint,{...item,corroboration_count:1});else old.corroboration_count+=1;}
 return [...map.values()];
}
export function approveLearningObservation(item, review={}){
 if(!item||item.review_status!=="pending_review")throw new Error("Only pending learning observations can be reviewed.");
 if(review.approved!==true)return {...item,review_status:"rejected",published:false,review_reason:clean(review.reason,300)};
 const reviewer=clean(review.reviewer,100), reviewedAt=clean(review.reviewed_at,40);
 const classification=["verified_knowledge","validated_practical_experience","unverified_observation"].includes(review.validation_status)?review.validation_status:null;
 if(!reviewer||!reviewedAt||!classification){
  return {...item,review_status:"pending_review",validation_status:"pending_validation",published:false,review_reason:"A reviewer, timestamp, and explicit evidence classification are required."};
 }
 return {...item,review_status:"approved",validation_status:classification,reviewer,reviewed_at:reviewedAt,published:classification!=="unverified_observation"};
}
