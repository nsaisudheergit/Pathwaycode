import React from 'react';
import {
  Target,
  ArrowRight,
  Download,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Video,
} from 'lucide-react';
import { AnalyticsSessionRecord, StudentProfile } from '../types';
import { computeReadinessRecommendation } from '../utils/analyticsStorage';

interface ReadinessGapBannerProps {
  profile: StudentProfile;
  sessions: AnalyticsSessionRecord[];
  onNavigateToQuiz: (subject?: string, topic?: string) => void;
  onNavigateToInterview: (role?: string) => void;
  onOpenExportModal: () => void;
}

export const ReadinessGapBanner: React.FC<ReadinessGapBannerProps> = ({
  profile,
  sessions,
  onNavigateToQuiz,
  onNavigateToInterview,
  onOpenExportModal,
}) => {
  const rec = React.useMemo(
    () => computeReadinessRecommendation(profile, sessions),
    [profile, sessions]
  );

  const handlePrimaryAction = () => {
    if (rec.recommendedActionType === 'quiz') {
      onNavigateToQuiz(rec.recommendedTarget);
    } else {
      onNavigateToInterview(rec.recommendedTarget);
    }
  };

  const progressClamped = Math.max(0, Math.min(100, rec.currentReadiness));

  return (
    <section
      aria-label="Placement Goal and Next Step"
      className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        {/* Left: Plain-English Readiness & 80% Goal Progress */}
        <div className="flex-1 min-w-0 space-y-3 pr-16 sm:pr-6 lg:pr-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              <Target className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Your Placement Goal</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{profile.targetRole}</span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
                {rec.currentReadiness}%
              </span>
              <span className="text-xs font-medium text-slate-500 font-mono tabular-nums">
                of {rec.targetBenchmark}% goal
              </span>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                rec.isOnTarget ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {rec.isOnTarget ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Goal reached (+{Math.abs(rec.gapPoints)} pts above target)
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {rec.gapPoints} points away from your {rec.targetBenchmark}% goal
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Progress Bar with 80% Goal Marker */}
          <div className="space-y-1.5 max-w-xl">
            <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-visible">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  rec.isOnTarget ? 'bg-emerald-600' : 'bg-indigo-600'
                }`}
                style={{ width: `${progressClamped}%` }}
              />
              <div
                className="absolute -top-1 -bottom-1 w-0.5 bg-slate-800"
                style={{ left: '80%' }}
                title="80% Placement Goal"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Focus area: <strong className="text-slate-800">{rec.weakestSkillName}</strong>{' '}
                <span className="font-mono tabular-nums text-slate-600">
                  ({rec.weakestSkillScore}% / {rec.weakestSkillBenchmark}% goal)
                </span>
              </span>
              <span className="font-mono tabular-nums text-[11px]">80% Goal</span>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
            {rec.rationale}
          </p>
        </div>

        {/* Right: Single Clear Next Action + Export */}
        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch gap-2.5 shrink-0 lg:w-72 pr-16 sm:pr-6 lg:pr-0">
          <button
            type="button"
            id="next-recommended-action-btn"
            onClick={handlePrimaryAction}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              {rec.recommendedActionType === 'quiz' ? (
                <HelpCircle className="w-4 h-4 shrink-0" />
              ) : (
                <Video className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">{rec.recommendedActionLabel}</span>
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Download Summary</span>
          </button>
        </div>
      </div>
    </section>
  );
};
