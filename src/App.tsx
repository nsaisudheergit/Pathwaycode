import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/Header';
import { StudentDashboard } from './components/StudentDashboard';
import { QuizSection } from './components/QuizSection';
import { MockInterviewSection } from './components/MockInterviewSection';
import { CareerGuidanceSection } from './components/CareerGuidanceSection';
import { AnalyticsDashboardSection } from './components/AnalyticsDashboardSection';
import { StudentProfileModal } from './components/StudentProfileModal';
import { ReadinessSummaryModal } from './components/ReadinessSummaryModal';
import { FloatingAskAI } from './components/FloatingAskAI';
import { FirstTimeSetupCard } from './components/FirstTimeSetupCard';
import {
  SessionHistoryProvider,
  useSessionHistory,
} from './context/SessionHistoryContext';
import {
  StudentProfile,
  StudentNavTab,
  SpecializationType,
  NewSessionHistoryInput,
} from './types';
import {
  createFreshStudentProfile,
  isProfileOnboardingCompleted,
  loadSavedStudentProfile,
  markProfileOnboardingCompleted,
  saveStudentProfile,
} from './utils/profileStorage';
import { SPECIALIZATIONS, getDefaultSkillsForSpecialization } from './data/specializationData';
import {
  buildTopicAccuracyData,
  computeLiveReadinessScore,
  computeSessionStats,
  resolveEffectiveAnalyticsSessions,
} from './utils/analyticsStorage';
import { AnalyticsChatContext } from './data/ragKnowledgeBase';

interface AppContentProps {
  activeTab: StudentNavTab;
  setActiveTab: React.Dispatch<React.SetStateAction<StudentNavTab>>;
}

function AppContent({ activeTab, setActiveTab }: AppContentProps) {
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Navigation parameter states for cross-module jumping
  const [quizParams, setQuizParams] = useState<{ subject?: string; topic?: string }>({});
  const [interviewRoleParam, setInterviewRoleParam] = useState<string | undefined>(undefined);
  const [pendingAIQuery, setPendingAIQuery] = useState<string | null>(null);
  const [careerViewMode, setCareerViewMode] = useState<'all' | 'opportunities' | 'roadmap'>('all');
  const [isTimedQuizActive, setIsTimedQuizActive] = useState(false);
  const [isLiveInterviewActive, setIsLiveInterviewActive] = useState(false);

  const { sessionHistory, recordSession, resetSessionHistory } = useSessionHistory();

  // First-time vs returning visitor flag (`pathway_profile_completed`)
  const [isProfileCompleted, setIsProfileCompleted] = useState<boolean>(() =>
    isProfileOnboardingCompleted()
  );

  // Student Profile State (returns null for first-time visitors so no other user's name/data is loaded)
  const [profile, setProfile] = useState<StudentProfile | null>(() =>
    loadSavedStudentProfile()
  );

  useEffect(() => {
    if (isProfileCompleted && profile) {
      saveStudentProfile(profile);
    }
  }, [profile, isProfileCompleted]);

  const handleCompleteFirstTimeSetup = ({
    name,
    specialization,
  }: {
    name: string;
    specialization: SpecializationType;
  }) => {
    resetSessionHistory();
    const freshProfile = createFreshStudentProfile(name, specialization);
    saveStudentProfile(freshProfile);
    markProfileOnboardingCompleted(true);
    setProfile(freshProfile);
    setIsProfileCompleted(true);
    setActiveTab('dashboard');
  };

  // Effective analytics sessions for the active specialization (starter-blended when < 3 live sessions, 100% live at >= 3)
  const effectiveActiveAnalytics = useMemo(() => {
    if (!profile) {
      return {
        sessions: [],
        liveSessionCount: 0,
        isBlendedWithBaseline: true,
        remainingForFullLive: 3,
      };
    }
    return resolveEffectiveAnalyticsSessions(
      sessionHistory,
      profile.specialization,
      profile.targetRole,
      'active'
    );
  }, [sessionHistory, profile]);

  // Synchronize live readiness score dynamically from sessionHistory
  const liveReadinessScore = useMemo(() => {
    if (!profile) return 0;
    return computeLiveReadinessScore(
      effectiveActiveAnalytics.sessions,
      profile.placementReadinessScore,
      profile.interviewReadinessScore,
      profile.overallSkillScore
    );
  }, [effectiveActiveAnalytics.sessions, profile]);

  const syncedProfile = useMemo<StudentProfile | null>(() => {
    if (!profile) return null;
    const specMeta =
      SPECIALIZATIONS.find((s) => s.id === profile.specialization) || SPECIALIZATIONS[0];
    const scopedRole = specMeta.roles.includes(profile.targetRole)
      ? profile.targetRole
      : specMeta.roles[0] || profile.targetRole;
    return {
      ...profile,
      targetRole: scopedRole,
      placementReadinessScore: liveReadinessScore,
    };
  }, [profile, liveReadinessScore]);

  const handleRecordAnalyticsSession = (entry: NewSessionHistoryInput) => {
    const isAiDrill = entry.moduleType === 'AI Tutor Drill';
    recordSession(entry, { showToast: !isAiDrill });
  };

  const consistentNavCounts = useMemo(() => {
    if (!profile) {
      return { quizCount: 0, interviewCount: 0 };
    }
    const stats = computeSessionStats(
      effectiveActiveAnalytics.sessions,
      profile.interviewReadinessScore,
      profile.overallSkillScore
    );
    return {
      quizCount: stats.quizCount,
      interviewCount: stats.interviewCount,
    };
  }, [effectiveActiveAnalytics.sessions, profile]);

  const analyticsChatContext = useMemo<AnalyticsChatContext>(() => {
    if (!profile) {
      return {
        totalSessions: 0,
        avgQuizAccuracy: 0,
        interviewReadiness: 0,
        placementReadinessScore: 0,
        weakestTopics: [],
        strongestTopics: [],
      };
    }
    const pool = effectiveActiveAnalytics.sessions;
    const stats = computeSessionStats(
      pool,
      profile.interviewReadinessScore,
      profile.overallSkillScore
    );

    const topics = buildTopicAccuracyData(
      pool,
      profile.specialization,
      'active'
    );
    const sortedAsc = [...topics].sort((a, b) => a.accuracy - b.accuracy);
    const sortedDesc = [...topics].sort((a, b) => b.accuracy - a.accuracy);

    return {
      totalSessions: pool.length,
      avgQuizAccuracy: stats.avgQuizAccuracy,
      interviewReadiness: stats.avgInterviewScore,
      placementReadinessScore: liveReadinessScore,
      weakestTopics: sortedAsc.filter((t) => t.accuracy < 80).slice(0, 2).map((t) => t.topic),
      strongestTopics: sortedDesc.filter((t) => t.accuracy >= 80).slice(0, 2).map((t) => t.topic),
    };
  }, [effectiveActiveAnalytics.sessions, profile, liveReadinessScore]);

  const handleUpdateProfile = (
    updater: (prev: StudentProfile) => StudentProfile
  ) => {
    setProfile((prev) => (prev ? updater(prev) : prev));
  };

  // Handler to change active specialization across all modules
  const handleSelectSpecialization = (newSpec: SpecializationType) => {
    if (!profile) return;
    const specMeta = SPECIALIZATIONS.find((s) => s.id === newSpec);
    const newTargetRole = specMeta?.roles[0] || profile.targetRole;
    const newSkills = getDefaultSkillsForSpecialization(newSpec);

    const skillScores = Object.values(newSkills).map((s) => s.score);
    const avgSkill = Math.round(skillScores.reduce((a, b) => a + b, 0) / skillScores.length);
    const academicScore = profile.academicScore || 82;
    const interviewReadiness = profile.interviewReadinessScore || 78;
    const placementReadinessScore = Math.round(avgSkill * 0.45 + academicScore * 0.25 + interviewReadiness * 0.3);

    setProfile((prev) =>
      prev
        ? {
            ...prev,
            specialization: newSpec,
            targetRole: newTargetRole,
            skills: newSkills,
            overallSkillScore: avgSkill,
            placementReadinessScore,
          }
        : prev
    );
  };

  const handleAskAIAssistant = (query: string) => {
    setPendingAIQuery(query);
  };

  const handleNavigateToQuiz = (subject?: string, topic?: string) => {
    setQuizParams({ subject, topic });
    setActiveTab('quiz');
  };

  const handleNavigateToInterview = (role?: string) => {
    if (profile && role) {
      const specMeta =
        SPECIALIZATIONS.find((s) => s.id === profile.specialization) || SPECIALIZATIONS[0];
      const scopedRole = specMeta.roles.includes(role) ? role : specMeta.roles[0];
      setInterviewRoleParam(scopedRole);
    } else {
      setInterviewRoleParam(role);
    }
    setActiveTab('interview');
  };

  if (!isProfileCompleted || !syncedProfile) {
    return (
      <FirstTimeSetupCard onCompleteSetup={handleCompleteFirstTimeSetup} />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-indigo-100 selection:text-indigo-900 font-sans">
      {/* Top Application Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={(tab) => {
          if (tab === 'guidance') setCareerViewMode('all');
          setActiveTab(tab);
        }}
        profile={syncedProfile}
        sessionCounts={consistentNavCounts}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onSelectSpecialization={handleSelectSpecialization}
      />

      {/* Main Content View Container */}
      <main className="flex-1 pb-28 md:pb-10">
        {activeTab === 'dashboard' && (
          <StudentDashboard
            profile={syncedProfile}
            sessions={sessionHistory}
            onSelectSpecialization={handleSelectSpecialization}
            onNavigateTab={(tab) => {
              if (tab === 'guidance') setCareerViewMode('all');
              setActiveTab(tab);
            }}
            onNavigateToQuiz={handleNavigateToQuiz}
            onNavigateToInterview={handleNavigateToInterview}
            onOpenProfileModal={() => setIsProfileModalOpen(true)}
            onOpenExportModal={() => setIsExportModalOpen(true)}
          />
        )}

        {activeTab === 'quiz' && (
          <QuizSection
            profile={syncedProfile}
            onUpdateProfile={handleUpdateProfile}
            onAskAIAssistant={handleAskAIAssistant}
            onRecordAnalyticsSession={handleRecordAnalyticsSession}
            onQuizSessionStateChange={setIsTimedQuizActive}
            initialSubject={quizParams.subject}
            initialTopic={quizParams.topic}
          />
        )}

        {activeTab === 'interview' && (
          <MockInterviewSection
            profile={syncedProfile}
            onUpdateProfile={handleUpdateProfile}
            onAskAIAssistant={handleAskAIAssistant}
            onRecordAnalyticsSession={handleRecordAnalyticsSession}
            onInterviewFocusChange={setIsLiveInterviewActive}
            initialRole={interviewRoleParam}
          />
        )}

        {activeTab === 'guidance' && (
          <CareerGuidanceSection
            profile={syncedProfile}
            onUpdateProfile={handleUpdateProfile}
            onNavigateToQuiz={handleNavigateToQuiz}
            onNavigateToInterview={handleNavigateToInterview}
            onAskAIAssistant={handleAskAIAssistant}
            initialView={careerViewMode}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsDashboardSection
            profile={syncedProfile}
            sessions={sessionHistory}
            onNavigateToQuiz={handleNavigateToQuiz}
            onNavigateToInterview={handleNavigateToInterview}
            onAskAIAssistant={handleAskAIAssistant}
            onOpenExportModal={() => setIsExportModalOpen(true)}
          />
        )}
      </main>

      {/* Student Profile & Settings Modal */}
      <StudentProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        profile={syncedProfile}
        onUpdateProfile={handleUpdateProfile}
      />

      {/* Exportable Readiness Summary Modal */}
      <ReadinessSummaryModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        profile={syncedProfile}
        sessions={sessionHistory}
      />

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white pt-5 pb-28 md:pb-10 md:pr-36 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">PathWay AI</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-600">Career &amp; Placement Readiness</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-slate-500">
            <span>{syncedProfile.specialization}</span>
            <span aria-hidden="true">·</span>
            <span>{syncedProfile.targetRole}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-indigo-700 font-semibold">
              {syncedProfile.placementReadinessScore}% readiness
            </span>
          </div>
        </div>
      </footer>

      {/* Screen-Aware Floating RAG Chat Assistant */}
      <FloatingAskAI
        activeTab={activeTab}
        specialization={syncedProfile.specialization}
        targetRole={syncedProfile.targetRole}
        analyticsContext={analyticsChatContext}
        externalQuery={pendingAIQuery}
        onConsumeExternalQuery={() => setPendingAIQuery(null)}
        onRecordAnalyticsSession={handleRecordAnalyticsSession}
        isBlocked={
          (activeTab === 'quiz' && isTimedQuizActive) ||
          (activeTab === 'interview' && isLiveInterviewActive)
        }
      />
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudentNavTab>('dashboard');

  return (
    <SessionHistoryProvider
      onNavigateToAnalytics={() => setActiveTab('analytics')}
    >
      <AppContent activeTab={activeTab} setActiveTab={setActiveTab} />
    </SessionHistoryProvider>
  );
}
