import React from 'react';
import {
  X,
  Printer,
  FileDown,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { AnalyticsSessionRecord, StudentProfile } from '../types';
import {
  downloadReadinessCsvReport,
  downloadReadinessHtmlReport,
  generateReadinessSummaryModel,
} from '../utils/readinessExport';

interface ReadinessSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: StudentProfile;
  sessions: AnalyticsSessionRecord[];
}

export const ReadinessSummaryModal: React.FC<ReadinessSummaryModalProps> = ({
  isOpen,
  onClose,
  profile,
  sessions,
}) => {
  const model = React.useMemo(
    () => generateReadinessSummaryModel(profile, sessions),
    [profile, sessions]
  );

  if (!isOpen) return null;

  const radarData = model.skills.map((s) => ({
    name: s.name.length > 15 ? `${s.name.slice(0, 13)}…` : s.name,
    score: s.score,
    benchmark: s.benchmark,
  }));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Exportable Readiness Summary"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Sticky Modal Toolbar (Hidden when printing) */}
        <div className="no-print px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Exportable Placement Readiness Summary
            </h2>
            <p className="text-xs text-slate-500">
              Download or print a clean snapshot for mentors, faculty advisors, or placement prep
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadReadinessCsvReport(profile, sessions)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Download CSV</span>
            </button>

            <button
              type="button"
              onClick={() => downloadReadinessHtmlReport(profile, sessions)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5 text-indigo-600" />
              <span>Download Report</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close export modal"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Report Document */}
        <div
          id="printable-readiness-report"
          className="overflow-y-auto p-6 sm:p-8 space-y-6 bg-white text-slate-900"
        >
          {/* Report Masthead */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="text-xs font-semibold text-indigo-700">
                PathWay AI · Mentor &amp; Placement Readiness Snapshot
              </div>
              <h1 className="text-xl font-bold text-slate-900 mt-1">
                {model.studentName}
              </h1>
              <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                <div>
                  {model.degree} · {model.college} · Class of {model.graduationYear}
                </div>
                <div>
                  Track: <strong className="text-slate-900">{model.specialization}</strong> · Target Role:{' '}
                  <strong className="text-slate-900">{model.targetRole}</strong>
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs text-slate-500 font-mono tabular-nums">
              <div>Generated: {model.generatedAtLabel}</div>
              <div className="mt-1">
                {model.totalSessions} tracked sessions ({model.quizCount} quizzes ·{' '}
                {model.interviewCount} interviews · {model.tutorDrillCount} AI drills)
              </div>
            </div>
          </div>

          {/* Top 4 KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="text-[11px] font-semibold text-slate-500">
                Placement Readiness
              </div>
              <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                {model.readinessScore}%
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
                {model.gapPoints <= 0
                  ? 'Meets 80% target'
                  : `${model.gapPoints} pts below 80%`}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="text-[11px] font-semibold text-slate-500">
                Quiz Accuracy Avg
              </div>
              <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                {model.avgQuizAccuracy}%
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
                {model.quizCount} completed quizzes
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="text-[11px] font-semibold text-slate-500">
                Mock Interview Avg
              </div>
              <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                {model.avgInterviewScore}%
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
                {model.interviewCount} evaluated rounds
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="text-[11px] font-semibold text-slate-500">
                Fluency &amp; Clarity
              </div>
              <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                {model.avgFluency}%
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
                Clarity avg: {model.avgClarity}%
              </div>
            </div>
          </div>

          {/* Mentor Recommendation Callout */}
          <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 text-xs space-y-1">
            <div className="font-bold text-indigo-950">
              Next Recommended Action: {model.recommendation.recommendedActionLabel}
            </div>
            <p className="text-slate-700 leading-relaxed">
              {model.recommendation.rationale}
            </p>
          </div>

          {/* Skill Radar + Competency Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7">
              <h3 className="text-sm font-bold text-slate-900 mb-2.5">
                Domain Skill Matrix vs. Role Benchmark
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Skill Domain</th>
                      <th className="py-2 px-3 text-right font-semibold">Current</th>
                      <th className="py-2 px-3 text-right font-semibold">Target</th>
                      <th className="py-2 px-3 text-right font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {model.skills.map((sk) => {
                      const diff = sk.score - sk.benchmark;
                      const ok = diff >= 0;
                      return (
                        <tr key={sk.name}>
                          <td className="py-2 px-3 font-medium text-slate-800">
                            {sk.name}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                            {sk.score}%
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                            {sk.benchmark}%
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-mono tabular-nums font-semibold ${
                              ok ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1">
                              {ok ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <AlertTriangle className="w-3 h-3" />
                              )}
                              {diff >= 0 ? `+${diff}%` : `${diff}%`}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Skill Radar Preview */}
            <div className="md:col-span-5">
              <h3 className="text-sm font-bold text-slate-900 mb-1 text-center">
                Skill Radar (Current vs. Benchmark)
              </h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="68%" data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#334155', fontWeight: 600 }}
                    />
                    <PolarRadiusAxis
                      angle={90}
                      domain={[0, 100]}
                      tick={false}
                      axisLine={false}
                    />
                    <Radar
                      name="Benchmark"
                      dataKey="benchmark"
                      stroke="#94a3b8"
                      fill="none"
                      strokeDasharray="3 3"
                      strokeWidth={1.5}
                    />
                    <Radar
                      name="Current"
                      dataKey="score"
                      stroke="#4f46e5"
                      fill="#4f46e5"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Quiz Accuracy & Mock Interview Feedback Tables */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2.5">
                Quiz Accuracy by Topic (80% Target)
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Topic</th>
                      <th className="py-2 px-3 text-right font-semibold">Drills</th>
                      <th className="py-2 px-3 text-right font-semibold">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {model.topicAccuracy.map((t) => (
                      <tr key={t.topic}>
                        <td className="py-2 px-3 font-medium text-slate-800">
                          {t.topic}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                          {t.sessions}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono tabular-nums font-bold ${
                            t.accuracy >= 80 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {t.accuracy}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2.5">
                Recent Mock Interview Feedback
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Round</th>
                      <th className="py-2 px-3 text-right font-semibold">Score</th>
                      <th className="py-2 px-3 text-right font-semibold">Fluency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {model.recentInterviews.map((sess) => (
                      <tr key={sess.id}>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-800">
                            {sess.topicOrRole}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sess.weakAreas && sess.weakAreas.length > 0
                              ? `Improve: ${sess.weakAreas[0]}`
                              : sess.strongAreas && sess.strongAreas.length > 0
                              ? `Strength: ${sess.strongAreas[0]}`
                              : sess.moduleType}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                          {sess.score}%
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                          {sess.communicationFluency}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
