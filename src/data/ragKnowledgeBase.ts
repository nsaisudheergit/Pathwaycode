import { SpecializationType } from '../types';

export interface RagReferenceNote {
  id: string;
  title: string;
  sourceLabel: string;
  specialization: SpecializationType | 'All';
  category: 'Domain Concept' | 'Interview Strategy' | 'Platform Benchmark' | 'Analytics Guide';
  keywords: string[];
  content: string;
}

export interface AnalyticsChatContext {
  totalSessions?: number;
  avgQuizAccuracy?: number;
  interviewReadiness?: number;
  placementReadinessScore?: number;
  weakestTopics?: string[];
  strongestTopics?: string[];
}

export interface RetrievalQueryInput {
  query: string;
  specialization: string;
  screen?: string;
  analyticsContext?: AnalyticsChatContext;
  maxResults?: number;
}

export interface RetrievalResult {
  matchedNotes: RagReferenceNote[];
  hasGroundedMatch: boolean;
  canonicalSpecialization: string;
  unmatchedKeywords: string[];
}

const SPECIALIZATION_ALIASES: Record<string, SpecializationType> = {
  'Finance & FinTech': 'Finance',
  'Marketing & Growth': 'Marketing',
  'Human Resources & People Ops': 'Human Resources (HR)',
  'Healthcare & Life Sciences': 'Healthcare Management',
  'Supply Chain': 'Supply Chain Management',
  Operations: 'Operations Management',
};

export function normalizeRagSpecialization(spec: string): string {
  return SPECIALIZATION_ALIASES[spec] || spec || 'Finance';
}

export const RAG_KNOWLEDGE_BASE: RagReferenceNote[] = [
  // =========================================================
  // PLATFORM BENCHMARKS & INTERVIEW RULES (ALL SPECIALIZATIONS)
  // =========================================================
  {
    id: 'ref_readiness_formula',
    title: 'Placement Readiness Formula & Score Sync',
    sourceLabel: 'PathWay Readiness Guide',
    specialization: 'All',
    category: 'Platform Benchmark',
    keywords: [
      'placement',
      'readiness',
      'formula',
      'weight',
      'weights',
      'overall',
      'skill',
      'academic',
      'interview',
      'profile',
      'calculation',
      'score',
    ],
    content:
      'Placement Readiness Score uses a weighted formula: 45% Overall Skill Score + 25% Academic Score + 30% Interview Readiness Score. Completing Practice Quizzes updates subject skill ratings, while Virtual/Mock Interviews update Interview Readiness and communication metrics.',
  },
  {
    id: 'ref_benchmark_80',
    title: '80% Target Benchmark & Weak Topic Remediation',
    sourceLabel: 'Analytics Benchmark Rule',
    specialization: 'All',
    category: 'Analytics Guide',
    keywords: [
      '80',
      'benchmark',
      'target',
      'accuracy',
      'weak',
      'topic',
      'topics',
      'analytics',
      'dashboard',
      'improve',
      'daily',
      'weekly',
      'monthly',
      'drill',
      'fluency',
      'clarity',
    ],
    content:
      'PathWay AI sets an 80% accuracy benchmark across topics on the Analytics Dashboard. Any topic below 75%–80% is flagged as a priority area to improve: run a focused 5-question Practice Quiz on that exact subject first, review missed concepts with Ask AI, then verify spoken recall in a short Mock Interview drill.',
  },
  {
    id: 'ref_interview_60s_structure',
    title: '60-Second Spoken Interview Answer Structure',
    sourceLabel: 'Recruiter Answer Playbook',
    specialization: 'All',
    category: 'Interview Strategy',
    keywords: [
      '60s',
      '60',
      'second',
      'seconds',
      'interview',
      'structure',
      'star',
      'behavioral',
      'situational',
      'spoken',
      'answer',
      'delivery',
      'concise',
      'pacing',
      'fluency',
    ],
    content:
      'A crisp 60-second spoken answer follows a 3-part arc: (1) Direct Answer First (10s) — state your conclusion or thesis cleanly; (2) Structured Core (35s) — walk through 2–3 numbered steps for technical/conceptual questions or Situation → Action for behavioral prompts; (3) Measurable Outcome or Trade-off (15s) — close with a real metric, sanity check, or business impact.',
  },
  {
    id: 'ref_company_calibration',
    title: 'Company-Type Interview Calibration Standards',
    sourceLabel: 'Company Calibration Matrix',
    specialization: 'All',
    category: 'Interview Strategy',
    keywords: [
      'company',
      'big 4',
      'consulting',
      'mnc',
      'corporate',
      'startup',
      'startups',
      'industry',
      'leader',
      'campus',
      'placement',
      'entry',
      'recruiter',
    ],
    content:
      'Entry-level interviews calibrate expectations by employer type: Big 4 & Consulting emphasize MECE structure, clear assumptions, and client impact; Corporate / MNCs prioritize reliable fundamentals, cross-team communication, and process rigor; Domain Specialists test deep technical mechanics; Startups look for speed, hands-on ownership, and practical iteration.',
  },
  {
    id: 'ref_virtual_panel_pillars',
    title: '10-Question Virtual Panel Format',
    sourceLabel: 'Virtual Interview Blueprint',
    specialization: 'All',
    category: 'Interview Strategy',
    keywords: [
      'virtual',
      'video',
      'panel',
      'questions',
      'technical',
      'scenario',
      'attitude',
      'conceptual',
      'webcam',
    ],
    content:
      'The Virtual Video Interview runs 10 structured questions across five balanced pillars (2 each): Technical foundations, Scenario-based trade-offs, Attitude-based ownership & coachability, Placement & Company alignment, and Conceptual first-principles synthesis.',
  },

  // =========================================================
  // FINANCE
  // =========================================================
  {
    id: 'ref_fin_3statements',
    title: '3-Statement Linkage & Depreciation Bridge',
    sourceLabel: 'Finance Core Notes · Accounting',
    specialization: 'Finance',
    category: 'Domain Concept',
    keywords: [
      'finance',
      'statement',
      'statements',
      'income',
      'balance',
      'sheet',
      'cash',
      'flow',
      'depreciation',
      'working',
      'capital',
      'profit',
      'ebitda',
      'accounting',
      'fpa',
      'fp&a',
    ],
    content:
      'How the 3 financial statements connect (e.g., +$10 Depreciation at 20% tax): (1) Income Statement: EBIT drops $10, taxes drop $2, Net Income falls $8. (2) Cash Flow Statement: start with Net Income (-$8), add back non-cash Depreciation (+$10), so Operating Cash Flow rises +$2. (3) Balance Sheet: Cash increases +$2, Net PP&E falls -$10 (Assets -$8), matching Retained Earnings (-$8). Also, Profit ≠ Cash because of non-cash expenses, CapEx, and Working Capital timing.',
  },
  {
    id: 'ref_fin_dcf_wacc',
    title: 'DCF Valuation, Unlevered FCF & WACC',
    sourceLabel: 'Finance Core Notes · Valuation',
    specialization: 'Finance',
    category: 'Domain Concept',
    keywords: [
      'dcf',
      'valuation',
      'wacc',
      'ufcf',
      'free',
      'cash',
      'enterprise',
      'equity',
      'value',
      'terminal',
      'npv',
      'irr',
      'discount',
      'tvm',
      'time',
      'debt',
      'cost',
    ],
    content:
      'Unlevered Free Cash Flow (UFCF) = EBIT × (1 - Tax Rate) + D&A - CapEx - Change in Net Working Capital. Discount UFCF and Terminal Value (Gordon Growth or Exit Multiple) by WACC = (E/V)×Ke + (D/V)×Kd×(1 - t), where debt is tax-adjusted for the interest tax shield. Enterprise Value = Equity Value + Total Debt - Cash & Cash Equivalents.',
  },
  {
    id: 'ref_fin_excel_credit',
    title: 'Excel for Finance, Financial Ratios & Credit',
    sourceLabel: 'Finance Core Notes · Modeling & Credit',
    specialization: 'Finance',
    category: 'Domain Concept',
    keywords: [
      'excel',
      'xlookup',
      'vlookup',
      'index',
      'match',
      'pivot',
      'ratio',
      'ratios',
      'liquidity',
      'current',
      'quick',
      'leverage',
      'credit',
      'dscr',
      'interest',
      'coverage',
      'modeling',
    ],
    content:
      'In financial modeling Excel workflows, XLOOKUP and INDEX/MATCH outperform VLOOKUP by supporting left-lookups and column insertions safely; sum-ifs/pivot tables drive FP&A variance analysis (Actual vs Budget). Key credit & liquidity checks include Current Ratio, Quick Ratio, Net Debt / EBITDA, and Interest Coverage (EBIT / Interest Expense).',
  },

  // =========================================================
  // BUSINESS ANALYTICS
  // =========================================================
  {
    id: 'ref_ba_sql_windows',
    title: 'SQL Filtering, Joins & Window Functions',
    sourceLabel: 'Analytics Core Notes · SQL',
    specialization: 'Business Analytics',
    category: 'Domain Concept',
    keywords: [
      'sql',
      'where',
      'having',
      'join',
      'inner',
      'left',
      'group',
      'window',
      'row_number',
      'rank',
      'dense_rank',
      'cte',
      'duplicate',
      'duplicates',
      'partition',
      'query',
    ],
    content:
      'SQL essentials for BI interviews: WHERE filters individual rows before aggregation, whereas HAVING filters aggregated groups after GROUP BY. LEFT JOIN keeps all left-table rows (exposing unmatched nulls), while INNER JOIN keeps matching pairs only. For ranking: ROW_NUMBER assigns unique 1,2,3; RANK skips ties (1,1,3); DENSE_RANK keeps consecutive ranks (1,1,2).',
  },
  {
    id: 'ref_ba_kpi_rca',
    title: 'Diagnosing Metric Dips & Designing KPIs',
    sourceLabel: 'Analytics Core Notes · Root-Cause',
    specialization: 'Business Analytics',
    category: 'Domain Concept',
    keywords: [
      'metric',
      'dip',
      'drop',
      'drop-off',
      'root',
      'cause',
      'kpi',
      'kpis',
      'dashboard',
      'conversion',
      'correlation',
      'causation',
      'segmentation',
      'funnel',
      'business',
      'analytics',
    ],
    content:
      'When a business metric (e.g., conversion or revenue) drops suddenly: (1) Verify data tracking & ETL pipeline integrity first; (2) Isolate internal vs external factors (seasonality, promo changes, release bugs); (3) Segment across region, device, channel, and user cohort to pinpoint the exact driver. Remember: correlation measures co-movement, not causation without controlled experiments or confounding checks.',
  },
  {
    id: 'ref_ba_powerbi_stats',
    title: 'Star Schema, DAX & Statistical Validation',
    sourceLabel: 'Analytics Core Notes · BI & Stats',
    specialization: 'Business Analytics',
    category: 'Domain Concept',
    keywords: [
      'power',
      'bi',
      'powerbi',
      'tableau',
      'dax',
      'calculate',
      'star',
      'schema',
      'snowflake',
      'regression',
      'p-value',
      'pvalue',
      'hypothesis',
      'vif',
      'multicollinearity',
      'statistics',
      'statistical',
      'predictive',
    ],
    content:
      'In Power BI, a Star Schema (central Fact table linked to denormalized Dimension tables) minimizes join hops and keeps DAX measures like CALCULATE fast and predictable. In statistical modeling, check p-values (< 0.05) alongside Adjusted R², verify residual assumptions, and flag multicollinearity using Variance Inflation Factor (VIF > 5–10).',
  },

  // =========================================================
  // SOFTWARE ENGINEERING & TECH
  // =========================================================
  {
    id: 'ref_swe_dsa_apis',
    title: 'Algorithms, Complexity & Reliable APIs',
    sourceLabel: 'Tech Core Notes · DSA & APIs',
    specialization: 'Software Engineering & Tech',
    category: 'Domain Concept',
    keywords: [
      'dsa',
      'algorithm',
      'algorithms',
      'sliding',
      'window',
      'hashmap',
      'complexity',
      'big-o',
      'api',
      'rest',
      'idempotency',
      'idempotent',
      'concurrency',
      'locking',
      'typescript',
      'react',
    ],
    content:
      'Core SWE problem solving starts by identifying brute-force complexity, then optimizing via HashMaps (O(1) lookup), Sliding Window / Two Pointers (O(n) subarray scans), or BFS/DFS for graphs. For APIs, enforce input validation, clear HTTP status codes, pagination for lists, and idempotency keys on mutating/payment endpoints to prevent duplicate writes on retries.',
  },
  {
    id: 'ref_swe_sysdesign',
    title: 'System Design, Databases & Cloud Trade-offs',
    sourceLabel: 'Tech Core Notes · Systems',
    specialization: 'Software Engineering & Tech',
    category: 'Domain Concept',
    keywords: [
      'system',
      'design',
      'cache',
      'caching',
      'redis',
      'sql',
      'nosql',
      'database',
      'acid',
      'index',
      'indexing',
      'microservices',
      'docker',
      'kubernetes',
      'ci/cd',
      'rate',
      'limiter',
      'scalability',
    ],
    content:
      'In entry-level System Design, clarify scale (QPS, read/write ratio), define APIs and schema, then explain caching (cache-aside with TTL/invalidation), indexing high-selectivity query columns, and SQL (ACID, relational integrity) vs NoSQL (horizontal partition scale). Mention basic health checks, rate limiting, and zero-downtime CI/CD rollouts.',
  },

  // =========================================================
  // AI & DATA SCIENCE
  // =========================================================
  {
    id: 'ref_ai_ml_eval',
    title: 'ML Evaluation Metrics & Bias-Variance',
    sourceLabel: 'AI/DS Core Notes · ML',
    specialization: 'AI & Data Science',
    category: 'Domain Concept',
    keywords: [
      'machine',
      'learning',
      'xgboost',
      'random',
      'forest',
      'precision',
      'recall',
      'f1',
      'auc',
      'imbalanced',
      'overfitting',
      'bias',
      'variance',
      'cross-validation',
      'drift',
      'leakage',
      'python',
    ],
    content:
      'Never rely solely on accuracy for imbalanced datasets; evaluate Precision, Recall, F1, and PR-AUC based on false-positive vs false-negative cost. Prevent data leakage by fitting scalers/imputers strictly inside training folds. Random Forest reduces variance via bagging parallel trees, whereas XGBoost reduces bias sequentially by fitting residuals with regularization.',
  },
  {
    id: 'ref_ai_rag_llms',
    title: 'Transformers, RAG Pipelines & Grounding',
    sourceLabel: 'AI/DS Core Notes · GenAI',
    specialization: 'AI & Data Science',
    category: 'Domain Concept',
    keywords: [
      'llm',
      'llms',
      'transformer',
      'attention',
      'rag',
      'retrieval',
      'embedding',
      'embeddings',
      'vector',
      'chunking',
      'lora',
      'fine-tuning',
      'hallucination',
      'prompt',
      'genai',
    ],
    content:
      'Scaled Dot-Product Attention computes softmax((Q·K^T) / sqrt(d_k))·V, scaling by sqrt(d_k) to keep gradients stable. Production RAG pipelines reduce hallucinations via clean document chunking, hybrid keyword (BM25) + dense vector retrieval, top-k reranking, and strict system prompts instructing the model to abstain when context is missing.',
  },

  // =========================================================
  // PRODUCT MANAGEMENT
  // =========================================================
  {
    id: 'ref_pm_frameworks',
    title: 'CIRCLES Product Design & RICE Prioritization',
    sourceLabel: 'PM Core Notes · Frameworks',
    specialization: 'Product Management',
    category: 'Domain Concept',
    keywords: [
      'circles',
      'rice',
      'prioritization',
      'prioritize',
      'backlog',
      'roadmap',
      'prd',
      'kano',
      'moscow',
      'discovery',
      'wireframe',
      'agile',
      'scrum',
      'apm',
    ],
    content:
      'Use CIRCLES (Comprehend situation, Identify customer, Report needs, Cut through prioritization, List solutions, Evaluate trade-offs, Summarize) for open product design questions. For roadmap scoring, RICE = (Reach × Impact × Confidence) / Effort provides an objective baseline while balancing strategic moats and tech debt.',
  },
  {
    id: 'ref_pm_metrics',
    title: 'North Star Metrics, Funnels & GTM Trade-offs',
    sourceLabel: 'PM Core Notes · Metrics & GTM',
    specialization: 'Product Management',
    category: 'Domain Concept',
    keywords: [
      'north',
      'star',
      'retention',
      'cohort',
      'funnel',
      'activation',
      'churn',
      'pricing',
      'freemium',
      'gtm',
      'monetization',
      'a/b',
      'experiment',
    ],
    content:
      'A strong North Star metric reflects value delivered to users AND long-term business health, paired with guardrail metrics (e.g., latency, refund rate, churn) so teams do not game engagement. Diagnose funnel drops by slicing step-by-step conversion across acquisition source, onboarding step, and user cohort.',
  },

  // =========================================================
  // UI/UX & PRODUCT DESIGN
  // =========================================================
  {
    id: 'ref_ux_systems',
    title: 'Design Tokens, Figma Systems & Info Architecture',
    sourceLabel: 'UI/UX Core Notes · Design Systems',
    specialization: 'UI/UX & Product Design',
    category: 'Domain Concept',
    keywords: [
      'figma',
      'design',
      'system',
      'tokens',
      'auto',
      'layout',
      'component',
      'variants',
      'wireframe',
      'information',
      'architecture',
      'card',
      'sorting',
      'ui',
      'ux',
    ],
    content:
      'Scalable Figma design systems organize variables into 3 tiers: Global Primitives (raw hex/spacing) → Semantic Tokens (surface-primary, text-muted) → Component Tokens. Use card sorting and tree testing to validate Information Architecture so navigation matches user mental models before high-fidelity visual polish.',
  },
  {
    id: 'ref_ux_wcag_research',
    title: 'Usability Testing & WCAG 2.1 AA Accessibility',
    sourceLabel: 'UI/UX Core Notes · Research & A11y',
    specialization: 'UI/UX & Product Design',
    category: 'Domain Concept',
    keywords: [
      'wcag',
      'accessibility',
      'a11y',
      'contrast',
      'keyboard',
      'aria',
      'usability',
      'testing',
      'heuristic',
      'research',
      'journey',
      'portfolio',
      'critique',
    ],
    content:
      'WCAG 2.1 AA baseline requires at least 4.5:1 contrast for normal body text (3:1 for large text/UI icons), visible keyboard focus states, logical tab order, descriptive labels, and never relying on color alone to convey state. Testing prototypes with 5 representative users per iteration uncovers the majority of severe usability bottlenecks.',
  },

  // =========================================================
  // MANAGEMENT CONSULTING & STRATEGY
  // =========================================================
  {
    id: 'ref_cons_mece',
    title: 'MECE Issue Trees & Profitability Diagnosis',
    sourceLabel: 'Consulting Core Notes · Structuring',
    specialization: 'Management Consulting & Strategy',
    category: 'Domain Concept',
    keywords: [
      'mece',
      'issue',
      'tree',
      'profitability',
      'profit',
      'revenue',
      'cost',
      'fixed',
      'variable',
      'turnaround',
      'case',
      'consulting',
      'strategy',
      'mbb',
      'moat',
    ],
    content:
      'MECE (Mutually Exclusive, Collectively Exhaustive) ensures branches never overlap and cover all possibilities. For Profitability cases, decompose Profit = Revenue (Price × Volume across segments/channels) − Costs (Fixed + Variable per unit), then test hypotheses with data before jumping to recommendations.',
  },
  {
    id: 'ref_cons_pyramid_sizing',
    title: 'Market Sizing & Minto Pyramid Principle',
    sourceLabel: 'Consulting Core Notes · Sizing & Comms',
    specialization: 'Management Consulting & Strategy',
    category: 'Domain Concept',
    keywords: [
      'market',
      'sizing',
      'tam',
      'sam',
      'som',
      'entry',
      'pyramid',
      'minto',
      'scqa',
      'executive',
      'slide',
      'due',
      'diligence',
      'm&a',
      'estimation',
    ],
    content:
      'In Market Sizing, state your formula upfront (top-down population funnel or bottom-up capacity/unit count), make clean rounded assumptions, and run a quick sanity check. Present recommendations using the Minto Pyramid Principle: lead with the governing answer first, backed by 2–3 MECE supporting arguments and SCQA framing.',
  },

  // =========================================================
  // MARKETING
  // =========================================================
  {
    id: 'ref_mkt_unit_econ',
    title: 'Growth Unit Economics: CAC, LTV & ROAS',
    sourceLabel: 'Marketing Core Notes · Growth',
    specialization: 'Marketing',
    category: 'Domain Concept',
    keywords: [
      'cac',
      'ltv',
      'roas',
      'roi',
      'payback',
      'funnel',
      'conversion',
      'cro',
      'seo',
      'sem',
      'ads',
      'meta',
      'google',
      'performance',
      'marketing',
    ],
    content:
      'Customer Acquisition Cost (CAC) = Total Sales & Marketing Spend / New Customers Acquired. LTV = Average Order Value (or ARPU) × Gross Margin % × Customer Lifespan (or 1 / Churn). Healthy businesses typically target LTV:CAC >= 3:1 and monitor CAC Payback Period alongside contribution margin rather than vanity ROAS alone.',
  },
  {
    id: 'ref_mkt_brand_attr',
    title: 'Brand Positioning & Multi-Touch Attribution',
    sourceLabel: 'Marketing Core Notes · Brand & Analytics',
    specialization: 'Marketing',
    category: 'Domain Concept',
    keywords: [
      'brand',
      'positioning',
      'keller',
      'equity',
      'attribution',
      'ga4',
      'consumer',
      'behaviour',
      'behavior',
      'fmcg',
      'launch',
      'gtm',
      'channel',
      'sales',
    ],
    content:
      'A classic Brand Positioning Statement defines: Target Audience, Frame of Reference (Category), Point of Difference (Core Benefit), and Reason to Believe (Proof). In analytics, compare First-Click (awareness credit), Last-Click (closing credit), Linear, and Data-Driven Attribution depending on sales cycle length.',
  },

  // =========================================================
  // HUMAN RESOURCES (HR)
  // =========================================================
  {
    id: 'ref_hr_rewards_hiring',
    title: 'Compa-Ratio, Salary Banding & Structured Hiring',
    sourceLabel: 'HR Core Notes · Rewards & Talent',
    specialization: 'Human Resources (HR)',
    category: 'Domain Concept',
    keywords: [
      'compa',
      'compa-ratio',
      'salary',
      'band',
      'compensation',
      'rewards',
      'bars',
      'rubric',
      'hiring',
      'recruitment',
      'talent',
      'sourcing',
      'ats',
      'okr',
      'okrs',
      'appraisal',
      'hr',
      'hrbp',
    ],
    content:
      'Compa-Ratio = Employee Base Salary / Salary Band Midpoint (1.00 = at market midpoint; <0.85 may signal retention/underpayment risk; >1.15 indicates top of range). In talent acquisition, structured interviews with Behaviorally Anchored Rating Scales (BARS) evaluate all candidates against identical job competencies to cut bias.',
  },
  {
    id: 'ref_hr_analytics_relations',
    title: 'HR Analytics, Attrition & Employee Relations',
    sourceLabel: 'HR Core Notes · People Ops',
    specialization: 'Human Resources (HR)',
    category: 'Domain Concept',
    keywords: [
      'attrition',
      'turnover',
      'retention',
      'time-to-fill',
      'cost-per-hire',
      'grievance',
      'conflict',
      'labor',
      'compliance',
      'performance',
      'pip',
      'toxic',
      'employee',
      'relations',
    ],
    content:
      'Core HR metrics separate regrettable/voluntary attrition from involuntary exits, and track 90-day early attrition, time-to-fill, and offer acceptance rate. In sensitive HRBP employee relations cases, document objective facts, hear both sides impartially, protect confidentiality, and align corrective coaching with policy.',
  },

  // =========================================================
  // AGRI-BUSINESS MANAGEMENT
  // =========================================================
  {
    id: 'ref_agri_chain_4a',
    title: 'Cold Chain Losses & 4A Rural Marketing',
    sourceLabel: 'Agri-Business Notes · Chain & Rural',
    specialization: 'Agri-Business Management',
    category: 'Domain Concept',
    keywords: [
      'agri',
      'agribusiness',
      'cold',
      'chain',
      'post-harvest',
      'spoilage',
      '4a',
      'rural',
      'affordability',
      'availability',
      'awareness',
      'acceptability',
      'procurement',
      'fpo',
      'mandi',
      'farmer',
    ],
    content:
      'Reducing perishable post-harvest losses requires farm-gate sorting/grading, rapid pre-cooling, insulated/reefer transport, and direct FPO aggregation hubs. Rural market penetration follows the 4A framework: Affordability (small SKUs/credit), Availability (last-mile Haat/village coverage), Awareness (vernacular demos), and Acceptability (local fit).',
  },
  {
    id: 'ref_agri_finance_hedging',
    title: 'Commodity Hedging, e-NWR & Agri-Credit (PSL/KCC)',
    sourceLabel: 'Agri-Business Notes · Finance & Quality',
    specialization: 'Agri-Business Management',
    category: 'Domain Concept',
    keywords: [
      'ncdex',
      'commodity',
      'hedging',
      'hedge',
      'futures',
      'warehousing',
      'wdra',
      'enwr',
      'psl',
      'priority',
      'kcc',
      'kisan',
      'haccp',
      'fssai',
      'msp',
    ],
    content:
      'Processors hedge raw commodity price spikes using futures contracts (e.g., long hedge on NCDEX to lock input cost). WDRA-registered electronic Negotiable Warehouse Receipts (e-NWR) help farmers avoid distress post-harvest selling by unlocking pledge finance. Priority Sector Lending (PSL) and Kisan Credit Cards (KCC) structure seasonal crop credit.',
  },

  // =========================================================
  // HEALTHCARE MANAGEMENT
  // =========================================================
  {
    id: 'ref_hc_ops_rcm',
    title: 'Hospital Bed Flow, ALOS, ARPOB & RCM',
    sourceLabel: 'Healthcare Notes · Ops & RCM',
    specialization: 'Healthcare Management',
    category: 'Domain Concept',
    keywords: [
      'hospital',
      'bed',
      'alos',
      'arpob',
      'er',
      'emergency',
      'triage',
      'ot',
      'discharge',
      'rcm',
      'revenue',
      'cycle',
      'tpa',
      'claim',
      'denial',
      'cdi',
      'healthcare',
      'his',
    ],
    content:
      'ARPOB (Average Revenue Per Occupied Bed) = Total Hospital Revenue / Occupied Bed Days; hospitals grow ARPOB responsibly via case-mix complexity and OT utilization rather than price hikes alone. Cutting ER boarding requires synchronized morning inpatient discharge rounds and faster bed-turnaround alerts. Revenue Cycle Management (RCM) lowers TPA claim denials through Clinical Documentation Improvement (CDI) and pre-authorization checks.',
  },
  {
    id: 'ref_hc_quality_ipsg',
    title: 'NABH/JCI Accreditation & 6 IPSG Safety Goals',
    sourceLabel: 'Healthcare Notes · Quality & Safety',
    specialization: 'Healthcare Management',
    category: 'Domain Concept',
    keywords: [
      'nabh',
      'jci',
      'ipsg',
      'patient',
      'safety',
      'accreditation',
      'quality',
      'medication',
      'infection',
      'surgical',
      'audit',
      'clinical',
    ],
    content:
      'JCI and NABH quality audits center on the 6 International Patient Safety Goals (IPSG): (1) Identify patients using two identifiers, (2) Effective handoff/verbal order read-back communication, (3) High-alert medication safety, (4) Correct-site/procedure/patient surgery verification, (5) Healthcare-associated infection hand-hygiene compliance, and (6) Patient fall risk prevention.',
  },

  // =========================================================
  // SUPPLY CHAIN MANAGEMENT
  // =========================================================
  {
    id: 'ref_scm_inventory_bullwhip',
    title: 'EOQ, Safety Stock & Bullwhip Effect',
    sourceLabel: 'Supply Chain Notes · Inventory',
    specialization: 'Supply Chain Management',
    category: 'Domain Concept',
    keywords: [
      'eoq',
      'inventory',
      'safety',
      'stock',
      'holding',
      'stockout',
      'bullwhip',
      'vmi',
      's&op',
      'sop',
      'demand',
      'forecasting',
      'lead',
      'otif',
      'supply',
      'wms',
    ],
    content:
      'Economic Order Quantity EOQ = sqrt((2 × D × S) / H) balances ordering cost (S) against annual holding cost per unit (H). Safety stock buffers variable demand and supplier lead time to hit target service levels. The Bullwhip Effect (upstream order variance amplification from order batching, price promos, and shortage gaming) is mitigated via POS data sharing, smaller replenishment cycles, and VMI.',
  },
  {
    id: 'ref_scm_sourcing_incoterms',
    title: 'Kraljic Matrix & Incoterms 2020 (FOB/CIF/DDP)',
    sourceLabel: 'Supply Chain Notes · Sourcing & Freight',
    specialization: 'Supply Chain Management',
    category: 'Domain Concept',
    keywords: [
      'kraljic',
      'sourcing',
      'procurement',
      'tco',
      'vendor',
      'supplier',
      'incoterms',
      'fob',
      'cif',
      'ddp',
      'freight',
      'logistics',
      'carrier',
      'sla',
    ],
    content:
      'The Kraljic Matrix classifies spend along Supply Risk vs Profit Impact into Strategic (long-term partnerships), Leverage (competitive bidding), Bottleneck (buffer stock/dual-sourcing), and Non-Critical (automate/catalog). Under Incoterms 2020: in FOB, risk transfers once goods are loaded on the vessel; in CIF, seller also pays freight/insurance to port; in DDP, seller bears all cost and risk through import clearance and destination delivery.',
  },

  // =========================================================
  // OPERATIONS MANAGEMENT
  // =========================================================
  {
    id: 'ref_ops_lean_bottleneck',
    title: 'Lean Six Sigma (DMAIC), Takt Time & Bottlenecks',
    sourceLabel: 'Operations Notes · Lean & Flow',
    specialization: 'Operations Management',
    category: 'Domain Concept',
    keywords: [
      'lean',
      'six',
      'sigma',
      'dmaic',
      'takt',
      'bottleneck',
      'constraint',
      'vsm',
      'value',
      'stream',
      'waste',
      'kaizen',
      'operations',
      'process',
    ],
    content:
      'Lean Six Sigma follows DMAIC (Define, Measure, Analyze, Improve, Control) to cut variation and eliminate the 8 wastes (defects, overproduction, waiting, non-utilized talent, transportation, inventory, motion, extra processing). Takt Time = Net Available Production Time / Customer Demand; per Theory of Constraints, improving throughput requires elevating the true bottleneck step first.',
  },
  {
    id: 'ref_ops_capacity_oee',
    title: 'OEE, Capacity Planning & Little’s Law',
    sourceLabel: 'Operations Notes · Capacity & OEE',
    specialization: 'Operations Management',
    category: 'Domain Concept',
    keywords: [
      'oee',
      'capacity',
      'utilization',
      'throughput',
      'wip',
      'little',
      'cycle',
      'line',
      'balancing',
      'availability',
      'quality',
      'efficiency',
      'sla',
    ],
    content:
      'Overall Equipment Effectiveness (OEE) = Availability × Performance × Quality. Little’s Law (WIP = Throughput × Lead Time) proves that capping Work-In-Progress directly shortens cycle lead time without sacrificing throughput once the bottleneck is saturated. Line balancing assigns tasks across workstations close to Takt Time to minimize idle imbalance.',
  },
];

const STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'could',
  'do',
  'does',
  'for',
  'from',
  'get',
  'have',
  'how',
  'i',
  'if',
  'in',
  'into',
  'is',
  'it',
  'its',
  'me',
  'my',
  'of',
  'on',
  'or',
  'our',
  'should',
  'tell',
  'that',
  'the',
  'their',
  'there',
  'these',
  'they',
  'this',
  'to',
  'us',
  'was',
  'we',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'will',
  'with',
  'would',
  'you',
  'your',
]);

// Generic assistant prompt verbs/nouns that anchor to active screen/track when no external noun is present
const GENERIC_INTENT_WORDS = new Set([
  'answer',
  'area',
  'areas',
  'best',
  'better',
  'boost',
  'concept',
  'concepts',
  'current',
  'detail',
  'details',
  'drill',
  'exact',
  'example',
  'examples',
  'explain',
  'focus',
  'formula',
  'give',
  'guide',
  'help',
  'improve',
  'interview',
  'interviews',
  'key',
  'latest',
  'learn',
  'make',
  'mock',
  'next',
  'note',
  'notes',
  'overview',
  'page',
  'plan',
  'practice',
  'prep',
  'prepare',
  'question',
  'questions',
  'quick',
  'quiz',
  'raise',
  'recap',
  'recent',
  'review',
  'role',
  'sample',
  'score',
  'screen',
  'second',
  'seconds',
  'section',
  'session',
  'sessions',
  'short',
  'specific',
  'steps',
  'strong',
  'structure',
  'study',
  'summary',
  'summarize',
  'tab',
  'tip',
  'tips',
  'today',
  'topic',
  'topics',
  'track',
  'walk',
  'weak',
  'weakest',
  'work',
]);

function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9/&+\-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export function retrieveGroundedReferences(input: RetrievalQueryInput): RetrievalResult {
  const {
    query,
    specialization,
    screen = 'dashboard',
    analyticsContext,
    maxResults = 3,
  } = input;

  const canonicalSpec = normalizeRagSpecialization(specialization);
  const queryTokens = tokenize(query);
  const specificQueryTokens = queryTokens.filter((t) => !GENERIC_INTENT_WORDS.has(t));
  const lowerQuery = (query || '').toLowerCase();

  const weakTopicTokens = tokenize((analyticsContext?.weakestTopics || []).join(' '));
  const isWeakTopicQuery =
    lowerQuery.includes('weak') ||
    lowerQuery.includes('improve') ||
    lowerQuery.includes('analytics') ||
    lowerQuery.includes('benchmark') ||
    lowerQuery.includes('readiness');
  const isInterviewQuery =
    lowerQuery.includes('60s') ||
    lowerQuery.includes('60 second') ||
    lowerQuery.includes('interview') ||
    lowerQuery.includes('structure') ||
    lowerQuery.includes('star') ||
    lowerQuery.includes('recruiter') ||
    lowerQuery.includes('company');
  const isPureContextPrompt = specificQueryTokens.length === 0;

  const scored = RAG_KNOWLEDGE_BASE.map((note) => {
    const isSpecMatch = note.specialization === canonicalSpec;
    const isUniversal = note.specialization === 'All';

    const titleTokens = new Set(tokenize(note.title));
    const noteKeywordTokens = new Set(
      note.keywords.flatMap((k) => [k.toLowerCase(), ...tokenize(k)])
    );
    const noteBodyLower = `${note.title} ${note.keywords.join(' ')} ${note.content}`.toLowerCase();

    let specificHits = 0;
    let score = 0;

    for (const token of specificQueryTokens) {
      // Ignore standalone 2-digit numbers unless explicitly tracked (e.g. '60s', '80', '4a')
      if (/^\d+$/.test(token) && token !== '80' && token !== '60') {
        continue;
      }

      const exactKw = noteKeywordTokens.has(token) || titleTokens.has(token);
      const stemKwMatch =
        token.length >= 4 &&
        Array.from(noteKeywordTokens).some(
          (kw) => kw.length >= 4 && (kw === token || kw.startsWith(token) || token.startsWith(kw))
        );

      if (exactKw || stemKwMatch) {
        specificHits += 1;
        score += exactKw ? 14 : 9;
      }
    }

    // Track affinity
    if (isSpecMatch) score += 6;
    if (isUniversal) score += 2;

    // Context boosts (only when query actually hits the domain or is a pure screen/context prompt)
    if (isWeakTopicQuery) {
      if (note.id === 'ref_benchmark_80' || note.id === 'ref_readiness_formula') {
        score += 10;
      }
      if (isSpecMatch) {
        const weakOverlap = weakTopicTokens.filter((wt) => noteBodyLower.includes(wt)).length;
        score += weakOverlap * 5 + 3;
      }
    }

    if (isInterviewQuery) {
      if (
        note.id === 'ref_interview_60s_structure' ||
        note.id === 'ref_company_calibration' ||
        note.id === 'ref_virtual_panel_pillars'
      ) {
        score += 10;
      }
      if (isSpecMatch) score += 3;
    }

    if (isPureContextPrompt) {
      if (screen === 'analytics' && (note.category === 'Analytics Guide' || note.category === 'Platform Benchmark')) {
        score += 9;
      } else if (screen === 'interview' && note.category === 'Interview Strategy') {
        score += 9;
      } else if (screen === 'quiz' && isSpecMatch) {
        score += 8;
      } else if (screen === 'guidance' && (note.id === 'ref_readiness_formula' || isSpecMatch)) {
        score += 8;
      } else if (isSpecMatch) {
        score += 6;
      }
    }

    return {
      note,
      score,
      specificHits,
      isSpecMatch,
      isUniversal,
    };
  });

  // Sort highest relevance first
  scored.sort((a, b) => b.score - a.score);

  const maxSpecificHits = scored.reduce((m, item) => Math.max(m, item.specificHits), 0);

  // If user asked a specific topical question (with concrete domain tokens) and ZERO specific tokens matched any note,
  // abstain cleanly so the assistant states it isn't covered in PathWay AI reference notes rather than hallucinating.
  if (!isPureContextPrompt && !isWeakTopicQuery && !isInterviewQuery && maxSpecificHits === 0) {
    return {
      matchedNotes: [],
      hasGroundedMatch: false,
      canonicalSpecialization: canonicalSpec,
      unmatchedKeywords: specificQueryTokens.slice(0, 4),
    };
  }

  const eligible = scored.filter((item) => {
    if (isPureContextPrompt) {
      return item.isSpecMatch || item.isUniversal;
    }
    if (item.specificHits > 0) {
      // Prioritize active specialization & universal notes; allow cross-track only on strong multi-keyword hits
      return item.isSpecMatch || item.isUniversal || item.specificHits >= 2;
    }
    return (isWeakTopicQuery || isInterviewQuery) && (item.isSpecMatch || item.isUniversal) && item.score >= 8;
  });

  const matchedNotes = eligible.slice(0, maxResults).map((item) => item.note);

  return {
    matchedNotes,
    hasGroundedMatch: matchedNotes.length > 0,
    canonicalSpecialization: canonicalSpec,
    unmatchedKeywords:
      matchedNotes.length === 0 ? specificQueryTokens.slice(0, 4) : [],
  };
}
