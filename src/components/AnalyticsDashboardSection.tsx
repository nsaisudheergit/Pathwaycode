import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Award,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  HelpCircle,
  Video,
  Sparkles,
  Calendar,
  Download,
  Users,
  Cloud,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import {
  AnalyticsSessionRecord,
  AnalyticsTimeframe,
  StudentProfile,
} from '../types';
import {
  buildInterviewPillarBreakdown,
  buildSessionMixData,
  buildTopicAccuracyData,
  buildTrendSeries,
  computeSessionStats,
  filterSessionsByTimeframe,
  resolveEffectiveAnalyticsSessions,
  SessionMixSlice,
  TopicAccuracyPoint,
} from '../utils/analyticsStorage';
import { SPECIALIZATIONS } from '../data/specializationData';
import { ReadinessGapBanner } from './ReadinessGapBanner';
import { CohortPlacementView } from './CohortPlacementView';
import { AwsReadinessPanel } from './AwsReadinessPanel';

interface AnalyticsDashboardSectionProps {
  profile: StudentProfile;
  sessions: AnalyticsSessionRecord[];
  onNavigateToQuiz: (subject?: string, topic?: string) => void;
  onNavigateToInterview: (role?: string) => void;
  onAskAIAssistant: (query: string) => void;
  onOpenExportModal: () => void;
}

type AnalyticsViewMode = 'student' | 'cohort' | 'aws';

export const AnalyticsDashboardSection: React.FC<AnalyticsDashboardSectionProps> = ({
  profile,
  sessions,
  onNavigateToQuiz,
  onNavigateToInterview,
  onAskAIAssistant,
  onOpenExportModal,
}) => {
  const [viewMode, setViewMode] = useState<AnalyticsViewMode>('student');
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('weekly');
  const [chartMode, setChartMode] = useState<'line' | 'bar'>('line');
  const [showFluencySeries, setShowFluencySeries] = useState<boolean>(true);
  const [trackScope, setTrackScope] = useState<'all' | 'active'>('active');

  const effectiveAnalytics = useMemo(
    () =>
      resolveEffectiveAnalyticsSessions(
        sessions,
        profile.specialization,
        profile.targetRole,
        trackScope
      ),
    [sessions, profile.specialization, profile.targetRole, trackScope]
  );

  const scopedSessions = effectiveAnalytics.sessions;

  const timeframeSessions = useMemo(
    () => filterSessionsByTimeframe(scopedSessions, timeframe),
    [scopedSessions, timeframe]
  );

  const interviewPillars = useMemo(
    () => buildInterviewPillarBreakdown(timeframeSessions),
    [timeframeSessions]
  );

  const trendSeries = useMemo(
    () => buildTrendSeries(timeframeSessions, timeframe),
    [timeframeSessions, timeframe]
  );

  const sessionMixData: SessionMixSlice[] = useMemo(
    () => buildSessionMixData(timeframeSessions),
    [timeframeSessions]
  );

  const topicAccuracyData: TopicAccuracyPoint[] = useMemo(
    () =>
      buildTopicAccuracyData(
        timeframeSessions,
        profile.specialization,
        trackScope
      ),
    [timeframeSessions, profile.specialization, trackScope]
  );

  // Compute unified KPI metrics for selected scope + timeframe
  const kpis = useMemo(
    () =>
      computeSessionStats(
        timeframeSessions,
        profile.interviewReadinessScore,
        profile.overallSkillScore
      ),
    [timeframeSessions, profile.interviewReadinessScore, profile.overallSkillScore]
  );

  // 4-Pillar Skill & Communication Breakdown
  const skillPillars = useMemo(() => {
    const base = timeframeSessions.length > 0 ? timeframeSessions : scopedSessions;
    const count = base.length || 1;

    const technical =
      base.length > 0
        ? Math.round(base.reduce((s, r) => s + r.technicalKnowledge, 0) / count)
        : profile.overallSkillScore;
    const problemSolving =
      base.length > 0
        ? Math.round(base.reduce((s, r) => s + r.problemSolving, 0) / count)
        : profile.overallSkillScore;
    const clarity =
      base.length > 0
        ? Math.round(base.reduce((s, r) => s + r.communicationClarity, 0) / count)
        : profile.interviewReadinessScore;
    const fluency =
      base.length > 0
        ? Math.round(base.reduce((s, r) => s + r.communicationFluency, 0) / count)
        : profile.interviewReadinessScore;

    return [
      {
        id: 'technical',
        label: 'Technical Knowledge',
        shortLabel: 'Technical',
        score: technical,
        color: 'bg-indigo-600',
        note: 'Conceptual & domain accuracy',
      },
      {
        id: 'problem_solving',
        label: 'Problem Solving',
        shortLabel: 'Problem Solving',
        score: problemSolving,
        color: 'bg-blue-600',
        note: 'Case logic & structured trade-offs',
      },
      {
        id: 'clarity',
        label: 'Communication Clarity',
        shortLabel: 'Clarity',
        score: clarity,
        color: 'bg-emerald-600',
        note: 'Directness & executive structure',
      },
      {
        id: 'fluency',
        label: 'Fluency',
        shortLabel: 'Fluency',
        score: fluency,
        color: 'bg-teal-600',
        note: 'Spoken flow, pacing & confidence',
      },
    ];
  }, [
    timeframeSessions,
    scopedSessions,
    profile.overallSkillScore,
    profile.interviewReadinessScore,
  ]);

  // Dynamic AI Strengths & Weaknesses Diagnosis
  const insights = useMemo(() => {
    const analysisPool =
      timeframeSessions.length > 0 ? timeframeSessions : scopedSessions;
    const specMeta =
      SPECIALIZATIONS.find((s) => s.id === profile.specialization) ||
      SPECIALIZATIONS[0];
    const fallbackSubject = specMeta.subjects[0] || 'Core Foundations';

    const topicStats: Record<
      string,
      { total: number; count: number; isQuiz: boolean; subjectGuess: string }
    > = {};

    analysisPool.forEach((sess) => {
      const key = sess.topicOrRole;
      const subjectGuess = key.includes(':') ? key.split(':')[0].trim() : key;
      if (!topicStats[key]) {
        topicStats[key] = {
          total: 0,
          count: 0,
          isQuiz:
            sess.moduleType === 'Practice Quiz' ||
            sess.moduleType === 'AI Tutor Drill',
          subjectGuess,
        };
      }
      topicStats[key].total += sess.score;
      topicStats[key].count += 1;
    });

    const rankedTopics = Object.entries(topicStats)
      .map(([name, info]) => ({
        name,
        avg: Math.round(info.total / info.count),
        count: info.count,
        isQuiz: info.isQuiz,
        subjectGuess: info.subjectGuess,
      }))
      .sort((a, b) => b.avg - a.avg);

    const sortedPillars = [...skillPillars].sort((a, b) => b.score - a.score);
    const strongestPillar = sortedPillars[0];
    const weakestPillar = sortedPillars[sortedPillars.length - 1];

    const strongTopics = rankedTopics.filter((t) => t.avg >= 78).slice(0, 2);
    const weakTopics = [...rankedTopics]
      .reverse()
      .filter((t) => t.avg < 80)
      .slice(0, 2);

    const strengths: { title: string; detail: string }[] = [];
    if (strongestPillar) {
      strengths.push({
        title: `${strongestPillar.label} (${strongestPillar.score}%)`,
        detail: `Your highest-scoring capability across recent ${timeframe} sessions.`,
      });
    }
    strongTopics.forEach((t) => {
      strengths.push({
        title: `${t.name} (${t.avg}% avg)`,
        detail: `Consistent execution across ${t.count} completed ${t.isQuiz ? 'topic practice' : 'interview'} session${t.count > 1 ? 's' : ''}.`,
      });
    });
    if (strengths.length < 2) {
      strengths.push({
        title: 'Consistent Practice Momentum',
        detail: `${analysisPool.length} recorded sessions building steady placement readiness.`,
      });
    }

    const weaknesses: {
      title: string;
      detail: string;
      actionType: 'quiz' | 'interview';
      subject?: string;
    }[] = [];

    weakTopics.forEach((t) => {
      weaknesses.push({
        title: `${t.name} (${t.avg}% avg)`,
        detail: t.isQuiz
          ? 'Topic accuracy sits below the 80% target benchmark. A focused 5-question drill will close this gap.'
          : 'Interview panel score indicates room for tighter structured examples and quantified outcomes.',
        actionType: t.isQuiz ? 'quiz' : 'interview',
        subject: t.isQuiz ? t.subjectGuess : undefined,
      });
    });

    if (weakestPillar && weakestPillar.score < 85) {
      const isComm =
        weakestPillar.id === 'clarity' || weakestPillar.id === 'fluency';
      weaknesses.push({
        title: `${weakestPillar.label} (${weakestPillar.score}%)`,
        detail: isComm
          ? 'Practice delivering 60-second structured answers with clear 1-2-3 signposting in the Virtual Video Studio.'
          : 'Review core frameworks with Ask AI and reinforce them with timed quizzes.',
        actionType: isComm ? 'interview' : 'quiz',
        subject: fallbackSubject,
      });
    }

    if (weaknesses.length === 0) {
      weaknesses.push({
        title: 'Stretch Challenge: Advanced Case Synthesis',
        detail: `You are scoring strongly across current ${profile.specialization} drills. Try an Advanced quiz or 10-question panel interview.`,
        actionType: 'interview',
        subject: fallbackSubject,
      });
    }

    const primaryWeakQuiz =
      weakTopics.find((t) => t.isQuiz)?.subjectGuess || fallbackSubject;

    return {
      strengths: strengths.slice(0, 3),
      weaknesses: weaknesses.slice(0, 3),
      primaryWeakQuiz,
    };
  }, [
    timeframeSessions,
    scopedSessions,
    skillPillars,
    timeframe,
    profile.specialization,
  ]);

  const formatSessionDate = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) {
      return `Today, ${d.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      })}`;
    }
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatDurationShort = (durationSec?: number) => {
    const sec = Math.max(1, Math.round(durationSec || 180));
    if (sec < 60) return `${sec}s`;
    const mins = Math.round(sec / 60);
    return `${mins}m`;
  };

  const donutActiveData = sessionMixData.filter((d) => d.count > 0);
  const donutRenderData =
    donutActiveData.length > 0
      ? donutActiveData
      : [{ id: 'empty', name: 'No Sessions', count: 1, percentage: 0, color: '#e2e8f0' }];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-28 md:pb-10 space-y-5">
      {/* Header + View Mode Switcher + Export + Timeframe & Scope Controls */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Performance &amp; Readiness Analytics
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
              <span>{profile.specialization}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.targetRole}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {kpis.totalSessions} total sessions ({kpis.quizCount} quizzes · {kpis.interviewCount} interviews · {kpis.tutorDrillCount} AI drills)
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  effectiveAnalytics.isBlendedWithBaseline
                    ? 'text-indigo-700 font-medium'
                    : 'text-emerald-700 font-semibold'
                }
              >
                {effectiveAnalytics.isBlendedWithBaseline
                  ? `Starter baseline + ${effectiveAnalytics.liveSessionCount} live (${effectiveAnalytics.remainingForFullLive} more for 100% live)`
                  : `100% Live User Data (${effectiveAnalytics.liveSessionCount} recorded)`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 max-w-full">
            {/* Primary Perspective Switcher: Student | Placement Cell Cohort | AWS Readiness */}
            <div
              role="tablist"
              aria-label="Analytics view mode"
              className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar max-w-full"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'student'}
                onClick={() => setViewMode('student')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  viewMode === 'student'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Student Analytics</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'cohort'}
                onClick={() => setViewMode('cohort')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  viewMode === 'cohort'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <span>Placement Cell / Cohort</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'aws'}
                onClick={() => setViewMode('aws')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  viewMode === 'aws'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Cloud className="w-3.5 h-3.5 text-sky-600" />
                <span>AWS Readiness</span>
              </button>
            </div>

            <button
              type="button"
              id="analytics-export-summary-btn"
              onClick={onOpenExportModal}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              <span>Export Summary</span>
            </button>
          </div>
        </div>

        {viewMode === 'student' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {/* Specialization Scope Toggle */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setTrackScope('active')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  trackScope === 'active'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active Track ({profile.specialization})
              </button>
              <button
                type="button"
                onClick={() => setTrackScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  trackScope === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Tracks
              </button>
            </div>

            {/* Timeframe Filter: Daily / Weekly / Monthly */}
            <div
              role="group"
              aria-label="Analytics timeframe filter"
              className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200"
            >
              {(
                [
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`analytics-timeframe-${opt.id}`}
                  onClick={() => setTimeframe(opt.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    timeframe === opt.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {viewMode === 'cohort' ? (
        <CohortPlacementView
          profile={profile}
          sessions={sessions}
          onNavigateToQuiz={onNavigateToQuiz}
          onAskAIAssistant={onAskAIAssistant}
        />
      ) : viewMode === 'aws' ? (
        <AwsReadinessPanel />
      ) : (
        <>
      {/* Target vs Current Readiness Gap Banner */}
      <ReadinessGapBanner
        profile={profile}
        sessions={sessions}
        onNavigateToQuiz={onNavigateToQuiz}
        onNavigateToInterview={onNavigateToInterview}
        onOpenExportModal={onOpenExportModal}
      />

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Sessions
            </span>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-bold leading-tight text-slate-900 font-mono tabular-nums">
              {kpis.totalSessions}
            </span>
            <span className="text-xs text-slate-500">
              {timeframe === 'daily'
                ? 'Last 7 days'
                : timeframe === 'weekly'
                ? 'Last 6 weeks'
                : 'Last 6 months'}
            </span>
          </div>
          <div className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums leading-normal">
            {kpis.quizCount} quizzes · {kpis.interviewCount} interviews · {kpis.tutorDrillCount} AI drills
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Average Quiz Accuracy
            </span>
            <HelpCircle className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-bold leading-tight text-slate-900 font-mono tabular-nums">
              {kpis.avgQuizAccuracy}%
            </span>
            {kpis.scoreDelta !== 0 && (
              <span
                className={`text-xs font-semibold font-mono tabular-nums ${
                  kpis.scoreDelta > 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {kpis.scoreDelta > 0 ? `+${kpis.scoreDelta}%` : `${kpis.scoreDelta}%`} trend
              </span>
            )}
          </div>
          <div className="mt-2.5 text-xs text-slate-500 leading-normal">
            Across {kpis.quizCount} timed practice quizzes
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Mock Interview Readiness
            </span>
            <Video className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-bold leading-tight text-slate-900 font-mono tabular-nums">
              {kpis.avgInterviewScore}%
            </span>
            <span className="text-xs text-slate-500">
              {kpis.avgInterviewScore >= 80
                ? 'Panel Ready'
                : kpis.avgInterviewScore >= 65
                ? 'Building Momentum'
                : 'Needs Practice'}
            </span>
          </div>
          <div className="mt-2.5 text-xs text-slate-500 leading-normal">
            {kpis.interviewCount > 0
              ? `Based on ${kpis.interviewCount} evaluated interview rounds`
              : 'Synced with current profile baseline'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Communication Fluency
            </span>
            <MessageSquare className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-bold leading-tight text-slate-900 font-mono tabular-nums">
              {kpis.avgFluency}%
            </span>
            {kpis.fluencyDelta !== 0 && (
              <span
                className={`text-xs font-semibold font-mono tabular-nums ${
                  kpis.fluencyDelta > 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {kpis.fluencyDelta > 0 ? `+${kpis.fluencyDelta}%` : `${kpis.fluencyDelta}%`} trend
              </span>
            )}
          </div>
          <div className="mt-3 text-xs text-slate-500 leading-normal font-mono tabular-nums">
            Clarity avg: {kpis.avgClarity}% · Spoken flow &amp; pacing
          </div>
        </div>
      </div>

      {/* Row 2: Session Mix Donut Chart + Topic Accuracy Horizontal Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Session Mix Donut Chart (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Session Mix Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Share across Practice Quizzes, Mock Interviews &amp; AI Drills
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {trackScope === 'active' ? profile.specialization : 'All Tracks'}
              </span>
            </div>

            {/* Recharts Donut Chart with Explicit h-64 Container */}
            <div className="relative h-64 w-full mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutRenderData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="58%"
                    outerRadius="82%"
                    paddingAngle={donutActiveData.length > 1 ? 3 : 0}
                    stroke="#ffffff"
                    strokeWidth={2}
                  >
                    {donutRenderData.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  {kpis.totalSessions > 0 && (
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const item = payload[0].payload as SessionMixSlice;
                        return (
                          <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-md text-xs">
                            <div className="font-bold text-slate-900">{item.name}</div>
                            <div className="text-slate-600 font-mono tabular-nums mt-0.5">
                              {item.count} session{item.count === 1 ? '' : 's'} ({item.percentage}%)
                            </div>
                          </div>
                        );
                      }}
                    />
                  )}
                </PieChart>
              </ResponsiveContainer>

              {/* Center Total Completed Sessions Label */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums leading-none">
                  {kpis.totalSessions}
                </span>
                <span className="text-[11px] font-medium text-slate-500 mt-1">
                  Completed
                </span>
              </div>
            </div>
          </div>

          {/* Unboxed Clean Legend Summary */}
          <div className="mt-2 pt-3 border-t border-slate-100 space-y-2">
            {sessionMixData.map((slice) => (
              <div
                key={slice.id}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="font-medium text-slate-700 truncate">
                    {slice.name}
                  </span>
                </div>
                <div className="font-mono tabular-nums text-slate-600 shrink-0">
                  <strong className="text-slate-900">{slice.percentage}%</strong>{' '}
                  <span className="text-slate-400">({slice.count})</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Topic Accuracy Horizontal Bar Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Topic Accuracy Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Average accuracy (%) across practiced{' '}
                  {trackScope === 'active' ? profile.specialization : 'specialization'} topics
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 border-t-2 border-dashed border-slate-500 inline-block" />
                  <span className="font-mono tabular-nums">80% Target</span>
                </span>
              </div>
            </div>

            {topicAccuracyData.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">
                  No topic accuracy records in this filter yet
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateToQuiz()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                >
                  Take a Practice Quiz
                </button>
              </div>
            ) : (
              <div className="h-64 w-full mt-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topicAccuracyData}
                    layout="vertical"
                    margin={{ top: 22, right: 24, left: 4, bottom: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      ticks={[0, 25, 50, 75, 80, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortTopic"
                      width={132}
                      tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine
                      x={80}
                      stroke="#475569"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      label={{
                        value: '80% Benchmark',
                        position: 'top',
                        fill: '#475569',
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const pt = payload[0].payload as TopicAccuracyPoint;
                        const delta = pt.accuracy - 80;
                        return (
                          <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-md text-xs max-w-[240px]">
                            <div className="font-bold text-slate-900">{pt.topic}</div>
                            <div className="text-slate-700 font-mono tabular-nums mt-1">
                              Accuracy: <strong>{pt.accuracy}%</strong> ({pt.sessions} session
                              {pt.sessions === 1 ? '' : 's'})
                            </div>
                            <div
                              className={`font-mono tabular-nums mt-0.5 ${
                                delta >= 0 ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {delta >= 0
                                ? `+${delta}% vs 80% target`
                                : `${delta}% vs 80% target`}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="accuracy"
                      radius={[0, 6, 6, 0]}
                      maxBarSize={22}
                    >
                      {topicAccuracyData.map((entry) => (
                        <Cell
                          key={entry.topic}
                          fill={
                            entry.accuracy >= 80
                              ? '#059669'
                              : entry.accuracy >= 70
                              ? '#4f46e5'
                              : '#d97706'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="mt-2 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                <span>On Target (80%+)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
                <span>Near Target (70–79%)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                <span>Needs Drill (&lt;70%)</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToQuiz(insights.primaryWeakQuiz)}
              className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
            >
              Practice weakest topic →
            </button>
          </div>
        </div>
      </div>

      {/* Row 3: Performance Trend Chart + Skill & Communication Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Performance Trend Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Score &amp; Communication Fluency Trend
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Compare quiz scores, mock interview scores, and spoken fluency over the selected timeframe
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
                    <span>Quiz</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                    <span>Interview</span>
                  </span>
                  {showFluencySeries && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
                      <span>Fluency</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowFluencySeries((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    showFluencySeries
                      ? 'bg-sky-50 border-sky-200 text-sky-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {showFluencySeries ? 'Fluency: On' : 'Fluency: Off'}
                </button>

                {/* Line vs Bar Chart Switch */}
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setChartMode('line')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                      chartMode === 'line'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <TrendingUp className="w-3 h-3" />
                    <span>Line</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('bar')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                      chartMode === 'bar'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="w-3 h-3" />
                    <span>Bar</span>
                  </button>
                </div>
              </div>
            </div>

            {timeframeSessions.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">
                  No sessions recorded in this timeframe yet
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Complete a Practice Quiz or Mock Interview, or switch to All Tracks to inspect your full timeline.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateToQuiz()}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                  >
                    Start Practice Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateToInterview(profile.targetRole)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Start Mock Interview
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-64 w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === 'line' ? (
                    <LineChart
                      data={trendSeries}
                      margin={{ top: 10, right: 14, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        tickFormatter={(v) => `${v}%`}
                        width={40}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        y={80}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const bucket = payload[0].payload;
                          return (
                            <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-md text-xs">
                              <div className="font-bold text-slate-900">
                                {bucket.fullLabel}
                              </div>
                              <div className="mt-1 space-y-0.5 font-mono tabular-nums">
                                <div className="text-indigo-700">
                                  Quiz:{' '}
                                  {bucket.quizAvg !== null ? `${bucket.quizAvg}%` : '—'}
                                </div>
                                <div className="text-emerald-700">
                                  Interview:{' '}
                                  {bucket.interviewAvg !== null
                                    ? `${bucket.interviewAvg}%`
                                    : '—'}
                                </div>
                                {showFluencySeries && (
                                  <div className="text-sky-700">
                                    Fluency:{' '}
                                    {bucket.fluencyAvg !== null
                                      ? `${bucket.fluencyAvg}%`
                                      : '—'}
                                  </div>
                                )}
                                <div className="text-slate-500">
                                  {bucket.sessionCount} sessions total
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="quizAvg"
                        name="Quiz"
                        stroke="#4f46e5"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 4, fill: '#4f46e5', stroke: '#ffffff', strokeWidth: 2 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="interviewAvg"
                        name="Interview"
                        stroke="#059669"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 4, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                        activeDot={{ r: 6 }}
                      />
                      {showFluencySeries && (
                        <Line
                          type="monotone"
                          dataKey="fluencyAvg"
                          name="Fluency"
                          stroke="#0284c7"
                          strokeWidth={2}
                          strokeDasharray="4 3"
                          connectNulls
                          dot={{ r: 3.5, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 1.5 }}
                          activeDot={{ r: 5 }}
                        />
                      )}
                    </LineChart>
                  ) : (
                    <BarChart
                      data={trendSeries}
                      margin={{ top: 10, right: 14, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        tickFormatter={(v) => `${v}%`}
                        width={40}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        y={80}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const bucket = payload[0].payload;
                          return (
                            <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-md text-xs">
                              <div className="font-bold text-slate-900">
                                {bucket.fullLabel}
                              </div>
                              <div className="mt-1 space-y-0.5 font-mono tabular-nums">
                                <div className="text-indigo-700">
                                  Quiz:{' '}
                                  {bucket.quizAvg !== null ? `${bucket.quizAvg}%` : '—'}
                                </div>
                                <div className="text-emerald-700">
                                  Interview:{' '}
                                  {bucket.interviewAvg !== null
                                    ? `${bucket.interviewAvg}%`
                                    : '—'}
                                </div>
                                {showFluencySeries && (
                                  <div className="text-sky-700">
                                    Fluency:{' '}
                                    {bucket.fluencyAvg !== null
                                      ? `${bucket.fluencyAvg}%`
                                      : '—'}
                                  </div>
                                )}
                                <div className="text-slate-500">
                                  {bucket.sessionCount} sessions total
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="quizAvg"
                        name="Quiz"
                        fill="#4f46e5"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                      />
                      <Bar
                        dataKey="interviewAvg"
                        name="Interview"
                        fill="#059669"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                      />
                      {showFluencySeries && (
                        <Bar
                          dataKey="fluencyAvg"
                          name="Fluency"
                          fill="#0284c7"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={18}
                        />
                      )}
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Auto-updates whenever you submit a Quiz, Interview, or AI Tutor Drill
            </span>
            <span className="font-mono tabular-nums">
              Target Benchmark: 80%
            </span>
          </div>
        </div>

        {/* Skill & Communication Breakdown: Recharts Radar + 4 Progress Bars (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                Skill &amp; Communication Breakdown
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Balanced scorecard across domain rigor and spoken delivery
              </p>
            </div>

            {/* Responsive Recharts Radar Chart */}
            <div className="h-56 w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={skillPillars}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    name="Score"
                    dataKey="score"
                    stroke="#4f46e5"
                    fill="#4f46e5"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0].payload as (typeof skillPillars)[number];
                      return (
                        <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-md text-xs">
                          <div className="font-bold text-slate-900">{item.label}</div>
                          <div className="text-indigo-700 font-mono tabular-nums mt-0.5">
                            {item.score}% · {item.note}
                          </div>
                        </div>
                      );
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            {/* 4 Progress Bars */}
            <div className="space-y-3 mt-2">
              {skillPillars.map((pillar) => (
                <div key={pillar.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">
                        {pillar.label}
                      </span>
                      <span className="hidden sm:inline text-slate-400 ml-1.5">
                        · {pillar.note}
                      </span>
                    </div>
                    <span className="font-bold text-slate-900 font-mono tabular-nums">
                      {pillar.score}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pillar.color}`}
                      style={{ width: `${pillar.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interview Pillar Performance Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Mock Interview Pillar Scores
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Aggregated evaluation across Technical, Problem Solving, Behavioral &amp; Attitude-based interview pillars
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {kpis.interviewCount} evaluated interview{kpis.interviewCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {interviewPillars.map((item) => (
            <div
              key={item.pillar}
              className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  {item.pillar}
                </span>
                <span
                  className={`text-sm font-bold font-mono tabular-nums ${
                    item.score >= 80
                      ? 'text-emerald-700'
                      : item.score >= 65
                      ? 'text-indigo-700'
                      : 'text-amber-700'
                  }`}
                >
                  {item.score}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    item.score >= 80
                      ? 'bg-emerald-600'
                      : item.score >= 65
                      ? 'bg-indigo-600'
                      : 'bg-amber-600'
                  }`}
                  style={{ width: `${item.score}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {item.count > 0
                  ? `${item.count} pillar rating${item.count === 1 ? '' : 's'}`
                  : 'Baseline synced'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Strengths & Weaknesses Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                AI Strengths &amp; Weaknesses Diagnosis
              </h2>
              <p className="text-xs text-slate-500">
                Actionable synthesis from your recent Practice Quiz accuracy and Interview rubric scores
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateToQuiz(insights.primaryWeakQuiz)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Practice Weak Topic</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateToInterview(profile.targetRole)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Video className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Run Mock Interview</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Key Strengths */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Key Strengths</span>
            </div>
            <div className="divide-y divide-slate-100 border border-emerald-200/80 bg-emerald-50/40 rounded-xl">
              {insights.strengths.map((item, idx) => (
                <div key={idx} className="p-3.5 space-y-1">
                  <div className="text-xs font-bold text-slate-900">
                    {item.title}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Areas to Improve + Direct Topic Practice Buttons */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span>Areas to Improve</span>
            </div>
            <div className="divide-y divide-slate-100 border border-amber-200/80 bg-amber-50/40 rounded-xl">
              {insights.weaknesses.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-900">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.actionType === 'quiz' ? (
                      <button
                        type="button"
                        onClick={() => onNavigateToQuiz(item.subject)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/60 text-xs font-semibold text-amber-900 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Drill Quiz →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigateToInterview(profile.targetRole)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/60 text-xs font-semibold text-amber-900 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Practice Interview →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onAskAIAssistant(
                          `Based on my recent analytics, I want to improve "${item.title}" for ${profile.targetRole} in ${profile.specialization}. Give me a focused 10-minute revision plan and 2 practice examples.`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-xs font-semibold text-indigo-800 transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>AI Coach</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Recorded Sessions Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Recent Recorded Sessions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saved automatically whenever you finish a quiz, interview, or AI tutor drill
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {kpis.totalSessions} total ({kpis.quizCount} quizzes · {kpis.interviewCount} interviews · {kpis.tutorDrillCount} AI drills)
          </span>
        </div>

        {timeframeSessions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No sessions match the selected timeframe and specialization scope.
          </div>
        ) : (
          <>
            {/* Mobile Stacked Session Rows */}
            <div className="sm:hidden divide-y divide-slate-100 mt-1">
              {timeframeSessions.slice(0, 8).map((sess) => {
                const displayScore = sess.scorePercent ?? sess.score;
                return (
                  <div key={sess.id} className="py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-xs font-semibold text-slate-900 leading-snug break-words min-w-0">
                        {sess.topicOrRole}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums">
                        <span
                          className={`font-bold ${
                            displayScore >= 80
                              ? 'text-emerald-700'
                              : displayScore >= 65
                              ? 'text-indigo-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {displayScore}%
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-600">
                          Fluency {sess.communicationFluency}%
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">
                        {formatSessionDate(sess.timestamp || sess.dateIso)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">
                        {sess.moduleType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDurationShort(sess.durationSec)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{sess.specialization}</span>
                      {!sess.isStarterBaseline && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-semibold">Live</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden sm:block overflow-x-auto mt-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Module</th>
                    <th className="py-2.5 pr-4">Topic / Role</th>
                    <th className="py-2.5 pr-4 hidden md:table-cell">Specialization</th>
                    <th className="py-2.5 pr-4 text-right">Duration</th>
                    <th className="py-2.5 pr-4 text-right">Score</th>
                    <th className="py-2.5 text-right">Fluency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {timeframeSessions.slice(0, 8).map((sess) => {
                    const displayScore = sess.scorePercent ?? sess.score;
                    return (
                      <tr key={sess.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 pr-4 text-slate-500 whitespace-nowrap font-mono tabular-nums">
                          {formatSessionDate(sess.timestamp || sess.dateIso)}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-800 whitespace-nowrap">
                          <span>{sess.moduleType}</span>
                          {!sess.isStarterBaseline && (
                            <span className="ml-2 text-[10px] font-semibold text-emerald-700">
                              Live
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-slate-700 leading-snug">
                          {sess.topicOrRole}
                        </td>
                        <td className="py-3 pr-4 text-slate-500 hidden md:table-cell whitespace-nowrap">
                          {sess.specialization}
                        </td>
                        <td className="py-3 pr-4 text-right text-slate-500 font-mono tabular-nums whitespace-nowrap">
                          {formatDurationShort(sess.durationSec)}
                        </td>
                        <td
                          className={`py-3 pr-4 text-right font-bold font-mono tabular-nums ${
                            displayScore >= 80
                              ? 'text-emerald-700'
                              : displayScore >= 65
                              ? 'text-indigo-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {displayScore}%
                        </td>
                        <td className="py-3 text-right text-slate-700 font-mono tabular-nums">
                          {sess.communicationFluency}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Consistent Footer Summary */}
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>
                Showing {Math.min(8, kpis.totalSessions)} of {kpis.totalSessions} total sessions
              </span>
              <span>
                {kpis.quizCount} quizzes · {kpis.interviewCount} interviews · {kpis.tutorDrillCount} AI drills
              </span>
            </div>
          </>
        )}
      </div>
        </>
      )}
    </div>
  );
};
