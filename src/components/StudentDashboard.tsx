import React from 'react';
import {
  Sparkles,
  Award,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Video,
  BarChart3,
  Calendar,
  Layers,
  ChevronRight,
  ArrowRight,
  User,
  Flame,
  Trophy,
  Check,
  Target,
} from 'lucide-react';
import {
  StudentProfile,
  StudentNavTab,
  SpecializationType,
  SkillCategoryData,
  AnalyticsSessionRecord,
} from '../types';
import {
  SPECIALIZATIONS,
  generateFiveStepActionPlan,
} from '../data/specializationData';
import { computeEngagementMetrics, RewardBadge } from '../utils/engagementTracker';
import {
  computeSessionStats,
  resolveEffectiveAnalyticsSessions,
} from '../utils/analyticsStorage';
import { ReadinessGapBanner } from './ReadinessGapBanner';

interface StudentDashboardProps {
  profile: StudentProfile;
  sessions?: AnalyticsSessionRecord[];
  onNavigateTab: (tab: StudentNavTab) => void;
  onNavigateToQuiz: (subject?: string, topic?: string) => void;
  onNavigateToInterview: (role?: string) => void;
  onSelectSpecialization: (spec: SpecializationType) => void;
  onOpenProfileModal: () => void;
  onOpenExportModal: () => void;
}

function BadgeIcon({ iconKey, unlocked }: { iconKey: RewardBadge['iconKey']; unlocked: boolean }) {
  const cls = `w-4 h-4 ${unlocked ? 'text-emerald-700' : 'text-slate-400'}`;
  switch (iconKey) {
    case 'flame':
      return <Flame className={cls} />;
    case 'calendar':
      return <Calendar className={cls} />;
    case 'target':
      return <Target className={cls} />;
    case 'award':
      return <Award className={cls} />;
    case 'layers':
      return <Layers className={cls} />;
    case 'sparkles':
    default:
      return <Sparkles className={cls} />;
  }
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  profile,
  sessions = [],
  onNavigateTab,
  onNavigateToQuiz,
  onNavigateToInterview,
  onSelectSpecialization,
  onOpenProfileModal,
  onOpenExportModal,
}) => {
  const effectiveTrackSessions = React.useMemo(
    () =>
      resolveEffectiveAnalyticsSessions(
        sessions,
        profile.specialization,
        profile.targetRole,
        'active'
      ).sessions,
    [sessions, profile.specialization, profile.targetRole]
  );

  const engagement = React.useMemo(
    () => computeEngagementMetrics(effectiveTrackSessions, profile.specialization),
    [effectiveTrackSessions, profile.specialization]
  );

  const consistentStats = React.useMemo(
    () =>
      computeSessionStats(
        effectiveTrackSessions,
        profile.interviewReadinessScore,
        profile.overallSkillScore
      ),
    [effectiveTrackSessions, profile.interviewReadinessScore, profile.overallSkillScore]
  );

  const plan = generateFiveStepActionPlan(profile);
  const skillsList = Object.values(profile.skills) as SkillCategoryData[];
  const weakestSkillObj = [...skillsList].sort((a, b) => a.score - b.score)[0];
  const weakestBenchmark = weakestSkillObj?.benchmark ?? 80;

  // Plain-English, non-repetitive 4-step study plan
  const simpleActionSteps = [
    {
      num: '01',
      title: `Practice ${plan.lowestSkill} questions`,
      description: `Take a short quiz to lift your ${plan.lowestSkill} score toward ${weakestBenchmark}%.`,
      ctaLabel: 'Start Quiz',
      onClick: () => onNavigateToQuiz(plan.lowestSkill),
    },
    {
      num: '02',
      title: `Run a mock interview for ${profile.targetRole}`,
      description: 'Speak or type your answers to realistic questions and get instant feedback.',
      ctaLabel: 'Start Interview',
      onClick: () => onNavigateToInterview(profile.targetRole),
    },
    {
      num: '03',
      title: 'Check your progress charts',
      description: 'See which topics are improving and where you have crossed the 80% goal.',
      ctaLabel: 'View Analytics',
      onClick: () => onNavigateTab('analytics'),
    },
    {
      num: '04',
      title: 'Explore roles and career guides',
      description: 'Review skills needed for your target role and browse role expectations.',
      ctaLabel: 'View Careers',
      onClick: () => onNavigateTab('guidance'),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-28 md:pb-10 space-y-5">
      {/* 1. Welcome & Specialization Hero Card */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl text-white p-4 sm:p-6 shadow-xs border border-indigo-900/40">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl min-w-0 pr-16 sm:pr-6 lg:pr-0">
            <div className="flex items-center gap-3 text-xs text-indigo-200">
              <button
                type="button"
                id="edit-profile-hero-btn"
                onClick={onOpenProfileModal}
                className="inline-flex items-center gap-1.5 font-medium hover:text-white transition-colors cursor-pointer"
                title="Edit Personal Information"
              >
                <User className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
              <span aria-hidden="true" className="text-indigo-400">·</span>
              <span>{profile.specialization}</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Welcome back, {profile.name}
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed">
              Targeting <strong className="text-white font-semibold">{profile.targetRole}</strong> · Calibrated quizzes, mock panels, and career skill tracking.
            </p>

            {/* Specialization Quick Switcher Strip */}
            <div className="pt-1">
              <div className="text-xs font-medium text-slate-400 mb-2">
                Active Track
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-1 sm:pb-0 max-w-full">
                {SPECIALIZATIONS.map((spec) => {
                  const isCurrent = profile.specialization === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => onSelectSpecialization(spec.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white'
                      }`}
                    >
                      {spec.title}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Placement Readiness Meter Box */}
          <div className="bg-white/10 border border-white/15 rounded-xl p-4 sm:p-5 w-full lg:w-68 shrink-0 text-center flex flex-col items-center justify-center">
            <div className="text-xs text-slate-300 font-semibold">
              Career Readiness
            </div>
            <div className="my-1.5 text-4xl font-bold text-white font-mono tabular-nums tracking-tight">
              {profile.placementReadinessScore}%
            </div>
            <p className="text-xs text-slate-300">
              {profile.placementReadinessScore >= 80
                ? 'Final Round Ready'
                : profile.placementReadinessScore >= 65
                ? 'Closing Skill Gaps'
                : 'Building Foundations'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('guidance')}
              className="mt-3 w-full min-h-[38px] py-1.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <span>Career &amp; Skill Roadmap</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Clear Placement Goal & Single Recommended Next Action */}
      <ReadinessGapBanner
        profile={profile}
        sessions={sessions}
        onNavigateToQuiz={onNavigateToQuiz}
        onNavigateToInterview={onNavigateToInterview}
        onOpenExportModal={onOpenExportModal}
      />

      {/* 3. Unified Progress Overview Strip (Clean Single-Elevation Card with Hairline Dividers) */}
      <section
        aria-label="Your Progress Snapshot"
        className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
      >
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {/* Domain Skills */}
          <button
            type="button"
            onClick={() => onNavigateTab('guidance')}
            className="p-4 sm:p-5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer border-r border-b lg:border-b-0 border-slate-100"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Domain Skills</span>
              <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {profile.overallSkillScore}%
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Average across {skillsList.length || 5} skills
            </div>
          </button>

          {/* Mock Interviews */}
          <button
            type="button"
            onClick={() => onNavigateTab('interview')}
            className="p-4 sm:p-5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer border-b lg:border-b-0 lg:border-r border-slate-100"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Mock Interviews</span>
              <Video className="w-4 h-4 text-purple-600 shrink-0" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {profile.interviewReadinessScore}%
            </div>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              {consistentStats.interviewCount} round{consistentStats.interviewCount === 1 ? '' : 's'} completed
            </div>
          </button>

          {/* Practice Quizzes */}
          <button
            type="button"
            onClick={() => onNavigateTab('quiz')}
            className="p-4 sm:p-5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer border-r border-slate-100"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Practice Quizzes</span>
              <HelpCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {consistentStats.avgQuizAccuracy}%
            </div>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              {consistentStats.quizCount} quiz{consistentStats.quizCount === 1 ? '' : 'zes'} taken
            </div>
          </button>

          {/* Study Streak & XP */}
          <button
            type="button"
            onClick={() => onNavigateTab('analytics')}
            className="p-4 sm:p-5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Study Streak</span>
              <Flame className="w-4 h-4 text-amber-600 shrink-0" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {engagement.currentStreak} Day{engagement.currentStreak === 1 ? '' : 's'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              Level {engagement.level} · {engagement.totalXp.toLocaleString()} XP
            </div>
          </button>
        </div>
      </section>

      {/* 4. Two-Column Core Workspace: What to Practice Next + Your Core Skills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Simple 4-Step Study Plan (7 Cols) */}
        <section
          aria-label="What to Practice Next"
          className="lg:col-span-7 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-2xs flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  What to Practice Next
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Simple steps tailored for {profile.targetRole}
                </p>
              </div>
              <div className="text-xs font-semibold text-amber-700 font-mono tabular-nums self-start sm:self-auto">
                Priority: {plan.lowestSkill} ({plan.lowestScore}%)
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {simpleActionSteps.map((step) => (
                <div
                  key={step.num}
                  className="py-3.5 first:pt-4 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 font-mono tabular-nums mt-0.5">
                      {step.num}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {step.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={step.onClick}
                    className="self-start sm:self-center min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-semibold text-indigo-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <span>{step.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Your Core Skills (5 Cols) */}
        <section
          aria-label="Your Core Skills"
          className="lg:col-span-5 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Your Core Skills
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Progress toward the 80% track goal
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('guidance')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                Role Guide →
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {skillsList.map((skill) => {
                const isMeeting = skill.score >= skill.benchmark;
                return (
                  <div key={skill.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 truncate">
                        {skill.name}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-slate-900 font-mono tabular-nums">
                          {skill.score}%
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            isMeeting ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {isMeeting ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>On track</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>Goal {skill.benchmark}%</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isMeeting ? 'bg-emerald-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${skill.score}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Open Full Analytics</span>
            </button>
          </div>
        </section>
      </div>

      {/* 5. Simplified Weekly Consistency & Milestones */}
      <section
        aria-label="Study Consistency and Milestones"
        className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-2xs space-y-5"
      >
        {/* Top Part: 7-Day Activity + Level Progress */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <div className="inline-flex items-center gap-2">
                <Trophy className="w-4 h-4 text-indigo-600 shrink-0" />
                <h2 className="text-base font-bold text-slate-900">
                  Weekly Activity &amp; Milestones
                </h2>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Level {engagement.level} ({engagement.levelTitle}) · {engagement.xpIntoLevel}/{engagement.xpForNextLevel} XP to Level {engagement.level + 1}
              </span>
            </div>

            {/* Clean 7-Day Row (No nested bordered card clutter) */}
            <div className="flex items-center justify-between sm:justify-start sm:gap-5 pt-1 overflow-x-auto no-scrollbar">
              {engagement.last7Days.map((day) => (
                <div
                  key={day.dateKey}
                  title={`${day.dayShort} ${day.dayNum}: ${day.sessionCount} session(s), +${day.xpEarned} XP`}
                  className="flex flex-col items-center gap-1.5 min-w-[40px]"
                >
                  <span
                    className={`text-[11px] font-medium ${
                      day.isToday ? 'text-indigo-700 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {day.dayShort}
                  </span>
                  {day.active ? (
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        day.isToday
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-600 text-white'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </span>
                  ) : (
                    <span
                      className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-mono tabular-nums ${
                        day.isToday
                          ? 'border-amber-400 bg-amber-50 text-amber-800 font-semibold'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                    >
                      {day.dayNum}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 pr-16 sm:pr-6 lg:pr-0">
            <button
              type="button"
              onClick={() => onNavigateTab('quiz')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Quick Quiz</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('interview')}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Quick Interview</span>
            </button>
          </div>
        </div>

        {/* Bottom Part: Compact Milestones Grid (Scannable at a Glance) */}
        <div className="pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
            <span className="font-semibold text-slate-700">Study Milestones</span>
            <span className="font-mono tabular-nums">
              {engagement.unlockedCount} of {engagement.badges.length} unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
            {engagement.badges.map((badge) => (
              <div
                key={badge.id}
                className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-b-0 sm:last:border-b"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      badge.unlocked ? 'bg-emerald-50' : 'bg-slate-100'
                    }`}
                  >
                    <BadgeIcon iconKey={badge.iconKey} unlocked={badge.unlocked} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {badge.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {badge.description}
                    </div>
                  </div>
                </div>

                <span
                  className={`text-xs font-semibold font-mono tabular-nums shrink-0 ${
                    badge.unlocked ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {badge.unlocked ? 'Done' : `${badge.current}/${badge.target}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
