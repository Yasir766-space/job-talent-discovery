const clean=(v,n=500)=>typeof v==="string"?v.trim().slice(0,n):"";
const VALID_STATUS=new Set(["verified_knowledge","validated_practical_experience","unverified_observation","local_regulation","interview_method"]);
const VALID_REVIEW=new Set(["draft","pending_review","approved","rejected","expired"]);
const VALID_SOURCE=new Set(["official","standards_body","manufacturer","academic","industry","field_experience","candidate_observation"]);
export function normalizeKnowledgeItem(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const title=clean(raw.title,180), summary=clean(raw.summary,1800), role=clean(raw.role_family,100);
 if(!title||!summary||!role)return null;
 const status=VALID_STATUS.has(raw.knowledge_type)?raw.knowledge_type:"unverified_observation";
 const review=VALID_REVIEW.has(raw.review_status)?raw.review_status:"draft";
 return {id:clean(raw.id,100)||null,schema_version:1,title,summary,role_family:role,specialty:clean(raw.specialty,120)||null,country:clean(raw.country,80)||null,work_setting:clean(raw.work_setting,100)||null,knowledge_type:status,review_status:review,source_type:VALID_SOURCE.has(raw.source_type)?raw.source_type:"candidate_observation",source_url:clean(raw.source_url,1000)||null,source_publisher:clean(raw.source_publisher,180)||null,source_date:clean(raw.source_date,40)||null,reviewed_at:clean(raw.reviewed_at,40)||null,expires_at:clean(raw.expires_at,40)||null,confidence:Number.isFinite(raw.confidence)?Math.max(0,Math.min(1,raw.confidence)):0,tags:Array.isArray(raw.tags)?[...new Set(raw.tags.map(x=>clean(x,50).toLowerCase()).filter(Boolean))].slice(0,30):[],parent_ids:Array.isArray(raw.parent_ids)?[...new Set(raw.parent_ids.map(x=>clean(x,100)).filter(Boolean))].slice(0,20):[]};
}
export function isKnowledgeUsable(item, now=Date.now()){
 const x=normalizeKnowledgeItem(item);if(!x||x.review_status!=="approved")return false;
 if(x.expires_at&&Date.parse(x.expires_at)<=now)return false;
 if(x.knowledge_type==="unverified_observation"&&x.confidence<0.8)return false;
 return true;
}
export function composeRoleKnowledge(items, context={}){
 const role=clean(context.role_family,100).toLowerCase(), specialty=clean(context.specialty,120).toLowerCase(), country=clean(context.country,80).toLowerCase(), setting=clean(context.work_setting,100).toLowerCase();
 const normalized=(Array.isArray(items)?items:[]).map(normalizeKnowledgeItem).filter(Boolean);
 const usable=normalized.filter(x=>isKnowledgeUsable(x)).map(x=>{
  const match=(value,target)=>!value||!target?0:value.toLowerCase()===target?3:value.toLowerCase().includes(target)||target.includes(value.toLowerCase())?1:0;
  const score=match(x.role_family,role)*4+match(x.specialty,specialty)*3+match(x.country,country)*2+match(x.work_setting,setting);
  return {...x,relevance_score:score};
 }).filter(x=>x.relevance_score>0).sort((a,b)=>b.relevance_score-a.relevance_score);
 return {schema_version:1,context:{role_family:role,specialty:specialty||null,country:country||null,work_setting:setting||null},items:usable.slice(0,24),knowledge_version:normalized.filter(x=>x.review_status==="approved").map(x=>x.id||x.title).sort().join("|").slice(0,200)};
}
export function validateKnowledgeProposal(item){
 const x=normalizeKnowledgeItem(item);if(!x)return {valid:false,reason:"invalid_shape"};
 if(!x.source_type||!x.knowledge_type)return {valid:false,reason:"missing_provenance"};
 if(x.review_status==="approved"&&!x.reviewed_at)return {valid:false,reason:"approved_item_requires_review_timestamp"};
 if(x.knowledge_type==="verified_knowledge"&&(!x.source_url||!x.source_publisher))return {valid:false,reason:"verified_knowledge_requires_source"};
 return {valid:true,item:x};
}
