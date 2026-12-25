import React, { useMemo, useState } from 'react';
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  HelpCircle,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  AnalyticsSessionRecord,
  SpecializationType,
  StudentProfile,
} from '../types';
import {
  buildCohortDashboardData,
  COHORT_BATCH_OPTIONS,
  CohortBatchId,
} from '../data/cohortBenchmarkData';
import { SPECIALIZATIONS } from '../data/specializationData';

interface CohortPlacementViewProps {
  profile: StudentProfile;
  sessions: AnalyticsSessionRecord[];
  onNavigateToQuiz: (subject?: string, topic?: string) => void;
  onAskAIAssistant: (query: string) => void;
}

export const CohortPlacementView: React.FC<CohortPlacementViewProps> = ({
  profile,
  sessions,
  onNavigateToQuiz,
  onAskAIAssistant,
}) => {
  const [batchId, setBatchId] = useState<CohortBatchId>('PGDM_2026');
  const [specFilter, setSpecFilter] = useState<SpecializationType | 'ALL'>('ALL');

  const batchMeta =
    COHORT_BATCH_OPTIONS.find((b) => b.id === batchId) || COHORT_BATCH_OPTIONS[0];

  const cohort = useMemo(
    () => buildCohortDashboardData(batchId, specFilter, profile, sessions),
    [batchId, specFilter, profile, sessions]
  );

  return (
    <div className="space-y-5">
      {/* Cohort Controls & Context Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Placement Cell &amp; Faculty Cohort Console
              </span>
              <span aria-hidden="true">·</span>
              <span>Sample Cohort Baselines + Live Student Telemetry</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Batch Readiness, Specialization Averages &amp; Common Skill Gaps
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select Cohort Batch"
              value={batchId}
              onChange={(e) => setBatchId(e.target.value as CohortBatchId)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {COHORT_BATCH_OPTIONS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Cohort Specialization"
              value={specFilter}
              onChange={(e) =>
                setSpecFilter(e.target.value as SpecializationType | 'ALL')
              }
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">All Specializations</option>
              {SPECIALIZATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Batch KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Batch Avg Readiness
            </span>
            <BarChart3 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {cohort.batchReadinessAvg}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              / 80% target
            </span>
          </div>
          <div className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            Your track score: <strong className="text-slate-900">{profile.placementReadinessScore}%</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Placement-Ready Students
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {cohort.batchReadyPct}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              ({cohort.batchReadyCount}/{cohort.totalStudents})
            </span>
          </div>
          <div className="mt-2.5 text-xs text-slate-500">
            Meeting or exceeding 80% readiness
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Cohort Quiz Accuracy
            </span>
            <HelpCircle className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {cohort.batchQuizAvg}%
            </span>
          </div>
          <div className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            Weekly participation: {batchMeta.weeklyActivePct}% active
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Cohort Interview Avg
            </span>
            <Users className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {cohort.batchInterviewAvg}%
            </span>
          </div>
          <div className="mt-2.5 text-xs text-slate-500">
            Evaluated across {cohort.totalStudents} students
          </div>
        </div>
      </div>

      {/* Row 2: Specialization Averages BarChart + Readiness Tiers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Specialization Readiness &amp; Assessment Averages
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparing batch readiness, quiz accuracy, and interview performance against the 80% placement bar
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
                <span>Readiness</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-500 inline-block" />
                <span>Quiz Avg</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                <span>Interview Avg</span>
              </span>
            </div>
          </div>

          <div className="h-72 w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={cohort.rows}
                margin={{ top: 18, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 80, 100]}
                  tickFormatter={(v) => `${v}%`}
                  width={42}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={80}
                  stroke="#475569"
                  strokeDasharray="4 4"
                  label={{
                    value: '80% Target',
                    position: 'insideTopRight',
                    fill: '#475569',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as (typeof cohort.rows)[number];
                    return (
                      <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-md text-xs space-y-1">
                        <div className="font-bold text-slate-900">
                          {row.specialization} ({row.studentsCount} students)
                        </div>
                        <div className="font-mono tabular-nums text-indigo-700">
                          Batch Readiness: {row.batchReadinessAvg}%
                        </div>
                        <div className="font-mono tabular-nums text-blue-700">
                          Quiz Avg: {row.quizAccuracyAvg}%
                        </div>
                        <div className="font-mono tabular-nums text-emerald-700">
                          Interview Avg: {row.interviewReadinessAvg}%
                        </div>
                        {row.studentScore !== undefined && (
                          <div className="pt-1 border-t border-slate-100 font-mono tabular-nums text-slate-900 font-semibold">
                            Your Score: {row.studentScore}%
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="batchReadinessAvg"
                  name="Readiness"
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={18}
                />
                <Bar
                  dataKey="quizAccuracyAvg"
                  name="Quiz Avg"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={18}
                />
                <Bar
                  dataKey="interviewReadinessAvg"
                  name="Interview Avg"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Readiness Tier Distribution */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Batch Readiness Distribution
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {cohort.totalStudents} students · {batchMeta.label}
              </p>
            </div>

            <div className="space-y-4 mt-4">
              {cohort.tiers.map((tier) => (
                <div key={tier.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">
                        {tier.label}
                      </span>
                      <span className="text-slate-400 ml-1.5 font-mono tabular-nums">
                        {tier.rangeLabel}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {tier.percentage}%{' '}
                      <span className="font-normal text-slate-500">
                        ({tier.studentCount})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${tier.barClass}`}
                      style={{ width: `${tier.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
            Students in <strong className="text-slate-900">Closing Gaps (65–79%)</strong>{' '}
            benefit fastest from targeted 5-question quizzes and structured interview drills.
          </div>
        </div>
      </div>

      {/* Common Batch Skill Gaps & Recommended Interventions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Common Batch Skill Gaps &amp; Placement Interventions
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Topics where cohort scores fall below the 80% placement benchmark
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {cohort.skillGaps.length} tracked focus areas
          </span>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 pr-4">Specialization</th>
                <th className="py-2.5 pr-4">Common Skill Gap</th>
                <th className="py-2.5 pr-4 text-right">Cohort Avg</th>
                <th className="py-2.5 pr-4 text-right">Batch Below 80%</th>
                <th className="py-2.5 pr-4">Intervention Plan</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cohort.skillGaps.map((gap) => (
                <tr key={gap.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 pr-4 font-semibold text-slate-800 whitespace-nowrap">
                    {gap.specialization}
                  </td>
                  <td className="py-3 pr-4 text-slate-900 font-medium">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          gap.priority === 'High' ? 'text-amber-600' : 'text-indigo-500'
                        }`}
                      />
                      <span>{gap.skillOrTopic}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums font-bold text-amber-700">
                    {gap.cohortAvg}%
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700">
                    {gap.affectedPct}%
                  </td>
                  <td className="py-3 pr-4 text-slate-600 max-w-xs leading-snug">
                    {gap.recommendedIntervention}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onNavigateToQuiz(gap.skillOrTopic)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                      >
                        Drill Quiz
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAskAIAssistant(
                            `Design a 2-week faculty workshop and practice plan to improve "${gap.skillOrTopic}" for ${gap.specialization} students (current cohort avg ${gap.cohortAvg}%, ${gap.affectedPct}% below 80% target).`
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>AI Plan</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
