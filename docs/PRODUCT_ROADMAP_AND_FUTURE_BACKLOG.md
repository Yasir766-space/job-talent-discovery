# Product Roadmap and Future Capability Backlog

**Product:** Job Talent Discovery  
**Status:** Living planning document — future ideas are recorded, not automatically approved for implementation.  
**Current working branch:** `test/integrated-ai-ui-google-settings`

## 1. Product direction and current priority

Job Talent Discovery is a global talent-discovery and specialist-matching product. Its primary job is to help an employer understand the real specialist capability it needs, discover and assess relevant talent, and receive a small, well-explained set of suitable candidates.

It is **not** the final hiring decision-maker. It does not promise that a recommended person must be hired. The employer retains responsibility for subsequent conversations, checks, and the final hiring decision.

**Current strategic priority:** complete, validate, and demonstrate the core AI talent-discovery capability in the global market before expanding the product with optional capabilities.

The product should prove that it can:
1. Understand an employer's actual role requirements, operating context, and real problems.
2. Research the occupation and specialisation using credible, jurisdiction-appropriate sources.
3. Conduct a relevant, adaptive, evidence-led conversation with candidates.
4. Distinguish demonstrated ability from claims, assumptions, and unknowns.
5. Match candidates to the employer's actual needs and explain why each person is suggested.
6. Reduce the employer's time and difficulty in finding relevant specialists while leaving the final hiring decision to the employer.

The near-term market objective is to earn genuine use and trust from a small number of employers across global markets. A first group of roughly 100 real, active customers would be a meaningful early signal; registrations alone are not success.

## 2. Product-development principles

Do not add a feature merely because it sounds impressive or increases the feature count. Avoid a product that advertises many capabilities that are shallow, unreliable, or rarely useful.

Implement improvements **one at a time**, as quickly as sound engineering and validation allow, without rushing them into the product.

Before any backlog item is implemented, document:
- The real user problem it solves.
- How it strengthens the core talent-discovery mission.
- The user and workflow in which it will be used.
- Required data, research, architecture, integrations, and privacy safeguards.
- Dependencies and possible conflicts with existing behaviour.
- A test plan, including realistic cases and failure cases.
- Measurable evidence that it adds value.
- Whether it belongs in the core product now or should remain deferred.

A capability is not considered part of the product merely because it is described, designed, or coded. Track separately whether it is proposed, specified, implemented, tested, released, and validated with real users.

## 3. Future capability backlog

All items below are preserved for future consideration. They are **not** commitments to build immediately. Their order is a suggested sequence after the core product is sufficiently validated; reprioritise only after reviewing evidence, dependencies, and user needs.

### B1. Evidence status for every skill
**Suggested priority:** High — candidate for the first carefully scoped enhancement after core validation.  
**Status:** Backlog / not yet approved for implementation.

Represent each relevant skill with an explicit evidence status, such as:
- Demonstrated / supported by direct evidence.
- Inferred from related evidence but not directly verified.
- Unverified / insufficient information.
- Contradicted by material evidence.

Keep the evidence and reasoning attached to the status. Do not let an inferred skill appear as proven. Do not treat a lack of evidence as proof of inability. Make uncertainty visible to the employer without overstating the reliability of the assessment.

**Value:** More transparent, defensible candidate profiles and more trustworthy recommendations.

### B2. Discover transferable skills across occupations and industries
**Suggested priority:** Medium-high.  
**Status:** Backlog / not yet approved for implementation.

Identify capabilities developed in one occupation, sector, or work context that may transfer to another. Distinguish:
- The underlying transferable capability.
- The new occupation's context in which it may be useful.
- The parts that are genuinely equivalent.
- The gaps that require new experience, training, or verification.

Do not assume that similar words or tools mean equivalent competence. Validate transfer using occupational knowledge and evidence.

**Value:** Discover talent that conventional job-title and CV matching may overlook; widen access to suitable opportunities.

### B3. Complementary candidate recommendations, not only a single overall ranking
**Suggested priority:** Medium-high.  
**Status:** Backlog / not yet approved for implementation.

When an employer has several distinct problems or requirements, identify candidates who may complement one another's strengths. Explain which needs each candidate addresses, where strengths overlap, and which gaps remain. Do not force all candidates into a single opaque score or imply that different specialist profiles are interchangeable.

**Value:** More useful shortlists for complex roles and employers with multiple operational challenges.

### B4. Discover the employer's underlying or hidden specialist needs
**Suggested priority:** High — important to the core value proposition; refine within the employer-needs workflow when evidence supports it.  
**Status:** Backlog / not yet approved as a separate capability.

Go beyond the employer's initial job title or broad request. Through a focused conversation, identify operational symptoms, recurring problems, constraints, and the underlying specialist capabilities needed to address them. Distinguish what the employer explicitly requested from what the system has hypothesised. Ask clarifying questions and validate hypotheses with the employer before treating them as requirements.

**Value:** Help employers understand what expertise they actually need, rather than merely matching the wording of an incomplete job description.

### B5. Learn cautiously from employer feedback and outcomes
**Suggested priority:** Medium.  
**Status:** Backlog / not yet approved for implementation.

Capture structured feedback after employer conversations with recommended candidates and, where voluntarily provided, later outcomes. Investigate why a recommended candidate was or was not suitable. Use feedback to identify missing requirements, weak evidence, or ranking problems.

Do not treat every employer choice, rejection, or hiring outcome as objective ground truth. Account for changing requirements, bias, incomplete feedback, and factors unrelated to competence. Any learning loop must be auditable, privacy-conscious, and tested before it changes matching behaviour.

**Value:** Improve relevance over time using real-world feedback without blindly reproducing individual employer preferences.

### B6. Separate essential skills from learnable and preferred skills
**Suggested priority:** Medium-high.  
**Status:** Backlog / not yet approved for implementation.

Help employers distinguish:
- Essential / non-negotiable requirements.
- Important capabilities that can reasonably be learned after hiring.
- Preferred or advantageous capabilities.
- Requirements that are context-specific or need clarification.

Where evidence permits, distinguish present job readiness from development potential. Never assume that a skill is quickly learnable without considering risk, time, supervision, regulation, safety, and the employer's actual operating conditions.

**Value:** Avoid excluding strong candidates for non-essential gaps while protecting genuinely critical requirements.

### B7. Global talent-market and specialist-shortage intelligence
**Suggested priority:** Later strategic expansion, after the core matching product has demonstrated value.  
**Status:** Future direction / research backlog.

Explore whether the product can identify:
- Countries, sectors, and occupations with significant specialist shortages or hiring difficulty.
- Countries and regions where relevant talent pools are available.
- Differences between demand and supply by skill, not just by job title.
- Emerging or newly requested skills not yet well represented in standard occupational taxonomies.
- Potential cross-border matches, while respecting work authorisation, licensing, language, location, and other constraints.

Use reliable, dated, country-specific sources and make data limitations visible. Do not infer that a person can legally or practically work in a country merely because their skills match.

**Value:** Support the global two-sided strategy: understand where specialist talent is needed and where relevant talent may be found.

### B8. Conversational discovery and matching for products, equipment, and services
**Suggested priority:** Long-term strategic opportunity; do not add to the active Job Talent Discovery build until the talent-discovery core has been validated and this opportunity has been separately scoped.  
**Status:** Strategic concept / discovery backlog; not approved for implementation.

Explore a broader needs-first platform that connects buyers or service-seekers with manufacturers, suppliers, and service providers. Unlike a conventional catalogue marketplace that expects a buyer to know the exact product name or model, the system would let a person or organisation describe what they need to accomplish, the problem they are trying to solve, the operating conditions, and relevant constraints. An AI conversation would clarify the need and help the buyer understand what kind of product, equipment, or service may fit.

On the supply side, manufacturers and providers could contribute structured, detailed information about their products and capabilities: specifications, functions, use cases, operating conditions, compatibility, limitations, certifications where applicable, service coverage, availability, and other evidence-backed details. The system would use this information to identify and explain suitable options, compare trade-offs, and surface relevant suppliers. It must not simply rank whoever has paid more or has the most polished listing.

**Potential scope:**
- Physical products and specialised equipment, including business-to-business procurement and specialised items used by organisations such as pharmacies.
- Professional, technical, and other services, with clear separation from the existing employment/talent-discovery workflow.
- Buyers who know the outcome or problem they need addressed but do not know the exact product, specification, supplier, or service category.

**Core interaction concept:**
1. A supplier or manufacturer provides reliable product/service and capability data in a structured format, supported by detailed descriptions and documents where appropriate.
2. A buyer describes the task, problem, intended use, context, and constraints in natural language or voice.
3. AI clarifies missing essentials, identifies the likely requirement, and explains what criteria matter.
4. AI searches the supplier/product capability data and recommends suitable options with reasons, limitations, and evidence—not merely keyword similarity.
5. The buyer can compare options and contact the supplier or proceed to a transaction through an appropriately designed, secure process.

**Why it may be valuable:** It shifts discovery from “find this named item” to “help me determine what can solve my need.” It may make specialist products and services easier to discover, particularly when buyers lack technical vocabulary or procurement expertise.

**Critical design questions and risks to investigate before approval:**
- Data quality, standardisation, freshness, provenance, and verification of supplier claims; manufacturer-submitted data must not automatically be treated as independently verified fact.
- How to represent compatibility, performance ranges, operating conditions, contraindications/limitations, certifications, maintenance, and lifecycle costs where relevant.
- How to distinguish a true fit from a superficially similar product, and how to communicate uncertainty or missing specifications.
- Supplier identity, legitimacy, fraud prevention, reviews, conflicts of interest, sponsored placement, and ranking transparency.
- Whether the product handles discovery and introductions only, or also quotes, payments, fulfilment, returns, warranties, disputes, and regulated procurement. These are substantially different operational and legal commitments.
- Special safeguards for regulated or safety-critical categories (for example, pharmacy-related procurement); no recommendation should bypass applicable professional, legal, or regulatory requirements.
- Whether one shared AI needs-discovery/matching foundation can support this future vertical while keeping separate product, supplier, service, employment, and compliance data models and workflows.

**Strategic boundary:** This is not a small feature to bolt onto the current hiring product. Treat it as a possible adjacent product/vertical that may reuse proven conversational discovery and evidence-based matching foundations, but requires separate market validation, architecture, commercial model, and risk review. Do not dilute the current priority: prove Job Talent Discovery's core talent-discovery value first.

**Validation before implementation:** Interview prospective buyers and suppliers in one narrowly selected category; test whether buyers can describe needs more easily than with catalogue filters; measure whether recommendations are genuinely suitable and explainable; verify supplier data quality; and establish whether both sides will use and pay for the service. Choose a category only after evidence, not by trying to launch every product and service category at once.

## 4. Suggested sequencing

1. **Now:** Focus on the core AI talent-discovery workflow and its reliability. Test the full employer-to-candidate-recommendation journey across different occupations, seniority levels, and countries.
2. **After core evidence is satisfactory:** Scope and validate B1 (skill evidence status) as the first standalone enhancement, unless real-user evidence shows another item is more urgent.
3. **Next, based on evidence and dependencies:** B4 (underlying employer needs), B6 (essential versus learnable requirements), B2 (transferable skills), and B3 (complementary recommendations). These may need to be sequenced differently after architecture review.
4. **After real employer usage:** Consider B5 (careful feedback loop), with privacy and bias controls.
5. **Later:** Research and validate B7 (global talent-market intelligence) as a strategic expansion, not a distraction from proving the core product.

This sequence is a planning guide, not an inflexible commitment. Do not start multiple enhancements at once if that would weaken implementation or testing.

## 5. Validation and market-success measures

Evaluate the core product and future capabilities using real workflow evidence, not feature count or registrations alone. Candidate measures include:
- Employers who complete a real specialist-search workflow.
- Time and effort required to move from a vague hiring need to a useful shortlist.
- Employer judgement of whether suggested candidates are relevant to the stated and validated needs.
- How often recommendations lead to meaningful follow-up conversations.
- Which evidence gaps or mismatches employers discover during their own follow-up.
- Repeat use and willingness to pay.
- Active customers across more than one country and occupational domain.

Do not optimise solely for hire conversion: the product's core responsibility is high-quality discovery and recommendation, not controlling the employer's final decision.

## 6. Homepage positioning and primary message

**Status:** Confirmed product/message requirement; visual implementation pending.

The homepage entry screen must make the product's central promise immediately clear and prominent, rather than hiding it in secondary copy:

> **Find the right talent, not just the right résumé.**

The message should appear as the primary headline in the initial visible homepage area (above the fold on common screen sizes), with clear supporting copy explaining the actual workflow: employers describe the role and real specialist problems; the AI helps identify the required capabilities, assesses relevant candidates, and recommends suitable people. The employer remains responsible for follow-up and the final hiring decision.

Do not let the headline imply automatic hiring, guaranteed results, or that the system replaces the employer's judgement. Preserve the exact English tagline as the primary brand line; translations may accompany it where appropriate, but should not dilute its meaning.

**Acceptance criteria:**
- A first-time visitor can understand the core value proposition without scrolling.
- The headline is visually prominent and readable on mobile and desktop.
- Supporting copy clarifies talent discovery and recommendations, not automated hiring decisions.
- The homepage does not present optional future backlog items as capabilities already available.

## 7. Employer interview opening explanation

**Status:** Draft copy prepared; placement and final wording require product review before implementation.

Before the employer begins the interview, show a short, reassuring explanation of why the product asks for a few minutes of their time. The purpose is to make clear that this is not a generic registration questionnaire or a request to repeat a job advertisement. The conversation helps the system understand the employer's real requirements, workplace context, and operational challenges so it can identify and recommend more relevant candidates.

**Draft (Persian master copy):**

### چرا چند دقیقه برای این گفت‌وگو وقت بگذارید؟

ما نمی‌خواهیم صرفاً بر اساس عنوان شغلی یا چند کلمه در آگهی استخدام، تعدادی رزومه به شما نشان بدهیم.

می‌خواهیم ابتدا نیاز واقعی شما را بشناسیم؛ اینکه دقیقاً به چه تخصصی احتیاج دارید، در محیط کارتان با چه چالش‌هایی روبه‌رو هستید و فرد موردنظر باید چه توانایی‌هایی داشته باشد.

با پاسخ‌های شما، هوش مصنوعی می‌تواند نیازتان را دقیق‌تر تحلیل کند و به‌جای فهرستی طولانی از رزومه‌های ظاهراً مشابه، مناسب‌ترین گزینه‌ها را بر اساس توانایی‌ها و شواهد مرتبط شناسایی و پیشنهاد کند.

**چند دقیقه گفت‌وگو در ابتدا می‌تواند ساعت‌ها جست‌وجو و بررسی نامرتبط را در ادامه کاهش دهد.**

هدف ما این است که وقت شما را برای پیدا کردن فرد مناسب حفظ کنیم، نه اینکه با رزومه‌های بیشتر از شما وقت بگیریم.

**Presentation approach — proposal for evaluation, not a final implementation decision:**

The introduction does not have to be text-only. Consider presenting it as a short, calm spoken explanation by the AI before the employer interview begins. A small introductory video is another possible format. The spoken AI approach may be easier to localise naturally across languages and to keep consistent with the actual interview experience; a video may provide a more polished first impression but can require separate versions and maintenance for different languages.

A practical design to evaluate is:
- The AI briefly welcomes the employer and explains, in a natural and unhurried voice, why it will ask a few questions and how the answers help it identify more relevant candidates.
- The introduction is short and plays before the interview, then the AI begins the first focused question.
- Keep a visible text transcript or written version for accessibility, silent environments, and users who prefer reading.
- Give the employer control to replay, mute, or skip the introduction; do not make the explanation a barrier to starting.
- Use the employer's selected language and a clear, professional, reassuring tone.
- Avoid making the AI sound as if it already knows the employer's needs or can guarantee the best candidate.

**UX and content requirements:**
- Display or play this explanation immediately before the employer interview starts, not buried in a help page.
- Keep it concise; do not make the explanation itself feel like another lengthy form or onboarding task.
- Localise it naturally for the user's selected language.
- Do not promise a guaranteed hire, a perfect candidate, or a fixed time saving. The product recommends relevant options; the employer retains the final decision.
- Validate whether employers understand the reason for the conversation and are more willing to proceed after the explanation.
- Compare text, AI-spoken introduction, and short video with real employers before committing to the more costly format.

### Employer interview method: brief, engaging, and confirmation-led

**Status:** Product direction confirmed for design; implementation and real-employer validation pending.

The employer interview must be designed and trained as a concise needs-discovery conversation, not a long questionnaire. Its purpose is to earn the employer's attention, understand the most important hiring need with as few short questions as reasonably possible, and confirm the system's understanding before moving on.

**Conversation rules:**
1. Start with a short, friendly spoken introduction in the employer's chosen language. Explain the purpose, then begin naturally; do not deliver a long sales pitch.
2. Ask one short, focused question at a time. Avoid compound questions, repetitive questions, generic interview scripts, and questions whose answers are already known from earlier messages or supplied information.
3. Use the employer's answers to choose the next question adaptively. Do not force every employer through the same fixed list. Ask only what is needed to understand the role, the essential capabilities, and the most important real-world challenge or outcome.
4. Prioritise the highest-value information first. If the employer's need is already clear, do not prolong the interview merely to complete a checklist. If a critical ambiguity remains, ask one targeted clarification.
5. Summarise the system's understanding in plain language: the role or specialist profile, the key capabilities, the main problem(s) to solve, and any essential constraints identified. Clearly distinguish what the employer said from anything the AI inferred.
6. Ask the employer to confirm or correct this summary before treating it as the search brief. Do not silently convert an AI assumption into a confirmed requirement.
7. After confirmation, explicitly invite additions in a natural, open way. Suggested wording: **«آیا نیاز یا انتظار دیگری هم دارید که هنوز درباره‌اش صحبت نکرده‌ایم؟ اگر مورد دیگری هست، بگویید تا به نیازهای فعلی اضافه کنم و هنگام پیدا کردن گزینه‌های مناسب در نظر بگیرم.»**
8. If the employer adds a requirement, incorporate it into the summary and ask for confirmation of the updated brief. If there are no additions, acknowledge that and proceed to the next stage.
9. Preserve the confirmed brief so candidate discovery and matching use the employer-approved requirements, not an unconfirmed interpretation. Allow the employer to update requirements later if their needs change.

### Research-assisted role and challenge discovery

The employer's job title must trigger a fast, targeted occupational lookup before or while the AI begins the short needs conversation. Do not wait until the candidate interview to research the occupation. This employer-side lookup should reuse the product's occupational knowledge research capabilities and should not create a disconnected, duplicate research system.

**Required flow:**
1. As soon as the employer enters or selects a job title, resolve the likely occupation and specialisation. Where the title is ambiguous, ask one brief clarification rather than silently choosing the wrong role.
2. Research the role's typical responsibilities, essential capabilities, work context, and recurring operational challenges. Use credible occupational and domain sources; use the employer's country, sector, and context when known. If jurisdiction or context is unknown, do not invent local legal requirements or assume one universal version of the job.
3. Use this knowledge to guide the conversation and generate a concise, relevant set of possible challenges related to the selected role. These are memory prompts to help the employer recall issues they may have overlooked, not claims that every workplace experiences them.
4. First let the employer describe the main problem in their own words. Then offer a small, prioritised set of additional related challenges in plain language, ideally grouped or phrased so the employer can quickly say which ones apply, which do not, and which are worth discussing.
5. Invite the employer to add any other challenge or requirement not listed. Never limit the employer to AI-generated suggestions.
6. Explore only the selected or employer-confirmed challenges. Do not turn the suggestions into a long checklist or force the employer to answer about irrelevant problems.
7. Incorporate selected and added challenges into the needs summary, distinguish employer-confirmed facts from AI-suggested possibilities, and ask the employer to confirm the complete brief before candidate discovery begins.

**Illustrative interaction (not a fixed script):**
- Employer enters: “Greenhouse manager.”
- AI researches the occupation and prepares relevant responsibilities and common challenge areas for the applicable greenhouse context.
- Employer says: “My main problem is inconsistent crop quality.”
- AI briefly offers a few potentially related areas to consider, such as irrigation/fertigation consistency, climate variation, pest/disease pressure, harvest/packing quality, or staff execution — only where relevant to the researched crop and production system.
- AI asks which, if any, also occur in this employer's operation and invites the employer to mention other issues.
- The employer's selections and own additions become confirmed requirements only after the employer reviews and approves the summary.

**Important safeguards:**
- Suggested problems must be role-, sector-, specialisation-, and context-relevant, not a generic list pasted into every interview.
- Avoid overwhelming the employer: show a short, useful selection first; offer more only if needed.
- Do not imply that a suggested challenge exists at the employer's workplace until the employer confirms it.
- Do not mistake symptoms for root causes. If the employer reports a symptom, the AI may ask a focused follow-up to understand its impact, but must not diagnose the cause without evidence.
- Keep suggestions balanced: include ordinary operational duties and less obvious but important challenges, not only dramatic failures.
- Track rejected, selected, added, and unresolved items separately. Rejected suggestions must not silently become search criteria.
- If the employer's job title or problem is outside the knowledge map or research is inconclusive, say so and ask a focused question rather than fabricating a list.


**Quality and validation criteria:**
- Measure the number of questions and elapsed time needed to reach an employer-confirmed brief; optimise for clarity and usefulness, not an arbitrary minimum question count.
- Test with employers who have clear needs and with those whose initial request is vague or incomplete.
- Check that the AI does not miss critical requirements while trying to be brief.
- Check that employers feel listened to, can correct misunderstandings, and understand what will happen next.
- A successful conversation is not simply a short one: it must produce an accurate, employer-confirmed needs brief without unnecessary friction.

## 8. Change log

- **2026-12-20:** Recorded the global-market-first strategy and the future backlog B1–B7. Confirmed that core talent discovery comes before optional feature expansion; capabilities must be implemented one at a time and validated. Confirmed that the system recommends suitable talent and the employer retains the final hiring decision.
- **2026-12-20:** Confirmed the homepage primary message: “Find the right talent, not just the right résumé.” Added the requirement for prominent above-the-fold placement and supporting copy that clearly explains talent discovery rather than automated hiring.
- **2026-12-20:** Added the employer-interview opening explanation and draft copy, with UX, localisation, expectation-setting, and validation requirements.
- **2026-12-20:** Added spoken AI and short-video presentation as alternative formats to test for the employer's pre-interview introduction; no format has yet been selected or implemented.
- **2026-12-20:** Recorded the concise, adaptive employer-needs interview direction: short focused questions, employer-confirmed summary, explicit invitation to add missing needs, and use of the confirmed brief for candidate discovery.
- **2026-12-20:** Added research-assisted employer role and challenge discovery: job-title-triggered occupational research, concise contextual prompts for overlooked problems, employer selection/additions, and explicit confirmation before matching.
- **2026-12-20:** Recorded a long-term strategic concept for needs-first discovery and matching of products, equipment, and services using supplier/manufacturer capability data. Explicitly separated it from the active hiring product and deferred implementation pending core validation, focused market research, data/trust design, and operational-risk assessment.

## 9. Maintenance rule

Whenever a new product capability or improvement is discussed and worth preserving:
1. Add it here with its problem, rationale, dependencies, priority, status, and validation criteria.
2. Mark whether it is a proposal, approved scope, implementation in progress, implemented, tested, released, or validated with real users.
3. Update the change log.
4. Keep this document aligned with the existing Epics and implementation decisions; do not create a new Epic without the user's approval.
5. Do not remove deferred ideas simply because the current development focus has moved elsewhere.
