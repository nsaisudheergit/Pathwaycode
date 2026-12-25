import React, { useState, useEffect } from 'react';
import {
  Compass,
  Target,
  Briefcase,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Clock,
  Building,
  ChevronRight,
  Layers,
} from 'lucide-react';
import {
  StudentProfile,
  CareerPathOption,
  SkillRecommendation,
  SkillName,
  SpecializationType,
} from '../types';
import { careerPathsData, initialRecommendations } from '../data/mockData';
import { careerPathsBySpecialization, SPECIALIZATIONS } from '../data/specializationData';
import { InternshipHubSection } from './InternshipHubSection';

interface CareerGuidanceSectionProps {
  profile: StudentProfile;
  onUpdateProfile: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onNavigateToQuiz: (subject?: string) => void;
  onNavigateToInterview: (role?: string) => void;
  onAskAIAssistant: (query: string) => void;
  initialView?: 'all' | 'opportunities' | 'roadmap';
}

export const CareerGuidanceSection: React.FC<CareerGuidanceSectionProps> = ({
  profile,
  onUpdateProfile,
  onNavigateToQuiz,
  onNavigateToInterview,
  onAskAIAssistant,
  initialView = 'all',
}) => {
  const [activeView, setActiveView] = useState<'all' | 'opportunities' | 'roadmap'>(initialView);
  const activeCareerPaths = careerPathsBySpecialization[profile.specialization] || careerPathsData;
  const [recommendations, setRecommendations] = useState<SkillRecommendation[]>(initialRecommendations);
  const [selectedCareerPath, setSelectedCareerPath] = useState<CareerPathOption>(activeCareerPaths[0] || careerPathsData[0]);

  const activeSpecMeta = SPECIALIZATIONS.find((s) => s.id === profile.specialization) || SPECIALIZATIONS[0];
  const roleOptions = activeSpecMeta.roles;

  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);

  // Sync selected career path when specialization changes
  useEffect(() => {
    if (activeCareerPaths.length > 0) {
      setSelectedCareerPath(activeCareerPaths[0]);
    }
  }, [profile.specialization]);

  const targetRole = activeSpecMeta.roles.includes(profile.targetRole)
    ? profile.targetRole
    : activeSpecMeta.roles[0] || '';

  // Calculate gaps against current target role benchmarks
  const gaps = (Object.keys(profile.skills) as SkillName[]).map((skillName) => {
    const skill = profile.skills[skillName];
    const diff = skill.score - skill.benchmark;
    return {
      name: skillName,
      score: skill.score,
      benchmark: skill.benchmark,
      diff,
      status: diff >= 0 ? 'Exceeds / Meets' : 'Skill Gap',
    };
  });

  const handleToggleTaskStatus = (id: string) => {
    setRecommendations((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          const nextStatus = r.status === 'Completed' ? 'In Progress' : 'Completed';
          return { ...r, status: nextStatus };
        }
        return r;
      })
    );
  };

  const handleSwitchTargetRole = (newRole: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      targetRole: newRole,
    }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-28 md:pb-10 space-y-5">
      
      {/* Top Banner: Target Role & Readiness Context */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 sm:p-6 shadow-xs relative overflow-hidden">
        
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-indigo-200">
              {profile.specialization} · Placement Cycle 2026
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Career Guidance & Internship Hub
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Tailored guidance and recruitment opportunities aligned to your primary objective: becoming a high-performing <strong>{targetRole}</strong>.
            </p>
          </div>

          {/* Role Switcher Card */}
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/15 flex-shrink-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-indigo-200 mb-1.5">
              Current Target Role
            </label>
            <select
              value={targetRole}
              onChange={(e) => handleSwitchTargetRole(e.target.value)}
              className="w-full bg-slate-900/80 border border-white/20 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-hidden cursor-pointer leading-normal"
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <div className="text-[11px] text-indigo-200/80 mt-1.5 font-mono tabular-nums">
              Readiness Score: <strong>{profile.placementReadinessScore}%</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Unified Sub-View Switcher */}
      <div className="flex items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto">
          {(
            [
              { id: 'all', label: 'Unified Workspace', icon: Layers },
              { id: 'opportunities', label: 'Internships & Live Drives', icon: Briefcase },
              { id: 'roadmap', label: 'Career Roadmap & Pathways', icon: Compass },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        <span className="text-xs text-slate-500 px-2 hidden md:inline whitespace-nowrap">
          Target: <strong className="text-slate-800">{targetRole}</strong>
        </span>
      </div>

      {/* SECTION A: Target Role Benchmark Gap Analysis (Shown in Unified & Roadmap views) */}
      {(activeView === 'all' || activeView === 'roadmap') && (
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Role Skill Gap Analysis ({targetRole})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparison of your current scores against typical hiring benchmarks for top corporate finance & Wall Street cohorts.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-400 hidden sm:block">
            Grey line = Target Benchmark
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {gaps.map((g) => {
            const isAhead = g.diff >= 0;
            return (
              <div
                key={g.name}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-slate-800 truncate mb-1">
                    {g.name}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-slate-900">{g.score}%</span>
                    <span className="text-xs text-slate-400">req. {g.benchmark}%</span>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-200">
                  <span
                    className={`text-xs font-semibold font-mono tabular-nums ${
                      isAhead ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {isAhead ? `+${g.diff}% Ready` : `${g.diff}% Gap`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* EMBEDDED INTERNSHIP & RECRUITMENT HUB (Shown in Unified & Opportunities views) */}
      {(activeView === 'all' || activeView === 'opportunities') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs">
          <InternshipHubSection
            embedded
            profile={profile}
            onStartInterviewForRole={(role: string, _spec: SpecializationType) => onNavigateToInterview(role)}
            onAskAIAssistant={onAskAIAssistant}
          />
        </div>
      )}

      {(activeView === 'all' || activeView === 'roadmap') && (
      <>
      {/* SECTION B: Recommended Skills to Learn */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Recommended Skills to Learn
            </h2>
            <p className="text-xs text-slate-500">
              Priority curriculum recommended based on your lowest scoring competencies.
            </p>
          </div>
          <span className="text-xs text-indigo-600 font-semibold">
            {recommendations.filter((r) => r.status === 'Completed').length} of {recommendations.length} completed
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recommendations.map((rec) => {
            const isCompleted = rec.status === 'Completed';
            return (
              <div
                key={rec.id}
                className={`p-4 sm:p-6 rounded-2xl border transition-colors shadow-2xs flex flex-col justify-between ${
                  isCompleted
                    ? 'bg-slate-50/80 border-slate-200 opacity-80'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div>
                  {/* Top Metadata */}
                  <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                    <span className="font-semibold text-indigo-700">
                      {rec.category}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          rec.priority === 'High'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {rec.priority} Priority
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-400 flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="w-3 h-3" />
                        {rec.estimatedHours}h
                      </span>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h3 className={`text-sm font-bold text-slate-900 ${isCompleted ? 'line-through text-slate-500' : ''}`}>
                    {rec.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {rec.whyItMatters}
                  </p>

                  {/* Action Steps */}
                  <div className="mt-3 space-y-1">
                    {rec.recommendedActions.map((act, i) => (
                      <div key={i} className="text-xs text-slate-700 flex items-start gap-1.5">
                        <span className="text-indigo-600 font-bold">•</span>
                        <span>{act}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <button
                    onClick={() => handleToggleTaskStatus(rec.id)}
                    className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className={`w-4 h-4 ${isCompleted ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
                  </button>

                  <button
                    onClick={() => onAskAIAssistant(`Provide a step-by-step masterclass on "${rec.title}" for a ${targetRole} candidate.`)}
                    className="text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>Practice with AI Tutor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION C: Curated Topics to Practice */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Curated High-Yield Practice Topics
            </h2>
            <p className="text-xs text-slate-500">
              Directly targeted topics with the highest recurrence rate in {targetRole} screening tests.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { topic: '3-Statement Flow Mechanics', subject: 'Financial Accounting', tag: 'High Yield' },
            { topic: 'WACC & Capital Structure', subject: 'Corporate Finance', tag: 'Core Theory' },
            { topic: 'Advanced Lookup & Dynamic Formulas', subject: 'Excel for Finance', tag: 'Modeling Speed' },
            { topic: 'Gordon Growth Terminal Value', subject: 'Valuation & DCF', tag: 'DCF Trap' },
            { topic: 'DuPont Framework & Margin Ratios', subject: 'Financial Statement Analysis', tag: 'Analytics' },
            { topic: 'Variance Analysis & FP&A Commentary', subject: 'Business Analytics', tag: 'Corporate Case' },
          ].map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 transition-colors shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-indigo-700">
                    {item.subject}
                  </span>
                  <span className="text-slate-400">
                    {item.tag}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{item.topic}</h4>
              </div>

              <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  onClick={() => onNavigateToQuiz(item.subject)}
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  Take Quiz →
                </button>
                <button
                  onClick={() => onAskAIAssistant(`Teach me the core interview principles of ${item.topic}`)}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Ask Tutor
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION D: Suitable Career Pathways */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Suitable Career Pathways & Fit Matching
          </h2>
          <p className="text-xs text-slate-500">
            Alternative and progression career tracks in finance based on your quantitative, accounting, and communication profile.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {activeCareerPaths.map((career) => {
            const isSelected = selectedCareerPath.id === career.id;
            return (
              <button
                key={career.id}
                onClick={() => setSelectedCareerPath(career)}
                className={`p-4 sm:p-5 rounded-2xl border text-left transition-colors cursor-pointer shadow-2xs flex flex-col justify-between ${
                  isSelected
                    ? 'bg-indigo-50/80 border-indigo-600 ring-1 ring-indigo-600/20'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-medium text-slate-500">Profile Fit</span>
                    <span
                      className={`font-bold font-mono tabular-nums ${
                        career.matchScore >= 80
                          ? 'text-emerald-700'
                          : 'text-indigo-700'
                      }`}
                    >
                      {career.matchScore}% Match
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {career.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                    {career.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/60 text-xs font-semibold text-indigo-700 flex items-center justify-between">
                  <span>View Details</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Career Path Detail Card */}
        {selectedCareerPath && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="text-xs font-semibold text-indigo-700 font-mono tabular-nums">
                  {selectedCareerPath.matchScore}% Student Profile Match
                </div>
                <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                  {selectedCareerPath.title}
                </h3>
              </div>

              <div className="text-left sm:text-right">
                <div className="text-xs text-slate-400 font-medium">Average Starting Package</div>
                <div className="text-base font-bold text-slate-900">
                  {selectedCareerPath.averageStartingSalary}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
              <div>
                <div className="font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Top Hiring Firms</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCareerPath.topEmployers.map((emp, i) => (
                    <span key={i} className="px-2.5 py-1 bg-slate-100 rounded-lg text-slate-700 font-medium">
                      {emp}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Core Competencies Tested</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCareerPath.coreCompetencies.map((comp, i) => (
                    <span key={i} className="px-2.5 py-1 bg-indigo-50 text-indigo-800 rounded-lg font-medium border border-indigo-100">
                      {comp}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Typical 5-Year Progression</span>
                </div>
                <p className="text-slate-700 leading-relaxed font-medium">
                  {selectedCareerPath.typicalProgression}
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="text-slate-700">
                <strong>Your Current Skill Gap:</strong> {selectedCareerPath.skillGap}
              </div>
              <button
                onClick={() => onAskAIAssistant(`How can I tailor my resume and interview strategy for a ${selectedCareerPath.title} role?`)}
                className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors self-start sm:self-auto cursor-pointer"
              >
                Ask AI Career Prep Strategy →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SECTION E: 4-Phase Placement Milestones */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs">
        <h2 className="text-lg font-bold text-slate-900 mb-1">
          4-Phase College Placement Milestone Roadmap
        </h2>
        <p className="text-xs text-slate-500 mb-5">
          Track your progress through the university placement season timeline.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
          {[
            {
              phase: 'Phase 1',
              title: 'Academic & Accounting Core',
              status: 'Completed',
              desc: 'Mastered 3-statement links, revenue recognition, and basic ratio analysis.',
              statusColor: 'text-emerald-700',
            },
            {
              phase: 'Phase 2',
              title: 'Advanced Excel & Modelling',
              status: 'In Progress (75%)',
              desc: 'Building debt schedules, sensitivity matrices, and DCF templates.',
              statusColor: 'text-indigo-700',
            },
            {
              phase: 'Phase 3',
              title: 'Technical M&A & Case Rigor',
              status: 'Next Up',
              desc: 'Accretion/dilution math, commercial dilemmas, and speed case problem solving.',
              statusColor: 'text-slate-600',
            },
            {
              phase: 'Phase 4',
              title: 'Superday Interview Polish',
              status: 'Upcoming',
              desc: 'Behavioral STAR mastery, high-pressure technical walkthroughs, executive communication.',
              statusColor: 'text-slate-500',
            },
          ].map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 relative flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2 text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-slate-400">
                    {item.phase}
                  </span>
                  <span className={`font-semibold ${item.statusColor}`}>
                    {item.status}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 mb-1">{item.title}</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      </>
      )}

    </div>
  );
};
