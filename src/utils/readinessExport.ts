import { AnalyticsSessionRecord, SkillCategoryData, StudentProfile } from '../types';
import {
  buildTopicAccuracyData,
  computeReadinessRecommendation,
  computeSessionStats,
  resolveEffectiveAnalyticsSessions,
  ReadinessRecommendation,
  TopicAccuracyPoint,
} from './analyticsStorage';

export interface ReadinessSummaryModel {
  generatedAtLabel: string;
  studentName: string;
  college: string;
  degree: string;
  specialization: string;
  targetRole: string;
  graduationYear: number;
  readinessScore: number;
  targetBenchmark: number;
  gapPoints: number;
  quizCount: number;
  interviewCount: number;
  tutorDrillCount: number;
  totalSessions: number;
  avgQuizAccuracy: number;
  avgInterviewScore: number;
  avgFluency: number;
  avgClarity: number;
  skills: SkillCategoryData[];
  topicAccuracy: TopicAccuracyPoint[];
  recentInterviews: AnalyticsSessionRecord[];
  recommendation: ReadinessRecommendation;
  skillPillars: { label: string; score: number }[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateReadinessSummaryModel(
  profile: StudentProfile,
  sessions: AnalyticsSessionRecord[]
): ReadinessSummaryModel {
  const pool = resolveEffectiveAnalyticsSessions(
    sessions,
    profile.specialization,
    profile.targetRole,
    'active'
  ).sessions;

  const stats = computeSessionStats(
    pool,
    profile.interviewReadinessScore,
    profile.overallSkillScore
  );

  const topicAccuracy = buildTopicAccuracyData(
    pool,
    profile.specialization,
    'active'
  );

  const recentInterviews = pool
    .filter(
      (s) => s.moduleType === 'Mock Interview' || s.moduleType === 'Virtual Interview'
    )
    .slice(0, 5);

  const recommendation = computeReadinessRecommendation(profile, sessions);

  const count = pool.length || 1;
  const technical = pool.length
    ? Math.round(pool.reduce((s, r) => s + r.technicalKnowledge, 0) / count)
    : profile.overallSkillScore;
  const problemSolving = pool.length
    ? Math.round(pool.reduce((s, r) => s + r.problemSolving, 0) / count)
    : profile.overallSkillScore;

  const skillPillars = [
    { label: 'Technical Knowledge', score: technical },
    { label: 'Problem Solving', score: problemSolving },
    { label: 'Communication Clarity', score: stats.avgClarity },
    { label: 'Fluency', score: stats.avgFluency },
  ];

  return {
    generatedAtLabel: new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    studentName: profile.name,
    college: profile.college,
    degree: profile.degree,
    specialization: profile.specialization,
    targetRole: profile.targetRole,
    graduationYear: profile.graduationYear,
    readinessScore: profile.placementReadinessScore,
    targetBenchmark: 80,
    gapPoints: 80 - profile.placementReadinessScore,
    quizCount: stats.quizCount,
    interviewCount: stats.interviewCount,
    tutorDrillCount: stats.tutorDrillCount,
    totalSessions: stats.totalSessions,
    avgQuizAccuracy: stats.avgQuizAccuracy,
    avgInterviewScore: stats.avgInterviewScore,
    avgFluency: stats.avgFluency,
    avgClarity: stats.avgClarity,
    skills: Object.values(profile.skills),
    topicAccuracy,
    recentInterviews,
    recommendation,
    skillPillars,
  };
}

function buildRadarSvg(skills: SkillCategoryData[]): string {
  const size = 240;
  const cx = 120;
  const cy = 120;
  const radius = 78;
  const items = skills.slice(0, 5);
  if (items.length < 3) return '';

  const angleStep = (Math.PI * 2) / items.length;
  const getPoint = (idx: number, pct: number) => {
    const angle = -Math.PI / 2 + idx * angleStep;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const rings = [25, 50, 75, 100]
    .map((pct) => {
      const pts = items
        .map((_, idx) => getPoint(idx, pct).map((v) => v.toFixed(1)).join(','))
        .join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#e2e8f0" stroke-width="1" />`;
    })
    .join('');

  const axes = items
    .map((_, idx) => {
      const [x, y] = getPoint(idx, 100);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" />`;
    })
    .join('');

  const benchmarkPts = items
    .map((sk, idx) => getPoint(idx, sk.benchmark).map((v) => v.toFixed(1)).join(','))
    .join(' ');
  const currentPts = items
    .map((sk, idx) => getPoint(idx, sk.score).map((v) => v.toFixed(1)).join(','))
    .join(' ');

  const labels = items
    .map((sk, idx) => {
      const angle = -Math.PI / 2 + idx * angleStep;
      const lr = radius + 22;
      const lx = cx + lr * Math.cos(angle);
      const ly = cy + lr * Math.sin(angle);
      const anchor =
        Math.abs(Math.cos(angle)) < 0.25
          ? 'middle'
          : Math.cos(angle) > 0
          ? 'start'
          : 'end';
      const shortName = sk.name.length > 14 ? `${sk.name.slice(0, 12)}…` : sk.name;
      return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="9" font-family="sans-serif" fill="#334155" font-weight="600">${escapeHtml(shortName)}</text>`;
    })
    .join('');

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    ${rings}
    ${axes}
    <polygon points="${benchmarkPts}" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="3 3" />
    <polygon points="${currentPts}" fill="rgba(79,70,229,0.18)" stroke="#4f46e5" stroke-width="2" />
    ${labels}
  </svg>`;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadReadinessHtmlReport(
  profile: StudentProfile,
  sessions: AnalyticsSessionRecord[]
): void {
  const model = generateReadinessSummaryModel(profile, sessions);
  const slug = profile.name.replace(/[^a-zA-Z0-9]/g, '_');
  const radarSvg = buildRadarSvg(model.skills);

  const skillRowsHtml = model.skills
    .map((sk) => {
      const diff = sk.score - sk.benchmark;
      const badge = diff >= 0 ? `+${diff}%` : `${diff}%`;
      const color = diff >= 0 ? '#059669' : '#d97706';
      return `<tr>
        <td>${escapeHtml(sk.name)}</td>
        <td style="text-align:right;font-weight:700;">${sk.score}%</td>
        <td style="text-align:right;">${sk.benchmark}%</td>
        <td style="text-align:right;color:${color};font-weight:700;">${badge}</td>
      </tr>`;
    })
    .join('');

  const topicRowsHtml = model.topicAccuracy
    .map(
      (t) => `<tr>
      <td>${escapeHtml(t.topic)}</td>
      <td style="text-align:right;">${t.sessions}</td>
      <td style="text-align:right;font-weight:700;color:${t.accuracy >= 80 ? '#059669' : '#d97706'};">${t.accuracy}%</td>
      <td style="text-align:right;">${t.accuracy >= 80 ? 'On Target' : `${t.accuracy - 80}%`}</td>
    </tr>`
    )
    .join('');

  const interviewRowsHtml = model.recentInterviews
    .map((sess) => {
      const dateStr = new Date(sess.dateIso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      const notes =
        sess.weakAreas && sess.weakAreas.length > 0
          ? `Focus: ${sess.weakAreas.join(', ')}`
          : sess.strongAreas && sess.strongAreas.length > 0
          ? `Strength: ${sess.strongAreas.join(', ')}`
          : 'Structured response recorded';
      return `<tr>
        <td>${escapeHtml(dateStr)}</td>
        <td>${escapeHtml(sess.topicOrRole)}</td>
        <td style="text-align:right;font-weight:700;">${sess.score}%</td>
        <td style="text-align:right;">${sess.communicationFluency}%</td>
        <td>${escapeHtml(notes)}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Readiness Summary — ${escapeHtml(model.studentName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 32px; }
    .sheet { max-width: 900px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
    h1 { margin: 0 0 6px 0; font-size: 22px; }
    .meta { font-size: 12px; color: #475569; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; background: #f8fafc; }
    .kpi-label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .kpi-val { font-size: 24px; font-weight: 800; margin-top: 6px; font-variant-numeric: tabular-nums; }
    .grid2 { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 20px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { color: #64748b; font-weight: 700; font-size: 11px; text-transform: uppercase; }
    h2 { font-size: 14px; margin: 0 0 10px 0; }
    .rec { border: 1px solid #c7d2fe; background: #eef2ff; border-radius: 12px; padding: 14px 16px; font-size: 13px; margin-bottom: 24px; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1>PathWay AI · Placement Readiness Summary</h1>
        <div class="meta">${escapeHtml(model.studentName)} · ${escapeHtml(model.degree)} · ${escapeHtml(model.college)} · Class of ${model.graduationYear}</div>
        <div class="meta" style="margin-top:4px;">Track: <strong>${escapeHtml(model.specialization)}</strong> · Target Role: <strong>${escapeHtml(model.targetRole)}</strong></div>
      </div>
      <div class="meta" style="text-align:right;">
        <div>Generated ${escapeHtml(model.generatedAtLabel)}</div>
        <div style="margin-top:4px;">${model.totalSessions} tracked sessions (${model.quizCount} quizzes · ${model.interviewCount} interviews · ${model.tutorDrillCount} AI drills)</div>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi">
        <div class="kpi-label">Placement Readiness</div>
        <div class="kpi-val">${model.readinessScore}%</div>
        <div class="meta">${model.gapPoints <= 0 ? 'Meets 80% Target' : `${model.gapPoints} pts below 80% target`}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Avg Quiz Accuracy</div>
        <div class="kpi-val">${model.avgQuizAccuracy}%</div>
        <div class="meta">${model.quizCount} completed quizzes</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Mock Interview Avg</div>
        <div class="kpi-val">${model.avgInterviewScore}%</div>
        <div class="meta">${model.interviewCount} evaluated rounds</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Spoken Fluency / Clarity</div>
        <div class="kpi-val">${model.avgFluency}%</div>
        <div class="meta">Clarity score: ${model.avgClarity}%</div>
      </div>
    </div>

    <div class="rec">
      <strong>Next Recommended Mentor Action:</strong> ${escapeHtml(model.recommendation.recommendedActionLabel)} — ${escapeHtml(model.recommendation.rationale)}
    </div>

    <div class="grid2">
      <div>
        <h2>Domain Competency Matrix vs. Benchmark</h2>
        <table>
          <thead><tr><th>Competency</th><th style="text-align:right;">Current</th><th style="text-align:right;">Target</th><th style="text-align:right;">Gap</th></tr></thead>
          <tbody>${skillRowsHtml}</tbody>
        </table>
      </div>
      <div style="text-align:center;">
        <h2>Skill Radar Snapshot</h2>
        ${radarSvg}
      </div>
    </div>

    <div style="margin-bottom:24px;">
      <h2>Quiz &amp; Topic Accuracy Breakdown (80% Benchmark)</h2>
      <table>
        <thead><tr><th>Topic / Subject</th><th style="text-align:right;">Sessions</th><th style="text-align:right;">Avg Accuracy</th><th style="text-align:right;">vs 80%</th></tr></thead>
        <tbody>${topicRowsHtml}</tbody>
      </table>
    </div>

    <div>
      <h2>Recent Mock Interview Feedback</h2>
      <table>
        <thead><tr><th>Date</th><th>Round / Role</th><th style="text-align:right;">Score</th><th style="text-align:right;">Fluency</th><th>Feedback Highlight</th></tr></thead>
        <tbody>${interviewRowsHtml}</tbody>
      </table>
    </div>
  </div>
</body>
</html>`;

  triggerFileDownload(
    `PathWay_Readiness_Summary_${slug}.html`,
    html,
    'text/html;charset=utf-8'
  );
}

export function downloadReadinessCsvReport(
  profile: StudentProfile,
  sessions: AnalyticsSessionRecord[]
): void {
  const model = generateReadinessSummaryModel(profile, sessions);
  const slug = profile.name.replace(/[^a-zA-Z0-9]/g, '_');

  const lines: string[] = [
    'PathWay AI Placement Readiness Summary',
    ['Student', model.studentName, 'Specialization', model.specialization, 'Target Role', model.targetRole, 'Generated', model.generatedAtLabel].map(escapeCsvCell).join(','),
    ['Readiness Score (%)', model.readinessScore, 'Target Benchmark (%)', model.targetBenchmark, 'Avg Quiz Accuracy (%)', model.avgQuizAccuracy, 'Mock Interview Avg (%)', model.avgInterviewScore, 'Fluency (%)', model.avgFluency].map(escapeCsvCell).join(','),
    '',
    'Competency Matrix',
    'Skill,Current Score (%),Role Benchmark (%),Gap (%)',
    ...model.skills.map((s) =>
      [s.name, s.score, s.benchmark, s.score - s.benchmark].map(escapeCsvCell).join(',')
    ),
    '',
    'Topic Accuracy Breakdown',
    'Topic,Sessions,Average Accuracy (%),vs 80% Target',
    ...model.topicAccuracy.map((t) =>
      [t.topic, t.sessions, t.accuracy, t.accuracy - 80].map(escapeCsvCell).join(',')
    ),
    '',
    'Recorded Practice & Interview Sessions',
    'Date,Module,Specialization,Topic or Role,Score (%),Technical (%),Problem Solving (%),Clarity (%),Fluency (%)',
    ...resolveEffectiveAnalyticsSessions(
      sessions,
      profile.specialization,
      profile.targetRole,
      'active'
    ).sessions.map((sess) =>
      [
        sess.dateIso,
        sess.moduleType,
        sess.specialization,
        sess.topicOrRole,
        sess.score,
        sess.technicalKnowledge,
        sess.problemSolving,
        sess.communicationClarity,
        sess.communicationFluency,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  triggerFileDownload(
    `PathWay_Analytics_${slug}.csv`,
    lines.join('\n'),
    'text/csv;charset=utf-8'
  );
}

export function downloadAwsArchitectureBrief(): void {
  const md = `# PathWay AI — AWS Production Migration Architecture Brief

## 1. Current Prototype State
- Frontend: React + Vite + TypeScript SPA
- Local Persistence: localStorage (careerbridge_profile_data, pathway_analytics_sessions_v2, pathway_unlocked_badges_v1)
- API & AI Proxy: Express server.ts (/api/quiz/generate, /api/interview/virtual-plan, /api/interview/evaluate, /api/assistant/rag-chat)
- Grounded Knowledge Base: In-memory corpus in src/data/ragKnowledgeBase.ts

## 2. Target AWS Architecture
- Edge & Hosting: Amazon S3 + Amazon CloudFront (HTTPS + WAF)
- Identity & RBAC: Amazon Cognito User Pools (groups: student, placement_cell, faculty)
- Compute & Routing: Amazon API Gateway (HTTP API) + AWS Lambda (Node.js 20 / TypeScript)
- Session & Streak Persistence: Amazon DynamoDB (PK: USER#<sub >, SK: SESSION#<dateIso>#<id>, GSI1: COHORT#<batch>#<spec>)
- Profiles, Cohorts & Placement Drives: Amazon RDS (PostgreSQL) + DynamoDB Streams rollup Lambda
- AI & Managed RAG: Amazon Bedrock (Knowledge Bases + OpenSearch Serverless + Secrets Manager)
- Readiness Exports: Private Amazon S3 bucket with pre-signed URLs for printable mentor PDF/HTML packs
`;
  triggerFileDownload(
    'PathWay_AWS_Migration_Blueprint.md',
    md,
    'text/markdown;charset=utf-8'
  );
}
