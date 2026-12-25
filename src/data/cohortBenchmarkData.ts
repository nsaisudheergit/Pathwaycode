import { AnalyticsSessionRecord, SpecializationType, StudentProfile } from '../types';
import { SPECIALIZATIONS } from './specializationData';
import { computeSessionStats, resolveEffectiveAnalyticsSessions } from '../utils/analyticsStorage';

export type CohortBatchId = 'PGDM_2026' | 'PGDM_2025' | 'ALL_BATCHES';

export interface CohortBatchOption {
  id: CohortBatchId;
  label: string;
  studentCount: number;
  weeklyActivePct: number;
  benchmarkTarget: number;
}

export interface SpecializationCohortRow {
  specialization: SpecializationType;
  shortName: string;
  studentsCount: number;
  batchReadinessAvg: number;
  quizAccuracyAvg: number;
  interviewReadinessAvg: number;
  fluencyAvg: number;
  readySharePct: number; // % >= 80%
  topGap: string;
  isCurrentStudentTrack: boolean;
  studentScore?: number;
}

export interface CohortSkillGapRow {
  id: string;
  specialization: SpecializationType;
  skillOrTopic: string;
  cohortAvg: number;
  targetBenchmark: number;
  affectedPct: number;
  priority: 'High' | 'Medium' | 'Watch';
  recommendedIntervention: string;
}

export interface CohortTierSlice {
  id: 'competitive' | 'ready' | 'closing' | 'foundation';
  label: string;
  rangeLabel: string;
  studentCount: number;
  percentage: number;
  barClass: string;
}

export const COHORT_BATCH_OPTIONS: CohortBatchOption[] = [
  {
    id: 'PGDM_2026',
    label: 'PGDM Batch 2026 (Current)',
    studentCount: 180,
    weeklyActivePct: 86,
    benchmarkTarget: 80,
  },
  {
    id: 'PGDM_2025',
    label: 'PGDM Batch 2025 (Placed Reference)',
    studentCount: 165,
    weeklyActivePct: 91,
    benchmarkTarget: 80,
  },
  {
    id: 'ALL_BATCHES',
    label: 'All Active Cohorts (345 Students)',
    studentCount: 345,
    weeklyActivePct: 88,
    benchmarkTarget: 80,
  },
];

interface BaseCohortTrackSeed {
  specialization: SpecializationType;
  shortName: string;
  students2026: number;
  readiness2026: number;
  quiz2026: number;
  interview2026: number;
  fluency2026: number;
  readyShare2026: number;
  topGap: string;
  gapTopic: string;
  gapCohortAvg: number;
  gapAffectedPct: number;
  intervention: string;
}

const BASE_COHORT_TRACKS: BaseCohortTrackSeed[] = [
  {
    specialization: 'Finance',
    shortName: 'Finance',
    students2026: 46,
    readiness2026: 77,
    quiz2026: 79,
    interview2026: 74,
    fluency2026: 76,
    readyShare2026: 54,
    topGap: 'DCF & WACC Sensitivity',
    gapTopic: 'Valuation & DCF Modelling',
    gapCohortAvg: 68,
    gapAffectedPct: 48,
    intervention: 'Assign 2 timed Valuation & DCF quizzes + 1 technical FP&A walkthrough',
  },
  {
    specialization: 'Business Analytics',
    shortName: 'Analytics',
    students2026: 38,
    readiness2026: 81,
    quiz2026: 83,
    interview2026: 78,
    fluency2026: 79,
    readyShare2026: 66,
    topGap: 'Executive Insight Storytelling',
    gapTopic: 'SQL Window Functions & A/B Attribution',
    gapCohortAvg: 73,
    gapAffectedPct: 37,
    intervention: 'Run 60-second executive insight framing drills in Ask AI',
  },
  {
    specialization: 'Marketing',
    shortName: 'Marketing',
    students2026: 34,
    readiness2026: 76,
    quiz2026: 77,
    interview2026: 79,
    fluency2026: 82,
    readyShare2026: 50,
    topGap: 'CAC / LTV & Unit Economics',
    gapTopic: 'Marketing ROI & Funnel Attribution',
    gapCohortAvg: 69,
    gapAffectedPct: 53,
    intervention: 'Assign quantitative growth math quiz before FMCG campus drives',
  },
  {
    specialization: 'Human Resources (HR)',
    shortName: 'HR',
    students2026: 22,
    readiness2026: 78,
    quiz2026: 76,
    interview2026: 82,
    fluency2026: 84,
    readyShare2026: 59,
    topGap: 'People Analytics & HR Metrics',
    gapTopic: 'Attrition Forecasting & Comp Benchmarks',
    gapCohortAvg: 71,
    gapAffectedPct: 45,
    intervention: 'Schedule HR metrics drill + policy escalation scenario interview',
  },
  {
    specialization: 'Operations Management',
    shortName: 'Operations',
    students2026: 22,
    readiness2026: 74,
    quiz2026: 75,
    interview2026: 72,
    fluency2026: 74,
    readyShare2026: 45,
    topGap: 'Bottleneck & Capacity Math',
    gapTopic: 'Lean Six Sigma & Little’s Law',
    gapCohortAvg: 67,
    gapAffectedPct: 55,
    intervention: 'Assign 15-minute numerical throughput quiz + plant scenario round',
  },
  {
    specialization: 'Supply Chain Management',
    shortName: 'Supply Chain',
    students2026: 18,
    readiness2026: 75,
    quiz2026: 76,
    interview2026: 73,
    fluency2026: 75,
    readyShare2026: 44,
    topGap: 'Safety Stock & S&OP Trade-offs',
    gapTopic: 'Inventory Optimization & Logistics KPIs',
    gapCohortAvg: 70,
    gapAffectedPct: 50,
    intervention: 'Run demand-shock scenario interview calibrated for MNC supply chains',
  },
];

export function buildCohortDashboardData(
  batchId: CohortBatchId,
  specFilter: SpecializationType | 'ALL',
  profile: StudentProfile,
  sessions: AnalyticsSessionRecord[]
) {
  const batchOffset =
    batchId === 'PGDM_2025' ? 4 : batchId === 'ALL_BATCHES' ? 2 : 0;
  const countMultiplier =
    batchId === 'PGDM_2025' ? 0.92 : batchId === 'ALL_BATCHES' ? 1.92 : 1;

  const scopedStudentSessions = resolveEffectiveAnalyticsSessions(
    sessions,
    profile.specialization,
    profile.targetRole,
    'active'
  ).sessions;
  const studentStats = computeSessionStats(
    scopedStudentSessions,
    profile.interviewReadinessScore,
    profile.overallSkillScore
  );

  const allRows: SpecializationCohortRow[] = BASE_COHORT_TRACKS.map((seed) => {
    const isCurrent = seed.specialization === profile.specialization;
    const studentsCount = Math.max(
      12,
      Math.round(seed.students2026 * countMultiplier)
    );
    const readiness = Math.min(94, seed.readiness2026 + batchOffset);
    const quizAvg = Math.min(95, seed.quiz2026 + batchOffset);
    const interviewAvg = Math.min(93, seed.interview2026 + batchOffset);
    const fluencyAvg = Math.min(94, seed.fluency2026 + batchOffset);
    const readyShare = Math.min(88, seed.readyShare2026 + batchOffset * 2);

    return {
      specialization: seed.specialization,
      shortName: seed.shortName,
      studentsCount,
      batchReadinessAvg: readiness,
      quizAccuracyAvg: quizAvg,
      interviewReadinessAvg: interviewAvg,
      fluencyAvg,
      readySharePct: readyShare,
      topGap: seed.topGap,
      isCurrentStudentTrack: isCurrent,
      studentScore: isCurrent ? profile.placementReadinessScore : undefined,
    };
  });

  // Include active specialization if it isn't in the 6 core management seeds
  if (!allRows.some((r) => r.specialization === profile.specialization)) {
    const specMeta = SPECIALIZATIONS.find((s) => s.id === profile.specialization);
    allRows.unshift({
      specialization: profile.specialization,
      shortName: (specMeta?.title || profile.specialization).slice(0, 14),
      studentsCount: Math.round(24 * countMultiplier),
      batchReadinessAvg: Math.min(92, 76 + batchOffset),
      quizAccuracyAvg: studentStats.avgQuizAccuracy,
      interviewReadinessAvg: studentStats.avgInterviewScore,
      fluencyAvg: studentStats.avgFluency,
      readySharePct: Math.min(82, 52 + batchOffset * 2),
      topGap: 'Applied Case Synthesis',
      isCurrentStudentTrack: true,
      studentScore: profile.placementReadinessScore,
    });
  }

  const filteredRows =
    specFilter === 'ALL'
      ? allRows
      : allRows.filter((r) => r.specialization === specFilter);

  const totalStudents = filteredRows.reduce((s, r) => s + r.studentsCount, 0) || 1;
  const batchReadinessAvg = Math.round(
    filteredRows.reduce((s, r) => s + r.batchReadinessAvg * r.studentsCount, 0) /
      totalStudents
  );
  const batchQuizAvg = Math.round(
    filteredRows.reduce((s, r) => s + r.quizAccuracyAvg * r.studentsCount, 0) /
      totalStudents
  );
  const batchInterviewAvg = Math.round(
    filteredRows.reduce(
      (s, r) => s + r.interviewReadinessAvg * r.studentsCount,
      0
    ) / totalStudents
  );
  const batchReadyCount = Math.round(
    filteredRows.reduce(
      (s, r) => s + (r.readySharePct / 100) * r.studentsCount,
      0
    )
  );
  const batchReadyPct = Math.round((batchReadyCount / totalStudents) * 100);

  // Readiness tier distribution summing cleanly to totalStudents
  const competitiveCount = Math.round(batchReadyCount * 0.42);
  const readyCount = Math.max(0, batchReadyCount - competitiveCount);
  const remaining = Math.max(0, totalStudents - batchReadyCount);
  const closingCount = Math.round(remaining * 0.72);
  const foundationCount = Math.max(0, remaining - closingCount);

  const tiers: CohortTierSlice[] = [
    {
      id: 'competitive',
      label: 'Highly Competitive',
      rangeLabel: '85%+',
      studentCount: competitiveCount,
      percentage: Math.round((competitiveCount / totalStudents) * 100),
      barClass: 'bg-emerald-600',
    },
    {
      id: 'ready',
      label: 'Placement Ready',
      rangeLabel: '80–84%',
      studentCount: readyCount,
      percentage: Math.round((readyCount / totalStudents) * 100),
      barClass: 'bg-teal-600',
    },
    {
      id: 'closing',
      label: 'Closing Gaps',
      rangeLabel: '65–79%',
      studentCount: closingCount,
      percentage: Math.round((closingCount / totalStudents) * 100),
      barClass: 'bg-indigo-600',
    },
    {
      id: 'foundation',
      label: 'Needs Support',
      rangeLabel: '<65%',
      studentCount: foundationCount,
      percentage: Math.max(
        0,
        100 -
          Math.round((competitiveCount / totalStudents) * 100) -
          Math.round((readyCount / totalStudents) * 100) -
          Math.round((closingCount / totalStudents) * 100)
      ),
      barClass: 'bg-amber-600',
    },
  ];

  const skillGaps: CohortSkillGapRow[] = BASE_COHORT_TRACKS.filter(
    (seed) => specFilter === 'ALL' || seed.specialization === specFilter
  )
    .map((seed) => {
      const cohortAvg = Math.min(84, seed.gapCohortAvg + batchOffset);
      const affectedPct = Math.max(22, seed.gapAffectedPct - batchOffset * 2);
      const priority: CohortSkillGapRow['priority'] =
        cohortAvg < 70 ? 'High' : cohortAvg < 75 ? 'Medium' : 'Watch';
      return {
        id: `gap_${seed.shortName.toLowerCase()}`,
        specialization: seed.specialization,
        skillOrTopic: seed.gapTopic,
        cohortAvg,
        targetBenchmark: 80,
        affectedPct,
        priority,
        recommendedIntervention: seed.intervention,
      };
    })
    .sort((a, b) => a.cohortAvg - b.cohortAvg);

  return {
    totalStudents,
    batchReadinessAvg,
    batchQuizAvg,
    batchInterviewAvg,
    batchReadyCount,
    batchReadyPct,
    rows: filteredRows,
    tiers,
    skillGaps,
  };
}

export interface AwsServiceMapping {
  id: string;
  domainLayer: string;
  currentPrototype: string;
  targetAwsService: string;
  dataAndRoutingPattern: string;
  migrationPriority: 'Phase 1 · Core' | 'Phase 2 · Cohort' | 'Phase 3 · AI Scale';
}

export interface AwsEndpointMapping {
  route: string;
  currentHandler: string;
  awsTarget: string;
  authScope: string;
  persistenceOrAi: string;
}

export const AWS_SERVICE_MAPPINGS: AwsServiceMapping[] = [
  {
    id: 'auth',
    domainLayer: 'User Auth & RBAC',
    currentPrototype: 'Client profile state (careerbridge_profile_data in localStorage)',
    targetAwsService: 'Amazon Cognito User Pools',
    dataAndRoutingPattern:
      'OIDC / JWT claims with custom:collegeId, custom:batchYear, and Cognito Groups (student, placement_cell, faculty)',
    migrationPriority: 'Phase 1 · Core',
  },
  {
    id: 'sessions',
    domainLayer: 'Session Telemetry, Streaks & XP',
    currentPrototype: 'localStorage (pathway_analytics_sessions_v2, pathway_unlocked_badges_v1)',
    targetAwsService: 'Amazon DynamoDB',
    dataAndRoutingPattern:
      'SessionsTable (PK: USER#<userId>, SK: SESSION#<dateIso>#<sessionId>) + GSI1 (PK: BATCH#<batchId>#<spec>, SK: SCORE#<score>)',
    migrationPriority: 'Phase 1 · Core',
  },
  {
    id: 'batch_rds',
    domainLayer: 'Student Profiles, Cohorts & Drives',
    currentPrototype: 'mockData.ts / cohortBenchmarkData.ts static seeds',
    targetAwsService: 'Amazon RDS (PostgreSQL) + DynamoDB Streams',
    dataAndRoutingPattern:
      'Relational tables for students, cohorts, placement_drives, and eligibility_rules; Streams aggregate daily cohort rollups',
    migrationPriority: 'Phase 2 · Cohort',
  },
  {
    id: 'api_compute',
    domainLayer: 'API Layer & Business Logic',
    currentPrototype: 'Express server.ts (port 3000) serving Vite + /api/* routes',
    targetAwsService: 'Amazon API Gateway (HTTP API) + AWS Lambda',
    dataAndRoutingPattern:
      'Stateless TypeScript Lambda handlers behind Cognito JWT authorizer with per-route throttling and CloudWatch structured logs',
    migrationPriority: 'Phase 1 · Core',
  },
  {
    id: 'ai_rag',
    domainLayer: 'AI Evaluation & Grounded RAG',
    currentPrototype: 'server.ts Gemini endpoints + src/data/ragKnowledgeBase.ts in-memory retrieval',
    targetAwsService: 'Amazon Bedrock + OpenSearch Serverless + Secrets Manager',
    dataAndRoutingPattern:
      'Bedrock Knowledge Bases (S3 curriculum corpus -> Titan Embeddings -> OpenSearch Serverless) + Secrets Manager for external LLM keys',
    migrationPriority: 'Phase 3 · AI Scale',
  },
  {
    id: 'exports_cdn',
    domainLayer: 'SPA Hosting & Readiness Reports',
    currentPrototype: 'Client-side HTML/CSV download & window.print() modal',
    targetAwsService: 'Amazon S3 + Amazon CloudFront',
    dataAndRoutingPattern:
      'CloudFront edge distribution for Vite bundle + private S3 bucket emitting time-limited pre-signed URLs for mentor PDF/HTML exports',
    migrationPriority: 'Phase 2 · Cohort',
  },
];

export const AWS_ENDPOINT_MAPPINGS: AwsEndpointMapping[] = [
  {
    route: 'POST /api/assistant/rag-chat',
    currentHandler: 'server.ts + server/ragKnowledgeBase.ts',
    awsTarget: 'API Gateway -> Lambda (ragChatHandler)',
    authScope: 'Cognito JWT (student, faculty)',
    persistenceOrAi: 'Bedrock Knowledge Base retrieve + DynamoDB conversation log',
  },
  {
    route: 'POST /api/quiz/generate',
    currentHandler: 'server.ts -> generateWithGeminiResilience',
    awsTarget: 'API Gateway -> Lambda (quizGeneratorHandler)',
    authScope: 'Cognito JWT (student)',
    persistenceOrAi: 'S3 cached topic question bank + Secrets Manager API key',
  },
  {
    route: 'POST /api/interview/virtual-plan',
    currentHandler: 'server.ts -> virtualPlanBank fallback',
    awsTarget: 'API Gateway -> Lambda (interviewPlannerHandler)',
    authScope: 'Cognito JWT (student)',
    persistenceOrAi: 'RDS role rubrics + LLM prompt calibration',
  },
  {
    route: 'POST /api/interview/evaluate',
    currentHandler: 'server.ts -> structured rubric evaluator',
    awsTarget: 'API Gateway -> Lambda (evaluateAnswerHandler)',
    authScope: 'Cognito JWT (student)',
    persistenceOrAi: 'Writes scored session item into DynamoDB SessionsTable',
  },
  {
    route: 'GET /api/analytics/cohort/:batchId',
    currentHandler: 'Client cohortBenchmarkData.ts (to be server-backed)',
    awsTarget: 'API Gateway -> Lambda (cohortAnalyticsHandler)',
    authScope: 'Cognito Group: placement_cell | faculty',
    persistenceOrAi: 'Queries DynamoDB GSI1 + RDS cohort_rollups',
  },
  {
    route: 'POST /api/reports/readiness-export',
    currentHandler: 'Client readinessExport.ts HTML/CSV generator',
    awsTarget: 'API Gateway -> Lambda (reportExportHandler)',
    authScope: 'Cognito JWT (student, placement_cell)',
    persistenceOrAi: 'Renders PDF/HTML snapshot to S3 and returns pre-signed URL',
  },
];

export const AWS_DYNAMODB_SCHEMA_SNIPPET = `// DynamoDB Table: PathwaySessions (Single-Table Design)
PK: "USER#<cognitoSub>"                    // Partition Key
SK: "SESSION#<dateIso>#<sessionId>"       // Sort Key (chronological range queries)
GSI1PK: "COHORT#<batchId>#<specialization>"
GSI1SK: "DATE#<dateIso>#SCORE#<score>"

Attributes:
  sessionId: string        // sess_...
  moduleType: "Practice Quiz" | "Mock Interview" | "Virtual Interview" | "AI Tutor Drill"
  specialization: string
  topicOrRole: string
  score: number            // 0-100
  accuracyPct?: number
  technicalKnowledge: number
  problemSolving: number
  communicationClarity: number
  communicationFluency: number
  xpEarned: number
  ttl?: number             // Optional retention policy`;

export const AWS_RDS_SCHEMA_SNIPPET = `-- Amazon RDS (PostgreSQL) Relational Core
CREATE TABLE cohorts (
  batch_id        VARCHAR(32) PRIMARY KEY, -- e.g. PGDM_2026
  program_name    VARCHAR(120) NOT NULL,
  target_readiness SMALLINT DEFAULT 80
);

CREATE TABLE students (
  student_id      UUID PRIMARY KEY,
  cognito_sub     VARCHAR(64) UNIQUE NOT NULL,
  batch_id        VARCHAR(32) REFERENCES cohorts(batch_id),
  specialization  VARCHAR(80) NOT NULL,
  target_role     VARCHAR(120) NOT NULL,
  readiness_score SMALLINT DEFAULT 0,
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE cohort_skill_rollups (
  batch_id        VARCHAR(32) REFERENCES cohorts(batch_id),
  specialization  VARCHAR(80) NOT NULL,
  skill_topic     VARCHAR(120) NOT NULL,
  cohort_avg      SMALLINT NOT NULL,
  affected_pct    SMALLINT NOT NULL,
  PRIMARY KEY (batch_id, specialization, skill_topic)
);`;
