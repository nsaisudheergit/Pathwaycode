import { AnalyticsSessionRecord, SpecializationType } from '../types';

export const XP_RULES = {
  quizBase: 50,
  quizHighScoreBonus: 25, // >= 80%
  interviewBase: 80,
  interviewHighScoreBonus: 30, // >= 80%
  virtualPanelBonus: 20, // 10-question panel completion
  aiDrillBase: 25,
} as const;

export interface DayActivity {
  dateKey: string;
  dayShort: string;
  dayNum: number;
  isToday: boolean;
  active: boolean;
  sessionCount: number;
  xpEarned: number;
}

export interface RewardBadge {
  id: string;
  title: string;
  description: string;
  iconKey: 'flame' | 'calendar' | 'target' | 'award' | 'layers' | 'sparkles';
  current: number;
  target: number;
  unitLabel: string;
  progressPct: number;
  unlocked: boolean;
}

export interface EngagementMetrics {
  totalXp: number;
  todayXp: number;
  todaySessionsCount: number;
  level: number;
  levelTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPct: number;
  currentStreak: number;
  longestStreak: number;
  last7Days: DayActivity[];
  badges: RewardBadge[];
  unlockedCount: number;
}

const BADGE_STORAGE_KEY = 'pathway_unlocked_badges_v1';

const LEVEL_TIERS = [
  { level: 1, minXp: 0, title: 'Foundations Explorer' },
  { level: 2, minXp: 300, title: 'Skill Builder' },
  { level: 3, minXp: 700, title: 'Domain Practitioner' },
  { level: 4, minXp: 1200, title: 'Interview Contender' },
  { level: 5, minXp: 1800, title: 'Placement Ready' },
  { level: 6, minXp: 2500, title: 'Top Panel Finalist' },
  { level: 7, minXp: 3300, title: 'Career Vanguard' },
];

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateSessionXp(session: AnalyticsSessionRecord): number {
  if (session.moduleType === 'Practice Quiz') {
    const score = session.accuracyPct ?? session.score;
    return XP_RULES.quizBase + (score >= 80 ? XP_RULES.quizHighScoreBonus : 0);
  }
  if (session.moduleType === 'Mock Interview') {
    return (
      XP_RULES.interviewBase +
      (session.score >= 80 ? XP_RULES.interviewHighScoreBonus : 0)
    );
  }
  if (session.moduleType === 'Virtual Interview') {
    return (
      XP_RULES.interviewBase +
      XP_RULES.virtualPanelBonus +
      (session.score >= 80 ? XP_RULES.interviewHighScoreBonus : 0)
    );
  }
  return XP_RULES.aiDrillBase;
}

function getLevelInfo(totalXp: number) {
  let current = LEVEL_TIERS[0];
  let nextMin = LEVEL_TIERS[1].minXp;

  for (let i = 0; i < LEVEL_TIERS.length; i++) {
    if (totalXp >= LEVEL_TIERS[i].minXp) {
      current = LEVEL_TIERS[i];
      if (i + 1 < LEVEL_TIERS.length) {
        nextMin = LEVEL_TIERS[i + 1].minXp;
      } else {
        // Above tier 7, scale cleanly every 900 XP
        const extraLevels = Math.floor((totalXp - current.minXp) / 900);
        const levelNum = current.level + extraLevels;
        const levelMin = current.minXp + extraLevels * 900;
        const nextLevelMin = levelMin + 900;
        const xpIntoLevel = totalXp - levelMin;
        const xpForNextLevel = nextLevelMin - levelMin;
        return {
          level: levelNum,
          levelTitle: current.title,
          xpIntoLevel,
          xpForNextLevel,
          levelProgressPct: Math.min(
            100,
            Math.round((xpIntoLevel / xpForNextLevel) * 100)
          ),
        };
      }
    }
  }

  const xpIntoLevel = Math.max(0, totalXp - current.minXp);
  const xpForNextLevel = Math.max(1, nextMin - current.minXp);
  return {
    level: current.level,
    levelTitle: current.title,
    xpIntoLevel,
    xpForNextLevel,
    levelProgressPct: Math.min(
      100,
      Math.round((xpIntoLevel / xpForNextLevel) * 100)
    ),
  };
}

function loadPersistedUnlockedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(BADGE_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map(String));
    }
  } catch {
    // ignore storage failures
  }
  return new Set();
}

function persistUnlockedIds(ids: string[]): void {
  try {
    localStorage.setItem(BADGE_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage failures
  }
}

export function computeEngagementMetrics(
  sessions: AnalyticsSessionRecord[],
  activeSpecialization: SpecializationType
): EngagementMetrics {
  // Combine all real user-recorded sessions across tracks + active track baseline seed
  // so switching tracks never artificially inflates XP/streak.
  const activeSeedPrefix = `seed_${activeSpecialization
    .replace(/[^a-zA-Z0-9]/g, '_')
    .toLowerCase()}_`;

  const scopedSessions = sessions.filter(
    (s) => !s.id.startsWith('seed_') || s.id.startsWith(activeSeedPrefix)
  );

  // Aggregate sessions and XP per local calendar day
  const dayBuckets: Record<string, { count: number; xp: number }> = {};
  let totalXp = 0;

  for (const sess of scopedSessions) {
    const d = new Date(sess.dateIso);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDateKey(d);
    const xp = calculateSessionXp(sess);
    totalXp += xp;
    if (!dayBuckets[key]) {
      dayBuckets[key] = { count: 0, xp: 0 };
    }
    dayBuckets[key].count += 1;
    dayBuckets[key].xp += xp;
  }

  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const todayBucket = dayBuckets[todayKey] || { count: 0, xp: 0 };

  // Build rolling 7-day calendar strip (6 days ago -> Today)
  const last7Days: DayActivity[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const key = toLocalDateKey(d);
    const bucket = dayBuckets[key] || { count: 0, xp: 0 };
    last7Days.push({
      dateKey: key,
      dayShort:
        offset === 0
          ? 'Today'
          : d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3),
      dayNum: d.getDate(),
      isToday: offset === 0,
      active: bucket.count > 0,
      sessionCount: bucket.count,
      xpEarned: bucket.xp,
    });
  }

  // Compute current streak (consecutive days ending today, or yesterday if today not started yet)
  let currentStreak = 0;
  const checkDate = new Date(now);
  if (!dayBuckets[toLocalDateKey(checkDate)]) {
    checkDate.setDate(checkDate.getDate() - 1);
  }
  while (dayBuckets[toLocalDateKey(checkDate)]?.count > 0) {
    currentStreak += 1;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // Compute longest streak across all recorded days
  const sortedActiveKeys = Object.keys(dayBuckets).sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;
  for (const key of sortedActiveKeys) {
    const [y, m, d] = key.split('-').map(Number);
    const utcDay = Date.UTC(y, m - 1, d);
    if (prevTime !== null && utcDay - prevTime === 86400000) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = utcDay;
  }
  longestStreak = Math.max(longestStreak, currentStreak);

  // Badge metrics
  const highScoringQuizzes = scopedSessions.filter(
    (s) =>
      s.moduleType === 'Practice Quiz' && (s.accuracyPct ?? s.score) >= 80
  ).length;

  const bestInterviewScore = scopedSessions
    .filter(
      (s) =>
        s.moduleType === 'Mock Interview' || s.moduleType === 'Virtual Interview'
    )
    .reduce((max, s) => Math.max(max, s.score), 0);

  const hasQuiz = scopedSessions.some((s) => s.moduleType === 'Practice Quiz');
  const hasInterview = scopedSessions.some(
    (s) =>
      s.moduleType === 'Mock Interview' || s.moduleType === 'Virtual Interview'
  );
  const hasAiDrill = scopedSessions.some(
    (s) => s.moduleType === 'AI Tutor Drill'
  );
  const modesCompleted = [hasQuiz, hasInterview, hasAiDrill].filter(Boolean).length;

  const previouslyUnlocked = loadPersistedUnlockedIds();

  const rawBadges: Array<Omit<RewardBadge, 'progressPct'>> = [
    {
      id: 'streak_3',
      title: '3-Day Spark',
      description: 'Complete learning sessions 3 days in a row',
      iconKey: 'flame',
      current: Math.min(3, longestStreak),
      target: 3,
      unitLabel: 'days',
      unlocked: longestStreak >= 3 || previouslyUnlocked.has('streak_3'),
    },
    {
      id: 'streak_7',
      title: '7-Day Momentum',
      description: 'Maintain an active study streak for a full week',
      iconKey: 'calendar',
      current: Math.min(7, longestStreak),
      target: 7,
      unitLabel: 'days',
      unlocked: longestStreak >= 7 || previouslyUnlocked.has('streak_7'),
    },
    {
      id: 'quiz_high_5',
      title: 'Quiz Sharpshooter',
      description: 'Score 80%+ across 5 Practice Quizzes',
      iconKey: 'target',
      current: Math.min(5, highScoringQuizzes),
      target: 5,
      unitLabel: 'quizzes',
      unlocked: highScoringQuizzes >= 5 || previouslyUnlocked.has('quiz_high_5'),
    },
    {
      id: 'interview_85',
      title: 'Panel Standout',
      description: 'Score 85%+ in a Mock or Virtual Interview',
      iconKey: 'award',
      current: Math.min(85, bestInterviewScore),
      target: 85,
      unitLabel: '%',
      unlocked: bestInterviewScore >= 85 || previouslyUnlocked.has('interview_85'),
    },
    {
      id: 'all_modes',
      title: 'All-Rounder',
      description: 'Practice across Quizzes, Interviews & Ask AI drills',
      iconKey: 'layers',
      current: modesCompleted,
      target: 3,
      unitLabel: 'modes',
      unlocked: modesCompleted >= 3 || previouslyUnlocked.has('all_modes'),
    },
    {
      id: 'xp_2000',
      title: '2,000 XP Scholar',
      description: 'Accumulate 2,000 XP across practice activities',
      iconKey: 'sparkles',
      current: Math.min(2000, totalXp),
      target: 2000,
      unitLabel: 'XP',
      unlocked: totalXp >= 2000 || previouslyUnlocked.has('xp_2000'),
    },
  ];

  const badges: RewardBadge[] = rawBadges.map((b) => ({
    ...b,
    current: b.unlocked ? b.target : b.current,
    progressPct: b.unlocked
      ? 100
      : Math.min(99, Math.round((b.current / Math.max(1, b.target)) * 100)),
  }));

  const newlyUnlockedIds = badges.filter((b) => b.unlocked).map((b) => b.id);
  if (
    newlyUnlockedIds.length > previouslyUnlocked.size ||
    newlyUnlockedIds.some((id) => !previouslyUnlocked.has(id))
  ) {
    persistUnlockedIds(Array.from(new Set([...previouslyUnlocked, ...newlyUnlockedIds])));
  }

  const levelInfo = getLevelInfo(totalXp);

  return {
    totalXp,
    todayXp: todayBucket.xp,
    todaySessionsCount: todayBucket.count,
    ...levelInfo,
    currentStreak,
    longestStreak,
    last7Days,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
  };
}
