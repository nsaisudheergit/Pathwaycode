import {
  AnalyticsModuleType,
  AnalyticsSessionRecord,
  AnalyticsTimeframe,
  InterviewPillarName,
  NewSessionHistoryInput,
  SessionRecordType,
  SpecializationType,
} from '../types';
import { SPECIALIZATIONS } from '../data/specializationData';

const SESSION_HISTORY_STORAGE_KEY = 'pathway_session_history_v3';
const LEGACY_V2_STORAGE_KEY = 'pathway_analytics_sessions_v2';
const LEGACY_V1_STORAGE_KEY = 'pathway_analytics_sessions_v1';

export const LIVE_DATA_THRESHOLD = 3;

function daysAgoIso(daysAgo: number, hourOffset = 14): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hourOffset, 15, 0, 0);
  return d.toISOString();
}

function inferSessionType(moduleType: AnalyticsModuleType): SessionRecordType {
  return moduleType === 'Mock Interview' || moduleType === 'Virtual Interview'
    ? 'interview'
    : 'quiz';
}

function getSubjectsForSpecialization(specialization: SpecializationType): string[] {
  const specMeta =
    SPECIALIZATIONS.find((s) => s.id === specialization) || SPECIALIZATIONS[0];
  return (
    specMeta.subjects || [
      'Core Foundations',
      'Applied Case Solving',
      'Quantitative Methods',
      'Domain Strategy',
    ]
  );
}

export function normalizeSessionRecord(
  raw: Partial<AnalyticsSessionRecord> & {
    id: string;
    moduleType: AnalyticsModuleType;
    specialization: SpecializationType;
    topicOrRole: string;
  }
): AnalyticsSessionRecord {
  const iso = raw.timestamp || raw.dateIso || new Date().toISOString();
  const scoreVal = Math.round(
    Math.min(100, Math.max(0, raw.scorePercent ?? raw.score ?? 75))
  );
  const type: SessionRecordType = raw.type || inferSessionType(raw.moduleType);
  const durationSec =
    typeof raw.durationSec === 'number' && raw.durationSec > 0
      ? Math.round(raw.durationSec)
      : type === 'interview'
      ? 420
      : 180;

  return {
    id: raw.id,
    type,
    dateIso: iso,
    timestamp: iso,
    moduleType: raw.moduleType,
    specialization: raw.specialization,
    topicOrRole: raw.topicOrRole,
    topicPillar: raw.topicPillar || raw.topicOrRole,
    score: scoreVal,
    scorePercent: scoreVal,
    accuracyPct:
      raw.accuracyPct !== undefined
        ? Math.round(Math.min(100, Math.max(0, raw.accuracyPct)))
        : type === 'quiz'
        ? scoreVal
        : undefined,
    durationSec,
    technicalKnowledge: Math.round(
      Math.min(100, Math.max(0, raw.technicalKnowledge ?? scoreVal))
    ),
    problemSolving: Math.round(
      Math.min(100, Math.max(0, raw.problemSolving ?? scoreVal))
    ),
    communicationClarity: Math.round(
      Math.min(100, Math.max(0, raw.communicationClarity ?? scoreVal))
    ),
    communicationFluency: Math.round(
      Math.min(100, Math.max(0, raw.communicationFluency ?? scoreVal))
    ),
    topicBreakdown: raw.topicBreakdown,
    pillarScores: raw.pillarScores,
    strongAreas: raw.strongAreas,
    weakAreas: raw.weakAreas,
    isStarterBaseline:
      raw.isStarterBaseline ?? (typeof raw.id === 'string' && raw.id.startsWith('seed_')),
  };
}

export function generateSeedSessionsForTrack(
  specialization: SpecializationType,
  targetRole: string,
  includeMonthly = true
): AnalyticsSessionRecord[] {
  const specMeta =
    SPECIALIZATIONS.find((s) => s.id === specialization) || SPECIALIZATIONS[0];
  const subjects = getSubjectsForSpecialization(specialization);
  const s1 = subjects[0] || 'Core Foundations';
  const s2 = subjects[1] || subjects[0] || 'Applied Case Solving';
  const s3 = subjects[2] || subjects[0] || 'Quantitative Methods';
  const s4 = subjects[3] || subjects[1] || 'Domain Strategy';

  const role = targetRole || specMeta.roles[0] || 'Analyst';
  const slug = specialization.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();

  const rawSeed: Array<
    Omit<AnalyticsSessionRecord, 'type' | 'timestamp' | 'scorePercent' | 'durationSec'> & {
      durationSec: number;
    }
  > = [
    // Daily window (Days 0-6)
    {
      id: `seed_${slug}_d0_quiz`,
      dateIso: daysAgoIso(0, 10),
      moduleType: 'Practice Quiz',
      specialization,
      topicOrRole: s1,
      score: 84,
      accuracyPct: 84,
      durationSec: 185,
      technicalKnowledge: 85,
      problemSolving: 82,
      communicationClarity: 80,
      communicationFluency: 78,
      topicBreakdown: [{ topic: s1, correct: 4, total: 5, accuracyPercent: 80 }],
      strongAreas: [s1],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_d0_int`,
      dateIso: daysAgoIso(0, 15),
      moduleType: 'Mock Interview',
      specialization,
      topicOrRole: `${role} · Technical Round`,
      score: 79,
      durationSec: 340,
      technicalKnowledge: 81,
      problemSolving: 78,
      communicationClarity: 79,
      communicationFluency: 77,
      pillarScores: { Technical: 81, 'Problem Solving': 77 },
      strongAreas: ['Technical Framing', s1],
      weakAreas: ['Quantified Impact Metrics'],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_d1_tutor`,
      dateIso: daysAgoIso(1, 11),
      moduleType: 'AI Tutor Drill',
      specialization,
      topicOrRole: s4,
      score: 82,
      accuracyPct: 82,
      durationSec: 150,
      technicalKnowledge: 83,
      problemSolving: 81,
      communicationClarity: 84,
      communicationFluency: 80,
      strongAreas: [s4],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_d1_quiz`,
      dateIso: daysAgoIso(1, 16),
      moduleType: 'Practice Quiz',
      specialization,
      topicOrRole: s3,
      score: 70,
      accuracyPct: 70,
      durationSec: 210,
      technicalKnowledge: 72,
      problemSolving: 68,
      communicationClarity: 73,
      communicationFluency: 71,
      topicBreakdown: [{ topic: s3, correct: 7, total: 10, accuracyPercent: 70 }],
      weakAreas: [s3],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_d2_virt`,
      dateIso: daysAgoIso(2, 11),
      moduleType: 'Virtual Interview',
      specialization,
      topicOrRole: `${role} · 10-Question Panel`,
      score: 78,
      durationSec: 760,
      technicalKnowledge: 80,
      problemSolving: 77,
      communicationClarity: 79,
      communicationFluency: 76,
      pillarScores: {
        Technical: 80,
        'Problem Solving': 77,
        Behavioral: 76,
        'Attitude-based': 82,
      },
      strongAreas: ['Structured Problem Breakdown', 'Attitude & Ownership'],
      weakAreas: [s3, 'Concise Pacing under Time Limit'],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_d3_quiz`,
      dateIso: daysAgoIso(3, 18),
      moduleType: 'Practice Quiz',
      specialization,
      topicOrRole: s2,
      score: 82,
      accuracyPct: 82,
      durationSec: 195,
      technicalKnowledge: 83,
      problemSolving: 81,
      communicationClarity: 78,
      communicationFluency: 76,
      topicBreakdown: [{ topic: s2, correct: 4, total: 5, accuracyPercent: 80 }],
      strongAreas: [s2],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_d5_quiz`,
      dateIso: daysAgoIso(5, 13),
      moduleType: 'Practice Quiz',
      specialization,
      topicOrRole: s4,
      score: 68,
      accuracyPct: 68,
      durationSec: 205,
      technicalKnowledge: 67,
      problemSolving: 70,
      communicationClarity: 72,
      communicationFluency: 70,
      topicBreakdown: [{ topic: s4, correct: 3, total: 5, accuracyPercent: 60 }],
      weakAreas: [s4],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_w2_quiz`,
      dateIso: daysAgoIso(10, 12),
      moduleType: 'Practice Quiz',
      specialization,
      topicOrRole: s1,
      score: 78,
      accuracyPct: 78,
      durationSec: 180,
      technicalKnowledge: 79,
      problemSolving: 77,
      communicationClarity: 75,
      communicationFluency: 73,
      strongAreas: [s1],
      isStarterBaseline: true,
    },
    {
      id: `seed_${slug}_w3_int`,
      dateIso: daysAgoIso(18, 11),
      moduleType: 'Mock Interview',
      specialization,
      topicOrRole: `${role} · Behavioral Round`,
      score: 75,
      durationSec: 310,
      technicalKnowledge: 72,
      problemSolving: 74,
      communicationClarity: 79,
      communicationFluency: 76,
      pillarScores: { Behavioral: 78, 'Attitude-based': 79 },
      strongAreas: ['STAR Storytelling'],
      isStarterBaseline: true,
    },
  ];

  if (includeMonthly) {
    rawSeed.push(
      {
        id: `seed_${slug}_m2_quiz`,
        dateIso: daysAgoIso(46, 14),
        moduleType: 'Practice Quiz',
        specialization,
        topicOrRole: s2,
        score: 70,
        accuracyPct: 70,
        durationSec: 215,
        technicalKnowledge: 71,
        problemSolving: 69,
        communicationClarity: 69,
        communicationFluency: 67,
        isStarterBaseline: true,
      },
      {
        id: `seed_${slug}_m3_int`,
        dateIso: daysAgoIso(80, 15),
        moduleType: 'Virtual Interview',
        specialization,
        topicOrRole: `${role} · 10-Question Panel`,
        score: 66,
        durationSec: 690,
        technicalKnowledge: 66,
        problemSolving: 67,
        communicationClarity: 68,
        communicationFluency: 65,
        pillarScores: {
          Technical: 66,
          'Problem Solving': 67,
          Behavioral: 65,
          'Attitude-based': 68,
        },
        isStarterBaseline: true,
      }
    );
  }

  return rawSeed
    .map((item) => normalizeSessionRecord(item))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function generateSeedAnalyticsSessions(
  specialization: SpecializationType,
  targetRole: string
): AnalyticsSessionRecord[] {
  const primary = generateSeedSessionsForTrack(specialization, targetRole, true);

  const secondarySpec: SpecializationType =
    specialization === 'Finance' ? 'Business Analytics' : 'Finance';
  const secondaryMeta =
    SPECIALIZATIONS.find((s) => s.id === secondarySpec) || SPECIALIZATIONS[0];
  const secSubjects = secondaryMeta.subjects || ['Core Concepts', 'Analytics'];

  const secondaryRecords: AnalyticsSessionRecord[] = [
    normalizeSessionRecord({
      id: `seed_cross_1`,
      dateIso: daysAgoIso(2, 19),
      moduleType: 'Practice Quiz',
      specialization: secondarySpec,
      topicOrRole: secSubjects[0] || 'Core Finance',
      score: 80,
      accuracyPct: 80,
      durationSec: 170,
      technicalKnowledge: 81,
      problemSolving: 79,
      communicationClarity: 77,
      communicationFluency: 75,
      isStarterBaseline: true,
    }),
    normalizeSessionRecord({
      id: `seed_cross_2`,
      dateIso: daysAgoIso(12, 14),
      moduleType: 'Mock Interview',
      specialization: secondarySpec,
      topicOrRole: `${secondaryMeta.roles[0] || 'Analyst'} · Technical Round`,
      score: 76,
      durationSec: 320,
      technicalKnowledge: 77,
      problemSolving: 75,
      communicationClarity: 78,
      communicationFluency: 76,
      pillarScores: { Technical: 77, 'Problem Solving': 75 },
      isStarterBaseline: true,
    }),
  ];

  return [...primary, ...secondaryRecords].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

/**
 * Loads ONLY real user-completed sessionHistory records from localStorage,
 * migrating any non-seed user records from legacy storage keys if present.
 */
export function loadUserSessionHistory(): AnalyticsSessionRecord[] {
  try {
    const rawV3 = localStorage.getItem(SESSION_HISTORY_STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((r) => r && r.id && !String(r.id).startsWith('seed_') && !r.isStarterBaseline)
          .map((r) => normalizeSessionRecord({ ...r, isStarterBaseline: false }))
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      }
    }

    // Migrate real user-recorded sessions from legacy keys
    const migrated: AnalyticsSessionRecord[] = [];
    const seen = new Set<string>();
    for (const key of [LEGACY_V2_STORAGE_KEY, LEGACY_V1_STORAGE_KEY]) {
      const rawLegacy = localStorage.getItem(key);
      if (!rawLegacy) continue;
      const parsed = JSON.parse(rawLegacy);
      if (!Array.isArray(parsed)) continue;
      for (const item of parsed) {
        if (
          item &&
          item.id &&
          !String(item.id).startsWith('seed_') &&
          !item.isStarterBaseline &&
          !seen.has(item.id)
        ) {
          seen.add(item.id);
          migrated.push(normalizeSessionRecord({ ...item, isStarterBaseline: false }));
        }
      }
    }

    migrated.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    if (migrated.length > 0) {
      saveUserSessionHistory(migrated);
    }
    return migrated;
  } catch (err) {
    console.warn('Unable to read sessionHistory from localStorage:', err);
    return [];
  }
}

export function saveUserSessionHistory(sessions: AnalyticsSessionRecord[]): void {
  try {
    const clean = sessions
      .filter((s) => !s.isStarterBaseline && !s.id.startsWith('seed_'))
      .map((s) => normalizeSessionRecord({ ...s, isStarterBaseline: false }));
    localStorage.setItem(SESSION_HISTORY_STORAGE_KEY, JSON.stringify(clean));
  } catch (err) {
    console.warn('Unable to persist sessionHistory to localStorage:', err);
  }
}

export function buildSessionRecord(
  entry: NewSessionHistoryInput
): AnalyticsSessionRecord {
  const nowIso = entry.timestamp || entry.dateIso || new Date().toISOString();
  const id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return normalizeSessionRecord({
    ...entry,
    id,
    dateIso: nowIso,
    timestamp: nowIso,
    isStarterBaseline: false,
  });
}

export function appendUserSessionHistory(
  existing: AnalyticsSessionRecord[],
  entry: NewSessionHistoryInput
): { next: AnalyticsSessionRecord[]; record: AnalyticsSessionRecord } {
  const record = buildSessionRecord(entry);
  const next = [record, ...existing].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
  saveUserSessionHistory(next);
  return { next, record };
}

export interface EffectiveAnalyticsResult {
  sessions: AnalyticsSessionRecord[];
  liveSessionCount: number;
  isBlendedWithBaseline: boolean;
  remainingForFullLive: number;
}

/**
 * Blends live user sessionHistory with starter baseline data when fewer than 3 live
 * user sessions exist in the requested scope, and switches automatically to 100% live
 * user data once 3 or more sessions have been recorded.
 */
export function resolveEffectiveAnalyticsSessions(
  sessionHistory: AnalyticsSessionRecord[],
  activeSpecialization: SpecializationType,
  targetRole: string,
  trackScope: 'all' | 'active' = 'active'
): EffectiveAnalyticsResult {
  const liveAll = sessionHistory
    .filter((s) => !s.isStarterBaseline && !s.id.startsWith('seed_'))
    .map((s) => normalizeSessionRecord({ ...s, isStarterBaseline: false }));

  const livePool =
    trackScope === 'active'
      ? liveAll.filter((s) => s.specialization === activeSpecialization)
      : liveAll;

  if (livePool.length >= LIVE_DATA_THRESHOLD) {
    return {
      sessions: livePool.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
      liveSessionCount: livePool.length,
      isBlendedWithBaseline: false,
      remainingForFullLive: 0,
    };
  }

  const starterPool =
    trackScope === 'active'
      ? generateSeedSessionsForTrack(activeSpecialization, targetRole, true)
      : generateSeedAnalyticsSessions(activeSpecialization, targetRole);

  // Keep blended pool concise and responsive so every new user session visibly shifts charts
  const baselineQuota = Math.max(0, 6 - livePool.length * 2);
  const selectedBaseline = starterPool.slice(0, Math.max(2, baselineQuota));

  const combined = [...livePool, ...selectedBaseline].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    sessions: combined,
    liveSessionCount: livePool.length,
    isBlendedWithBaseline: true,
    remainingForFullLive: Math.max(0, LIVE_DATA_THRESHOLD - livePool.length),
  };
}

/**
 * Legacy compatibility helpers (delegated cleanly to unified sessionHistory)
 */
export function ensureSeededTrackSessions(
  existing: AnalyticsSessionRecord[],
  _specialization: SpecializationType,
  _targetRole: string
): AnalyticsSessionRecord[] {
  return existing;
}

export function loadAnalyticsSessions(
  _specialization: SpecializationType,
  _targetRole: string
): AnalyticsSessionRecord[] {
  return loadUserSessionHistory();
}

export function saveAnalyticsSessions(sessions: AnalyticsSessionRecord[]): void {
  saveUserSessionHistory(sessions);
}

export function appendAnalyticsSession(
  existing: AnalyticsSessionRecord[],
  entry: NewSessionHistoryInput
): AnalyticsSessionRecord[] {
  return appendUserSessionHistory(existing, entry).next;
}

export interface TimeBucketPoint {
  key: string;
  label: string;
  fullLabel: string;
  quizAvg: number | null;
  interviewAvg: number | null;
  fluencyAvg: number | null;
  overallAvg: number | null;
  sessionCount: number;
}

export interface SessionMixSlice {
  id: 'quizzes' | 'interviews' | 'tutor_drills';
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface TopicAccuracyPoint {
  topic: string;
  shortTopic: string;
  accuracy: number;
  sessions: number;
  target: number;
}

export interface ConsistentSessionStats {
  totalSessions: number;
  quizCount: number;
  interviewCount: number;
  tutorDrillCount: number;
  avgQuizAccuracy: number;
  avgInterviewScore: number;
  avgFluency: number;
  avgClarity: number;
  scoreDelta: number;
  fluencyDelta: number;
}

export interface ReadinessRecommendation {
  currentReadiness: number;
  targetBenchmark: number;
  gapPoints: number;
  isOnTarget: boolean;
  weakestSkillName: string;
  weakestSkillScore: number;
  weakestSkillBenchmark: number;
  weakestQuizTopic: string;
  weakestQuizAccuracy: number | null;
  recommendedActionType: 'quiz' | 'interview';
  recommendedActionLabel: string;
  recommendedTarget: string;
  rationale: string;
}

/**
 * Returns sessions scoped to the active track.
 */
export function getScopedTrackSessions(
  sessions: AnalyticsSessionRecord[],
  activeSpecialization: SpecializationType
): AnalyticsSessionRecord[] {
  const slug = activeSpecialization.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
  const trackSeedPrefix = `seed_${slug}_`;
  return sessions.filter(
    (s) =>
      (!s.isStarterBaseline && !s.id.startsWith('seed_') && s.specialization === activeSpecialization) ||
      s.id.startsWith(trackSeedPrefix)
  );
}

/**
 * Derives Overall Readiness Score dynamically from effective sessionHistory metrics
 * (weighted blend of quiz accuracy, interview evaluation score, and communication fluency).
 */
export function computeLiveReadinessScore(
  effectiveSessions: AnalyticsSessionRecord[],
  fallbackReadiness = 75,
  fallbackInterview = 75,
  fallbackSkill = 75
): number {
  if (effectiveSessions.length === 0) {
    return fallbackReadiness;
  }
  const stats = computeSessionStats(
    effectiveSessions,
    fallbackInterview,
    fallbackSkill
  );
  const technicalAvg = Math.round(
    effectiveSessions.reduce((sum, s) => sum + s.technicalKnowledge, 0) /
      effectiveSessions.length
  );
  const composite = Math.round(
    stats.avgQuizAccuracy * 0.35 +
      stats.avgInterviewScore * 0.35 +
      technicalAvg * 0.15 +
      stats.avgFluency * 0.15
  );
  return Math.min(100, Math.max(0, composite));
}

export function buildInterviewPillarBreakdown(
  sessions: AnalyticsSessionRecord[]
): Array<{ pillar: InterviewPillarName; score: number; count: number }> {
  const pillarNames: InterviewPillarName[] = [
    'Technical',
    'Problem Solving',
    'Behavioral',
    'Attitude-based',
  ];

  const accum: Record<InterviewPillarName, { sum: number; count: number }> = {
    Technical: { sum: 0, count: 0 },
    'Problem Solving': { sum: 0, count: 0 },
    Behavioral: { sum: 0, count: 0 },
    'Attitude-based': { sum: 0, count: 0 },
  };

  const interviewSessions = sessions.filter(
    (s) =>
      s.type === 'interview' ||
      s.moduleType === 'Mock Interview' ||
      s.moduleType === 'Virtual Interview'
  );

  for (const sess of interviewSessions) {
    if (sess.pillarScores) {
      for (const p of pillarNames) {
        const val = sess.pillarScores[p];
        if (typeof val === 'number' && !Number.isNaN(val)) {
          accum[p].sum += val;
          accum[p].count += 1;
        }
      }
    } else {
      accum.Technical.sum += sess.technicalKnowledge;
      accum.Technical.count += 1;
      accum['Problem Solving'].sum += sess.problemSolving;
      accum['Problem Solving'].count += 1;
      accum.Behavioral.sum += sess.communicationClarity;
      accum.Behavioral.count += 1;
      accum['Attitude-based'].sum += sess.communicationFluency;
      accum['Attitude-based'].count += 1;
    }
  }

  const fallbackBase =
    sessions.length > 0
      ? Math.round(sessions.reduce((s, r) => s + r.score, 0) / sessions.length)
      : 74;

  return pillarNames.map((pillar) => ({
    pillar,
    score:
      accum[pillar].count > 0
        ? Math.round(accum[pillar].sum / accum[pillar].count)
        : fallbackBase,
    count: accum[pillar].count,
  }));
}

export function computeSessionStats(
  sessions: AnalyticsSessionRecord[],
  fallbackInterviewScore = 75,
  fallbackSkillScore = 75
): ConsistentSessionStats {
  const quizzes = sessions.filter((s) => s.moduleType === 'Practice Quiz');
  const interviews = sessions.filter(
    (s) => s.moduleType === 'Mock Interview' || s.moduleType === 'Virtual Interview'
  );
  const tutorDrills = sessions.filter((s) => s.moduleType === 'AI Tutor Drill');

  const avgQuizAccuracy =
    quizzes.length > 0
      ? Math.round(
          quizzes.reduce((sum, q) => sum + (q.accuracyPct ?? q.scorePercent ?? q.score), 0) /
            quizzes.length
        )
      : fallbackSkillScore;

  const avgInterviewScore =
    interviews.length > 0
      ? Math.round(
          interviews.reduce((sum, i) => sum + (i.scorePercent ?? i.score), 0) /
            interviews.length
        )
      : fallbackInterviewScore;

  const avgFluency =
    sessions.length > 0
      ? Math.round(
          sessions.reduce((sum, s) => sum + s.communicationFluency, 0) /
            sessions.length
        )
      : fallbackInterviewScore;

  const avgClarity =
    sessions.length > 0
      ? Math.round(
          sessions.reduce((sum, s) => sum + s.communicationClarity, 0) /
            sessions.length
        )
      : fallbackInterviewScore;

  const mid = Math.floor(sessions.length / 2);
  let scoreDelta = 0;
  let fluencyDelta = 0;
  if (sessions.length >= 4 && mid > 0) {
    const recentScoreAvg =
      sessions.slice(0, mid).reduce((s, r) => s + (r.scorePercent ?? r.score), 0) / mid;
    const olderScoreAvg =
      sessions.slice(mid).reduce((s, r) => s + (r.scorePercent ?? r.score), 0) /
      (sessions.length - mid);
    scoreDelta = Math.round(recentScoreAvg - olderScoreAvg);

    const recentFluencyAvg =
      sessions.slice(0, mid).reduce((s, r) => s + r.communicationFluency, 0) /
      mid;
    const olderFluencyAvg =
      sessions.slice(mid).reduce((s, r) => s + r.communicationFluency, 0) /
      (sessions.length - mid);
    fluencyDelta = Math.round(recentFluencyAvg - olderFluencyAvg);
  }

  return {
    totalSessions: sessions.length,
    quizCount: quizzes.length,
    interviewCount: interviews.length,
    tutorDrillCount: tutorDrills.length,
    avgQuizAccuracy,
    avgInterviewScore,
    avgFluency,
    avgClarity,
    scoreDelta,
    fluencyDelta,
  };
}

export function computeReadinessRecommendation(
  profile: {
    specialization: SpecializationType;
    targetRole: string;
    placementReadinessScore: number;
    interviewReadinessScore: number;
    overallSkillScore?: number;
    skills: Record<string, { name: string; score: number; benchmark: number }>;
  },
  sessions: AnalyticsSessionRecord[]
): ReadinessRecommendation {
  const effective = resolveEffectiveAnalyticsSessions(
    sessions,
    profile.specialization,
    profile.targetRole,
    'active'
  );
  const stats = computeSessionStats(
    effective.sessions,
    profile.interviewReadinessScore,
    profile.overallSkillScore ?? profile.placementReadinessScore
  );

  const targetBenchmark = 80;
  const currentReadiness = computeLiveReadinessScore(
    effective.sessions,
    profile.placementReadinessScore,
    profile.interviewReadinessScore,
    profile.overallSkillScore ?? profile.placementReadinessScore
  );
  const gapPoints = targetBenchmark - currentReadiness;
  const isOnTarget = currentReadiness >= targetBenchmark;

  const skillEntries = Object.values(profile.skills);
  const sortedByGap = [...skillEntries].sort(
    (a, b) => a.score - a.benchmark - (b.score - b.benchmark)
  );
  const weakestSkill = sortedByGap[0] || {
    name: 'Core Foundations',
    score: currentReadiness,
    benchmark: 80,
  };

  const topicData = buildTopicAccuracyData(
    effective.sessions,
    profile.specialization,
    'active'
  );
  const lowestTopic = [...topicData].sort((a, b) => a.accuracy - b.accuracy)[0];

  const interviewLags =
    stats.avgInterviewScore < stats.avgQuizAccuracy ||
    weakestSkill.name.toLowerCase().includes('interview');

  if (isOnTarget) {
    return {
      currentReadiness,
      targetBenchmark,
      gapPoints,
      isOnTarget: true,
      weakestSkillName: weakestSkill.name,
      weakestSkillScore: weakestSkill.score,
      weakestSkillBenchmark: weakestSkill.benchmark,
      weakestQuizTopic: lowestTopic?.topic || weakestSkill.name,
      weakestQuizAccuracy: lowestTopic ? lowestTopic.accuracy : null,
      recommendedActionType: 'interview',
      recommendedActionLabel: `Run Final-Round Mock Interview`,
      recommendedTarget: profile.targetRole,
      rationale: `You have cleared the 80% placement benchmark (${currentReadiness}%). Keep sharpening live spoken delivery for ${profile.targetRole}.`,
    };
  }

  if (interviewLags) {
    return {
      currentReadiness,
      targetBenchmark,
      gapPoints,
      isOnTarget: false,
      weakestSkillName: weakestSkill.name,
      weakestSkillScore: weakestSkill.score,
      weakestSkillBenchmark: weakestSkill.benchmark,
      weakestQuizTopic: lowestTopic?.topic || weakestSkill.name,
      weakestQuizAccuracy: lowestTopic ? lowestTopic.accuracy : null,
      recommendedActionType: 'interview',
      recommendedActionLabel: `Practice ${profile.targetRole} Interview`,
      recommendedTarget: profile.targetRole,
      rationale: `Your Mock Interview Average (${stats.avgInterviewScore}%) is the fastest lever to close your ${gapPoints}-point gap to the 80% target.`,
    };
  }

  const targetSubject = lowestTopic?.topic || weakestSkill.name;
  return {
    currentReadiness,
    targetBenchmark,
    gapPoints,
    isOnTarget: false,
    weakestSkillName: targetSubject,
    weakestSkillScore: lowestTopic ? lowestTopic.accuracy : weakestSkill.score,
    weakestSkillBenchmark: weakestSkill.benchmark,
    weakestQuizTopic: targetSubject,
    weakestQuizAccuracy: lowestTopic ? lowestTopic.accuracy : null,
    recommendedActionType: 'quiz',
    recommendedActionLabel: `Drill ${targetSubject} Quiz`,
    recommendedTarget: targetSubject,
    rationale: `${targetSubject} (${lowestTopic ? lowestTopic.accuracy : weakestSkill.score}% vs 80% benchmark) is your highest-impact gap to reach 80% readiness.`,
  };
}

export function buildSessionMixData(
  sessions: AnalyticsSessionRecord[]
): SessionMixSlice[] {
  const total = sessions.length;
  const quizzes = sessions.filter((s) => s.moduleType === 'Practice Quiz').length;
  const interviews = sessions.filter(
    (s) => s.moduleType === 'Mock Interview' || s.moduleType === 'Virtual Interview'
  ).length;
  const tutorDrills = sessions.filter(
    (s) => s.moduleType === 'AI Tutor Drill'
  ).length;

  const counts = [quizzes, interviews, tutorDrills];
  const percentages = [0, 0, 0];

  if (total > 0) {
    const exact = counts.map((c) => (c / total) * 100);
    const floors = exact.map((v) => Math.floor(v));
    let remainder = 100 - floors.reduce((a, b) => a + b, 0);
    const order = exact
      .map((v, idx) => ({ idx, frac: v - floors[idx] }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < order.length && remainder > 0; i++) {
      if (counts[order[i].idx] > 0) {
        floors[order[i].idx] += 1;
        remainder -= 1;
      }
    }
    for (let i = 0; i < 3; i++) {
      percentages[i] = floors[i];
    }
  }

  return [
    {
      id: 'quizzes',
      name: 'Practice Quizzes',
      count: quizzes,
      percentage: percentages[0],
      color: '#4f46e5',
    },
    {
      id: 'interviews',
      name: 'Virtual Mock Interviews',
      count: interviews,
      percentage: percentages[1],
      color: '#059669',
    },
    {
      id: 'tutor_drills',
      name: 'AI Tutor Drills',
      count: tutorDrills,
      percentage: percentages[2],
      color: '#0284c7',
    },
  ];
}

export function buildTopicAccuracyData(
  sessions: AnalyticsSessionRecord[],
  activeSpecialization: SpecializationType,
  trackScope: 'all' | 'active'
): TopicAccuracyPoint[] {
  const topicFocused = sessions.filter(
    (s) => s.moduleType === 'Practice Quiz' || s.moduleType === 'AI Tutor Drill'
  );
  const pool = topicFocused.length > 0 ? topicFocused : sessions;

  const grouped: Record<string, { total: number; count: number }> = {};

  pool.forEach((sess) => {
    if (Array.isArray(sess.topicBreakdown) && sess.topicBreakdown.length > 0) {
      sess.topicBreakdown.forEach((entry) => {
        const topicName = entry.topic.trim();
        if (!topicName) return;
        if (!grouped[topicName]) {
          grouped[topicName] = { total: 0, count: 0 };
        }
        grouped[topicName].total += entry.accuracyPercent;
        grouped[topicName].count += 1;
      });
      return;
    }

    const raw = (sess.topicPillar || sess.topicOrRole).trim();
    const normalizedTopic = raw.includes(':')
      ? raw.split(':')[0].trim()
      : raw.includes('·')
      ? raw.split('·')[0].trim()
      : raw;

    if (!grouped[normalizedTopic]) {
      grouped[normalizedTopic] = { total: 0, count: 0 };
    }
    grouped[normalizedTopic].total += sess.accuracyPct ?? sess.scorePercent ?? sess.score;
    grouped[normalizedTopic].count += 1;
  });

  const activeSubjects = getSubjectsForSpecialization(activeSpecialization);

  const items: TopicAccuracyPoint[] = Object.entries(grouped).map(
    ([topic, info]) => {
      const accuracy = Math.round(info.total / info.count);
      const shortTopic =
        topic.length > 22 ? `${topic.slice(0, 20).trimEnd()}…` : topic;
      return {
        topic,
        shortTopic,
        accuracy,
        sessions: info.count,
        target: 80,
      };
    }
  );

  items.sort((a, b) => {
    const idxA = activeSubjects.indexOf(a.topic);
    const idxB = activeSubjects.indexOf(b.topic);
    if (trackScope === 'active' && idxA !== -1 && idxB !== -1) {
      return idxA - idxB;
    }
    if (idxA !== -1 && idxB === -1) return -1;
    if (idxA === -1 && idxB !== -1) return 1;
    return b.accuracy - a.accuracy;
  });

  return items.slice(0, 6);
}

export function filterSessionsByTimeframe(
  sessions: AnalyticsSessionRecord[],
  timeframe: AnalyticsTimeframe
): AnalyticsSessionRecord[] {
  const now = new Date();
  const cutoff = new Date(now);

  if (timeframe === 'daily') {
    cutoff.setDate(now.getDate() - 6);
    cutoff.setHours(0, 0, 0, 0);
  } else if (timeframe === 'weekly') {
    cutoff.setDate(now.getDate() - 41);
    cutoff.setHours(0, 0, 0, 0);
  } else {
    cutoff.setMonth(now.getMonth() - 5, 1);
    cutoff.setHours(0, 0, 0, 0);
  }

  return sessions.filter(
    (s) => new Date(s.timestamp || s.dateIso).getTime() >= cutoff.getTime()
  );
}

function summarizeBucketSessions(bucketSessions: AnalyticsSessionRecord[]) {
  const quizzes = bucketSessions.filter((s) => s.moduleType === 'Practice Quiz');
  const interviews = bucketSessions.filter(
    (s) => s.moduleType === 'Mock Interview' || s.moduleType === 'Virtual Interview'
  );
  return {
    quizAvg: quizzes.length
      ? Math.round(
          quizzes.reduce((sum, q) => sum + (q.scorePercent ?? q.score), 0) /
            quizzes.length
        )
      : null,
    interviewAvg: interviews.length
      ? Math.round(
          interviews.reduce((sum, i) => sum + (i.scorePercent ?? i.score), 0) /
            interviews.length
        )
      : null,
    fluencyAvg: bucketSessions.length
      ? Math.round(
          bucketSessions.reduce((sum, s) => sum + s.communicationFluency, 0) /
            bucketSessions.length
        )
      : null,
    overallAvg: bucketSessions.length
      ? Math.round(
          bucketSessions.reduce((sum, s) => sum + (s.scorePercent ?? s.score), 0) /
            bucketSessions.length
        )
      : null,
  };
}

export function buildTrendSeries(
  sessions: AnalyticsSessionRecord[],
  timeframe: AnalyticsTimeframe
): TimeBucketPoint[] {
  const now = new Date();

  if (timeframe === 'daily') {
    const points: TimeBucketPoint[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label =
        offset === 0
          ? 'Today'
          : d.toLocaleDateString('en-US', { weekday: 'short' });
      const fullLabel = d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      const daySessions = sessions.filter((s) => {
        const sd = new Date(s.timestamp || s.dateIso);
        const sKey = `${sd.getFullYear()}-${String(sd.getMonth() + 1).padStart(2, '0')}-${String(sd.getDate()).padStart(2, '0')}`;
        return sKey === dayKey;
      });

      const metrics = summarizeBucketSessions(daySessions);

      points.push({
        key: dayKey,
        label,
        fullLabel,
        ...metrics,
        sessionCount: daySessions.length,
      });
    }
    return points;
  }

  if (timeframe === 'weekly') {
    const points: TimeBucketPoint[] = [];
    for (let w = 5; w >= 0; w--) {
      const end = new Date(now);
      end.setDate(now.getDate() - w * 7);
      end.setHours(23, 59, 59, 999);

      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      start.setHours(0, 0, 0, 0);

      const weekSessions = sessions.filter((s) => {
        const ts = new Date(s.timestamp || s.dateIso).getTime();
        return ts >= start.getTime() && ts <= end.getTime();
      });

      const metrics = summarizeBucketSessions(weekSessions);

      const label =
        w === 0
          ? 'This Wk'
          : start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const fullLabel = `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

      points.push({
        key: `w_${w}`,
        label,
        fullLabel,
        ...metrics,
        sessionCount: weekSessions.length,
      });
    }
    return points;
  }

  // Monthly (last 6 months)
  const points: TimeBucketPoint[] = [];
  for (let m = 5; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const year = d.getFullYear();
    const month = d.getMonth();
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    const fullLabel = d.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const monthSessions = sessions.filter((s) => {
      const sd = new Date(s.timestamp || s.dateIso);
      return sd.getFullYear() === year && sd.getMonth() === month;
    });

    const metrics = summarizeBucketSessions(monthSessions);

    points.push({
      key: monthKey,
      label,
      fullLabel,
      ...metrics,
      sessionCount: monthSessions.length,
    });
  }
  return points;
}
