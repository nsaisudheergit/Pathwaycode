import {
  InterviewQuestionItem,
  InterviewType,
  SpecializationType,
  TargetCompanyType,
  VirtualInterviewQuestion,
  VirtualQuestionCategory,
} from '../types';

const CATEGORY_PREFIX_REGEX =
  /^(?:\[|\()?\s*(?:question\s*\d+\s*[-:.,)]*\s*)?(?:behavio(?:u)?ral|behaviour|behavioural|attitude(?:-based)?|technical|situational|scenario(?:-based)?|conceptual|case(?:-based)?|placement(?:\s*(?:&|and)\s*company)?|hr(?:\s*(?:&|and)\s*behavio(?:u)?ral)?|domain)\s*(?:question|prompt|round)?\s*(?:\]|\))?\s*(?:[:\-–—.,]\s*|\s+(?=(?:tell|describe|explain|how|what|why|when|if|suppose|imagine|walk|share|give|pick|can|could|would|have|you|a|an|in|for|your|right|thirty|fifteen|ten|half|two|doctors|patients|smallholder|heavy|online|weekly|two|several)\b))/i;

const QUESTION_NUMBER_PREFIX_REGEX =
  /^(?:question|prompt|q)\s*#?\d+\s*[:\-–—.,)]\s*/i;

export function stripCategoryPrefix(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) {
    const stripped = text
      .replace(QUESTION_NUMBER_PREFIX_REGEX, '')
      .replace(CATEGORY_PREFIX_REGEX, '')
      .trim();
    if (stripped === text) break;
    text = stripped;
  }
  if (text.length > 0 && /^[a-z]/.test(text)) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text;
}

export function normalizeQuestionText(raw: string): string {
  return stripCategoryPrefix(raw)
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CompanyTypeMetadata {
  id: TargetCompanyType;
  label: string;
  shortLabel: string;
  defaultOrgLabel: string;
  focusSummary: string;
  expectedAngle: string;
}

export const TARGET_COMPANY_TYPES: CompanyTypeMetadata[] = [
  {
    id: 'Big 4 & Consulting',
    label: 'Big 4 & Consulting',
    shortLabel: 'Big 4 & Consulting',
    defaultOrgLabel: 'a Big 4 / consulting firm',
    focusSummary: 'Structured problem breakdowns, client-ready clarity & analytical rigor',
    expectedAngle: 'Organize ideas into 2–3 clear buckets and connect recommendations to client impact',
  },
  {
    id: 'Corporate / MNC',
    label: 'Corporate / MNC',
    shortLabel: 'Corporate / MNC',
    defaultOrgLabel: 'a large corporate / MNC',
    focusSummary: 'Cross-functional teamwork, scalable processes & stakeholder alignment',
    expectedAngle: 'Highlight dependable execution, clear stakeholder updates, and repeatable workflows',
  },
  {
    id: 'Domain Specialists / Industry Leaders',
    label: 'Domain Specialists / Industry Leaders',
    shortLabel: 'Industry Leaders',
    defaultOrgLabel: 'an industry-leading specialist team',
    focusSummary: 'Strong core domain mastery, precision, compliance & best practices',
    expectedAngle: 'Demonstrate accurate domain fundamentals, quality checks, and craft depth',
  },
  {
    id: 'Startups',
    label: 'Startups',
    shortLabel: 'Startups',
    defaultOrgLabel: 'a fast-moving startup',
    focusSummary: 'Ownership mindset, speed with quality, resourcefulness & user focus',
    expectedAngle: 'Show bias for action, quick iteration from real feedback, and measurable outcomes',
  },
];

export function getCompanyTypeMeta(companyType?: TargetCompanyType | string): CompanyTypeMetadata {
  return (
    TARGET_COMPANY_TYPES.find((c) => c.id === companyType) || TARGET_COMPANY_TYPES[1] // Corporate / MNC default
  );
}

export function getCompanyTypeCalibrationDirective(companyType?: TargetCompanyType | string): string {
  const meta = getCompanyTypeMeta(companyType);
  return `Target Company Type: ${meta.label}. Interview Standard: Campus Placement / Entry-Level Corporate Readiness. Recruiter Focus: ${meta.focusSummary}. Strong candidates ${meta.expectedAngle.toLowerCase()}.`;
}

interface PlanSeedQuestion {
  title: string;
  question: string;
  promptContext: string;
  expectedKeyPoints: string[];
  modelAnswer: string;
}

interface SpecializationPlanTemplate {
  tech1: PlanSeedQuestion;
  tech2: PlanSeedQuestion;
  scenario1: PlanSeedQuestion;
  scenario2: PlanSeedQuestion;
  attitude1: PlanSeedQuestion;
  attitude2: PlanSeedQuestion;
  placement1: PlanSeedQuestion;
  placement2: PlanSeedQuestion;
  concept1: PlanSeedQuestion;
  concept2: PlanSeedQuestion;
}

function getRoleSpecificDirectiveNote(targetRole?: string): string {
  const r = (targetRole || '').toLowerCase();
  if (!r) return '';

  // Tech & AI demanding roles
  if (r.includes('sre') || r.includes('site reliability')) {
    return 'Role Focus (SRE): SLIs/SLOs, error budgets, graceful incident triage, alerting noise reduction, and postmortem learnings.';
  }
  if (r.includes('security')) {
    return 'Role Focus (Platform Security): least-privilege access, input validation, API token hygiene, dependency patching, and safe secret management.';
  }
  if (r.includes('solutions') || r.includes('integration')) {
    return 'Role Focus (Solutions & API Integration): webhook reliability, API rate limits, client technical troubleshooting, and clear integration guides.';
  }
  if (r.includes('rag') || r.includes('genai')) {
    return 'Role Focus (GenAI & RAG Systems): document chunking, retrieval relevance vs hallucination checks, latency-cost trade-offs, and grounded citations.';
  }
  if (r.includes('mlops')) {
    return 'Role Focus (MLOps): reproducible training pipelines, feature drift checks, model versioning, and safe canary rollouts.';
  }
  if (r.includes('computer vision')) {
    return 'Role Focus (Computer Vision): lighting/angle edge cases, annotation quality, false-positive trade-offs, and edge inference latency.';
  }
  // Product & Design demanding roles
  if (r.includes('ai product')) {
    return 'Role Focus (AI Product Manager): evaluation rubrics for non-deterministic AI outputs, trust & UX fallbacks, latency vs quality, and user feedback loops.';
  }
  if (r.includes('b2b saas')) {
    return 'Role Focus (B2B SaaS PM): multi-stakeholder buyer vs end-user needs, onboarding time-to-value, adoption metrics, and retention drivers.';
  }
  if (r.includes('platform') && r.includes('product')) {
    return 'Role Focus (Platform & API PM): developer experience, backward compatibility, internal platform adoption, and API documentation clarity.';
  }
  if (r.includes('conversational') || r.includes('ai experience')) {
    return 'Role Focus (Conversational & AI UX): clear prompt affordances, graceful uncertainty states, human-in-the-loop review, and trust cues.';
  }
  if (r.includes('accessibility')) {
    return 'Role Focus (UX Strategy & Accessibility): WCAG contrast, keyboard navigation, screen-reader labels, and inclusive research synthesis.';
  }
  if (r.includes('mobile') && r.includes('motion')) {
    return 'Role Focus (Mobile & Motion Design): thumb-zone ergonomics, purposeful micro-transitions, low-bandwidth responsiveness, and gesture clarity.';
  }
  // Consulting & Finance demanding roles
  if (r.includes('digital transformation')) {
    return 'Role Focus (Digital Transformation): legacy workflow simplification, frontline adoption change management, and phased ROI milestones.';
  }
  if (r.includes('pricing') && r.includes('strategy')) {
    return 'Role Focus (Pricing & Revenue Strategy): willingness-to-pay tiers, packaging trade-offs, margin protection, and discount discipline.';
  }
  if (r.includes('gtm') || r.includes('commercial excellence')) {
    return 'Role Focus (GTM & Commercial Excellence): ICP segmentation, sales funnel bottlenecks, win-loss insights, and launch coordination.';
  }
  if (r.includes('fintech') || r.includes('treasury')) {
    return 'Role Focus (FinTech & Treasury): cash liquidity buffers, settlement timing, payment failure reconciliation, and compliance accuracy.';
  }
  if (r.includes('private equity')) {
    return 'Role Focus (Private Equity & Valuation): unit economics durability, free cash flow conversion, value-creation levers, and downside protection.';
  }
  if (r.includes('deal advisory') || r.includes('corporate m&a')) {
    return 'Role Focus (M&A & Deal Advisory): synergy realism, working-capital normalization, quality-of-earnings checks, and post-close integration.';
  }
  // Marketing & HR demanding roles
  if (r.includes('paid growth') || r.includes('performance')) {
    return 'Role Focus (Performance & Paid Growth): CAC vs LTV balance, ROAS diagnostic checks, creative fatigue testing, and landing-page conversion.';
  }
  if (r.includes('crm') || r.includes('lifecycle')) {
    return 'Role Focus (CRM & Lifecycle): cohort onboarding nudges, churn warning triggers, email/push frequency balance, and repeat engagement.';
  }
  if (r.includes('demand generation')) {
    return 'Role Focus (B2B Demand Gen): marketing-to-sales lead quality, pipeline attribution, targeted webinars/content, and account alignment.';
  }
  if (r.includes('hr tech') || r.includes('people operations')) {
    return 'Role Focus (People Ops & HR Tech): streamlined HRIS workflows, onboarding automation, employee self-service UX, and data privacy.';
  }
  if (r.includes('employer branding') || r.includes('campus recruiting')) {
    return 'Role Focus (Employer Branding & Campus Recruiting): authentic student outreach, structured interview prep, offer-acceptance rates, and candidate feedback.';
  }
  if (r.includes('dei') || r.includes('organizational effectiveness')) {
    return 'Role Focus (Org Effectiveness & DEI): inclusive hiring rubrics, belonging pulse insights, manager enablement, and fair promotion criteria.';
  }
  // Analytics, Agri, Healthcare, Supply Chain & Ops demanding roles
  if (r.includes('funnel analytics') || r.includes('product & funnel')) {
    return 'Role Focus (Product & Funnel Analytics): drop-off cohort analysis, event tracking hygiene, retention curves, and experiment significance.';
  }
  if (r.includes('revenue & pricing analytics')) {
    return 'Role Focus (Revenue & Pricing Analytics): price elasticity signals, discount leakage checks, cohort ARPU trends, and margin attribution.';
  }
  if (r.includes('analytics engineer') || r.includes('dbt')) {
    return 'Role Focus (Analytics Engineering): clean modular SQL transformations, automated schema/null tests, lineage clarity, and metric consistency.';
  }
  if (r.includes('agri-tech') || r.includes('precision farming')) {
    return 'Role Focus (Agri-Tech & Precision Farming): simple satellite/soil advisories for growers, low-connectivity mobile UX, and measurable yield impact.';
  }
  if (r.includes('fpo') || r.includes('farmer ecosystem')) {
    return 'Role Focus (FPO & Farmer Ecosystem): collective input procurement, transparent grading, timely digital payouts, and field trust.';
  }
  if (r.includes('export') || r.includes('sustainable procurement')) {
    return 'Role Focus (Sustainable Procurement & Export): traceability records, residue/quality compliance, fair-trade sourcing, and port readiness.';
  }
  if (r.includes('telemedicine') || r.includes('digital health')) {
    return 'Role Focus (Digital Health & Telemedicine): virtual triage smoothness, doctor-patient audio/video readiness, e-prescription accuracy, and follow-up care.';
  }
  if (r.includes('revenue cycle') || r.includes('clinical billing')) {
    return 'Role Focus (Revenue Cycle & Billing): clean intake coding, claim denial root-cause reduction, transparent patient billing, and faster collections.';
  }
  if (r.includes('pharma') || r.includes('medtech')) {
    return 'Role Focus (Pharma & MedTech): clinician feedback gathering, safety/compliance accuracy, hospital onboarding support, and adoption tracking.';
  }
  if (r.includes('demand planning') || r.includes('s&op')) {
    return 'Role Focus (Demand Planning & S&OP): forecast bias checks, promo spike alignment with sales, safety-stock calibration, and consensus reviews.';
  }
  if (r.includes('fulfillment') || r.includes('last-mile')) {
    return 'Role Focus (E-Commerce Fulfillment & Last-Mile): pick-pack speed vs accuracy, route density, failed-delivery recovery, and peak-day staffing.';
  }
  if (r.includes('global trade') || r.includes('supply resilience')) {
    return 'Role Focus (Global Trade & Resilience): customs documentation readiness, multi-port contingency routing, lead-time buffers, and tariff impact.';
  }
  if (r.includes('service delivery') || r.includes('sla')) {
    return 'Role Focus (Service Delivery & SLA Ops): queue prioritization, first-contact resolution, SLA breach prevention, and root-cause coaching.';
  }
  if (r.includes('automation') && r.includes('workflow')) {
    return 'Role Focus (Automation & Workflow Ops): spotting repetitive manual handoffs, exception handling, audit logs, and measurable hours saved.';
  }
  if (r.includes('quality assurance') || r.includes('plant operations')) {
    return 'Role Focus (QA & Plant Operations): defect prevention checks, line changeover speed, operator safety habits, and daily OEE tracking.';
  }

  return `Role Focus (${targetRole}): tailor scenarios, terminology, and decisions specifically to a ${targetRole}.`;
}

export function getSpecializationDomainDirective(
  specialization: string,
  targetRole?: string,
  companyType?: TargetCompanyType | string
): string {
  const s = specialization.toLowerCase();
  const roleContext = targetRole ? ` calibrated specifically for a Campus Placement / Entry-Level ${targetRole}` : '';
  const roleNote = getRoleSpecificDirectiveNote(targetRole);
  const companyMeta = getCompanyTypeMeta(companyType);
  const companyNote = ` ${roleNote} Keep questions conversational, practical, and 1–2 sentences long, reflecting ${companyMeta.label} standards (${companyMeta.focusSummary}).`;

  if (s.includes('software') || s.includes('tech')) {
    return `Entry-level Software Engineering & Tech${roleContext}: core data structures (arrays vs maps), GET vs POST APIs, caching intuition, Git workflows, and practical debugging.${companyNote}`;
  }
  if (s.includes('ai') || s.includes('data science')) {
    return `Entry-level AI & Data Science${roleContext}: supervised vs unsupervised learning, train/test split, overfitting in plain words, handling missing data, and precision vs recall.${companyNote}`;
  }
  if (s.includes('product')) {
    return `Entry-level Product Management${roleContext}: prioritizing user problems, simplifying onboarding steps, measuring core metrics, and customer empathy.${companyNote}`;
  }
  if (s.includes('design') || s.includes('ui/ux')) {
    return `Entry-level UI/UX Design${roleContext}: UX vs UI basics, readable text contrast, component consistency, usability testing, and accessible mobile flows.${companyNote}`;
  }
  if (s.includes('consulting') || s.includes('strategy')) {
    return `Entry-level Consulting & Strategy${roleContext}: breaking problems into 2–3 clear buckets, market sizing basics, stakeholder communication, and top-down recommendations.${companyNote}`;
  }
  if (s.includes('finance')) {
    return `Entry-level Finance / FP&A${roleContext}: 3 financial statements, Profit vs Cash, budgeting variance checks, Time Value of Money, and spreadsheet accuracy.${companyNote}`;
  }
  if (s.includes('marketing')) {
    return `Entry-level Marketing & Growth${roleContext}: 4 Ps of marketing, target audience definition, ad clicks vs website conversion, and messaging experimentation.${companyNote}`;
  }
  if (s.includes('human resources') || s.includes('hr')) {
    return `Entry-level Human Resources (HR)${roleContext}: Day-1 onboarding, structured interviewing, employee communication, and balancing skills with coachability.${companyNote}`;
  }
  if (s.includes('business analytics')) {
    return `Entry-level Business Analytics${roleContext}: Excel/SQL filtering vs grouping, investigating metric dips, clean executive dashboards, and correlation vs causation.${companyNote}`;
  }
  if (s.includes('agri')) {
    return `Entry-level Agri-Business${roleContext}: cold-chain spoilage reduction, earning farmer trust, rural 4A distribution, weather resilience, and FPO cooperatives.${companyNote}`;
  }
  if (s.includes('healthcare')) {
    return `Entry-level Healthcare Management${roleContext}: outpatient wait-time reduction, inpatient vs outpatient turnover, patient safety checks, and empathetic family communication.${companyNote}`;
  }
  if (s.includes('supply chain')) {
    return `Entry-level Supply Chain & Logistics${roleContext}: balancing inventory carrying vs stockout risk, freight mode trade-offs, supplier delays, and sales-operations alignment.${companyNote}`;
  }
  if (s.includes('operations')) {
    return `Entry-level Operations Management${roleContext}: bottleneck identification, workplace 5S organization, shift capacity balancing, and Kaizen frontline improvements.${companyNote}`;
  }
  return `Entry-level ${specialization}${roleContext}: practical foundational tools, everyday scenarios, structured communication, and clear reasoning.${companyNote}`;
}

export function buildTailoredRecruiterGuide(params: {
  specialization: string;
  role: string;
  companyType?: TargetCompanyType | string;
  baseKeyPoints?: string[];
  baseAnswer?: string;
  questionCategory?: string;
  questionText?: string;
}): {
  keyPointsExpected: string[];
  sampleStrongAnswer: string;
} {
  const {
    specialization,
    role,
    companyType = 'Corporate / MNC',
    baseKeyPoints = [],
    baseAnswer = '',
    questionCategory = 'Domain',
  } = params;

  const companyMeta = getCompanyTypeMeta(companyType);
  const cleanPoints = baseKeyPoints.map((p) => p.trim()).filter(Boolean);

  const fallbackPoint1 = `Clear, practical explanation grounded in entry-level ${specialization} basics for a ${role}`;
  const fallbackPoint2 = `Logical 2-to-3 step structure backed by a real academic project, internship, or everyday example`;
  const companySpecificPointByType: Record<TargetCompanyType, string> = {
    'Big 4 & Consulting': `Client-ready structure: group points cleanly and tie the answer to measurable business or client impact (${companyMeta.label} standard)`,
    'Corporate / MNC': `Cross-functional awareness: show how you align stakeholders, verify accuracy, and keep processes reliable at scale (${companyMeta.label} standard)`,
    'Domain Specialists / Industry Leaders': `Domain precision: emphasize quality standards, core ${specialization} best practices, and careful validation (${companyMeta.label} standard)`,
    Startups: `Ownership & speed: highlight practical prioritization, rapid iteration from user/team feedback, and concrete outcomes (${companyMeta.label} standard)`,
  };

  const point1 = cleanPoints[0] || fallbackPoint1;
  const point2 = cleanPoints[1] || fallbackPoint2;
  const point3 = companySpecificPointByType[companyMeta.id];

  const coreBase = (baseAnswer || '').trim();
  const wordCount = coreBase ? coreBase.split(/\s+/).length : 0;

  let spokenClosing = '';
  if (companyMeta.id === 'Big 4 & Consulting') {
    spokenClosing = `For example, in a recent campus ${specialization} project, structuring my work into two clear priorities helped our team present a confident recommendation ahead of deadline—which is exactly the client-ready clarity I would bring as a ${role} in a ${companyMeta.label} setting.`;
  } else if (companyMeta.id === 'Domain Specialists / Industry Leaders') {
    spokenClosing = `I saw this pay off directly in a recent ${specialization} assignment where running one extra accuracy check prevented downstream errors and gave our reviewers full confidence—a habit I will carry right into a ${role} role at ${companyMeta.defaultOrgLabel}.`;
  } else if (companyMeta.id === 'Startups') {
    spokenClosing = `For instance, when we tested a lean solution on a tight timeline in a student project, sharing early progress and iterating quickly helped us hit our target faster—that bias for ownership is what excites me about joining as a ${role} in ${companyMeta.defaultOrgLabel}.`;
  } else {
    spokenClosing = `In a recent group project, walking through those steps clearly and keeping everyone aligned helped us avoid rework and finish smoothly—and I am excited to bring that dependable, team-first approach to a ${role} role in ${companyMeta.defaultOrgLabel}.`;
  }

  let sampleStrongAnswer = '';
  if (wordCount >= 95) {
    sampleStrongAnswer = coreBase;
  } else if (coreBase.length > 0) {
    sampleStrongAnswer = `Sure—here is how I approach that from a ${role} perspective. ${coreBase} ${spokenClosing}`;
  } else {
    sampleStrongAnswer = `Sure—for a ${role} role in ${specialization}, I always start with the core objective so my answer stays practical and easy to follow. First, I clarify the main concept or baseline data involved; second, I walk through two or three concrete steps to solve or verify the issue cleanly; and third, I check how the decision affects teammates or end users. ${spokenClosing}`;
  }

  return {
    keyPointsExpected: [point1, point2, point3],
    sampleStrongAnswer: sampleStrongAnswer.replace(/\s+/g, ' ').trim(),
  };
}

export function adaptQuestionItemForContext(
  item: InterviewQuestionItem,
  role: string,
  specialization: string,
  companyType: TargetCompanyType | string = 'Corporate / MNC'
): InterviewQuestionItem {
  const companyMeta = getCompanyTypeMeta(companyType);
  const guide = buildTailoredRecruiterGuide({
    specialization,
    role,
    companyType,
    baseKeyPoints: item.expectedKeyPoints,
    baseAnswer: item.modelAnswer,
    questionCategory: item.type,
    questionText: item.question,
  });

  // Ensure question stays conversational & concise (1-2 sentences) without category prefix
  const cleanText = stripCategoryPrefix(item.question);
  const rawSentences = cleanText
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.?!])\s+/);
  const conciseQuestion = rawSentences.slice(0, 2).join(' ');

  return {
    ...item,
    role,
    title: stripCategoryPrefix(item.title),
    question: conciseQuestion,
    promptContext: `${item.promptContext} (${companyMeta.label} standard for ${role})`,
    expectedKeyPoints: guide.keyPointsExpected,
    modelAnswer: guide.sampleStrongAnswer,
  };
}

export function buildLocalVirtualInterviewPlanForSpecialization(
  specialization: string,
  targetRole: string,
  targetCompany: string,
  companyType: TargetCompanyType | string = 'Corporate / MNC'
): VirtualInterviewQuestion[] {
  const companyMeta = getCompanyTypeMeta(companyType);
  const customCompany = targetCompany && targetCompany !== 'Leading Industry Employer' ? targetCompany.trim() : '';
  const company = customCompany || companyMeta.defaultOrgLabel;
  const s = specialization.toLowerCase();

  const tpl: SpecializationPlanTemplate = {
    tech1: {
      title: 'Core Everyday Tools & Workflow',
      question: `In simple terms, what are the 2 or 3 main tools or concepts you use most in ${specialization}, and how do they help you do a good job as a ${targetRole}?`,
      promptContext: `Friendly foundational check on everyday ${specialization} tools and basics.`,
      expectedKeyPoints: [
        'Names 2–3 core domain tools or concepts clearly',
        'Explains how they help solve an everyday task',
        'Uses plain, easy-to-follow language',
      ],
      modelAnswer: `In my ${specialization} projects, I rely on foundational tools to organize information, check accuracy, and share clear outputs with teammates. Starting with clean inputs and double-checking key steps before finalizing keeps my work dependable.`,
    },
    tech2: {
      title: 'Checking a Simple Metric Drop',
      question: `Suppose a number you track each week in ${specialization} drops by 15% this week. What are 2 or 3 easy first checks you would do?`,
      promptContext: `Evaluates calm, step-by-step curiosity without complex math.`,
      expectedKeyPoints: [
        'Verify the data or report is updated properly first',
        'Compare this week vs last week by day, category, or team',
        'Ask teammates if anything changed recently',
      ],
      modelAnswer: `First, I would double-check that the numbers refreshed properly and nothing is missing. Next, I would break the week down by day or category to see where the dip started, and check with teammates to see if a schedule or process changed.`,
    },
    scenario1: {
      title: 'Handling Two Tasks Due Soon',
      question: `Suppose your manager at ${company} gives you a small urgent task while you are finishing another assignment due today. How do you handle both calmly?`,
      promptContext: `Tests polite communication and simple time prioritization.`,
      expectedKeyPoints: [
        'Check which task is more urgent or takes less time',
        'Ask the manager politely which one should come first',
        'Share a realistic time for finishing both cleanly',
      ],
      modelAnswer: `I would quickly estimate how long each task takes and message my manager politely to confirm which one they need first. Once we agree on the order, I focus calmly on finishing one accurately before moving to the next.`,
    },
    scenario2: {
      title: 'Helping Teammates Who Disagree',
      question: `Two teammates on a ${targetRole} project have different ideas on how to present the work. How would you help the group agree without wasting time?`,
      promptContext: `Checks collaborative teamwork and respectful listening.`,
      expectedKeyPoints: [
        'Let both teammates share their reasoning briefly',
        'Focus on what works best for the goal and deadline',
        'Suggest a simple compromise or quick test',
      ],
      modelAnswer: `I would invite both teammates to share their main reason in two minutes, focus everyone on what helps the end goal and fits our deadline, and suggest combining the clearest parts of each idea so we keep moving smoothly.`,
    },
    attitude1: {
      title: 'Learning From Constructive Feedback',
      question: `Tell me about a helpful piece of feedback a teacher, mentor, or teammate gave you, and how you applied it afterward.`,
      promptContext: `Checks openness to learning and positive attitude.`,
      expectedKeyPoints: [
        'Listens openly without getting defensive',
        'Shares one clear example of what improved',
        'Shows eagerness to keep growing',
      ],
      modelAnswer: `A mentor once told me my project summaries jumped straight into details without stating the main point first. Since then, I always start every summary or email with a one-sentence headline, which made my updates much clearer for everyone.`,
    },
    attitude2: {
      title: 'Staying Motivated When Plans Change',
      question: `Describe a time project instructions were unclear or changed halfway through. How did you stay positive and keep things moving?`,
      promptContext: `Assesses adaptability and calm problem solving.`,
      expectedKeyPoints: [
        'Asked quick clarifying questions instead of getting stuck',
        'Broke work into small manageable steps',
        'Kept a positive attitude with teammates',
      ],
      modelAnswer: `When instructions changed mid-project, I listed the parts we already knew for sure, asked two quick clarifying questions, and focused on finishing one small milestone at a time while keeping the team updated.`,
    },
    placement1: {
      title: `Interest in ${company} & This Role`,
      question: `What excites you most about starting as a ${targetRole} at ${company}, and why do you enjoy ${specialization}?`,
      promptContext: `Friendly motivation check around genuine interest and fit.`,
      expectedKeyPoints: [
        `Explains clearly why ${specialization} interests you`,
        `Connects your projects or strengths to the ${targetRole} role`,
        'Shows enthusiasm to learn and contribute',
      ],
      modelAnswer: `I enjoy ${specialization} because it blends structured problem-solving with real impact. Starting as a ${targetRole} at ${company} excites me because I can apply the hands-on projects I practiced in college while learning from an experienced team.`,
    },
    placement2: {
      title: 'Your First 3 Months on the Job',
      question: `If you join our ${targetRole} team next month, what would you focus on learning in your first few weeks to become helpful quickly?`,
      promptContext: `Simple onboarding mindset check.`,
      expectedKeyPoints: [
        'Learn team tools, workflows, and daily habits first',
        'Ask good questions and take clear notes',
        'Deliver small tasks reliably and build from there',
      ],
      modelAnswer: `In the first few weeks, I would focus on learning the team's daily tools, asking thoughtful questions, and taking good notes so I do not ask twice. Once comfortable, I would aim to own routine tasks reliably and steadily take on bigger pieces.`,
    },
    concept1: {
      title: 'Explaining a Core Idea Simply',
      question: `If a friend from another major asked what a ${targetRole} in ${specialization} actually does every day, how would you explain it in 3 simple sentences?`,
      promptContext: `Checks clear, jargon-free understanding of the field.`,
      expectedKeyPoints: [
        'Plain-English description anyone can follow',
        'Mentions the main goal of the role',
        'Gives one concrete everyday example',
      ],
      modelAnswer: `In simple terms, a ${targetRole} helps teams make better decisions and deliver reliable results in ${specialization}. Each day involves organizing information, solving practical blockers with teammates, and checking that our work helps customers or the business.`,
    },
    concept2: {
      title: 'What Makes Great Teamwork & Quality',
      question: `Before submitting an important ${specialization} assignment or project, what 2 or 3 quick checks do you always do to make sure the quality is solid?`,
      promptContext: `Checks care, attention to detail, and good work habits.`,
      expectedKeyPoints: [
        'Double-check numbers, instructions, or edge cases',
        'Make sure formatting and explanations are clear for the reader',
        'Ask a teammate or review against goals once',
      ],
      modelAnswer: `Before submitting, I always re-read the original goal to make sure nothing was missed, double-check key calculations or links for silly typos, and tidy up the layout so anyone reading it understands the result right away.`,
    },
  };

  if (s.includes('software') || s.includes('tech')) {
    tpl.tech1 = {
      title: 'Arrays vs Objects & GET vs POST',
      question: 'In simple words, when do you use an Array versus a Hash Map (Object/Dictionary), and what is the difference between a GET and POST request?',
      promptContext: 'Easy entry-level check on core data structures and web APIs.',
      expectedKeyPoints: [
        'Arrays hold ordered items by index; Hash Maps store key-value pairs for fast lookup',
        'GET retrieves data; POST sends new data to the server',
        'Clear simple example of each',
      ],
      modelAnswer: `I use an Array when order matters, like a list of recent messages, and a Hash Map when I want fast lookup by key, such as finding a user by ID. In web APIs, GET asks the server for data without changing anything, while POST sends new data—like submitting a signup form.`,
    };
    tpl.tech2 = {
      title: 'How Caching Speeds Up Slow Pages',
      question: 'Suppose a shopping website loads slowly because it fetches the same popular products from the database for every visitor. How does caching help in simple terms?',
      promptContext: 'Friendly check on basic performance intuition.',
      expectedKeyPoints: [
        'Stores a ready copy of popular data in fast memory (like Redis or browser cache)',
        'Avoids repeating the exact same slow database query every time',
        'Makes pages feel much faster for users',
      ],
      modelAnswer: `Instead of asking the main database to look up the same top products thousands of times, caching keeps a quick copy in fast memory like Redis. When visitors open the page, the server grabs that ready copy right away, cutting load time noticeably.`,
    };
    tpl.scenario1 = {
      title: 'Spotting a Small Bug Before Demo',
      question: `Thirty minutes before a live team demo at ${company}, you notice a small bug on one button. How do you handle it calmly?`,
      promptContext: 'Tests calm decision-making without breaking working code last minute.',
      expectedKeyPoints: [
        'Check if it is a safe 5-minute fix with easy testing',
        'Avoid risky big edits right before presenting',
        'Keep teammates informed honestly',
      ],
      modelAnswer: `First, I check if it is an obvious 5-minute fix I can safely verify. If touching it risks breaking working screens minutes before the demo, I keep the stable build running, inform my teammates upfront, and fix it cleanly right after.`,
    };
    tpl.attitude1 = {
      title: 'Handling Helpful Code Review Feedback',
      question: 'Tell me about feedback a teammate or mentor gave on your code or project that helped you become a better developer.',
      promptContext: 'Checks humility and teamwork.',
      expectedKeyPoints: [
        'Listens openly without taking feedback personally',
        'Explains the improvement made',
        'Shows eagerness to learn clean habits',
      ],
      modelAnswer: `A teammate once pointed out I was repeating the same validation check across three files. I thanked them, moved it into one shared helper function, and now I always look for clean reusable helpers before finishing a task.`,
    };
    tpl.concept1 = {
      title: 'How Frontend, API, and Database Connect',
      question: 'In simple words, what happens behind the scenes when a user clicks "Submit" on a web form?',
      promptContext: 'Checks clear end-to-end web fundamentals.',
      expectedKeyPoints: [
        'Browser (frontend) validates input and sends an HTTP request to the backend API',
        'Backend checks rules/permissions and saves data in the database',
        'Server sends back a success or error message to update the screen',
      ],
      modelAnswer: `When the user clicks Submit, the frontend checks basic fields and sends an HTTP POST request to the backend server. The server validates the request, saves the record in the database, and returns a confirmation response so the UI updates smoothly.`,
    };
    tpl.concept2 = {
      title: 'Why Git & Basic Testing Matter',
      question: 'Why do software teams rely on version control like Git and write simple tests before merging new code?',
      promptContext: 'Checks practical team coding habits.',
      expectedKeyPoints: [
        'Git tracks changes safely so teammates can collaborate and undo mistakes',
        'Tests catch broken features early before users see them',
        'Gives everyone confidence when updating code',
      ],
      modelAnswer: `Git lets multiple developers work on the same codebase without overwriting each other and makes it easy to undo a mistake. Automated tests double-check that new edits did not accidentally break existing features.`,
    };
  } else if (s.includes('ai') || s.includes('data science')) {
    tpl.tech1 = {
      title: 'Supervised vs Unsupervised Learning',
      question: 'In plain language, what is the difference between Supervised and Unsupervised Learning, with one simple example of each?',
      promptContext: 'Checks core ML concepts clearly without complex formulas.',
      expectedKeyPoints: [
        'Supervised learning trains on labeled examples (e.g., predicting house prices)',
        'Unsupervised learning finds hidden groups without labels (e.g., customer segments)',
        'Easy everyday examples',
      ],
      modelAnswer: `Supervised learning uses data where we already know the answer—like training on past house sizes and prices to predict new prices. Unsupervised learning looks for patterns without labels, such as grouping shoppers with similar buying habits.`,
    };
    tpl.tech2 = {
      title: 'Train-Test Split & Overfitting Basics',
      question: 'Why do we split data into training and testing sets, and what does "overfitting" mean in simple words?',
      promptContext: 'Friendly foundational ML validation question.',
      expectedKeyPoints: [
        'Training set teaches the model; test set checks how well it works on new unseen examples',
        'Overfitting means memorizing training noise instead of learning real patterns',
        'Test accuracy drops when a model overfits',
      ],
      modelAnswer: `We hold out a separate test set so we can measure how the model handles brand-new data it has never seen. Overfitting is like memorizing answers to one practice quiz—you score 100% on practice but struggle on the real exam.`,
    };
    tpl.scenario1 = {
      title: 'Cleaning Missing Data in a Dataset',
      question: `A teammate at ${company} gives you a spreadsheet where 15% of rows are missing values in key columns. What simple steps do you take first?`,
      promptContext: 'Tests basic data preparation instincts.',
      expectedKeyPoints: [
        'Check why values are missing before deleting rows blindly',
        'Fill missing values sensibly (e.g., median) or flag them clearly',
        'Verify dataset quality before training',
      ],
      modelAnswer: `First, I inspect whether the blank cells happen randomly or only for a certain group. Instead of deleting 15% of my dataset right away, I can fill numeric gaps with the median value or add a quick "missing" flag so no useful rows are wasted.`,
    };
    tpl.concept1 = {
      title: 'Precision vs Recall With an Everyday Example',
      question: 'Using a simple example like a spam filter or medical check, explain the basic difference between Precision and Recall.',
      promptContext: 'Easy intuition check on model evaluation.',
      expectedKeyPoints: [
        'Precision: when the model flags something positive, how often is it right?',
        'Recall: out of all real positive cases, how many did the model catch?',
        'Clear real-world example showing the trade-off',
      ],
      modelAnswer: `Think of a spam filter: Precision asks "Out of all emails sent to Spam, how many were truly spam?" so we do not lose important messages. Recall asks "Out of all real spam emails sent to you, how many did the filter catch?"`,
    };
  } else if (s.includes('product')) {
    tpl.tech1 = {
      title: 'Picking Which Feature to Build First',
      question: 'If users ask for five new features and your engineering team only has time to build one this month, how do you decide which one comes first?',
      promptContext: 'Friendly prioritization check.',
      expectedKeyPoints: [
        'Check how many users it helps and how big the benefit is (Impact & Reach)',
        'Consider how much engineering time/effort it takes',
        'Align with the main product goal right now',
      ],
      modelAnswer: `I look at three simple things: how many users have this problem, how much value fixing it creates, and how much engineering effort it takes. Starting with a high-impact, low-effort win helps users fastest without overloading the team.`,
    };
    tpl.tech2 = {
      title: 'Measuring Onboarding Success',
      question: `Suppose ${company} updates its new-user welcome screen. What 2 simple metrics would you check to know if the update actually helped?`,
      promptContext: 'Checks practical metric sense.',
      expectedKeyPoints: [
        'Completion rate: % of new signups who finish onboarding',
        'Early engagement: do they use a core feature or come back within a week?',
        'Clear comparison before vs after the update',
      ],
      modelAnswer: `I would track two straightforward numbers: first, what percentage of new users finish the welcome steps without dropping off; and second, how many actually try the main feature on Day 1 or return later that week.`,
    };
    tpl.scenario1 = {
      title: 'Users Drop Off During Sign-Up',
      question: 'Half of new users close your mobile app during account setup before finishing. What 2 easy improvements would you test?',
      promptContext: 'Checks user empathy and simple UX thinking.',
      expectedKeyPoints: [
        'Remove unnecessary form fields and ask only essentials upfront',
        'Offer quick 1-tap login (Google/Apple) or let users preview first',
        'Make instructions clear and reassuring',
      ],
      modelAnswer: `First, I would cut down the questions asked on screen 1 and add 1-tap Google or Apple sign-in so getting started takes 10 seconds. Second, I would let people explore a quick preview before asking for full profile details.`,
    };
    tpl.concept1 = {
      title: 'User Problems Before Solutions',
      question: 'Why do good Product Managers start by clearly writing down the user problem before jumping into building a specific feature?',
      promptContext: 'Checks foundational product mindset.',
      expectedKeyPoints: [
        'Ensures the team builds something users actually need',
        'Lets designers and engineers brainstorm the simplest, smartest solution',
        'Avoids wasting weeks on features nobody uses',
      ],
      modelAnswer: `If you jump straight to a solution, you might spend weeks building something users do not really want. Defining the exact user pain point first keeps everyone focused on the real goal and often reveals a much simpler, faster fix.`,
    };
  } else if (s.includes('design') || s.includes('ui/ux')) {
    tpl.tech1 = {
      title: 'UX vs UI in Plain Language',
      question: 'How do you explain the difference between UX (User Experience) and UI (User Interface) to someone outside design?',
      promptContext: 'Easy foundational design question.',
      expectedKeyPoints: [
        'UX is how smooth, logical, and easy the flow feels from start to finish',
        'UI is the visual look: colors, typography, icons, and buttons',
        'Both work together so an app is both attractive and effortless',
      ],
      modelAnswer: `UX is how easy and logical the journey feels—can a user find what they need and finish their task without getting stuck? UI is the visual design—colors, readable fonts, spacing, and button styles. Great products combine clear UX flows with clean, welcoming UI.`,
    };
    tpl.tech2 = {
      title: 'Readable Text & Mobile Tap Targets',
      question: 'What are 2 or 3 easy design habits that make a mobile screen comfortable to read and tap for everyone?',
      promptContext: 'Checks practical accessibility and mobile layout basics.',
      expectedKeyPoints: [
        'Strong color contrast between text and background',
        'Comfortable font sizes and spacious button tap targets',
        'Clear spacing so buttons are not crowded together',
      ],
      modelAnswer: `Three easy habits make a huge difference: keep strong contrast between text and background so words stay legible in sunlight, make buttons large enough to tap comfortably with a thumb, and leave clean breathing room between clickable items.`,
    };
    tpl.scenario1 = {
      title: 'Users Missing a Button in Testing',
      question: `In a quick user test at ${company}, 3 out of 5 people miss the "Save" button on your screen. What simple adjustments would you try?`,
      promptContext: 'Checks user-centric iteration without ego.',
      expectedKeyPoints: [
        'Increase visual prominence (clear button color, contrast, and label)',
        'Move the button closer to where users finish reading or typing',
        'Retest quickly to confirm users spot it right away',
      ],
      modelAnswer: `If most testers miss the button, it is a visual hierarchy issue, not user error. I would give the Save button a stronger primary fill color, add a clear action label, place it right below the main form area, and test again with two more users.`,
    };
    tpl.attitude1 = {
      title: 'Iterating Based on Design Feedback',
      question: 'Tell me about a design you created where feedback helped you make it much simpler and easier for users.',
      promptContext: 'Probes openness to critique.',
      expectedKeyPoints: [
        'Welcomes feedback calmly',
        'Simplifies cluttered elements',
        'Focuses on helping the user succeed',
      ],
      modelAnswer: `In an earlier project, I used small icon-only buttons that looked sleek, but test users were unsure what each icon meant. Adding short two-word text labels next to each icon immediately cleared up all confusion.`,
    };
    tpl.concept1 = {
      title: 'Why Design Consistency Matters',
      question: 'Why is keeping buttons, colors, and spacing consistent across an entire app so helpful for users and developers?',
      promptContext: 'Tests foundational design-system intuition.',
      expectedKeyPoints: [
        'Users learn patterns once and feel comfortable on every new screen',
        'Builds visual trust and professionalism',
        'Developers reuse shared components instead of rebuilding from scratch',
      ],
      modelAnswer: `Consistency lowers thinking effort: once a user learns what a primary button or warning card looks like on page 1, they recognize it everywhere else automatically. It also helps developers build faster using reusable components.`,
    };
  } else if (s.includes('consulting') || s.includes('strategy')) {
    tpl.tech1 = {
      title: 'Diagnosing Fewer Store Customers',
      question: 'Suppose a neighborhood coffee shop sees fewer customers this month than last month. What 3 simple areas would you look at first to find out why?',
      promptContext: 'Easy structured thinking check using everyday logic.',
      expectedKeyPoints: [
        'Check internal changes (prices raised, menu quality, slower service, shorter hours)',
        'Check local competition (did a new café open nearby?)',
        'Check external factors (weather, street construction, school holidays)',
      ],
      modelAnswer: `I would break the drop into three simple areas: first, anything internal—did prices increase, did wait times get slower, or did drink quality change? Second, local competitors—did a new café open down the block with discounts? Third, outside factors like road construction or college holidays.`,
    };
    tpl.tech2 = {
      title: 'Checking Before Launching in a New City',
      question: `If ${company} is thinking about launching a product in a brand-new city, what 3 basic questions should they answer before spending money?`,
      promptContext: 'Friendly market-entry intuition check.',
      expectedKeyPoints: [
        'Are there enough target customers who want this?',
        'Who else already sells something similar there?',
        'What will rent, delivery, and local marketing cost?',
      ],
      modelAnswer: `Before launching, I would check three essentials: first, customer demand—do enough people in that city want and afford the product? Second, competitors—who already serves them and what makes us better? Third, costs—can we deliver and market profitably there?`,
    };
    tpl.scenario1 = {
      title: 'Sharing Surprise Findings Politely',
      question: `Your team’s research shows a client’s favorite promotional idea at ${company} is losing money. How do you present that calmly in the meeting?`,
      promptContext: 'Tests respectful, fact-based communication.',
      expectedKeyPoints: [
        'Start from the client’s goal (growing profitable sales)',
        'Show simple numbers clearly without blaming anyone',
        'Offer one or two better ideas to try next',
      ],
      modelAnswer: `I would keep the focus on their goal of growing healthy profits rather than criticizing the idea. Using one clear chart comparing campaign cost versus extra sales earned, I would highlight what we learned and immediately suggest two simple tweaks likely to perform better.`,
    };
    tpl.concept1 = {
      title: 'Conclusion-First Communication',
      question: 'Why do consultants often share their main answer first ("top-down" / conclusion first) before explaining all the supporting details?',
      promptContext: 'Checks clear executive communication basics.',
      expectedKeyPoints: [
        'Busy leaders immediately understand your main point in the first 15 seconds',
        'Supporting reasons feel easier to follow once the conclusion is clear',
        'Keeps meetings focused and structured',
      ],
      modelAnswer: `Sharing the main answer upfront respects busy listeners' time—they know right away what you recommend and why the details matter. Grouping the supporting reasons into 2 or 3 clear points underneath makes the whole explanation easy to follow.`,
    };
  } else if (s.includes('finance')) {
    tpl.tech1 = {
      title: 'Purpose of the Three Financial Statements',
      question: 'In simple words, what does each of the three main financial statements—Income Statement, Balance Sheet, and Cash Flow Statement—tell us about a company?',
      promptContext: 'Clear foundational accounting check.',
      expectedKeyPoints: [
        'Income Statement shows sales, expenses, and profit over a period',
        'Balance Sheet shows assets, liabilities, and equity at a point in time',
        'Cash Flow Statement tracks actual cash moving in and out',
      ],
      modelAnswer: `The Income Statement shows sales minus expenses to arrive at profit over a period. The Balance Sheet is a snapshot on one day showing what the company owns (assets) and owes (liabilities + equity). The Cash Flow Statement shows the real cash entering and leaving the bank account.`,
    };
    tpl.tech2 = {
      title: 'Why Profit Differs From Cash',
      question: 'Why can a business report a healthy profit on its Income Statement yet still be short on cash in its bank account?',
      promptContext: 'Friendly check on cash timing vs accrual profit.',
      expectedKeyPoints: [
        'Customers may buy on credit and pay later (Accounts Receivable)',
        'Business may spend cash upfront on inventory or equipment',
        'Paper profit and real bank cash happen at different times',
      ],
      modelAnswer: `A company counts sales as soon as goods are delivered even if the customer pays 45 days later, while the company still has to pay suppliers, rent, or buy extra inventory in cash today. That timing gap means profit on paper does not always equal cash on hand.`,
    };
    tpl.scenario1 = {
      title: 'Catching a Spreadsheet Error Early',
      question: `Fifteen minutes before submitting a monthly budget sheet at ${company}, you spot a formula that counted an expense twice. What do you do?`,
      promptContext: 'Tests honesty, accuracy, and calm communication.',
      expectedKeyPoints: [
        'Fix the formula immediately and re-check totals',
        'Let your manager know transparently if needed or if an earlier draft went out',
        'Never knowingly share inaccurate numbers',
      ],
      modelAnswer: `Accuracy is essential in finance. I would fix the duplicate formula right away, double-check all linked totals, and let my manager know promptly so everyone works from the clean corrected sheet.`,
    };
    tpl.concept1 = {
      title: 'Time Value of Money Basics',
      question: 'In everyday terms, why is $100 in your hand today worth more than being promised $100 one year from today?',
      promptContext: 'Simple conceptual check on Time Value of Money.',
      expectedKeyPoints: [
        'Today’s money can earn bank interest or investment returns over the year',
        'Inflation slowly reduces what $100 can buy next year',
        'Cash today is certain with no waiting risk',
      ],
      modelAnswer: `$100 today can be saved or invested right away to earn interest, so it grows to more than $100 in a year. Plus, inflation slightly lowers what $100 buys next year, and having cash today removes any waiting risk.`,
    };
  } else if (s.includes('marketing')) {
    tpl.tech1 = {
      title: 'The 4 Ps of Marketing in Action',
      question: 'Pick any product you like and briefly explain how it uses the 4 Ps of Marketing: Product, Price, Place, and Promotion.',
      promptContext: 'Accessible classic marketing foundation check.',
      expectedKeyPoints: [
        'Product: what value/features it offers customers',
        'Price: how it is priced for its target buyer',
        'Place & Promotion: where it is sold and how people learn about it',
      ],
      modelAnswer: `For an everyday bottled cold-brew coffee: Product is smooth ready-to-drink coffee; Price is an affordable daily treat; Place puts it inside campus stores, supermarkets, and delivery apps; and Promotion reaches young buyers via short social videos and sample tastings.`,
    };
    tpl.tech2 = {
      title: 'Ad Clicks vs Website Purchases',
      question: `Suppose ${company} runs an online ad that gets lots of clicks, very few people actually buy once they land on the website. What 2 simple things would you check?`,
      promptContext: 'Tests straightforward funnel problem solving.',
      expectedKeyPoints: [
        'Check if the page loads slowly on mobile or looks confusing',
        'Check if price, shipping fees, or offer match what the ad promised',
        'Make reviews and checkout button clear',
      ],
      modelAnswer: `High clicks with low sales usually mean a website mismatch or friction. First, I would check whether the landing page loads slowly on phones or shows a surprise shipping fee at checkout. Second, I would verify the landing headline matches the exact offer shown in the ad.`,
    };
    tpl.scenario1 = {
      title: 'Refreshing a Low-Engagement Post',
      question: `A promotional social media post for ${company} gets very few likes or clicks. What 2 quick improvements would you try on the next post?`,
      promptContext: 'Checks creative experimentation mindset.',
      expectedKeyPoints: [
        'Try a stronger visual hook or short 10-second video instead of plain text',
        'Speak directly to one clear customer benefit',
        'Add a simple, direct Call-to-Action',
      ],
      modelAnswer: `I would swap a static graphic for a quick relatable video showing the product solving an everyday problem in the first 3 seconds, shorten the caption around one clear benefit, and end with a simple Call-to-Action.`,
    };
    tpl.concept1 = {
      title: 'Why Knowing Your Audience Comes First',
      question: 'Why is defining your target audience the very first step before choosing ad channels or writing campaign slogans?',
      promptContext: 'Checks customer-first marketing basics.',
      expectedKeyPoints: [
        'Different audiences spend time on different platforms',
        'Knowing their real needs helps you write messages they actually care about',
        'Saves ad budget by avoiding speaking to everyone at once',
      ],
      modelAnswer: `Trying to appeal to everyone usually appeals to no one. Knowing whether you are talking to college students, new parents, or busy office managers tells you which platform to use, what problem to highlight, and what tone feels natural.`,
    };
  } else if (s.includes('human resources') || s.includes('hr')) {
    tpl.tech1 = {
      title: 'Great First-Week Onboarding',
      question: 'What 3 simple things help a brand-new employee feel welcome, prepared, and confident during their first week?',
      promptContext: 'Practical onboarding & people-care question.',
      expectedKeyPoints: [
        'Tools, laptop, and account access ready before Day 1',
        'Warm welcome, peer buddy, and clear first-week plan',
        'Clear expectations and friendly manager check-ins',
      ],
      modelAnswer: `First, having their laptop and logins ready on Day 1 removes early stress. Second, pairing them with a friendly buddy and introducing them to teammates builds comfort. Third, a simple week-1 checklist shows them how to succeed early.`,
    };
    tpl.tech2 = {
      title: 'Why Structured Interviews Are Fairer',
      question: 'Why does asking every candidate the same core set of job-related questions help teams make fairer hiring decisions?',
      promptContext: 'Checks basic structured hiring awareness.',
      expectedKeyPoints: [
        'Lets interviewers compare candidates fairly on real skills rather than small talk',
        'Reduces gut bias and first-impression guesswork',
        'Gives every candidate an equal chance to shine',
      ],
      modelAnswer: `When interviewers improvise random questions, hiring easily turns into who made the best small talk. Asking every candidate the same core questions tied to the real job lets the team compare answers fairly and focus on actual capability.`,
    };
    tpl.scenario1 = {
      title: 'Helping Resolve a Team Misunderstanding',
      question: `Two coworkers at ${company} had a misunderstanding over email and stopped sharing updates clearly. How would you step in politely to help?`,
      promptContext: 'Checks calm listening and conflict support.',
      expectedKeyPoints: [
        'Listen calmly to each person without taking sides',
        'Encourage a brief, respectful conversation to clear up assumptions',
        'Help both agree on simple communication habits going forward',
      ],
      modelAnswer: `I would listen calmly to each teammate separately to understand what happened, then encourage a brief, respectful chat focused on clearing up the mix-up rather than placing blame, helping both agree on how to share updates smoothly going forward.`,
    };
    tpl.concept1 = {
      title: 'Skills Today vs Learning Mindset',
      question: 'When hiring for an entry-level role, how do you balance checking current skills against someone’s willingness to learn and grow?',
      promptContext: 'Checks thoughtful talent evaluation.',
      expectedKeyPoints: [
        'Verify core baseline skills needed to start comfortably',
        'Look closely for curiosity, coachability, and steady follow-through',
        'Tools evolve fast, so learning mindset determines long-term growth',
      ],
      modelAnswer: `You want enough baseline comfort with core tools to start smoothly, while putting big value on curiosity and coachability. Tools change quickly, and someone eager to ask questions and improve usually outgrows a fixed skill checklist.`,
    };
  } else if (s.includes('business analytics')) {
    tpl.tech1 = {
      title: 'Filtering Rows vs Summarizing Groups',
      question: 'In Excel or SQL, what is the simple difference between filtering rows (WHERE / Filter) and grouping data (GROUP BY / Pivot Table)?',
      promptContext: 'Foundational analytics question.',
      expectedKeyPoints: [
        'Filtering picks only the rows that match a condition (like one month or city)',
        'Grouping combines rows to get totals, counts, or averages per category',
        'Clear simple example',
      ],
      modelAnswer: `Filtering narrows down which rows you look at—such as keeping only orders from March. Grouping summarizes those rows into totals or averages by category—like showing total sales for each city in a Pivot Table or SQL GROUP BY.`,
    };
    tpl.tech2 = {
      title: 'Checking a 15% Dip in Weekly Logins',
      question: `If weekly user logins at ${company} drop by 15% compared to last week, what 3 simple things would you check in the data first?`,
      promptContext: 'Tests basic structured data curiosity.',
      expectedKeyPoints: [
        'Check if data tracking broke or stopped logging properly',
        'Check if the drop happened on one device (iOS/Android) or one city',
        'Check holidays, promotions, or recent app updates',
      ],
      modelAnswer: `First, I make sure the tracking report actually updated cleanly and was not a logging glitch. Second, I split the drop by phone type and city to see if it is isolated to one area. Third, I check whether last week had a special promo or holiday driving extra traffic.`,
    };
    tpl.scenario1 = {
      title: 'Simplifying a Crowded Dashboard Request',
      question: `A busy manager at ${company} asks you to put 20 different charts onto one dashboard page. How do you guide them toward something cleaner and easier to read?`,
      promptContext: 'Checks visual storytelling and stakeholder communication.',
      expectedKeyPoints: [
        'Ask which 3 or 4 decisions they make most often from the report',
        'Put top KPIs at the top and group extra details on separate tabs',
        'Keep visuals clean so key trends stand out immediately',
      ],
      modelAnswer: `I would ask which three decisions they need to make every Monday morning using this report. Then I would highlight those 3 or 4 main KPIs cleanly on the front view and place detailed supporting charts neatly in a secondary drill-down tab.`,
    };
    tpl.concept1 = {
      title: 'Correlation Does Not Mean Causation',
      question: 'With a quick everyday example, why does "two numbers moving together" (correlation) not automatically prove one caused the other?',
      promptContext: 'Simple statistical literacy check.',
      expectedKeyPoints: [
        'A hidden third factor (like summer weather) can move both numbers at once',
        'Jumping to causation without checking can lead to wrong business actions',
        'Experiments or deeper checks confirm real cause',
      ],
      modelAnswer: `Ice cream sales and sunglasses sales both rise in June—not because eating ice cream makes people buy sunglasses, but because warm sunny weather drives both. Checking for hidden outside factors stops teams from acting on coincidences.`,
    };
  } else if (s.includes('agri')) {
    tpl.tech1 = {
      title: 'Keeping Harvest Fresh From Farm to Store',
      question: 'Why do fresh fruits and vegetables lose quality fast after harvest, and what are 2 simple ways cold storage or quick packing helps?',
      promptContext: 'Easy agri supply chain basics.',
      expectedKeyPoints: [
        'Heat and rough handling speed up bruising and spoilage after picking',
        'Cooling produce quickly and using ventilated crates protects quality',
        'Faster direct transport reduces days sitting in storage',
      ],
      modelAnswer: `Once picked, fresh produce loses moisture and spoils quickly in warm weather or heavy sacks. Cooling produce near the farm shortly after harvest, packing it gently in clean plastic crates, and moving it swiftly in refrigerated vans keeps shelves fresh and cuts waste.`,
    };
    tpl.tech2 = {
      title: 'Helping Farmers Adopt New Agri-Products',
      question: `If ${company} introduces a new seed or crop nutrient, what 3 practical things help rural farmers feel confident trying it?`,
      promptContext: 'Simple 4A rural marketing intuition.',
      expectedKeyPoints: [
        'Affordable smaller pack sizes to test without big upfront risk',
        'Visible local farm demonstration plots showing real crop results',
        'Easy availability at nearby village dealers and clear local instructions',
      ],
      modelAnswer: `Farmers protect an entire season's income with every choice, so proof and affordability matter most. Offering smaller starter packs, running visible side-by-side demo plots in the village, and explaining clear dosage in the local language builds real trust.`,
    };
    tpl.scenario1 = {
      title: 'Rain Delays Scheduled Village Pickup',
      question: `Heavy rain hits a procurement belt right before ${company}’s scheduled crop collection. What simple steps do you take first?`,
      promptContext: 'Tests calm field coordination and communication.',
      expectedKeyPoints: [
        'Check crop moisture/safety and update farmers early about safe storage or pickup timing',
        'Check nearby unaffected clusters to balance supply',
        'Keep warehouse and sales teams informed',
      ],
      modelAnswer: `First, I check with field staff on safe storage and communicate updated pickup timings clearly to farmers so produce stays dry. Simultaneously, I coordinate with nearby unaffected collection centers to cover urgent retail orders smoothly.`,
    };
    tpl.concept1 = {
      title: 'How FPOs Help Smallholder Farmers',
      question: 'In simple words, how do Farmer Producer Organizations (FPOs) or farmer cooperatives help small farmers earn better value?',
      promptContext: 'Friendly agri-ecosystem conceptual check.',
      expectedKeyPoints: [
        'Pooling small harvests gives stronger bargaining power with buyers',
        'Buying seeds and fertilizers together lowers input costs',
        'Makes transport, grading, and bank access easier',
      ],
      modelAnswer: `Individually, a small farmer has little bargaining power and high transport costs per kilo. By joining an FPO, farmers pool their harvests to negotiate fairer prices directly with big buyers, share transport, and buy quality seeds together at bulk discounts.`,
    };
  } else if (s.includes('healthcare')) {
    tpl.tech1 = {
      title: 'Reducing Clinic Patient Wait Times',
      question: 'If an outpatient clinic keeps running 45 minutes behind schedule every morning, what are 2 simple operational steps that speed things up?',
      promptContext: 'Friendly healthcare flow question.',
      expectedKeyPoints: [
        'Complete registration and basic vitals before seeing the doctor',
        'Group quick follow-ups separately from longer new consultations',
        'Send polite delay alerts so lobbies stay calmer',
      ],
      modelAnswer: `Two easy improvements cut delays: completing digital check-in and routine vitals beforehand so doctors focus on consultation, and spacing quick 5-minute follow-ups evenly instead of stacking complex new visits back-to-back.`,
    };
    tpl.tech2 = {
      title: 'Inpatient vs Outpatient & Bed Turnover',
      question: 'What is the simple difference between inpatient and outpatient care, and why does faster morning room cleaning help the whole hospital?',
      promptContext: 'Accessible hospital operations check.',
      expectedKeyPoints: [
        'Outpatient visits happen same-day without overnight stay; inpatient involves overnight admission',
        'Fast morning room cleaning opens beds sooner for emergency or surgery patients',
        'Reduces lobby and ER crowding',
      ],
      modelAnswer: `Outpatient care means visiting for tests or consultation and going home the same day, while inpatient care means staying overnight in a hospital bed. Finishing morning discharges and alerting housekeeping early frees clean beds right when afternoon emergency admissions arrive.`,
    };
    tpl.scenario1 = {
      title: 'Helping an Anxious Family During Discharge',
      question: `A patient’s family at ${company} is stressed because insurance paperwork is delaying discharge by two hours. How do you support them calmly?`,
      promptContext: 'Checks empathy, communication, and quick follow-through.',
      expectedKeyPoints: [
        'Listen warmly, apologize for the wait, and offer a comfortable seating area',
        'Check directly with the billing/insurance desk on what document is pending',
        'Give honest updates every 20–30 minutes until resolved',
      ],
      modelAnswer: `I would listen with genuine empathy, apologize for the stressful wait, and invite them to relax in a comfortable lounge. Then I personally check with the billing and doctor teams to resolve any missing signature right away and give the family clear updates until everything clears.`,
    };
    tpl.concept1 = {
      title: 'Everyday Patient Safety Habits',
      question: 'What are 2 simple everyday hospital habits—such as checking patient IDs or hand hygiene—that keep patients safe from avoidable mistakes?',
      promptContext: 'Friendly patient-safety fundamentals check.',
      expectedKeyPoints: [
        'Always verify two patient identifiers (name + date of birth/ID) before medicine or tests',
        'Strict hand hygiene between every patient visit',
        'Double-checking similar-looking medication labels',
      ],
      modelAnswer: `Always checking two patient identifiers—like full name and date of birth—before giving medicine prevents mix-ups, while consistent hand washing between every visit dramatically lowers hospital infections.`,
    };
  } else if (s.includes('supply chain')) {
    tpl.tech1 = {
      title: 'Too Much Stock vs Running Out',
      question: 'What goes wrong when a warehouse keeps way too much inventory, versus keeping too little? How do planners find a practical middle ground?',
      promptContext: 'Clear foundational supply chain check.',
      expectedKeyPoints: [
        'Excess stock ties up cash, fills shelf space, and risks expiry or damage',
        'Too little stock causes stockouts and unhappy customers',
        'Keep extra safety stock mainly for fast-selling reliable items',
      ],
      modelAnswer: `Too much stock freezes company cash and risks goods spoiling or going out of season, while too little leaves shelves empty when customers want to buy. Planners balance both by checking recent sales trends and keeping a safety buffer mainly on popular best-sellers.`,
    };
    tpl.tech2 = {
      title: 'Choosing Speed vs Cost in Shipping',
      question: `When sending goods for ${company}, how do you decide between slower, cheaper ground/ocean shipping versus faster, pricier express or air delivery?`,
      promptContext: 'Simple transportation trade-off question.',
      expectedKeyPoints: [
        'Use affordable ground/ocean shipping for regular planned replenishment',
        'Reserve fast air or express shipping for urgent shortages, perishable items, or high-value promises',
        'Plan orders early so expensive rush shipping is rarely needed',
      ],
      modelAnswer: `For steady, planned stock replenishment, affordable ground or ocean freight keeps per-unit costs low. Express or air freight makes sense only for urgent shortages or perishable items where running out would cost far more than the extra shipping fee.`,
    };
    tpl.scenario1 = {
      title: 'Handling a 3-Day Supplier Delay',
      question: `A supplier calls to warn that your shipment of popular items for ${company} will arrive 3 days late. What simple steps do you take first?`,
      promptContext: 'Checks calm supply triage and communication.',
      expectedKeyPoints: [
        'Check existing stock on hand to see which locations run low first',
        'Reallocate inventory from well-stocked branches if possible',
        'Alert sales and store teams early so expectations stay clear',
      ],
      modelAnswer: `First, I check our current inventory across locations to see how many days of cover remain. Next, I inform store and sales teams early and move extra units from slower branches to high-demand spots to bridge the 3-day gap smoothly.`,
    };
    tpl.concept1 = {
      title: 'Why Sales & Warehouse Teams Need to Talk',
      question: 'What happens if the Marketing/Sales team launches a big 50% weekend discount without telling the Warehouse or Supply Chain team first?',
      promptContext: 'Intuitive S&OP communication check.',
      expectedKeyPoints: [
        'Warehouse runs out of stock suddenly or falls behind on packing',
        'Customers face delayed deliveries and cancelled orders',
        'Quick weekly planning between sales and ops prevents surprises',
      ],
      modelAnswer: `If promotions launch without warning the warehouse, orders spike overnight, shelves empty out, and packing teams get overwhelmed—leading to late deliveries. Simple weekly alignment between sales and supply chain keeps stock and staffing ready ahead of promos.`,
    };
  } else if (s.includes('operations')) {
    tpl.tech1 = {
      title: 'Spotting & Fixing a Process Bottleneck',
      question: 'Imagine a busy coffee counter where taking orders takes 20 seconds, making espresso takes 90 seconds, and handing out takes 15 seconds. Which step is the bottleneck, and how can you speed up the line?',
      promptContext: 'Easy everyday operations intuition question.',
      expectedKeyPoints: [
        'Making espresso (90s) is the slowest step / bottleneck',
        'Total line speed cannot move faster than the bottleneck',
        'Fix: add another barista/machine during rush hour or pre-prep common steps',
      ],
      modelAnswer: `The espresso machine at 90 seconds is the bottleneck capping the whole counter. Even if cashiers move faster, cups still pile up waiting for espresso. During morning rush, assigning a second teammate to prep milk/cups or running a second group head boosts overall speed.`,
    };
    tpl.tech2 = {
      title: 'Simple Workplace Organization (5S)',
      question: 'How does keeping tools, labels, and packing supplies neatly organized and labeled at a workstation save time and reduce errors?',
      promptContext: 'Checks intuitive Lean 5S understanding.',
      expectedKeyPoints: [
        'Staff stop wasting minutes hunting for tape, scanners, or parts',
        'Missing or damaged tools stand out immediately',
        'Workstations feel safer, calmer, and easier for new hires to learn',
      ],
      modelAnswer: `When every tool has a clearly labeled spot right within arm's reach, workers stop wasting minutes searching across tables, make fewer packing mistakes, and new teammates can learn the station cleanly on Day 1.`,
    };
    tpl.scenario1 = {
      title: 'Shifting Help During an Order Spike',
      question: `Online orders at ${company} jump 30% higher today, and boxes are piling up at the packing table while receiving is already done. What do you do?`,
      promptContext: 'Tests simple capacity balancing.',
      expectedKeyPoints: [
        'Temporarily move available staff from finished receiving area to help pack',
        'Prioritize express/same-day orders first',
        'Keep everyone focused and calm',
      ],
      modelAnswer: `Since receiving is caught up and packing is backed up, I would temporarily rotate cross-trained teammates from receiving to the packing line and clear urgent same-day orders first so customer promises stay on schedule.`,
    };
    tpl.concept1 = {
      title: 'Continuous Improvement & Frontline Ideas',
      question: 'In simple words, what does "continuous improvement" (Kaizen) mean, and why are small ideas from everyday workers so valuable?',
      promptContext: 'Friendly Lean culture check.',
      expectedKeyPoints: [
        'Making lots of small, steady improvements every week rather than waiting for big overhauls',
        'Frontline workers see tiny daily frustrations managers miss',
        'Small tweaks add up to big time and quality gains',
      ],
      modelAnswer: `Continuous improvement means encouraging small, practical fixes every week instead of waiting for huge expensive changes. Frontline staff spot everyday delays—like moving a printer closer to the packing bench—that quickly save hours across a month.`,
    };
  }

  const orderedSeeds: {
    num: number;
    cat: VirtualQuestionCategory;
    seed: PlanSeedQuestion;
    ctx: string;
    sec: number;
  }[] = [
    { num: 1, cat: 'Technical', seed: tpl.tech1, ctx: `Entry-level ${targetRole} fundamentals · ${companyMeta.label}`, sec: 120 },
    { num: 2, cat: 'Technical', seed: tpl.tech2, ctx: `Practical ${specialization} problem check · ${companyMeta.label}`, sec: 120 },
    { num: 3, cat: 'Scenario-based', seed: tpl.scenario1, ctx: `Workplace scenario · ${companyMeta.label}`, sec: 110 },
    { num: 4, cat: 'Scenario-based', seed: tpl.scenario2, ctx: `Team alignment scenario · ${companyMeta.label}`, sec: 110 },
    { num: 5, cat: 'Attitude-based', seed: tpl.attitude1, ctx: `Coachability & growth mindset · ${companyMeta.label}`, sec: 100 },
    { num: 6, cat: 'Attitude-based', seed: tpl.attitude2, ctx: `Adaptability & ownership · ${companyMeta.label}`, sec: 100 },
    { num: 7, cat: 'Placement & Company', seed: tpl.placement1, ctx: `${company} motivation & role fit`, sec: 105 },
    { num: 8, cat: 'Placement & Company', seed: tpl.placement2, ctx: `First 90 days readiness · ${companyMeta.label}`, sec: 105 },
    { num: 9, cat: 'Conceptual', seed: tpl.concept1, ctx: `Plain-language ${specialization} clarity · ${companyMeta.label}`, sec: 110 },
    { num: 10, cat: 'Conceptual', seed: tpl.concept2, ctx: `Quality & execution habits · ${companyMeta.label}`, sec: 110 },
  ];

  const stamp = Date.now();
  return orderedSeeds.map(({ num, cat, seed, ctx, sec }) => {
    const rawSentences = stripCategoryPrefix(seed.question)
      .replace(/\s+/g, ' ')
      .trim()
      .split(/(?<=[.?!])\s+/);
    const conciseQuestion = rawSentences.slice(0, 2).join(' ');
    const guide = buildTailoredRecruiterGuide({
      specialization,
      role: targetRole,
      companyType: companyMeta.id,
      baseKeyPoints: seed.expectedKeyPoints,
      baseAnswer: seed.modelAnswer,
      questionCategory: cat,
      questionText: conciseQuestion,
    });

    return {
      id: `vplan_local_${stamp}_${num}`,
      questionNumber: num,
      category: cat,
      title: stripCategoryPrefix(seed.title),
      question: conciseQuestion,
      promptContext: seed.promptContext,
      expectedKeyPoints: guide.keyPointsExpected,
      modelAnswer: guide.sampleStrongAnswer,
      companyContext: ctx,
      recommendedSeconds: sec,
    };
  });
}

interface VariantSeed {
  category: VirtualQuestionCategory;
  title: string;
  question: string;
  promptContext: string;
  expectedKeyPoints: string[];
  modelAnswer: string;
}

function getDomainVariantSeeds(
  specialization: string,
  targetRole: string,
  company: string
): VariantSeed[] {
  const s = specialization.toLowerCase();
  const adaptive: VariantSeed[] = [
    {
      category: 'Technical',
      title: 'Choosing Between Speed & Depth',
      question: `When working on a ${targetRole} task with a tight 24-hour deadline, how do you decide which checks are essential versus what can wait for a second pass?`,
      promptContext: `Evaluates practical prioritization and core ${specialization} rigor.`,
      expectedKeyPoints: [
        'Protects accuracy on core outputs or user-facing steps first',
        'Documents any deferred nice-to-have polish transparently',
        'Validates final deliverables with a quick sanity check',
      ],
      modelAnswer: `I protect accuracy on the core deliverable first—checking numbers, logic, or main edge cases that impact the final decision. Anything purely cosmetic waits until the essentials are verified, and I note what can be refined in v2 so expectations stay clear.`,
    },
    {
      category: 'Technical',
      title: 'Validating Unfamiliar Data or Inputs',
      question: `Suppose someone hands you an unfamiliar ${specialization} file or report to build on as a ${targetRole}. What 2 quick checks do you run before trusting it?`,
      promptContext: `Tests practical verification habits before acting on inputs.`,
      expectedKeyPoints: [
        'Checks definitions, units, dates, or assumptions upfront',
        'Spots missing values, outliers, or broken links right away',
        'Confirms context with the person who shared it',
      ],
      modelAnswer: `First, I verify basic definitions and date ranges so I know exactly what each metric represents. Second, I scan for blanks, outliers, or totals that look off before building any conclusions on top of it.`,
    },
    {
      category: 'Scenario-based',
      title: 'Unclear Scope Mid-Project',
      question: `Halfway through a ${targetRole} deliverable for ${company}, you realize two stakeholders expect completely different outputs. What is your next move?`,
      promptContext: `Assesses proactive alignment and calm stakeholder communication.`,
      expectedKeyPoints: [
        'Pauses rework early and summarizes the two interpretations concisely',
        'Brings both stakeholders onto a quick 10-minute alignment check',
        'Confirms the agreed scope in writing afterward',
      ],
      modelAnswer: `Rather than guessing and redoing work later, I pause right away, write down the two options in two bullet points, and ask both stakeholders for a quick 10-minute alignment check so everyone agrees on the exact output.`,
    },
    {
      category: 'Scenario-based',
      title: 'Spotting a Risk Before Launch',
      question: `Right before wrapping up a team milestone at ${company}, you spot an overlooked issue that could delay handoff by a day. How do you communicate it?`,
      promptContext: `Tests accountability, early escalation, and solution focus.`,
      expectedKeyPoints: [
        'Raises the flag immediately instead of hiding it',
        'Brings 1–2 practical mitigation options along with the issue',
        'Gives a realistic revised timeline',
      ],
      modelAnswer: `I share the risk right away rather than hoping it resolves itself—explaining clearly what slipped, proposing one workaround to protect key deliverables, and giving an honest timeline to fix the rest.`,
    },
    {
      category: 'Attitude-based',
      title: 'Picking Up an Unfamiliar Tool Quickly',
      question: `Tell me about a time you had to learn a new tool, framework, or method quickly for a class or project. How did you get up to speed?`,
      promptContext: `Checks self-directed learning speed and resourcefulness.`,
      expectedKeyPoints: [
        'Started with official docs or a focused small example',
        'Applied it immediately on a real mini-task',
        'Asked targeted questions once stuck',
      ],
      modelAnswer: `When I needed to learn a new workflow for a project in two days, I skipped long tutorials, built a tiny working example from official documentation in the first hour, and asked a teammate specific questions once I hit real edge cases.`,
    },
    {
      category: 'Attitude-based',
      title: 'Owning & Fixing a Mistake',
      question: `Describe a small mistake you made on a team assignment or internship task. How did you fix it and prevent it from happening again?`,
      promptContext: `Assesses integrity, ownership, and continuous improvement.`,
      expectedKeyPoints: [
        'Owns the mistake directly without blaming teammates',
        'Fixes the immediate issue cleanly',
        'Adds a simple personal checklist to avoid repeats',
      ],
      modelAnswer: `On a group submission, I once uploaded an older draft file by mistake. As soon as I caught it, I informed my teammates, replaced it with the verified final copy, and started naming files with dates and running a quick pre-upload check.`,
    },
    {
      category: 'Placement & Company',
      title: 'Standout Day-1 Strength',
      question: `If you join ${company} as a ${targetRole}, what is one reliable habit teammates would notice about working with you in your very first month?`,
      promptContext: `Checks self-awareness and dependable entry-level work ethic.`,
      expectedKeyPoints: [
        'Names a concrete habit like clear notes, early risk alerts, or double-checking work',
        'Connects the habit to helping the team move faster',
        'Sounds grounded and authentic',
      ],
      modelAnswer: `Teammates would notice clear, dependable follow-through—I write down action items right after meetings, check my work before sharing, and surface blockers early with possible options rather than waiting until a deadline.`,
    },
    {
      category: 'Placement & Company',
      title: 'Handling Repetitive Foundational Work',
      question: `Entry-level ${targetRole} roles often mix exciting projects with routine weekly reporting or cleanup. How do you stay engaged during routine work?`,
      promptContext: `Tests realistic workplace expectations and steady reliability.`,
      expectedKeyPoints: [
        'Understands routine tasks keep the team running smoothly',
        'Looks for small ways to streamline or spot patterns in the routine data',
        'Maintains high accuracy consistently',
      ],
      modelAnswer: `I view routine tasks as how you earn trust and spot real patterns in ${specialization}. Keeping quality sharp—and looking for small templates or shortcuts that save the team 20 minutes each week—keeps even repetitive work meaningful.`,
    },
    {
      category: 'Conceptual',
      title: 'Trade-Off Between Two Good Options',
      question: `In ${specialization}, how do you compare two workable solutions when one saves money today and the other saves time every week going forward?`,
      promptContext: `Checks clear trade-off framing and long-term business sense.`,
      expectedKeyPoints: [
        'Estimates ongoing weekly savings vs upfront cost',
        'Considers team bandwidth and urgency right now',
        'Recommends a practical phased choice',
      ],
      modelAnswer: `I compare the recurring weekly hours saved over three to six months against today's upfront cost. If the team is stretched thin every week, investing slightly more upfront pays back fast; otherwise, starting lean and upgrading once volume grows makes more sense.`,
    },
    {
      category: 'Conceptual',
      title: 'Spotting Root Causes vs Symptoms',
      question: `Why is fixing the root cause of a recurring ${specialization} issue more effective than applying a quick patch every week, and how do you tell the two apart?`,
      promptContext: `Tests structured root-cause thinking.`,
      expectedKeyPoints: [
        'Patches hide symptoms briefly while errors keep repeating',
        'Root-cause checks ask "why" a few times to trace the upstream trigger',
        'Balances a fast fix today with a permanent upstream improvement',
      ],
      modelAnswer: `A quick patch stops today's fire, but the same error returns next Monday unless you fix what triggered it upstream. I ask "why did this happen?" two or three levels back—applying a quick fix to keep users happy today, then addressing the upstream cause.`,
    },
  ];

  const trackExtras: VariantSeed[] = [];

  if (s.includes('software') || s.includes('tech')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Debugging an Intermittent Failure',
        question: 'A feature works smoothly on your laptop but fails for some users in production. What are the first 3 things you check to narrow down the cause?',
        promptContext: 'Tests systematic, calm entry-level debugging habits.',
        expectedKeyPoints: [
          'Check server/browser logs and exact error messages first',
          'Compare environment differences (env vars, data edge cases, browser/device)',
          'Try reproducing cleanly with minimal steps',
        ],
        modelAnswer: `First, I inspect logs and network responses to see the exact error rather than guessing. Second, I check what differs between my laptop and production—such as missing environment variables, larger data, or specific browsers—and write a minimal reproduction step.`,
      },
      {
        category: 'Technical',
        title: 'SQL Index & Slow Query Intuition',
        question: 'In simple words, why does searching a million-row database table get slow without an index, and when can adding too many indexes become a downside?',
        promptContext: 'Checks practical database awareness.',
        expectedKeyPoints: [
          'Without an index the database scans every row like reading a book without a table of contents',
          'Indexes speed up reads/lookups dramatically',
          'Too many indexes slow down inserts/updates and use extra storage',
        ],
        modelAnswer: `An index works like the index at the back of a textbook—it lets the database jump right to matching rows instead of scanning all million rows one by one. However, every insert or update also has to update those indexes, so adding unnecessary indexes slows down writes.`,
      },
      {
        category: 'Scenario-based',
        title: 'API Breaking Change With Frontend',
        question: `Suppose a backend teammate at ${company} renames a JSON field in an API response without telling you, and your screen suddenly shows blank cards. How do you spot and prevent that?`,
        promptContext: 'Checks full-stack debugging and team contract communication.',
        expectedKeyPoints: [
          'Inspect Network tab / API payload to confirm exact field names',
          'Coordinate cleanly with backend teammate and add safe fallback checks',
          'Share simple API contract notes or TypeScript types',
        ],
        modelAnswer: `Checking the browser Network tab immediately confirms the renamed JSON key. I would add a safe guard so the UI never crashes on missing fields, coordinate with my teammate on a shared TypeScript interface, and keep both sides aligned on future API edits.`,
      },
      {
        category: 'Conceptual',
        title: 'Authentication vs Authorization',
        question: 'With a quick everyday example, explain the difference between Authentication and Authorization in an application.',
        promptContext: 'Checks clean security fundamentals in plain terms.',
        expectedKeyPoints: [
          'Authentication verifies who you are (login / password / token)',
          'Authorization checks what actions or data you are allowed to access',
          'Clear everyday analogy (e.g., office badge vs room permissions)',
        ],
        modelAnswer: `Authentication proves who you are—like showing your ID badge at an office front desk when logging in. Authorization checks what you are allowed to do once inside—like whether your badge opens only your team floor or also the finance vault.`,
      }
    );
  } else if (s.includes('ai') || s.includes('data science')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Handling Imbalanced Classes',
        question: 'Suppose only 2% of transactions in a dataset are fraud and 98% are normal. Why is plain "98% accuracy" misleading, and what metric helps more?',
        promptContext: 'Checks real-world evaluation intuition beyond accuracy.',
        expectedKeyPoints: [
          'Guessing "not fraud" every time gives 98% accuracy while catching zero fraud',
          'Use Precision, Recall, or F1-score to check how well fraud cases are caught',
          'Balance false alarms against missed fraud cases',
        ],
        modelAnswer: `A lazy model that predicts "normal" for every single case hits 98% accuracy yet fails completely at catching fraud. Tracking Recall, Precision, and F1-score shows how many actual fraud cases we caught versus false alarms.`,
      },
      {
        category: 'Technical',
        title: 'Preventing Data Leakage',
        question: 'In simple words, what is "data leakage" when building a predictive model, and why can it make a test score look unrealistically high?',
        promptContext: 'Checks clean ML hygiene awareness.',
        expectedKeyPoints: [
          'Information from the future or test set accidentally leaks into training',
          'Model cheats using clues that would not exist at prediction time',
          'Fit scalers/encoders only on training data before transforming test data',
        ],
        modelAnswer: `Data leakage happens when clues from the test set or future outcomes sneak into training—like scaling using the whole dataset before splitting. The model looks brilliant in testing because it saw hints it will never have in real life.`,
      },
      {
        category: 'Scenario-based',
        title: 'Model Drift After Launch',
        question: `Two months after deploying a demand forecast model at ${company}, predictions start missing real numbers more often. What simple reasons would you investigate?`,
        promptContext: 'Tests practical post-launch monitoring intuition.',
        expectedKeyPoints: [
          'Check if customer behavior, pricing, or seasonality shifted',
          'Verify input data pipelines have not broken or changed format',
          'Retrain on fresher recent data',
        ],
        modelAnswer: `First, I verify the incoming data feed hasn't broken or introduced missing columns. Second, I check whether customer habits, promotions, or seasons shifted since training—and retrain the model on recent months if patterns evolved.`,
      },
      {
        category: 'Conceptual',
        title: 'Explainability vs Accuracy Trade-Off',
        question: 'Why might a bank or healthcare team pick a simpler, easy-to-explain model over a complex "black-box" model that scores 2% higher?',
        promptContext: 'Checks practical AI judgment and trust awareness.',
        expectedKeyPoints: [
          'Regulators, doctors, or loan officers need clear reasons behind decisions',
          'Easier to spot bias or catch weird edge-case failures',
          'Simpler models are cheaper and easier to maintain',
        ],
        modelAnswer: `In banking or healthcare, people must explain why an application was rejected or a risk flagged. A slightly simpler, transparent model earns stakeholder trust, passes audits cleanly, and makes unusual errors much easier to spot.`,
      }
    );
  } else if (s.includes('product')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Spotting Vanity vs Actionable Metrics',
        question: 'What is the difference between a "vanity metric" like total app downloads and an actionable product metric you would actually share weekly?',
        promptContext: 'Checks sharp product analytics thinking.',
        expectedKeyPoints: [
          'Total downloads only rise and do not show if people stay or get value',
          'Actionable metrics like weekly active users or task completion guide decisions',
          'Ties metrics directly to user retention or core value',
        ],
        modelAnswer: `Total downloads always go up even if everyone uninstalls the next day, so it hides real problems. Actionable metrics like Day-7 retention or how many users finish their first core task tell us whether the product truly helps people.`,
      },
      {
        category: 'Scenario-based',
        title: 'Handling a Loud Single Customer Request',
        question: `One important customer at ${company} asks for a very specific custom button that no other user has requested. How do you respond without building bloat?`,
        promptContext: 'Tests customer empathy paired with roadmap discipline.',
        expectedKeyPoints: [
          'Dig beneath the request to understand the underlying workflow problem',
          'Check how many other users face the same bottleneck',
          'Look for a clean general improvement or workaround first',
        ],
        modelAnswer: `I thank them and ask what daily frustration led to the button request. Often the underlying need can be solved cleanly for all users—or with a simple existing workflow—without cluttering the product with one-off features.`,
      },
      {
        category: 'Conceptual',
        title: 'Validating With a Low-Cost Prototype',
        question: 'Before asking engineers to spend three weeks coding a new feature, what is one fast, low-cost way to test whether users actually want it?',
        promptContext: 'Checks lean product discovery habits.',
        expectedKeyPoints: [
          'Show clickable mockups or Figma wireframes to 5–8 target users',
          'Run a simple survey or lightweight concierge test',
          'Watch behavior rather than relying on polite compliments',
        ],
        modelAnswer: `Showing a simple clickable mockup to five real users—and watching whether they know what to click and where it fits their week—takes two days instead of three weeks of coding and catches big usability flaws early.`,
      }
    );
  } else if (s.includes('design') || s.includes('ui/ux')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Designing Empty & Error States',
        question: 'Why do thoughtful designers spend time on "empty states" (when a list has zero items yet) and clear error messages instead of only designing the perfect happy path?',
        promptContext: 'Tests practical end-to-end UX care.',
        expectedKeyPoints: [
          'First-time users often land on empty screens and need clear guidance',
          'Friendly, specific error messages help users recover instead of quitting',
          'Prevents confusion and support tickets',
        ],
        modelAnswer: `Almost every brand-new user sees an empty state before adding their first item. A clear empty screen with a helpful prompt and one primary button guides them immediately, while plain-language error messages help users fix typos calmly instead of abandoning the form.`,
      },
      {
        category: 'Scenario-based',
        title: 'Balancing Visual Polish With Engineering Time',
        question: `An engineer at ${company} says a custom animation you designed will delay launch by a full week. How do you collaborate on a smart compromise?`,
        promptContext: 'Checks pragmatic designer-developer partnership.',
        expectedKeyPoints: [
          'Asks which visual detail drives most of the user clarity',
          'Ships a clean standard transition for launch and saves custom polish for later',
          'Respects launch timelines while protecting core usability',
        ],
        modelAnswer: `I ask what makes the animation heavy to build and check whether a simple standard CSS transition achieves 90% of the visual clarity right away. That keeps the user experience smooth on launch day without holding up engineering.`,
      },
      {
        category: 'Conceptual',
        title: 'Information Hierarchy on Crowded Screens',
        question: 'When a dashboard screen feels crowded with text, numbers, and buttons, what 3 simple layout levers restore clarity without deleting useful data?',
        promptContext: 'Checks fundamental visual hierarchy command.',
        expectedKeyPoints: [
          'Clear font size and weight contrast between primary takeaway and details',
          'Generous whitespace and consistent grouping',
          'Tuck secondary details behind tabs or progressive disclosure',
        ],
        modelAnswer: `First, strengthen size and weight contrast so the main number pops immediately. Second, group related metrics cleanly with breathing room instead of extra borders. Third, move secondary breakdowns into clean expandable sections so the main view breathes.`,
      }
    );
  } else if (s.includes('consulting') || s.includes('strategy')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Quick Market Sizing Approach',
        question: 'Without looking up Google, how would you break down estimating how many cups of coffee are sold each day around a major university campus?',
        promptContext: 'Checks calm, structured back-of-the-envelope reasoning.',
        expectedKeyPoints: [
          'Starts with total campus population (students + staff)',
          'Splits into coffee drinkers % and average cups per day',
          'Sanity-checks the final number against local cafés',
        ],
        modelAnswer: `I would start with total daily campus population—say 15,000 students and staff—estimate what share buy coffee on campus versus bringing from home, multiply by average daily cups, and sanity-check whether nearby cafés could realistically serve that volume.`,
      },
      {
        category: 'Scenario-based',
        title: 'Working With Incomplete Client Data',
        question: `During a short project at ${company}, the client cannot share exact store-level sales until next week, yet you need a draft view by Friday. How do you move forward?`,
        promptContext: 'Tests resourcefulness and transparent assumptions.',
        expectedKeyPoints: [
          'Uses available regional averages or proxy benchmarks transparently',
          'Clearly labels assumptions so they are easy to swap once real data arrives',
          'Avoids stalling progress waiting for perfect inputs',
        ],
        modelAnswer: `I build the structure using clear proxy averages or last quarter's regional numbers, label every assumption explicitly on the slide, and highlight what will change once next week's store data plugs in—so momentum stays on track.`,
      },
      {
        category: 'Conceptual',
        title: 'MECE Problem Structuring',
        question: 'Why does breaking a business problem into non-overlapping buckets (MECE) help a team analyze faster and miss fewer blind spots?',
        promptContext: 'Checks practical structured-thinking clarity.',
        expectedKeyPoints: [
          'Non-overlapping buckets prevent teammates from duplicating work',
          'Covering all major drivers ensures critical causes aren’t overlooked',
          'Makes dividing research across a team effortless',
        ],
        modelAnswer: `Separating a problem into clean, distinct buckets—like Revenue Drivers versus Cost Drivers—means two teammates don't waste hours researching the same thing, and the team immediately spots if an entire area was missed.`,
      }
    );
  } else if (s.includes('finance')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Budget vs Actual Variance Check',
        question: 'When comparing actual monthly expenses against budget and seeing a 20% overspend in marketing, what 2 questions do you ask before flagging it as bad news?',
        promptContext: 'Checks practical FP&A variance intuition.',
        expectedKeyPoints: [
          'Was it just a timing shift (paying an invoice earlier than planned)?',
          'Did the extra spend bring higher revenue or better ROI alongside it?',
          'Separates one-time items from recurring monthly increases',
        ],
        modelAnswer: `First, I check if it is simply a timing shift—like paying an annual software invoice this month instead of next. Second, I check if higher marketing spend drove stronger sales, because profitable growth differs completely from unbudgeted waste.`,
      },
      {
        category: 'Technical',
        title: 'Working Capital in Plain English',
        question: 'In simple words, what is Working Capital, and why does collecting customer invoices faster help a growing business?',
        promptContext: 'Checks everyday corporate finance intuition.',
        expectedKeyPoints: [
          'Working capital is short-term operating cash tied up in receivables and inventory minus payables',
          'Collecting receivables faster puts usable cash back in the bank sooner',
          'Reduces need for short-term borrowing',
        ],
        modelAnswer: `Working capital reflects the cash needed to run daily operations—money owed by customers plus inventory waiting to be sold, minus bills owed to suppliers. Collecting customer payments faster frees up cash immediately so the company can fund growth without borrowing extra.`,
      },
      {
        category: 'Scenario-based',
        title: 'Explaining Financial Numbers to Non-Finance Teams',
        question: `A project manager at ${company} feels frustrated that finance paused their software purchase. How do you explain the budget trade-off constructively?`,
        promptContext: 'Checks calm cross-functional finance partnering.',
        expectedKeyPoints: [
          'Listens to why the tool matters for their team’s output',
          'Shares the overall budget limit transparently without sounding rigid',
          'Explores timing options, smaller starter tiers, or offsetting savings',
        ],
        modelAnswer: `I first ask what problem the tool solves for their team so they feel heard. Then I explain our quarterly budget cap clearly and brainstorm practical paths—like starting with a pilot license or shifting funds from an underused subscription.`,
      },
      {
        category: 'Conceptual',
        title: 'Fixed vs Variable Costs',
        question: 'With an everyday business example, what is the difference between a fixed cost and a variable cost, and why does that split matter when sales drop?',
        promptContext: 'Checks foundational cost structure clarity.',
        expectedKeyPoints: [
          'Fixed costs stay steady regardless of units sold (e.g., store rent)',
          'Variable costs move directly with volume (e.g., raw ingredients, shipping boxes)',
          'High fixed costs create bigger risk when revenue dips',
        ],
        modelAnswer: `For a bakery, monthly shop rent is a fixed cost—you pay it whether you sell 10 cakes or 500—while flour and cake boxes are variable costs tied to each order. Knowing that split helps predict how fast profit drops during a slow month.`,
      }
    );
  } else if (s.includes('marketing')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Organic vs Paid Growth Balance',
        question: 'In simple words, when should a young brand lean on paid ads versus building organic content, and how do the two support each other?',
        promptContext: 'Checks practical channel mix awareness.',
        expectedKeyPoints: [
          'Paid ads deliver quick reach and fast message testing',
          'Organic content and SEO build lasting trust and lower long-term cost',
          'Winning organic stories often make the strongest paid ads',
        ],
        modelAnswer: `Paid ads give fast visibility and let you test headlines in days, while helpful organic posts and search guides build compounding trust without paying per click. Often the smartest move is boosting organic posts that already resonated naturally.`,
      },
      {
        category: 'Scenario-based',
        title: 'Handling Negative Customer Comments',
        question: `A new campaign for ${company} gets positive reach, but several users comment about slow delivery times under the post. How do you handle it?`,
        promptContext: 'Checks brand voice, empathy, and ops coordination.',
        expectedKeyPoints: [
          'Responds politely and publicly acknowledges their concern without deleting fair feedback',
          'Moves order-specific help to DM/support while alerting operations',
          'Uses real customer feedback to adjust ad promises if needed',
        ],
        modelAnswer: `I would reply calmly and empathetically right in the comments, invite affected buyers to DM their order ID for quick support, and flag the spike to customer ops immediately so we resolve the bottleneck instead of hiding comments.`,
      },
      {
        category: 'Conceptual',
        title: 'Retention vs Pure Acquisition',
        question: 'Why do experienced marketers care just as much about keeping existing customers happy (retention) as winning brand-new clicks?',
        promptContext: 'Checks unit-economics intuition in marketing.',
        expectedKeyPoints: [
          'Repeat buyers cost far less to reach than cold prospects',
          'Happy customers refer friends organically',
          'High churn wastes ad spend ("leaky bucket")',
        ],
        modelAnswer: `Pouring ad budget into new clicks while existing buyers leave after one purchase is like filling a leaky bucket. Retaining satisfied customers lowers repeat acquisition cost and creates organic word-of-mouth referrals.`,
      }
    );
  } else if (s.includes('human resources') || s.includes('hr')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Writing Inclusive, Clear Job Descriptions',
        question: 'What are 2 simple improvements that make a campus or entry-level job posting attract stronger, more diverse applicants?',
        promptContext: 'Checks practical talent acquisition hygiene.',
        expectedKeyPoints: [
          'Separate true must-have skills from nice-to-haves',
          'Use clear plain language about daily work instead of buzzwords',
          'Explain growth, training, and application steps upfront',
        ],
        modelAnswer: `Keeping must-have qualifications realistic—splitting true essentials from nice-to-haves—stops qualified applicants from self-filtering out, while describing actual first-90-day projects in plain words attracts candidates genuinely excited by the work.`,
      },
      {
        category: 'Scenario-based',
        title: 'Improving Candidate Experience After Rejection',
        question: `A strong finalist candidate at ${company} narrowly misses an offer after three interview rounds. How should HR close the loop respectfully?`,
        promptContext: 'Checks employer branding and candidate empathy.',
        expectedKeyPoints: [
          'Shares a prompt, personal update rather than silence or generic delay',
          'Offers brief constructive feedback if appropriate',
          'Keeps the door warm for future roles',
        ],
        modelAnswer: `Someone who invested three rounds deserves a timely, respectful phone call or thoughtful personal note thanking them, sharing one honest growth tip where appropriate, and inviting them to stay connected for upcoming openings.`,
      },
      {
        category: 'Conceptual',
        title: 'Measuring Pulse Surveys Thoughtfully',
        question: 'If an employee survey shows low scores on "career clarity," why is sharing next steps quickly more important than running another survey?',
        promptContext: 'Checks trust and action-oriented people ops thinking.',
        expectedKeyPoints: [
          'Employees lose trust if feedback disappears without action',
          'Even one small visible improvement shows leadership listened',
          'Clear action loops boost future survey participation',
        ],
        modelAnswer: `Nothing hurts survey trust faster than asking for honest feedback and doing nothing visible afterward. Picking one clear action—like hosting monthly growth-path Q&As—and sharing "you said, we did" keeps people engaged.`,
      }
    );
  } else if (s.includes('business analytics')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Mean vs Median With Outliers',
        question: 'When reporting typical customer order value or employee salaries, why is Median often safer than Average (Mean) when a few extreme numbers exist?',
        promptContext: 'Checks practical statistical intuition.',
        expectedKeyPoints: [
          'A few huge outliers pull the Mean upward and distort the typical case',
          'Median finds the true middle value and resists outliers',
          'Checking both shows whether skew exists',
        ],
        modelAnswer: `One massive corporate order can pull the average up so it looks like every customer spends $500 when most spend $40. The median sits right in the middle of sorted values, showing what a truly typical order looks like.`,
      },
      {
        category: 'Scenario-based',
        title: 'Handling Conflicting Metric Definitions',
        question: `Sales and Finance at ${company} define "Active Customer" differently, causing dashboard numbers not to match. How do you help resolve it?`,
        promptContext: 'Tests data governance and calm alignment.',
        expectedKeyPoints: [
          'Documents both current formulas side by side neutrally',
          'Facilitates agreement on one official definition for shared reports',
          'Labels dashboards clearly so nobody misreads figures',
        ],
        modelAnswer: `I write down both definitions side by side—say "logged in once" versus "paid invoice in 30 days"—show both teams where the gap comes from, and align on one shared definition with a clear tooltip on the dashboard.`,
      },
      {
        category: 'Conceptual',
        title: 'A/B Testing in Plain Language',
        question: 'If a manager asks why we cannot just compare this month’s website sales against last month instead of running an A/B test, how do you explain it simply?',
        promptContext: 'Checks causal inference clarity without jargon.',
        expectedKeyPoints: [
          'Comparing different months mixes in seasonality, holidays, or ad changes',
          'Splitting visitors randomly at the same time isolates the true impact of the change',
          'Prevents crediting luck or seasonal spikes to a design change',
        ],
        modelAnswer: `Last month might have had a holiday weekend or different weather, so comparing months mixes outside noise with your change. Showing Group A the old page and Group B the new page during the exact same week isolates what the update itself actually changed.`,
      }
    );
  } else if (s.includes('agri')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Reducing Post-Harvest Quality Loss',
        question: 'Why does grading and sorting produce right near the farm gate—rather than only at the city warehouse—save both cost and waste?',
        promptContext: 'Checks practical agri value-chain intuition.',
        expectedKeyPoints: [
          'Avoids paying truck freight to haul damaged or unsellable crop',
          'Keeps damaged items from spoiling healthy crates in transit',
          'Directs secondary grades locally for processing',
        ],
        modelAnswer: `Shipping bruised produce hundreds of kilometers wastes truck space and spreads spoilage to healthy crates. Grading early near the farm sends top quality to retail shelves and routes off-grade produce locally for processing.`,
      },
      {
        category: 'Scenario-based',
        title: 'Managing Seasonal Price Swings',
        question: `When mandi supply spikes during peak harvest and prices drop suddenly, how can an agri-company like ${company} keep farmer partnerships fair and steady?`,
        promptContext: 'Checks long-term ecosystem empathy and supply planning.',
        expectedKeyPoints: [
          'Honors pre-agreed quality grades and transparent weighing',
          'Uses cold storage or processing contracts where possible',
          'Communicates market trends honestly before harvest',
        ],
        modelAnswer: `Maintaining transparent digital weighing, honoring pre-agreed contracts, and giving farmers early guidance on staggered harvesting or storage options protects trust during volatile weeks so growers keep partnering next season.`,
      }
    );
  } else if (s.includes('healthcare')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Balancing ER Surges & Elective Schedules',
        question: 'When unexpected emergency arrivals surge, how can hospital coordinators protect both emergency response and scheduled patient care calmly?',
        promptContext: 'Checks practical hospital flow coordination.',
        expectedKeyPoints: [
          'Keeps dedicated buffer slots and fast triage protocols for emergencies',
          'Updates scheduled patients transparently rather than leaving lobbies uninformed',
          'Coordinates bed management and discharge timing early',
        ],
        modelAnswer: `Keeping small daily buffer capacity for urgent cases, expediting morning discharges to open beds, and proactively alerting waiting outpatients about realistic delays keeps both emergency care safe and scheduled families respected.`,
      },
      {
        category: 'Scenario-based',
        title: 'Reducing Repeat Insurance Claim Rejections',
        question: `Your clinic notices 15% of insurance claims at ${company} are getting delayed due to missing intake notes. What simple workflow fix would you suggest?`,
        promptContext: 'Checks root-cause revenue cycle problem solving.',
        expectedKeyPoints: [
          'Identifies the top 2–3 missing fields causing rejections',
          'Adds a quick pre-submission check or required EHR dropdown before billing',
          'Shares a friendly 1-page tip sheet with staff',
        ],
        modelAnswer: `I would audit the last 20 delayed claims to spot the top two missing fields, add a mandatory pre-submit check in the intake form so errors are caught before discharge, and review the quick checklist with billing staff.`,
      }
    );
  } else if (s.includes('supply chain')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Single-Sourcing vs Dual-Sourcing',
        question: 'When is it smart to split orders across two suppliers instead of buying 100% from the lowest-cost vendor?',
        promptContext: 'Checks practical supply resilience judgment.',
        expectedKeyPoints: [
          'Protects supply if one factory faces strikes, weather, or quality issues',
          'Keeps healthy price and service competition',
          'Especially vital for critical or long-lead-time items',
        ],
        modelAnswer: `Relying 100% on one vendor saves pennies until a storm or factory shutdown halts your whole line. Splitting critical items 70/30 between two qualified suppliers ensures instant backup capacity while keeping volume discounts.`,
      },
      {
        category: 'Scenario-based',
        title: 'Last-Mile Delivery Accuracy',
        question: `Customer complaints about wrong items in last-mile parcels at ${company} rose slightly this month. What 2 practical warehouse checks would you inspect first?`,
        promptContext: 'Checks practical fulfillment quality control.',
        expectedKeyPoints: [
          'Check barcode scanning compliance at picking and packing benches',
          'Inspect whether similar-looking SKUs are stored right next to each other',
          'Review packing station lighting and label placement',
        ],
        modelAnswer: `First, I would check whether barcode scan verification is being skipped during peak hours. Second, I would inspect shelf bin layouts to separate similar-looking SKUs that pickers easily mix up by sight.`,
      }
    );
  } else if (s.includes('operations')) {
    trackExtras.push(
      {
        category: 'Technical',
        title: 'Standard Operating Procedures (SOPs) That Actually Help',
        question: 'What makes a one-page Standard Operating Procedure (SOP) genuinely useful on a busy floor compared to a 30-page manual nobody reads?',
        promptContext: 'Checks practical process documentation clarity.',
        expectedKeyPoints: [
          'Short visual steps or photos positioned right at the workstation',
          'Highlights critical safety and quality checks clearly',
          'Updated with real operator feedback',
        ],
        modelAnswer: `A great SOP fits on one laminated page right at the station with clear numbered steps, visual photos of "good vs bad," and bold quality checks—built alongside the operators actually doing the task.`,
      },
      {
        category: 'Scenario-based',
        title: 'Preventing Shift-Handoff Drops',
        question: `Errors at ${company} often happen right during morning-to-evening shift handoffs. What simple 5-minute routine would you introduce?`,
        promptContext: 'Checks smooth operational continuity habits.',
        expectedKeyPoints: [
          'Structured 5-minute handoff checklist covering pending tasks, equipment issues, and urgent orders',
          'One shared handoff log visible to both shift leads',
          'Clear single owner for open exceptions',
        ],
        modelAnswer: `I would introduce a 5-minute handoff huddle using a shared three-line board: urgent orders in progress, any machine or stock hiccups, and what needs follow-up in the first hour of the new shift.`,
      }
    );
  }

  return [...trackExtras, ...adaptive];
}

function getRoleSpecificVariantSeeds(
  targetRole: string,
  specialization: string,
  company: string
): VariantSeed[] {
  const r = (targetRole || '').toLowerCase();
  const seeds: VariantSeed[] = [];

  if (r.includes('sre') || r.includes('site reliability')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Error Budgets & Alert Noise',
        question: 'In simple words, why do SRE teams use an "error budget" alongside uptime goals, and what goes wrong when engineers get paged for every minor warning?',
        promptContext: 'Checks practical reliability and alert-fatigue awareness.',
        expectedKeyPoints: [
          'Error budget balances safe shipping speed with reliability targets',
          'Too many noisy alerts cause alert fatigue so real outages get missed',
          'Pages should fire only on actionable user-impacting issues',
        ],
        modelAnswer: `An error budget gives teams room to ship updates safely while protecting user uptime—if reliability dips below target, we pause risky launches and stabilize. Paging engineers for minor non-urgent glitches causes alert fatigue, making it harder to react fast when a real outage happens.`,
      },
      {
        category: 'Scenario-based',
        title: 'Blameless Postmortem After Latency Spike',
        question: `After a brief 20-minute checkout slowdown at ${company}, what are 2 constructive questions you focus on in the postmortem without blaming a teammate?`,
        promptContext: 'Checks calm incident learning culture.',
        expectedKeyPoints: [
          'Focuses on missing guardrails, monitoring gaps, or slow rollback steps',
          'Creates clear preventive action items with owners',
          'Keeps tone curious and blameless',
        ],
        modelAnswer: `I focus on what system guardrail could have caught the issue sooner—like why canary alerts did not fire or how to make rollbacks one-click—rather than who clicked deploy. Leaving with two concrete fixes prevents the whole team from hitting the same trap again.`,
      }
    );
  } else if (r.includes('security')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Least Privilege & Secret Hygiene',
        question: 'Why should an application service account only get the exact permissions it needs ("least privilege"), and why must API keys never live inside frontend code?',
        promptContext: 'Checks practical platform security hygiene.',
        expectedKeyPoints: [
          'Least privilege limits blast radius if a token or service is compromised',
          'Frontend code runs in the user browser where anyone can inspect secrets',
          'Keep private keys strictly on the backend or secret manager',
        ],
        modelAnswer: `Least privilege ensures that if one service key leaks, an attacker still cannot reach unrelated databases or admin controls. Frontend code is shipped straight to every visitor's browser, so any secret placed there is immediately public—sensitive keys belong strictly on backend servers.`,
      },
      {
        category: 'Scenario-based',
        title: 'Urgent Library Vulnerability Alert',
        question: `A security scanner flags a critical vulnerability in an open-source package used by ${company} right before a release. What steps do you take first?`,
        promptContext: 'Tests calm triage between real exploit risk and delivery.',
        expectedKeyPoints: [
          'Check if the vulnerable code path is actually reachable in our app',
          'Test patching or upgrading the dependency cleanly',
          'Communicate timeline clearly with the engineering lead',
        ],
        modelAnswer: `First, I check whether our code actually exposes the vulnerable function to untrusted input. Then I test upgrading to the patched package version on staging—confirming nothing breaks—and share a clear risk-and-fix update with the team.`,
      }
    );
  } else if (r.includes('solutions') || r.includes('integration')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Handling Webhook Retries Safely',
        question: 'When integrating two partner APIs with webhooks, why could the same event arrive twice, and how can your endpoint handle duplicates safely?',
        promptContext: 'Checks real-world API integration reliability.',
        expectedKeyPoints: [
          'Network timeouts cause senders to retry, delivering duplicate events',
          'Use an idempotency key or event ID check so repeats do not double-charge or double-create',
          'Return quick 2xx acknowledgments',
        ],
        modelAnswer: `If our server processes an event right as a network glitch hides the response, the partner system retries and sends it again. Storing processed event IDs (idempotency checks) ensures a duplicate webhook is safely ignored instead of creating duplicate orders.`,
      },
      {
        category: 'Scenario-based',
        title: 'Partner Stuck on API Authentication',
        question: `A customer developer at ${company} says your API keeps returning "401 Unauthorized" even though they copied their key. How do you troubleshoot politely?`,
        promptContext: 'Checks clear technical empathy and structured debugging.',
        expectedKeyPoints: [
          'Ask for sanitized request headers, endpoint URL, and timestamp (never raw secret)',
          'Check common traps like sandbox vs production keys or Bearer prefix typos',
          'Share a working minimal curl example to unblock them fast',
        ],
        modelAnswer: `I would check three quick basics without asking them to expose live secrets: are they using a sandbox key against the production URL, is the Authorization Bearer header formatted cleanly, and has the key expired? Sending a clean one-line curl example usually unblocks them in minutes.`,
      }
    );
  } else if (r.includes('rag') || r.includes('genai')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Chunking & Grounded Citations in RAG',
        question: 'In a Retrieval-Augmented Generation (RAG) assistant, why does document chunk size matter, and how do source citations reduce made-up answers?',
        promptContext: 'Checks practical GenAI & RAG systems intuition.',
        expectedKeyPoints: [
          'Chunks too small lose context; chunks too large dilute relevance and add latency',
          'Retrieving exact passages anchors the LLM in verified facts rather than guesswork',
          'Citations let users verify answers directly',
        ],
        modelAnswer: `If chunks are tiny, the retriever grabs half a sentence without key conditions; if chunks are huge, irrelevant noise crowds the prompt. Pairing well-sized overlapping chunks with explicit "answer only from retrieved sources and cite them" rules curbs hallucinations and earns user trust.`,
      },
      {
        category: 'Scenario-based',
        title: 'Evaluating GenAI Answer Quality',
        question: `Users at ${company} report that a new GenAI Q&A feature sounds confident even when the retrieved policy document is outdated. How would you improve reliability?`,
        promptContext: 'Tests grounded evaluation and guardrail thinking.',
        expectedKeyPoints: [
          'Instruct the model to say "not found in docs" when retrieval confidence is low',
          'Add document freshness timestamps and automated re-indexing',
          'Build a small golden evaluation set of real tricky questions',
        ],
        modelAnswer: `First, I add a retrieval relevance threshold so if matching passages score low, the assistant politely says it cannot confirm rather than guessing. Second, I track document freshness metadata during indexing and test updates against a golden test set of tricky user questions.`,
      }
    );
  } else if (r.includes('mlops')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Canary Rollouts & Model Versioning',
        question: 'Why should an MLOps team roll out a newly retrained model to 5% of traffic first instead of switching 100% of users overnight?',
        promptContext: 'Checks safe production ML deployment intuition.',
        expectedKeyPoints: [
          'Catches latency spikes, schema mismatches, or weird predictions on limited traffic',
          'Lets you compare live metrics side by side with the previous model',
          'Enables fast rollback if errors rise',
        ],
        modelAnswer: `Even if offline test scores look great, real production traffic can carry unexpected input formats or higher latency. Sending 5% canary traffic first lets us compare live accuracy and speed against the stable model and roll back safely if anything looks off.`,
      }
    );
  } else if (r.includes('computer vision')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Real-World Camera & Lighting Edge Cases',
        question: 'A defect-detection camera model scores 96% in clean lab photos but drops to 74% inside a busy warehouse. What 2 practical steps fix that gap?',
        promptContext: 'Checks applied computer vision robustness.',
        expectedKeyPoints: [
          'Collect and label real warehouse samples with glare, motion blur, and varied angles',
          'Use realistic data augmentation (brightness, rotation, occlusion) during training',
          'Review confidence thresholds for human fallback',
        ],
        modelAnswer: `Lab lighting rarely matches real floors with dust, shadows, and tilted cameras. I would gather failure examples straight from the warehouse, train with realistic lighting and blur augmentations, and route borderline low-confidence frames for quick human review.`,
      }
    );
  } else if (r.includes('ai product')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Designing UX for Imperfect AI Outputs',
        question: 'When launching an AI drafting or summary feature that will be great 85% of the time and slightly wrong 15% of the time, how do you design the product experience safely?',
        promptContext: 'Checks AI Product Manager judgment around trust and human control.',
        expectedKeyPoints: [
          'Frame AI output as an editable draft rather than final truth',
          'Make corrections and thumbs-up/down feedback one click',
          'Show source references or confidence cues where helpful',
        ],
        modelAnswer: `I design around human-in-the-loop control—presenting AI results in an editable draft box with quick "Edit" or "Regenerate" actions and source links, so users get 80% time savings without feeling trapped by an occasional mistake.`,
      },
      {
        category: 'Scenario-based',
        title: 'AI Cost vs Latency Trade-Off',
        question: `Your AI feature at ${company} takes 6 seconds to reply and costs more per user than expected. As Product Manager, how do you partner with engineering to improve both?`,
        promptContext: 'Checks practical AI unit economics & UX speed.',
        expectedKeyPoints: [
          'Stream tokens immediately so perceived wait feels under 1 second',
          'Route simple requests to faster, lighter models and cache frequent answers',
          'Measure whether quality holds on core user tasks',
        ],
        modelAnswer: `First, streaming responses immediately cuts perceived wait dramatically. Second, I would review request logs with engineering to route routine prompts to faster lightweight models and cache common outputs—protecting quality on complex tasks while cutting cost.`,
      }
    );
  } else if (r.includes('b2b saas')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Buyer vs Daily End-User Needs',
        question: 'In B2B SaaS, the manager who buys the software often cares about reports, while daily staff care about speed. How do you balance both on your roadmap?',
        promptContext: 'Checks B2B SaaS product judgment.',
        expectedKeyPoints: [
          'Make daily workflows effortless first so staff actually enter clean data',
          'Roll those clean daily actions automatically into executive summary views',
          'Avoid forcing extra manual forms solely for management reports',
        ],
        modelAnswer: `If daily users hate using the tool, managers end up with empty or inaccurate dashboards anyway. The best approach is streamlining the daily workflow first and generating clean executive rollups automatically from everyday actions.`,
      }
    );
  } else if (r.includes('platform') && r.includes('product')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Measuring Internal Platform Adoption',
        question: 'When building an internal developer platform or shared API, why is "mandating everyone use it" less effective than tracking developer onboarding time?',
        promptContext: 'Checks customer-centric platform PM mindset.',
        expectedKeyPoints: [
          'Treating internal engineers like real customers reveals real friction',
          'Tracking time-to-first-API-call and support tickets shows true usability',
          'Clear docs and self-serve templates drive organic adoption',
        ],
        modelAnswer: `Mandates create resentment and workarounds if docs are confusing or setup takes days. Measuring time-to-first-working-integration and fixing top developer friction points makes teams genuinely want to adopt the platform.`,
      }
    );
  } else if (r.includes('conversational') || r.includes('ai experience')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Designing Clear AI Prompt Affordances',
        question: 'Many first-time users stare at an empty AI chat box unsure what to type. What 2 simple UX patterns help them succeed on their very first visit?',
        promptContext: 'Checks practical conversational AI UX design.',
        expectedKeyPoints: [
          'Show 3–4 clickable starter prompt chips tailored to real user tasks',
          'Set clear expectations on what the assistant can and cannot do',
          'Keep follow-up refinement buttons simple',
        ],
        modelAnswer: `Replacing a blank box with three realistic clickable starter chips—plus a short one-line note showing what inputs work best—removes blank-page anxiety and teaches good prompting right inside the interface.`,
      }
    );
  } else if (r.includes('accessibility')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Keyboard & Screen-Reader Basics',
        question: 'Beyond color contrast, what are 2 everyday UI mistakes that break keyboard-only or screen-reader navigation, and how do you catch them early?',
        promptContext: 'Checks practical WCAG accessibility craft.',
        expectedKeyPoints: [
          'Using clickable divs without keyboard Tab focus or Enter/Space support',
          'Missing descriptive labels on icon-only buttons or form fields',
          'Testing every new screen using only the Tab key before handoff',
        ],
        modelAnswer: `Two common traps are icon-only buttons without descriptive labels and custom cards built out of non-focusable divs that skip keyboard Tab order. Simply navigating every new prototype using only the Tab key catches most barriers before engineering starts.`,
      }
    );
  } else if (r.includes('mobile') && r.includes('motion')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Purposeful Motion vs Distracting Animation',
        question: 'On a mobile app, when does a micro-animation genuinely improve usability, and when does it slow users down?',
        promptContext: 'Checks disciplined motion design intuition.',
        expectedKeyPoints: [
          'Motion helps when showing cause-and-effect (e.g., item saved to cart or drawer sliding smoothly)',
          'Long, slow transitions on frequent taps frustrate repeat users',
          'Respect system "reduce motion" accessibility preferences',
        ],
        modelAnswer: `Short 150ms transitions clarify where a card came from or confirm a tap succeeded without words. Anything longer on actions people repeat ten times a day feels sluggish—and I always ensure animations respect reduced-motion preferences.`,
      }
    );
  } else if (r.includes('digital transformation')) {
    seeds.push(
      {
        category: 'Scenario-based',
        title: 'Driving Adoption of a New Digital Tool',
        question: `A company at ${company} buys modern workflow software, yet branches keep reverting to old manual spreadsheets. How do you guide adoption smoothly?`,
        promptContext: 'Checks practical change-management consulting skills.',
        expectedKeyPoints: [
          'Shadow frontline users to spot why the new tool feels slower in daily steps',
          'Fix top 2 friction points and train respected local champions first',
          'Retire duplicate manual sheets once the new workflow feels easier',
        ],
        modelAnswer: `People stick with spreadsheets when the new tool adds extra clicks. I would shadow branch staff for an afternoon, simplify the two slowest steps, equip peer champions in each branch, and celebrate early time-saved wins.`,
      }
    );
  } else if (r.includes('pricing') && r.includes('strategy')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Why Flat Discounting Hurts Brand & Margin',
        question: 'Instead of cutting prices 20% for everyone when sales slow down, what are 2 smarter pricing or packaging levers a strategy team can test?',
        promptContext: 'Checks structured pricing strategy intuition.',
        expectedKeyPoints: [
          'Tiered packages or bundles that raise perceived value without cutting base price',
          'Targeted starter tiers or annual prepay incentives instead of permanent markdowns',
          'Protects long-term brand anchor and margin',
        ],
        modelAnswer: `Blanket 20% discounts train customers to wait for sales and cut margin on buyers who would have paid full price. Testing value-added bundles or an entry starter tier for price-sensitive segments wins volume while protecting core unit margins.`,
      }
    );
  } else if (r.includes('gtm') || r.includes('commercial excellence')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Aligning Marketing & Sales on Launch Readiness',
        question: 'Before launching a new product tier, what 3 simple things should a GTM lead verify with Sales and Customer Success so the first month runs smoothly?',
        promptContext: 'Checks cross-functional go-to-market execution.',
        expectedKeyPoints: [
          'Clear ideal customer profile (ICP) and plain-language positioning',
          'Simple objection-handling FAQ and pricing rules for reps',
          'Smooth onboarding handoff checklist for Customer Success',
        ],
        modelAnswer: `First, everyone agrees on exactly which customer segment needs this tier most. Second, sales reps get a clean one-page FAQ covering top objections and pricing rules. Third, onboarding checklists are ready so early buyers succeed right away.`,
      }
    );
  } else if (r.includes('fintech') || r.includes('treasury')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Settlement Timing & Cash Liquidity Buffers',
        question: 'In a FinTech payment app, why can "instant user payouts" create a temporary cash gap when card networks settle funds 1–2 days later?',
        promptContext: 'Checks FinTech treasury & working-capital mechanics.',
        expectedKeyPoints: [
          'Paying merchants/users today before settlement cash arrives ties up liquidity',
          'Weekend or holiday settlement delays widen the buffer needed',
          'Treasury forecasts daily outflow vs inflow windows carefully',
        ],
        modelAnswer: `If a FinTech platform credits merchants immediately while card networks settle cash two days later—or even longer over bank holidays—the company temporarily funds that gap from its own liquidity reserve. Forecasting daily settlement lags keeps payouts reliable without cash crunches.`,
      }
    );
  } else if (r.includes('private equity')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Recurring Revenue & Cash Conversion Check',
        question: 'When evaluating a mid-sized software or services business for investment, why do analysts look closely at customer retention and Free Cash Flow conversion—not just headline revenue growth?',
        promptContext: 'Checks PE investment fundamentals.',
        expectedKeyPoints: [
          'High growth funded by heavy churn or unpaid receivables can mask weak quality',
          'Strong retention proves durable customer value',
          'High FCF conversion shows profits turn into real distributable cash',
        ],
        modelAnswer: `Headline revenue can look flashy even if customers leave after year one or cash stays locked in working capital. Checking net retention alongside how cleanly EBITDA converts into Free Cash Flow tells you whether the business is genuinely durable.`,
      }
    );
  } else if (r.includes('deal advisory') || r.includes('corporate m&a')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Revenue vs Cost Synergies Reality Check',
        question: 'In an acquisition review, why do deal teams treat "cost synergies" as more predictable than optimistic "revenue cross-sell synergies"?',
        promptContext: 'Checks M&A due diligence judgment.',
        expectedKeyPoints: [
          'Overlapping software licenses or facilities are directly within management control',
          'Cross-selling to customers depends on buyer behavior and sales execution',
          'Conservative underwriting avoids overpaying',
        ],
        modelAnswer: `Consolidating duplicate software contracts or back-office leases is largely under the buyer's direct control within months. Revenue synergies assume existing customers will happily buy a second product on schedule, which takes longer and carries far more execution risk.`,
      }
    );
  } else if (r.includes('paid growth') || r.includes('performance')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Fixing Ad Creative Fatigue & Rising CAC',
        question: 'Over three weeks, your top-performing social ad’s Click-Through Rate drops by half and Cost Per Acquisition climbs. What 2 diagnostic checks do you run first?',
        promptContext: 'Checks practical paid growth troubleshooting.',
        expectedKeyPoints: [
          'Check ad frequency—the same audience has seen the creative too many times',
          'Check whether landing page speed, stock, or tracking pixel changed',
          'Refresh top creative hooks while keeping winning targeting steady',
        ],
        modelAnswer: `First, I check ad frequency—if the same audience has seen the video five times, creative fatigue sets in and refreshing the first 3-second hook restores clicks. Second, I verify tracking pixels and landing page checkout speed so we isolate ad fatigue from site issues.`,
      }
    );
  } else if (r.includes('crm') || r.includes('lifecycle')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Preventing Unsubscribes While Boosting Retention',
        question: 'How do you decide the right cadence for onboarding emails or push notifications so new users stay engaged without hitting "Unsubscribe"?',
        promptContext: 'Checks user-respectful lifecycle marketing.',
        expectedKeyPoints: [
          'Trigger messages around user actions (or skipped steps) instead of fixed daily blasts',
          'Every message delivers clear practical value or a helpful tip',
          'Monitor unsubscribe and mute rates alongside conversion',
        ],
        modelAnswer: `Instead of blasting every user daily on a rigid timer, behavior-based triggers send a helpful nudge only when someone skips a key step—and stay quiet once they complete it. Watching unsubscribe rates next to activation keeps messaging welcome.`,
      }
    );
  } else if (r.includes('demand generation')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Lead Volume vs Pipeline Quality',
        question: 'Marketing hits its monthly target of 500 leads from a free eBook ad, yet Sales says almost none want a real product demo. How do you fix that alignment?',
        promptContext: 'Checks B2B demand generation vs sales alignment.',
        expectedKeyPoints: [
          'Separate casual content downloads from high-intent demo requests',
          'Review lead scoring and qualifying questions with Sales weekly',
          'Shift budget toward intent-driven channels and case-study assets',
        ],
        modelAnswer: `Counting broad eBook downloads as sales-ready leads wastes SDR time and frustrates both teams. I would align with Sales on clear qualification criteria, separate nurture leads from high-intent demo requests, and shift spend toward comparison pages and customer case studies.`,
      }
    );
  } else if (r.includes('hr tech') || r.includes('people operations')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Automating Day-1 Onboarding Without Losing Warmth',
        question: 'When using HR software to automate onboarding forms and IT provisioning, how do you keep the new hire’s first week feeling warm and human?',
        promptContext: 'Checks modern People Ops balance of efficiency and care.',
        expectedKeyPoints: [
          'Automate repetitive paperwork before Day 1 so first day focuses on people',
          'Pair automated reminders with real buddy check-ins and manager welcomes',
          'Collect quick Week-1 pulse feedback to spot gaps',
        ],
        modelAnswer: `Automation should clear tedious tax forms and laptop access before Monday morning so Day 1 is free for warm team lunches, buddy intros, and clear conversations with their manager.`,
      }
    );
  } else if (r.includes('employer branding') || r.includes('campus recruiting')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Improving Campus Offer Acceptance',
        question: `Students excited during ${company}’s campus interviews sometimes accept competing offers months later. What 2 simple engagement habits keep offer-holders excited before joining?`,
        promptContext: 'Checks practical campus recruiting retention.',
        expectedKeyPoints: [
          'Host informal monthly Q&As or team buddy chats between offer and start date',
          'Share realistic glimpses of first-90-day projects and learning resources',
          'Keep pre-boarding communication personal and timely',
        ],
        modelAnswer: `Between offer day and joining, silence makes candidates nervous. Pairing offer-holders with a recent campus hire buddy and sharing short previews of real upcoming team projects keeps genuine excitement high until Day 1.`,
      }
    );
  } else if (r.includes('dei') || r.includes('organizational effectiveness')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Reducing Bias in Hiring & Performance Reviews',
        question: 'What are 2 simple, practical guardrails that make hiring or annual performance reviews fairer across diverse teams?',
        promptContext: 'Checks structured Org Effectiveness & DEI practice.',
        expectedKeyPoints: [
          'Use behavior-anchored rubrics defined before interviews or reviews start',
          'Collect specific work examples rather than vague personality labels',
          'Run quick calibration checks across managers',
        ],
        modelAnswer: `Agreeing on clear job-related rubric criteria before interviews begin—and requiring specific work examples rather than vague "culture fit" impressions—keeps evaluations grounded, consistent, and fair for every candidate.`,
      }
    );
  } else if (r.includes('funnel analytics') || r.includes('product & funnel')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Diagnosing a Checkout Funnel Drop-Off',
        question: 'In a 4-step signup or checkout funnel, Step 2 completion drops from 75% to 52% overnight. How do you narrow down the exact cause in your analytics?',
        promptContext: 'Checks structured product funnel analytics.',
        expectedKeyPoints: [
          'Verify event tracking fires reliably first',
          'Segment the drop by device (iOS/Android/Web), browser, and app version',
          'Check recent UI releases or payment gateway errors',
        ],
        modelAnswer: `First, I verify the tracking event itself didn't break after a release. Next, I slice Step 2 conversion by app version, device OS, and geography—usually a sharp overnight drop isolates straight to one buggy Android/iOS build or a payment field error.`,
      }
    );
  } else if (r.includes('revenue & pricing analytics')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Spotting Discount Leakage in Sales Data',
        question: 'How can a Revenue Analytics check uncover whether sales discounts are actually winning new deals versus giving away margin unnecessarily?',
        promptContext: 'Checks commercial pricing analytics thinking.',
        expectedKeyPoints: [
          'Compare win rates and renewal retention between discounted vs full-price cohorts',
          'Look for spikes in discounting right at quarter-end deadlines',
          'Check average discount % by region or rep',
        ],
        modelAnswer: `By grouping deals by discount band, you can check whether 15%–20% discounts truly lift win rates or simply spike during the last three days of each quarter on deals that were already closing—highlighting pure margin leakage.`,
      }
    );
  } else if (r.includes('analytics engineer') || r.includes('dbt')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Modular SQL & Automated Data Tests',
        question: 'Why do Analytics Engineers split messy SQL logic into staging and mart models with automated unique/not-null tests instead of running one giant 400-line query?',
        promptContext: 'Checks modern dbt / SQL engineering hygiene.',
        expectedKeyPoints: [
          'Modular layers keep definitions reusable across multiple dashboards',
          'Unique and not-null tests catch duplicate joins or broken upstream data before executives see wrong numbers',
          'Easier debugging and peer code reviews',
        ],
        modelAnswer: `Giant monolithic queries break silently and get copied unevenly across dashboards. Separating clean staging tables from shared business marts—guarded by automated unique and not-null tests—catches duplicate join bugs immediately and keeps every report aligned.`,
      }
    );
  } else if (r.includes('agri-tech') || r.includes('precision farming')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Making Farm Advisories Practical on Low Connectivity',
        question: 'If an Agri-Tech app gives weather and fertilizer alerts in rural areas with patchy 3G/4G networks, what 2 practical product habits make farmers actually use it?',
        promptContext: 'Checks practical rural Agri-Tech delivery.',
        expectedKeyPoints: [
          'Offline-capable lightweight screens plus clear SMS/voice alerts in local language',
          'Actionable 1-sentence advice timed right before sowing or spraying',
          'Simple visual icons instead of dense charts',
        ],
        modelAnswer: `Heavy dashboards fail on weak rural networks. Keeping core screens lightweight offline, pairing them with timely local-language voice or SMS alerts right before key crop stages, and showing simple clear icons makes advisories genuinely actionable.`,
      }
    );
  } else if (r.includes('fpo') || r.includes('farmer ecosystem')) {
    seeds.push(
      {
        category: 'Scenario-based',
        title: 'Onboarding Skeptical Village Growers to an FPO',
        question: `Some experienced farmers hesitate to sell through a new FPO hub for ${company} because they trust local cash buyers. How do you build confidence steadily?`,
        promptContext: 'Checks grassroots FPO relationship building.',
        expectedKeyPoints: [
          'Ensure transparent digital weighing and fast direct bank payouts on the very first batch',
          'Start with respected early adopters in the village as visible proof',
          'Offer bundled input discounts alongside market access',
        ],
        modelAnswer: `Nothing convinces a village faster than fast, transparent payouts to the first five participating farmers. Demonstrating honest digital weighing right at the collection center and paying cleanly within 24 hours turns early skeptics into steady members.`,
      }
    );
  } else if (r.includes('export') || r.includes('sustainable procurement')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Farm-to-Port Traceability & Residue Checks',
        question: 'Why does recording batch-level origin and testing pesticide residue early at collection prevent expensive export rejections at destination ports?',
        promptContext: 'Checks sustainable agri-export quality discipline.',
        expectedKeyPoints: [
          'Mixed batches taint clean harvests and trigger full-container rejection',
          'Early testing and batch IDs let you isolate issues at low cost before ocean shipping',
          'Meets strict international buyer traceability rules',
        ],
        modelAnswer: `Once produce from multiple farms is mixed and loaded onto an export ship, one non-compliant lot can reject an entire container at massive cost. Testing samples upfront with clean farm-batch tags lets you catch issues locally before freight leaves.`,
      }
    );
  } else if (r.includes('telemedicine') || r.includes('digital health')) {
    seeds.push(
      {
        category: 'Scenario-based',
        title: 'Reducing Drop-Offs in Video Doctor Visits',
        question: `Elderly patients at ${company} sometimes miss or struggle to join scheduled telemedicine video calls. What 2 simple ops improvements help visits start smoothly?`,
        promptContext: 'Checks patient-first digital health operations.',
        expectedKeyPoints: [
          'Send a 1-tap link 15 minutes prior with a quick audio/camera test or phone fallback',
          'Have a care coordinator assist first-time patients briefly beforehand',
          'Keep doctor schedules buffered for short tech hiccups',
        ],
        modelAnswer: `Sending a simple 1-tap reminder link 15 minutes ahead—with an instant voice-call backup if video stalls—and offering a 2-minute coordinator pre-check for first-time elderly patients keeps consultations calm and on time.`,
      }
    );
  } else if (r.includes('revenue cycle') || r.includes('clinical billing')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Preventing Front-End Claim Denials',
        question: 'Why is fixing patient insurance eligibility and intake documentation upfront far cheaper than chasing rejected claims 45 days later?',
        promptContext: 'Checks healthcare revenue cycle intuition.',
        expectedKeyPoints: [
          'Most claim denials come from simple front-end typos, missing pre-auth, or wrong policy IDs',
          'Reworking old denials takes 3x staff time and delays hospital cash flow',
          'Pre-visit verification stops errors before care starts',
        ],
        modelAnswer: `Chasing a denied claim weeks later means digging through clinical notes and waiting another billing cycle for cash. Checking policy eligibility, pre-authorization, and intake codes at registration solves the root cause in two minutes.`,
      }
    );
  } else if (r.includes('pharma') || r.includes('medtech')) {
    seeds.push(
      {
        category: 'Scenario-based',
        title: 'Gathering Honest Clinician Product Feedback',
        question: `A hospital department piloting ${company}’s new medical device rarely fills out feedback surveys. How would you gather useful product insights respectfully?`,
        promptContext: 'Checks compliant, respectful MedTech field collaboration.',
        expectedKeyPoints: [
          'Observe brief workflow handoffs with permission instead of adding extra forms',
          'Ask 2 focused questions during scheduled check-ins with nurse/tech champions',
          'Share quick fixes back so staff see their feedback mattered',
        ],
        modelAnswer: `Doctors and nurses are pressed for time, so long email surveys go unanswered. Scheduling brief 10-minute feedback huddles with a unit champion and showing how their comments led to clearer setup guides builds real partnership.`,
      }
    );
  } else if (r.includes('demand planning') || r.includes('s&op')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Separating Forecast Bias From Random Noise',
        question: 'If your team’s monthly demand forecast consistently predicts 15% higher than actual sales every single month, why is that a "bias" issue rather than random error?',
        promptContext: 'Checks S&OP & demand planning precision.',
        expectedKeyPoints: [
          'Random errors swing both above and below actuals; bias skews consistently in one direction',
          'Over-forecasting locks up cash in slow-moving excess stock',
          'Review optimistic sales assumptions and calibrate baseline trends',
        ],
        modelAnswer: `Random fluctuations bounce above and below target over time, whereas being 15% too high every month signals systematic optimism bias—often from unadjusted promo baselines—which steadily bloats warehouse inventory until corrected in S&OP reviews.`,
      }
    );
  } else if (r.includes('fulfillment') || r.includes('last-mile')) {
    seeds.push(
      {
        category: 'Scenario-based',
        title: 'Cutting Failed First-Attempt Deliveries',
        question: `Last-mile drivers at ${company} report that 12% of parcels fail delivery on the first try because customers aren't home. What 2 simple ops fixes help?`,
        promptContext: 'Checks practical last-mile delivery optimization.',
        expectedKeyPoints: [
          'Send accurate 2-hour delivery windows with easy 1-tap reschedule links',
          'Offer secure neighbor drop-off or nearby pickup locker options',
          'Confirm address landmarks on first-time orders',
        ],
        modelAnswer: `Sharing a realistic 2-hour ETA link that lets buyers reschedule or choose a safe drop spot with one tap cuts wasted driver trips dramatically and lowers redelivery cost.`,
      }
    );
  } else if (r.includes('global trade') || r.includes('supply resilience')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Managing Port Congestion & Customs Delays',
        question: 'When a key shipping port faces a 10-day backlog, what immediate options can a supply resilience analyst evaluate to protect factory or store stock?',
        promptContext: 'Checks global trade contingency thinking.',
        expectedKeyPoints: [
          'Prioritize critical low-cover SKUs for alternate port routing or partial air freight',
          'Verify customs documents early so cleared cargo moves immediately upon berthing',
          'Reallocate inland regional inventory while vessels wait',
        ],
        modelAnswer: `First, I check days-of-cover by SKU to see which critical items actually risk running out—routing only urgent gaps via air or alternate ports while double-checking customs paperwork early so containers clear zero hours late once docked.`,
      }
    );
  } else if (r.includes('service delivery') || r.includes('sla')) {
    seeds.push(
      {
        category: 'Scenario-based',
        title: 'Preventing SLA Breaches During Ticket Surge',
        question: `Support tickets at ${company} jump 40% after a Monday update, threatening your 4-hour SLA target. How do you triage the queue calmly?`,
        promptContext: 'Checks operational queue triage and SLA discipline.',
        expectedKeyPoints: [
          'Tag and group tickets caused by the same root issue so one broadcast fix closes dozens',
          'Protect urgent high-impact customer tiers first',
          'Draft clear macro replies and update status page proactively',
        ],
        modelAnswer: `Instead of answering 200 duplicate tickets slowly one by one, I tag the common root issue immediately, publish a clear status update with a workaround, and prioritize urgent high-severity tickets so critical SLAs stay green.`,
      }
    );
  } else if (r.includes('automation') && r.includes('workflow')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Which Process Should You Automate First?',
        question: 'Before automating a messy manual workflow with scripts or no-code tools, why should an operations specialist simplify the steps first?',
        promptContext: 'Checks smart workflow automation judgment.',
        expectedKeyPoints: [
          'Automating a broken or bloated process just creates faster errors',
          'Remove redundant approvals and standardize inputs first',
          'Build clear error alerts and fallback logging',
        ],
        modelAnswer: `Automating confusing steps locks in bad habits and triggers hard-to-trace failures. Stripping out unnecessary handoffs and standardizing input fields first makes the automation simpler, cheaper, and far easier to maintain.`,
      }
    );
  } else if (r.includes('quality assurance') || r.includes('plant operations')) {
    seeds.push(
      {
        category: 'Technical',
        title: 'Catching Defects Early on the Line',
        question: 'Why is catching a packaging or assembly defect right at Station 2 far less costly than discovering it during final warehouse inspection?',
        promptContext: 'Checks practical QA & plant operations economics.',
        expectedKeyPoints: [
          'Avoids wasting extra labor, packaging, and materials on an already defective unit',
          'Reveals which machine or step just drifted before 500 bad units pile up',
          'Improves overall yield and customer safety',
        ],
        modelAnswer: `If a miscalibrated seal is caught right at Station 2, we stop adding extra labels and cartons to bad units and immediately fix the machine before hundreds more get scrapped at final inspection.`,
      }
    );
  }

  return seeds;
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let state = (seed >>> 0) || 123456789;
  for (let i = arr.length - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface FreshLocalPlanResult {
  plan: VirtualInterviewQuestion[];
  exhaustedFallback: boolean;
  unseenRemainingCount: number;
  totalPoolSize: number;
}

export function buildFreshLocalVirtualInterviewPlan(params: {
  specialization: string;
  targetRole: string;
  targetCompany: string;
  companyType?: TargetCompanyType | string;
  excludeQuestions?: string[];
  sessionSeed?: number;
}): FreshLocalPlanResult {
  const {
    specialization,
    targetRole,
    targetCompany,
    companyType = 'Corporate / MNC',
    excludeQuestions = [],
    sessionSeed = Date.now() ^ Math.floor(Math.random() * 1000000),
  } = params;

  const companyMeta = getCompanyTypeMeta(companyType);
  const customCompany =
    targetCompany && targetCompany !== 'Leading Industry Employer'
      ? targetCompany.trim()
      : '';
  const company = customCompany || companyMeta.defaultOrgLabel;

  // Base 10-question set
  const basePlan = buildLocalVirtualInterviewPlanForSpecialization(
    specialization,
    targetRole,
    targetCompany,
    companyType
  );

  // Role-specific seeds prioritized ahead of general domain/adaptive variants
  const roleSeeds = getRoleSpecificVariantSeeds(targetRole, specialization, company);
  const variantSeeds = [...roleSeeds, ...getDomainVariantSeeds(specialization, targetRole, company)];
  const stamp = Date.now();
  const variantQuestions: VirtualInterviewQuestion[] = variantSeeds.map((seed, idx) => {
    const cleanQ = stripCategoryPrefix(seed.question);
    const guide = buildTailoredRecruiterGuide({
      specialization,
      role: targetRole,
      companyType: companyMeta.id,
      baseKeyPoints: seed.expectedKeyPoints,
      baseAnswer: seed.modelAnswer,
      questionCategory: seed.category,
      questionText: cleanQ,
    });
    return {
      id: `vplan_var_${stamp}_${idx}`,
      questionNumber: idx + 1,
      category: seed.category,
      title: stripCategoryPrefix(seed.title),
      question: cleanQ,
      promptContext: seed.promptContext,
      expectedKeyPoints: guide.keyPointsExpected,
      modelAnswer: guide.sampleStrongAnswer,
      companyContext: `${companyMeta.label} readiness · ${targetRole}`,
      recommendedSeconds: seed.category === 'Technical' ? 120 : 105,
    };
  });

  // Deduplicate combined pool by normalized question text (putting role-specific items first)
  const roleQuestionNorms = new Set(
    roleSeeds.map((s) => normalizeQuestionText(s.question)).filter(Boolean)
  );
  const combinedPool: VirtualInterviewQuestion[] = [];
  const poolNorms = new Set<string>();
  for (const item of [...variantQuestions, ...basePlan]) {
    const norm = normalizeQuestionText(item.question);
    if (!norm || poolNorms.has(norm)) continue;
    poolNorms.add(norm);
    combinedPool.push({
      ...item,
      title: stripCategoryPrefix(item.title),
      question: stripCategoryPrefix(item.question),
    });
  }

  const excludedNorms = new Set(
    excludeQuestions.map((q) => normalizeQuestionText(q)).filter(Boolean)
  );

  const unseenAll = combinedPool.filter(
    (q) => !excludedNorms.has(normalizeQuestionText(q.question))
  );
  const unseenRoleSpecific = seededShuffle(
    unseenAll.filter((q) => roleQuestionNorms.has(normalizeQuestionText(q.question))),
    sessionSeed
  );
  const unseenGeneral = seededShuffle(
    unseenAll.filter((q) => !roleQuestionNorms.has(normalizeQuestionText(q.question))),
    sessionSeed + 7
  );
  const unseenPool = [...unseenRoleSpecific, ...unseenGeneral];

  const categoryOrder: VirtualQuestionCategory[] = [
    'Technical',
    'Technical',
    'Scenario-based',
    'Scenario-based',
    'Attitude-based',
    'Attitude-based',
    'Placement & Company',
    'Placement & Company',
    'Conceptual',
    'Conceptual',
  ];

  if (unseenPool.length === 0) {
    // Pool exhausted locally: rotate base/variants deterministically and signal exhaustion
    const rotated = seededShuffle(combinedPool, sessionSeed).slice(0, 10).map((q, idx) => ({
      ...q,
      id: `vplan_local_${stamp}_${idx + 1}`,
      questionNumber: idx + 1,
    }));
    return {
      plan: rotated,
      exhaustedFallback: true,
      unseenRemainingCount: 0,
      totalPoolSize: combinedPool.length,
    };
  }

  const selected: VirtualInterviewQuestion[] = [];
  const usedNorms = new Set<string>();

  for (const cat of categoryOrder) {
    const match = unseenPool.find(
      (q) => q.category === cat && !usedNorms.has(normalizeQuestionText(q.question))
    );
    if (match) {
      usedNorms.add(normalizeQuestionText(match.question));
      selected.push(match);
    }
  }

  // Fill remaining slots up to 10 from any remaining unseen questions first
  for (const q of unseenPool) {
    if (selected.length >= 10) break;
    const norm = normalizeQuestionText(q.question);
    if (!usedNorms.has(norm)) {
      usedNorms.add(norm);
      selected.push(q);
    }
  }

  // If fewer than 10 unseen left in total, top up from rotated seen items so 10 slots stay full
  if (selected.length < 10) {
    const extras = seededShuffle(combinedPool, sessionSeed + 99);
    for (const q of extras) {
      if (selected.length >= 10) break;
      const norm = normalizeQuestionText(q.question);
      if (!usedNorms.has(norm)) {
        usedNorms.add(norm);
        selected.push(q);
      }
    }
  }

  const finalPlan = selected.slice(0, 10).map((q, idx) => ({
    ...q,
    id: `vplan_local_${stamp}_${idx + 1}`,
    questionNumber: idx + 1,
  }));

  const unseenRemainingCount = Math.max(0, unseenPool.length - Math.min(unseenPool.length, 10));

  return {
    plan: finalPlan,
    exhaustedFallback: false,
    unseenRemainingCount,
    totalPoolSize: combinedPool.length,
  };
}

export function pickFreshLocalSingleQuestion(params: {
  specialization: string;
  role: string;
  type: InterviewType;
  companyType?: TargetCompanyType | string;
  excludeQuestions?: string[];
  sessionSeed?: number;
}): {
  questionItem: InterviewQuestionItem;
  exhaustedFallback: boolean;
  unseenRemainingCount: number;
} {
  const {
    specialization,
    role,
    type,
    companyType = 'Corporate / MNC',
    excludeQuestions = [],
    sessionSeed = Date.now() ^ Math.floor(Math.random() * 1000000),
  } = params;

  const { plan, exhaustedFallback, unseenRemainingCount } = buildFreshLocalVirtualInterviewPlan({
    specialization,
    targetRole: role,
    targetCompany: 'Leading Industry Employer',
    companyType,
    excludeQuestions,
    sessionSeed,
  });

  const categoryMap: Record<InterviewType, VirtualQuestionCategory[]> = {
    Technical: ['Technical', 'Conceptual'],
    HR: ['Attitude-based', 'Placement & Company'],
    Situational: ['Scenario-based', 'Attitude-based'],
    'Case-based': ['Conceptual', 'Scenario-based', 'Technical'],
  };

  const excludedNorms = new Set(
    excludeQuestions.map((q) => normalizeQuestionText(q)).filter(Boolean)
  );
  const preferredCats = categoryMap[type] || ['Technical'];

  const unseenInPlan = plan.filter((q) => !excludedNorms.has(normalizeQuestionText(q.question)));
  const pick =
    unseenInPlan.find((q) => q.category === preferredCats[0]) ||
    unseenInPlan.find((q) => preferredCats.includes(q.category)) ||
    unseenInPlan[0] ||
    plan.find((q) => preferredCats.includes(q.category)) ||
    plan[0];

  return {
    questionItem: {
      id: `gen_local_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      specialization: specialization as SpecializationType,
      type,
      role,
      title: stripCategoryPrefix(pick.title),
      question: stripCategoryPrefix(pick.question),
      promptContext: pick.promptContext,
      expectedKeyPoints: pick.expectedKeyPoints,
      modelAnswer: pick.modelAnswer,
    },
    exhaustedFallback: exhaustedFallback || unseenInPlan.length === 0,
    unseenRemainingCount,
  };
}

export function pickFreshLocalQuestionBatch(params: {
  specialization: string;
  role: string;
  type: InterviewType;
  companyType?: TargetCompanyType | string;
  excludeQuestions?: string[];
  sessionSeed?: number;
  count?: number;
}): {
  questions: InterviewQuestionItem[];
  exhaustedFallback: boolean;
  unseenRemainingCount: number;
} {
  const {
    specialization,
    role,
    type,
    companyType = 'Corporate / MNC',
    excludeQuestions = [],
    sessionSeed = Date.now() ^ Math.floor(Math.random() * 1000000),
    count = 3,
  } = params;

  const targetCount = Math.min(Math.max(1, count), 5);
  const { plan, exhaustedFallback, unseenRemainingCount } = buildFreshLocalVirtualInterviewPlan({
    specialization,
    targetRole: role,
    targetCompany: 'Leading Industry Employer',
    companyType,
    excludeQuestions,
    sessionSeed,
  });

  const categoryMap: Record<InterviewType, VirtualQuestionCategory[]> = {
    Technical: ['Technical', 'Conceptual'],
    HR: ['Attitude-based', 'Placement & Company'],
    Situational: ['Scenario-based', 'Attitude-based'],
    'Case-based': ['Conceptual', 'Scenario-based', 'Technical'],
  };
  const preferredCats = categoryMap[type] || ['Technical'];
  const excludedNorms = new Set(
    excludeQuestions.map((q) => normalizeQuestionText(q)).filter(Boolean)
  );

  const unseenPreferred = plan.filter(
    (q) => !excludedNorms.has(normalizeQuestionText(q.question)) && preferredCats.includes(q.category)
  );
  const unseenOther = plan.filter(
    (q) => !excludedNorms.has(normalizeQuestionText(q.question)) && !preferredCats.includes(q.category)
  );
  const fallbackPool = [
    ...unseenPreferred,
    ...unseenOther,
    ...plan.filter((q) => preferredCats.includes(q.category)),
    ...plan,
  ];

  const picked: InterviewQuestionItem[] = [];
  const usedNorms = new Set<string>();
  const stamp = Date.now();

  for (const item of fallbackPool) {
    if (picked.length >= targetCount) break;
    const norm = normalizeQuestionText(item.question);
    if (!norm || usedNorms.has(norm)) continue;
    usedNorms.add(norm);
    picked.push({
      id: `gen_local_${stamp}_${picked.length + 1}_${Math.floor(Math.random() * 1000)}`,
      specialization: specialization as SpecializationType,
      type,
      role,
      title: stripCategoryPrefix(item.title),
      question: stripCategoryPrefix(item.question),
      promptContext: item.promptContext,
      expectedKeyPoints: item.expectedKeyPoints,
      modelAnswer: item.modelAnswer,
    });
  }

  return {
    questions: picked,
    exhaustedFallback: exhaustedFallback || unseenPreferred.length + unseenOther.length === 0,
    unseenRemainingCount,
  };
}


