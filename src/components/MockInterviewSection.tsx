import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Video,
  Sparkles,
  Award,
  CheckCircle2,
  AlertCircle,
  Clock,
  RotateCcw,
  BookOpen,
  Briefcase,
  Layers,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Building2,
  TrendingUp,
  History,
  Send,
  HelpCircle,
  FileText,
  Target,
  RefreshCw,
  Loader2,
  Users,
  BarChart3,
} from 'lucide-react';
import {
  InterviewType,
  InterviewQuestionItem,
  InterviewEvaluationResult,
  SavedInterviewRecord,
  StudentProfile,
  SpecializationType,
  TargetCompanyType,
  NewSessionHistoryInput,
  InterviewPillarScores,
} from '../types';
import { sampleInterviewQuestions } from '../data/mockData';
import {
  sampleInterviewQuestionsBySpecialization,
  SPECIALIZATIONS,
  getDefaultSkillsForSpecialization,
} from '../data/specializationData';
import {
  TARGET_COMPANY_TYPES,
  getCompanyTypeMeta,
  buildTailoredRecruiterGuide,
  adaptQuestionItemForContext,
  pickFreshLocalSingleQuestion,
  stripCategoryPrefix,
  normalizeQuestionText,
} from '../data/virtualPlanBank';
import { VirtualVideoInterview } from './VirtualVideoInterview';
import { PeerMockScheduler } from './PeerMockScheduler';
import { useSessionHistory } from '../context/SessionHistoryContext';
import {
  getSeenCountForTrack,
  getSeenQuestionTexts,
  getCompactSeenRefs,
  loadSeenQuestions,
  isQuestionAlreadySeen,
  recordSeenQuestions,
  resetSeenQuestions,
} from '../utils/seenQuestionsStorage';

interface MockInterviewSectionProps {
  profile: StudentProfile;
  onUpdateProfile: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onAskAIAssistant: (query: string) => void;
  onRecordAnalyticsSession?: (entry: NewSessionHistoryInput) => void;
  onInterviewFocusChange?: (isActive: boolean) => void;
  initialRole?: string;
}

const INTERVIEW_TYPES: { id: InterviewType; label: string; description: string; tip: string }[] = [
  {
    id: 'Technical',
    label: 'Technical Domain',
    description: 'Core formulas, quantitative models, system workflows & principles',
    tip: 'State bottom-line answer first, then walk systematically through key steps, formulas, and trade-offs.',
  },
  {
    id: 'HR',
    label: 'HR & Behavioral',
    description: 'Background walkthrough, leadership motivation, culture fit & team dynamics',
    tip: 'Connect your personal story to the target role. Articulate concrete catalysts and proactive impact.',
  },
  {
    id: 'Situational',
    label: 'Situational Scenarios',
    description: 'Managing tight deadlines, stakeholder trade-offs & crisis escalation',
    tip: 'Structure using the STAR framework: Situation, Task, Action taken, and quantifiable Result.',
  },
  {
    id: 'Case-based',
    label: 'Case-Based',
    description: 'Problem diagnosis, bottleneck analysis, root cause & strategic decision-making',
    tip: 'Clarify assumptions out loud, define the core metrics, and state actionable recommendations.',
  },
];

const SPECIALIZATION_ALIASES: Partial<Record<SpecializationType, SpecializationType>> = {
  'Finance & FinTech': 'Finance',
  'Marketing & Growth': 'Marketing',
  'Human Resources & People Ops': 'Human Resources (HR)',
  'Healthcare & Life Sciences': 'Healthcare Management',
};

export const MockInterviewSection: React.FC<MockInterviewSectionProps> = ({
  profile,
  onUpdateProfile,
  onAskAIAssistant,
  onRecordAnalyticsSession,
  onInterviewFocusChange,
  initialRole,
}) => {
  const { navigateToAnalytics } = useSessionHistory();
  const promptStartedAtRef = React.useRef<number>(Date.now());
  const canonicalSpec = SPECIALIZATION_ALIASES[profile.specialization] || profile.specialization;
  const currentSpecMeta = SPECIALIZATIONS.find((s) => s.id === canonicalSpec) || SPECIALIZATIONS[0];
  const currentSpecRoles = currentSpecMeta?.roles || [];
  const [interviewMode, setInterviewMode] = useState<'virtual_video' | 'single_drill' | 'peer_scheduling'>('virtual_video');
  const [selectedType, setSelectedType] = useState<InterviewType>('Technical');
  const [companyType, setCompanyType] = useState<TargetCompanyType>('Corporate / MNC');
  const resolveScopedRole = (candidate?: string) =>
    candidate && currentSpecRoles.includes(candidate)
      ? candidate
      : currentSpecRoles[0] || '';
  const [targetRole, setTargetRole] = useState(() =>
    resolveScopedRole(initialRole || profile.targetRole)
  );
  const [customGeneratedQuestions, setCustomGeneratedQuestions] = useState<InterviewQuestionItem[]>([]);
  const [isGeneratingQuestion, setIsGeneratingQuestion] = useState(false);
  const [exhaustedFallback, setExhaustedFallback] = useState(false);
  const [seenCount, setSeenCount] = useState<number>(() =>
    getSeenCountForTrack(profile.specialization)
  );
  const freshQuestionAbortRef = React.useRef<AbortController | null>(null);
  const lastAutoGenKeyRef = React.useRef<string>('');

  const isFinanceSpec =
    profile.specialization === 'Finance' || profile.specialization === 'Finance & FinTech';

  const companyMeta = getCompanyTypeMeta(companyType);

  // Scoped questions pool strictly for the active specialization
  const specQuestions =
    sampleInterviewQuestionsBySpecialization[profile.specialization] ||
    sampleInterviewQuestionsBySpecialization[canonicalSpec] ||
    [];
  const customForSpec = customGeneratedQuestions.filter(
    (q) => q.specialization === profile.specialization || q.specialization === canonicalSpec
  );
  const rawPool = [
    ...customForSpec,
    ...specQuestions,
    ...(isFinanceSpec ? sampleInterviewQuestions : []),
  ];

  // Dynamically calibrate every prompt to active role, specialization & company type
  const allPool = rawPool.map((q) =>
    adaptQuestionItemForContext(q, targetRole, profile.specialization, companyType)
  );

  // Ensure every specialization & interview type always has calibrated non-repeating prompts
  const synthesizePromptForType = (
    typeToBuild: InterviewType,
    extraExclude: string[] = []
  ): { item: InterviewQuestionItem; exhausted: boolean } => {
    const exclude = Array.from(
      new Set([...getSeenQuestionTexts(profile.specialization, targetRole), ...extraExclude])
    );
    const picked = pickFreshLocalSingleQuestion({
      specialization: profile.specialization,
      role: targetRole,
      type: typeToBuild,
      companyType,
      excludeQuestions: exclude,
    });
    return { item: picked.questionItem, exhausted: picked.exhaustedFallback };
  };

  const matchingForType = allPool.filter((q) => q.type === selectedType);
  const seenRecords = loadSeenQuestions();
  const unseenMatching = matchingForType.filter(
    (q) => !isQuestionAlreadySeen(q.question, q.id, seenRecords)
  );
  const availableQuestions = React.useMemo(() => {
    if (unseenMatching.length > 0) {
      return unseenMatching;
    }
    const freshSynth = synthesizePromptForType(selectedType);
    if (!freshSynth.exhausted) {
      return [freshSynth.item];
    }
    if (matchingForType.length > 0) {
      return matchingForType;
    }
    return [freshSynth.item];
  }, [
    unseenMatching.map((q) => q.id).join('|'),
    matchingForType.map((q) => q.id).join('|'),
    selectedType,
    profile.specialization,
    targetRole,
    companyType,
  ]);

  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(
    availableQuestions[0]?.id || ''
  );
  const activeQuestion =
    allPool.find((q) => q.id === selectedQuestionId) ||
    availableQuestions.find((q) => q.id === selectedQuestionId) ||
    availableQuestions[0] ||
    synthesizePromptForType(selectedType).item;

  const [studentAnswer, setStudentAnswer] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [currentEvaluation, setCurrentEvaluation] = useState<InterviewEvaluationResult | null>(null);
  const [isRecruiterGuideOpen, setIsRecruiterGuideOpen] = useState(false);
  const [hasSyncedSkill, setHasSyncedSkill] = useState(false);
  const prefetchedQueueRef = React.useRef<Record<string, InterviewQuestionItem[]>>({});
  const prefetchInFlightRef = React.useRef<Record<string, boolean>>({});
  const [interviewHistory, setInterviewHistory] = useState<SavedInterviewRecord[]>(() => {
    try {
      const raw = localStorage.getItem('pathway_interview_history_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('pathway_interview_history_v1', JSON.stringify(interviewHistory));
    } catch {
      // ignore storage errors
    }
  }, [interviewHistory]);
  const [viewHistoryRecord, setViewHistoryRecord] = useState<SavedInterviewRecord | null>(null);

  // Sync when initialRole or specialization changes
  React.useEffect(() => {
    setTargetRole(resolveScopedRole(initialRole || profile.targetRole));
    setSelectedQuestionId('');
    setStudentAnswer('');
    setCurrentEvaluation(null);
    setIsRecruiterGuideOpen(false);
    setHasSyncedSkill(false);
    setExhaustedFallback(false);
    setSeenCount(getSeenCountForTrack(profile.specialization));
  }, [profile.specialization, initialRole, profile.targetRole]);

  // Record active question in pathway_seen_questions when viewed in Single Prompt Practice (and pin its ID so it stays stable while answering)
  React.useEffect(() => {
    if (interviewMode === 'single_drill' && activeQuestion?.question) {
      if (selectedQuestionId !== activeQuestion.id) {
        setSelectedQuestionId(activeQuestion.id);
      }
      recordSeenQuestions([activeQuestion], profile.specialization, targetRole);
      setSeenCount(getSeenCountForTrack(profile.specialization));
    }
  }, [interviewMode, activeQuestion?.id, activeQuestion?.question, selectedQuestionId, profile.specialization, targetRole]);

  const wordCount = studentAnswer.trim() ? studentAnswer.trim().split(/\s+/).length : 0;

  const handleChangeSpecialization = (newSpec: SpecializationType) => {
    const specMeta = SPECIALIZATIONS.find((s) => s.id === newSpec);
    const nextRole = specMeta?.roles[0] || profile.targetRole;
    const newSkills = getDefaultSkillsForSpecialization(newSpec);
    const skillVals = Object.values(newSkills);
    const avgSkill =
      skillVals.length > 0
        ? Math.round(skillVals.reduce((sum, s) => sum + s.score, 0) / skillVals.length)
        : profile.overallSkillScore;
    const placementReadinessScore = Math.round(
      avgSkill * 0.45 + (profile.academicScore || 82) * 0.25 + (profile.interviewReadinessScore || 78) * 0.3
    );

    setTargetRole(nextRole);
    setIsRecruiterGuideOpen(false);
    onUpdateProfile((prev) => ({
      ...prev,
      specialization: newSpec,
      targetRole: nextRole,
      skills: newSkills,
      overallSkillScore: avgSkill,
      placementReadinessScore,
    }));
  };

  const activeQuestionTextRef = React.useRef<string>('');
  React.useEffect(() => {
    activeQuestionTextRef.current = activeQuestion?.question || '';
  }, [activeQuestion?.question]);

  const prefetchInterviewBatchQuietly = React.useCallback(
    async (queueKey: string, count = 3) => {
      if (prefetchInFlightRef.current[queueKey]) return;
      const existingQueue = prefetchedQueueRef.current[queueKey] || [];
      if (existingQueue.length >= 3) return;

      prefetchInFlightRef.current[queueKey] = true;
      try {
        const queuedTexts = existingQueue.map((q) => stripCategoryPrefix(q.question));
        const refs = getCompactSeenRefs(profile.specialization, targetRole, 8);
        const excludeSummaries = Array.from(
          new Set([
            ...refs.excludeSummaries,
            ...queuedTexts.slice(0, 2).map((q) => q.slice(0, 55)),
          ])
        ).slice(0, 8);

        const res = await fetch('/api/interview/generate-question', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            specialization: profile.specialization,
            role: targetRole,
            type: selectedType,
            companyType,
            excludeIds: refs.excludeIds,
            excludeSummaries,
            count,
            sessionNonce: Date.now() ^ Math.floor(Math.random() * 1000000),
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const rawBatch: InterviewQuestionItem[] = Array.isArray(data.questions)
          ? data.questions
          : data.questionItem
          ? [data.questionItem]
          : [];
        if (rawBatch.length === 0) return;

        const seenNow = loadSeenQuestions();
        const existingNorms = new Set([
          ...existingQueue.map((q) => normalizeQuestionText(q.question)),
          normalizeQuestionText(activeQuestionTextRef.current),
        ]);
        const cleanedBatch = rawBatch
          .map((item) => ({
            ...item,
            title: stripCategoryPrefix(item.title || ''),
            question: stripCategoryPrefix(item.question || ''),
            specialization: profile.specialization,
            type: selectedType,
            role: targetRole,
          }))
          .filter((item) => {
            const norm = normalizeQuestionText(item.question);
            if (!norm || existingNorms.has(norm)) return false;
            if (isQuestionAlreadySeen(item.question, item.id, seenNow)) return false;
            existingNorms.add(norm);
            return true;
          });

        if (cleanedBatch.length > 0) {
          prefetchedQueueRef.current[queueKey] = [...existingQueue, ...cleanedBatch];
        }
      } catch {
        // Silent background prefetch failure is safe; local fallback handles demand
      } finally {
        prefetchInFlightRef.current[queueKey] = false;
      }
    },
    [profile.specialization, targetRole, selectedType, companyType]
  );

  const handleGenerateFreshQuestion = React.useCallback(
    async (options?: { ignoreExistingSeen?: boolean }) => {
      const queueKey = `${profile.specialization}|${targetRole}|${selectedType}|${companyType}`;
      const currentNorm = normalizeQuestionText(activeQuestionTextRef.current);

      // 1. Instant serve from ready prefetched queue if available
      if (!options?.ignoreExistingSeen && prefetchedQueueRef.current[queueKey]?.length) {
        const remaining = [...prefetchedQueueRef.current[queueKey]];
        const nextIdx = remaining.findIndex(
          (item) => normalizeQuestionText(item.question) !== currentNorm
        );
        if (nextIdx !== -1) {
          const [picked] = remaining.splice(nextIdx, 1);
          prefetchedQueueRef.current[queueKey] = remaining;
          const pickedNorm = normalizeQuestionText(picked.question);
          setCustomGeneratedQuestions((prev) => [
            picked,
            ...prev.filter((item) => normalizeQuestionText(item.question) !== pickedNorm),
          ]);
          setSelectedQuestionId(picked.id);
          setExhaustedFallback(false);
          recordSeenQuestions([picked], profile.specialization, targetRole);
          setSeenCount(getSeenCountForTrack(profile.specialization));
          setStudentAnswer('');
          setCurrentEvaluation(null);
          setIsRecruiterGuideOpen(false);
          setHasSyncedSkill(false);
          promptStartedAtRef.current = Date.now();

          if (remaining.length <= 1) {
            void prefetchInterviewBatchQuietly(queueKey, 3);
          }
          return;
        }
      }

      if (freshQuestionAbortRef.current) {
        freshQuestionAbortRef.current.abort();
      }
      const controller = new AbortController();
      freshQuestionAbortRef.current = controller;
      setIsGeneratingQuestion(true);
      const timeoutId = window.setTimeout(() => controller.abort(), 9500);

      const currentRaw = stripCategoryPrefix(activeQuestionTextRef.current);
      const excludeList = options?.ignoreExistingSeen
        ? currentRaw
          ? [currentRaw]
          : []
        : Array.from(
            new Set([
              ...(currentRaw ? [currentRaw] : []),
              ...getSeenQuestionTexts(profile.specialization, targetRole),
              ...allPool.map((q) => stripCategoryPrefix(q.question)),
            ])
          ).slice(0, 40);
      const refs = getCompactSeenRefs(profile.specialization, targetRole, 8);
      const excludeSummaries = options?.ignoreExistingSeen
        ? currentRaw
          ? [currentRaw.slice(0, 55)]
          : []
        : refs.excludeSummaries;
      const excludeIds = options?.ignoreExistingSeen ? [] : refs.excludeIds;
      const sessionNonce = Date.now() ^ Math.floor(Math.random() * 1000000);

      try {
        // Fetch a lean 4-question batch upfront so subsequent clicks are instant
        const res = await fetch('/api/interview/generate-question', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            specialization: profile.specialization,
            role: targetRole,
            type: selectedType,
            companyType,
            excludeIds,
            excludeSummaries,
            count: 4,
            sessionNonce,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (freshQuestionAbortRef.current !== controller) return;

        const batchRaw: InterviewQuestionItem[] = Array.isArray(data.questions)
          ? data.questions
          : data.questionItem
          ? [data.questionItem]
          : [];

        if (batchRaw.length > 0) {
          const cleanedBatch = batchRaw.map((item) => ({
            ...item,
            title: stripCategoryPrefix(item.title || ''),
            question: stripCategoryPrefix(item.question || ''),
            specialization: profile.specialization,
            type: selectedType,
            role: targetRole,
          }));
          const newQ = cleanedBatch[0];
          const newNorm = normalizeQuestionText(newQ.question);

          // Queue extra questions cleanly for instant follow-up prompts
          prefetchedQueueRef.current[queueKey] = cleanedBatch.slice(1);

          setCustomGeneratedQuestions((prev) => [
            newQ,
            ...prev.filter((item) => normalizeQuestionText(item.question) !== newNorm),
          ]);
          setSelectedQuestionId(newQ.id);
          setExhaustedFallback(Boolean(data.exhaustedFallback));
          recordSeenQuestions([newQ], profile.specialization, targetRole);
          setSeenCount(getSeenCountForTrack(profile.specialization));
          setStudentAnswer('');
          setCurrentEvaluation(null);
          setIsRecruiterGuideOpen(false);
          setHasSyncedSkill(false);
          promptStartedAtRef.current = Date.now();
        }
      } catch (err: any) {
        if (
          freshQuestionAbortRef.current !== controller ||
          (err?.name === 'AbortError' && freshQuestionAbortRef.current !== controller)
        ) {
          return;
        }
        const localFresh = pickFreshLocalSingleQuestion({
          specialization: profile.specialization,
          role: targetRole,
          type: selectedType,
          companyType,
          excludeQuestions: excludeList,
          sessionSeed: sessionNonce,
        });
        let fallbackQ = localFresh.questionItem;
        if (currentNorm && normalizeQuestionText(fallbackQ.question) === currentNorm) {
          const secondTry = pickFreshLocalSingleQuestion({
            specialization: profile.specialization,
            role: targetRole,
            type: selectedType,
            companyType,
            excludeQuestions: [...excludeList, currentRaw],
            sessionSeed: sessionNonce + 97,
          });
          fallbackQ = secondTry.questionItem;
        }
        const fbNorm = normalizeQuestionText(fallbackQ.question);
        setCustomGeneratedQuestions((prev) => [
          fallbackQ,
          ...prev.filter((item) => normalizeQuestionText(item.question) !== fbNorm),
        ]);
        setSelectedQuestionId(fallbackQ.id);
        setExhaustedFallback(localFresh.exhaustedFallback);
        recordSeenQuestions([fallbackQ], profile.specialization, targetRole);
        setSeenCount(getSeenCountForTrack(profile.specialization));
        setStudentAnswer('');
        setCurrentEvaluation(null);
        setIsRecruiterGuideOpen(false);
        setHasSyncedSkill(false);
        promptStartedAtRef.current = Date.now();
      } finally {
        window.clearTimeout(timeoutId);
        if (freshQuestionAbortRef.current === controller) {
          setIsGeneratingQuestion(false);
        }
      }
    },
    [profile.specialization, targetRole, selectedType, companyType, prefetchInterviewBatchQuietly]
  );

  // Automatically serve a fresh, role-specific question whenever entering single_drill or changing role/type/company/track
  React.useEffect(() => {
    if (interviewMode !== 'single_drill') {
      if (freshQuestionAbortRef.current) {
        freshQuestionAbortRef.current.abort();
      }
      return;
    }
    const autoKey = `${profile.specialization}|${targetRole}|${selectedType}|${companyType}`;
    if (lastAutoGenKeyRef.current === autoKey) return;
    lastAutoGenKeyRef.current = autoKey;
    void handleGenerateFreshQuestion();
  }, [interviewMode, profile.specialization, targetRole, selectedType, companyType, handleGenerateFreshQuestion]);

  const handleResetQuestionHistory = () => {
    const queueKey = `${profile.specialization}|${targetRole}|${selectedType}|${companyType}`;
    delete prefetchedQueueRef.current[queueKey];
    resetSeenQuestions(profile.specialization);
    setSeenCount(0);
    setExhaustedFallback(false);
    setSelectedQuestionId('');
    setStudentAnswer('');
    setCurrentEvaluation(null);
    setIsRecruiterGuideOpen(false);
    void handleGenerateFreshQuestion({ ignoreExistingSeen: true });
  };

  const handleSelectType = (type: InterviewType) => {
    setSelectedType(type);
    setSelectedQuestionId('');
    setStudentAnswer('');
    setCurrentEvaluation(null);
    setIsRecruiterGuideOpen(false);
    setHasSyncedSkill(false);
    promptStartedAtRef.current = Date.now();
  };

  const handleSelectQuestion = (q: InterviewQuestionItem) => {
    setSelectedQuestionId(q.id);
    setStudentAnswer('');
    setCurrentEvaluation(null);
    setIsRecruiterGuideOpen(false);
    setHasSyncedSkill(false);
    promptStartedAtRef.current = Date.now();
  };

  const handleSubmitAnswer = async () => {
    if (!studentAnswer.trim() || wordCount < 5 || isEvaluating) return;
    setIsEvaluating(true);
    setCurrentEvaluation(null);
    setIsRecruiterGuideOpen(false);

    // Quietly replenish next question batch while candidate awaits feedback
    const queueKey = `${profile.specialization}|${targetRole}|${selectedType}|${companyType}`;
    if ((prefetchedQueueRef.current[queueKey]?.length || 0) <= 1) {
      void prefetchInterviewBatchQuietly(queueKey, 3);
    }

    try {
      const res = await fetch('/api/interview/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: selectedType,
          role: targetRole,
          specialization: profile.specialization,
          companyType,
          question: activeQuestion.question,
          answer: studentAnswer,
          expectedKeyPoints: activeQuestion.expectedKeyPoints,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rawEval = data.evaluation as InterviewEvaluationResult;
      const fallbackGuide = buildTailoredRecruiterGuide({
        specialization: profile.specialization,
        role: targetRole,
        companyType,
        baseKeyPoints: activeQuestion.expectedKeyPoints,
        baseAnswer: rawEval.benchmarkModelResponse || activeQuestion.modelAnswer,
        questionCategory: selectedType,
        questionText: activeQuestion.question,
      });
      const evalResult: InterviewEvaluationResult = {
        ...rawEval,
        recruiterKeyPoints:
          Array.isArray(rawEval.recruiterKeyPoints) && rawEval.recruiterKeyPoints.length >= 3
            ? rawEval.recruiterKeyPoints.slice(0, 3)
            : fallbackGuide.keyPointsExpected,
        benchmarkModelResponse:
          rawEval.benchmarkModelResponse && rawEval.benchmarkModelResponse.trim().length > 40
            ? rawEval.benchmarkModelResponse
            : fallbackGuide.sampleStrongAnswer,
      };
      setCurrentEvaluation(evalResult);

      if (evalResult.score >= 80) {
        confetti({
          particleCount: 70,
          spread: 60,
          origin: { y: 0.6 },
        });
      }

      // Save to interview history
      const newRecord: SavedInterviewRecord = {
        id: `int_rec_${Date.now()}`,
        date: 'Just now',
        specialization: profile.specialization,
        type: selectedType,
        role: targetRole,
        question: activeQuestion.question,
        studentAnswer,
        evaluation: evalResult,
      };

      setInterviewHistory((prev) => [newRecord, ...prev]);

      // Increment profile interview count
      onUpdateProfile((prev) => ({
        ...prev,
        completedInterviewsCount: prev.completedInterviewsCount + 1,
      }));

      // Record evaluated interview round in unified sessionHistory
      if (onRecordAnalyticsSession) {
        const technical = Math.round(evalResult.rubricScores.technicalAccuracy * 10);
        const problemSolvingScore = Math.round(
          ((evalResult.rubricScores.commercialAwareness +
            evalResult.rubricScores.depthOfExamples) /
            2) *
            10
        );
        const clarity = Math.round(evalResult.rubricScores.structureAndClarity * 10);
        const fluencyBonus = wordCount >= 45 && wordCount <= 220 ? 4 : -4;
        const fluency = Math.min(100, Math.max(40, clarity + fluencyBonus));
        const elapsedSec = Math.max(
          15,
          Math.round((Date.now() - promptStartedAtRef.current) / 1000)
        );
        const pillarScores: InterviewPillarScores = {
          Technical: selectedType === 'Technical' ? evalResult.score : technical,
          'Problem Solving':
            selectedType === 'Case-based' || selectedType === 'Situational'
              ? evalResult.score
              : problemSolvingScore,
          Behavioral: selectedType === 'HR' ? evalResult.score : clarity,
          'Attitude-based': fluency,
        };

        onRecordAnalyticsSession({
          type: 'interview',
          moduleType: 'Mock Interview',
          specialization: profile.specialization,
          topicOrRole: `${targetRole} · ${selectedType} Round`,
          topicPillar: selectedType,
          score: evalResult.score,
          scorePercent: evalResult.score,
          durationSec: elapsedSec,
          technicalKnowledge: technical,
          problemSolving: problemSolvingScore,
          communicationClarity: clarity,
          communicationFluency: fluency,
          pillarScores,
          strongAreas:
            evalResult.score >= 78
              ? [`${selectedType} Interviews`, ...(evalResult.strengths.slice(0, 1))]
              : undefined,
          weakAreas:
            evalResult.score < 78
              ? [`${selectedType} Interviews`, ...(evalResult.areasForImprovement.slice(0, 1))]
              : undefined,
        });
      }
    } catch (err) {
      console.warn('Interview evaluation fell back to local rubric:', err);
      const fallbackGuide = buildTailoredRecruiterGuide({
        specialization: profile.specialization,
        role: targetRole,
        companyType,
        baseKeyPoints: activeQuestion.expectedKeyPoints,
        baseAnswer: activeQuestion.modelAnswer,
        questionCategory: selectedType,
        questionText: activeQuestion.question,
      });
      // Fallback local evaluation
      const fallbackResult: InterviewEvaluationResult = {
        score: wordCount > 60 ? 82 : 73,
        grade: wordCount > 60 ? 'A' : 'B',
        summary: `Solid Campus Placement / Entry-Level ${selectedType} response calibrated for ${targetRole} at ${companyType}. Adding structured steps and one concrete outcome metric will further boost recruiter confidence.`,
        strengths: [
          `Direct response addressing the ${selectedType} prompt`,
          `Relevant terminology aligned with ${profile.specialization} (${companyType} standard)`,
        ],
        areasForImprovement: [
          `Explicitly cover: ${fallbackGuide.keyPointsExpected[0]}`,
          'Include a concrete measurable metric or real project outcome',
        ],
        recruiterKeyPoints: fallbackGuide.keyPointsExpected,
        benchmarkModelResponse: fallbackGuide.sampleStrongAnswer,
        rubricScores: {
          technicalAccuracy: 8,
          structureAndClarity: 8,
          commercialAwareness: 8,
          depthOfExamples: 7,
        },
      };
      setCurrentEvaluation(fallbackResult);

      if (onRecordAnalyticsSession) {
        const technical = Math.round(fallbackResult.rubricScores.technicalAccuracy * 10);
        const clarity = Math.round(fallbackResult.rubricScores.structureAndClarity * 10);
        const fluency = Math.min(100, Math.max(45, wordCount > 55 ? 81 : 72));
        const elapsedSec = Math.max(
          15,
          Math.round((Date.now() - promptStartedAtRef.current) / 1000)
        );
        const pillarScores: InterviewPillarScores = {
          Technical: selectedType === 'Technical' ? fallbackResult.score : technical,
          'Problem Solving':
            selectedType === 'Case-based' || selectedType === 'Situational'
              ? fallbackResult.score
              : 75,
          Behavioral: selectedType === 'HR' ? fallbackResult.score : clarity,
          'Attitude-based': fluency,
        };
        onRecordAnalyticsSession({
          type: 'interview',
          moduleType: 'Mock Interview',
          specialization: profile.specialization,
          topicOrRole: `${targetRole} · ${selectedType} Round`,
          topicPillar: selectedType,
          score: fallbackResult.score,
          scorePercent: fallbackResult.score,
          durationSec: elapsedSec,
          technicalKnowledge: technical,
          problemSolving: 75,
          communicationClarity: clarity,
          communicationFluency: fluency,
          pillarScores,
          weakAreas: fallbackResult.score < 78 ? [`${selectedType} Interviews`] : undefined,
        });
      }
    } finally {
      setIsEvaluating(false);
    }
  };

  // Sync evaluation score to student's Interview Skills rating
  const handleSyncToSkillScore = () => {
    if (!currentEvaluation || hasSyncedSkill) return;

    onUpdateProfile((prev) => {
      const currentSkill = prev.skills['Interview Skills'] || Object.values(prev.skills)[0];
      const baseScore = currentSkill ? currentSkill.score : 75;
      const newScore = Math.min(
        100,
        Math.max(0, Math.round((baseScore * 3 + currentEvaluation.score) / 4))
      );

      const allSkills = {
        ...prev.skills,
        ...(currentSkill
          ? {
              'Interview Skills': {
                ...currentSkill,
                name: 'Interview Skills',
                score: newScore,
                lastAssessedDate: 'Today',
              },
            }
          : {}),
      };

      const skillValues = Object.values(allSkills) as Array<{ score: number }>;
      const avgSkill =
        skillValues.length > 0
          ? Math.round(skillValues.reduce((sum, s) => sum + s.score, 0) / skillValues.length)
          : prev.overallSkillScore;
      const nextInterviewReadiness = Math.round((prev.interviewReadinessScore * 2 + newScore) / 3);
      const placementReadinessScore = Math.round(
        avgSkill * 0.45 + (prev.academicScore || 82) * 0.25 + nextInterviewReadiness * 0.3
      );

      return {
        ...prev,
        overallSkillScore: avgSkill,
        interviewReadinessScore: nextInterviewReadiness,
        placementReadinessScore,
        skills: allSkills,
      };
    });

    setHasSyncedSkill(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-28 md:pb-10 space-y-5">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Mock Interview Simulator
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Start a live virtual interview, drill individual prompts, or schedule peer & mentor mock rounds tailored to {targetRole}.
          </p>
        </div>

        {/* Specialization, Target Role & Target Company Type Selectors */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs w-full sm:w-auto min-w-0">
            <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Track:</span>
            <select
              id="mock-interview-spec-select"
              value={currentSpecMeta.id}
              onChange={(e) => handleChangeSpecialization(e.target.value as SpecializationType)}
              className="text-xs font-semibold text-slate-900 bg-transparent focus:outline-hidden cursor-pointer flex-1 min-w-0 max-w-full sm:max-w-[190px] py-0.5 leading-normal"
            >
              {SPECIALIZATIONS.map((spec) => (
                <option key={spec.id} value={spec.id}>
                  {spec.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs w-full sm:w-auto min-w-0">
            <Briefcase className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Role:</span>
            <select
              id="mock-interview-role-select"
              value={targetRole}
              onChange={(e) => {
                const newRole = e.target.value;
                setTargetRole(newRole);
                setIsRecruiterGuideOpen(false);
                onUpdateProfile((prev) => ({
                  ...prev,
                  targetRole: newRole,
                }));
              }}
              className="text-xs font-semibold text-slate-900 bg-transparent focus:outline-hidden cursor-pointer flex-1 min-w-0 max-w-full sm:max-w-[200px] py-0.5 leading-normal"
            >
              {currentSpecRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs w-full sm:w-auto min-w-0">
            <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Company Type:</span>
            <select
              id="mock-interview-company-type-select"
              value={companyType}
              onChange={(e) => {
                setCompanyType(e.target.value as TargetCompanyType);
                setIsRecruiterGuideOpen(false);
                setCurrentEvaluation(null);
              }}
              className="text-xs font-semibold text-slate-900 bg-transparent focus:outline-hidden cursor-pointer flex-1 min-w-0 max-w-full sm:max-w-[220px] py-0.5 leading-normal"
            >
              {TARGET_COMPANY_TYPES.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Quick Role Switcher + Calibration Indicator */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mr-1 whitespace-nowrap shrink-0">
            <Target className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>{currentSpecMeta.title} Roles:</span>
          </span>
          {currentSpecRoles.map((role) => (
            <button
              key={role}
              onClick={() => {
                setTargetRole(role);
                setIsRecruiterGuideOpen(false);
                onUpdateProfile((prev) => ({ ...prev, targetRole: role }));
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                targetRole === role
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
          <span>
            Calibrated for <strong className="text-slate-900">Campus Placement / Entry-Level</strong> ·{' '}
            <strong className="text-slate-900">{targetRole}</strong> ·{' '}
            <strong className="text-indigo-700">{companyMeta.label}</strong>
          </span>
          <span className="text-slate-500">{companyMeta.focusSummary}</span>
        </div>
      </div>

      {/* Interview Mode Switcher */}
      <div className="flex items-center">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar max-w-full">
          <button
            onClick={() => setInterviewMode('virtual_video')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              interviewMode === 'virtual_video'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Video className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Virtual Video Interview</span>
          </button>
          <button
            onClick={() => setInterviewMode('single_drill')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              interviewMode === 'single_drill'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4 text-slate-600 shrink-0" />
            <span>Single Prompt Practice</span>
          </button>
          <button
            onClick={() => setInterviewMode('peer_scheduling')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              interviewMode === 'peer_scheduling'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Peer &amp; Mentor Match</span>
          </button>
        </div>
      </div>

      {interviewMode === 'virtual_video' ? (
        <VirtualVideoInterview
          profile={profile}
          targetRole={targetRole}
          companyType={companyType}
          onChangeCompanyType={setCompanyType}
          onUpdateProfile={onUpdateProfile}
          onAskAIAssistant={onAskAIAssistant}
          onRecordAnalyticsSession={onRecordAnalyticsSession}
          onInterviewFocusChange={onInterviewFocusChange}
        />
      ) : interviewMode === 'peer_scheduling' ? (
        <PeerMockScheduler
          profile={profile}
          targetRole={targetRole}
          companyType={companyType}
          onAskAIAssistant={onAskAIAssistant}
          onRecordAnalyticsSession={onRecordAnalyticsSession}
          onInterviewFocusChange={onInterviewFocusChange}
        />
      ) : (
        <>
      {/* 4 Interview Type Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {INTERVIEW_TYPES.map((typeObj) => {
          const isSelected = selectedType === typeObj.id;
          return (
            <button
              key={typeObj.id}
              onClick={() => handleSelectType(typeObj.id)}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer shadow-2xs ${
                isSelected
                  ? 'bg-indigo-50/80 border-indigo-600 ring-1 ring-indigo-600/20'
                  : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-bold mb-1 text-slate-900">
                {typeObj.label}
              </div>
              <p className="text-xs text-slate-500 leading-snug line-clamp-2">
                {typeObj.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Practice Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Question Picker & Past Attempts (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          
          {/* Question Selector List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Practice Prompts
              </h3>
              <div className="flex items-center gap-2.5">
                {seenCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetQuestionHistory}
                    disabled={isGeneratingQuestion}
                    title="Reset seen question history for this track"
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset History</span>
                  </button>
                )}
                <button
                  onClick={() => handleGenerateFreshQuestion()}
                  disabled={isGeneratingQuestion}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isGeneratingQuestion ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3 h-3" />
                  )}
                  <span>{isGeneratingQuestion ? 'Preparing next question...' : 'New Fresh Prompt'}</span>
                </button>
              </div>
            </div>

            {exhaustedFallback && (
              <div className="mb-3 p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 flex items-center justify-between gap-2">
                <span>All offline variations practiced.</span>
                <button
                  type="button"
                  onClick={handleResetQuestionHistory}
                  className="font-semibold text-indigo-700 underline cursor-pointer shrink-0"
                >
                  Reset Question History
                </button>
              </div>
            )}

            <div className="space-y-2">
              {availableQuestions.map((q) => {
                const isActive = activeQuestion.id === q.id;
                const cleanQ = stripCategoryPrefix(q.question);
                return (
                  <button
                    key={q.id}
                    onClick={() => handleSelectQuestion(q)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50/70 border-indigo-500 font-medium text-slate-900'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-snug line-clamp-2 text-slate-900">
                      {cleanQ}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interview Strategy Tip Box */}
          <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 sm:p-5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-900 mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Interviewer Strategy Tip</span>
            </div>
            <p className="text-amber-800 leading-relaxed">
              {INTERVIEW_TYPES.find((t) => t.id === selectedType)?.tip}
            </p>
          </div>

          {/* Past Attempts History Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <History className="w-3.5 h-3.5 text-indigo-600" />
                <span>Recent Mock Rounds</span>
              </div>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">{interviewHistory.length} attempts</span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {interviewHistory.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => setViewHistoryRecord(rec)}
                  className="p-2.5 rounded-xl border border-slate-100 hover:border-indigo-200 hover:bg-slate-50 transition-colors cursor-pointer text-xs"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-900 line-clamp-1">{rec.type} Round</span>
                    <span className="font-semibold text-indigo-700 font-mono tabular-nums text-[11px]">
                      {rec.evaluation.score}/100 ({rec.evaluation.grade})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1">{rec.question}</div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Active Question, Answer Box & AI Evaluation (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          
          {/* Active Question Box */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
            
            <div className="flex items-center justify-between gap-3 mb-2.5 text-xs">
              <span className="text-slate-500">
                Role: <strong className="text-slate-800">{targetRole}</strong>
              </span>
              <button
                type="button"
                onClick={() => handleGenerateFreshQuestion()}
                disabled={isGeneratingQuestion}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isGeneratingQuestion ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>{isGeneratingQuestion ? 'Preparing next question...' : 'Next Unseen Question'}</span>
              </button>
            </div>

            {isGeneratingQuestion ? (
              <div className="space-y-2.5 py-2 mb-3 animate-pulse" aria-live="polite">
                <div className="text-xs font-medium text-slate-500">Preparing next question...</div>
                <div className="h-4 w-11/12 bg-slate-200 rounded-md" />
                <div className="h-4 w-3/4 bg-slate-100 rounded-md" />
              </div>
            ) : (
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug mb-3">
                "{stripCategoryPrefix(activeQuestion.question)}"
              </h2>
            )}

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              <strong>Context & Expectations:</strong> {activeQuestion.promptContext}
            </p>

            {/* Answer Input Area */}
            <div className="mt-6">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Your Spoken / Typed Response
                </label>
                <div className="text-xs text-slate-500">
                  Words: <strong className={wordCount < 20 ? 'text-amber-600' : 'text-slate-900'}>{wordCount}</strong> (target: 60 - 200 words)
                </div>
              </div>

              <textarea
                id="interview-answer-input"
                rows={6}
                value={studentAnswer}
                onChange={(e) => {
                  const val = e.target.value;
                  setStudentAnswer(val);
                  if (val.length > 25) {
                    const queueKey = `${profile.specialization}|${targetRole}|${selectedType}|${companyType}`;
                    if ((prefetchedQueueRef.current[queueKey]?.length || 0) <= 1) {
                      void prefetchInterviewBatchQuietly(queueKey, 3);
                    }
                  }
                }}
                placeholder={`Type your structured response for ${targetRole} (${currentSpecMeta.title}). Lead with your core conclusion, explain your step-by-step reasoning, and cite concrete metrics or outcomes.`}
                className="w-full bg-slate-50/50 border border-slate-300 rounded-xl p-4 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 leading-relaxed"
                disabled={isEvaluating}
              />

              {/* Action Buttons */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => setStudentAnswer(activeQuestion.modelAnswer)}
                  className="text-xs text-slate-500 hover:text-indigo-600 underline cursor-pointer"
                >
                  Load sample answer to test evaluation
                </button>

                <button
                  id="submit-interview-btn"
                  onClick={handleSubmitAnswer}
                  disabled={wordCount < 5 || isEvaluating}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-semibold text-sm transition-all shadow-xs flex items-center gap-2 cursor-pointer"
                >
                  {isEvaluating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Evaluating response...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit for AI Evaluation</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>

          {/* Instant Evaluating Status Card */}
          {!currentEvaluation && isEvaluating && (
            <div className="bg-white rounded-2xl border border-indigo-200 shadow-2xs p-4 sm:p-6 space-y-3 animate-fadeIn" aria-live="polite">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">Scoring response...</div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Checking core answer accuracy, strength, and actionable tips.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
                <div className="h-14 rounded-xl bg-slate-100" />
                <div className="h-14 rounded-xl bg-slate-100" />
              </div>
            </div>
          )}

          {/* AI Evaluation Results Card */}
          {currentEvaluation && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-5 animate-fadeIn">
              
              {/* Score Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex flex-col items-center justify-center text-indigo-700 font-extrabold text-2xl shadow-xs">
                    {currentEvaluation.score}
                    <span className="text-[10px] font-semibold text-slate-500">/100</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-slate-900">
                        Performance Grade: {currentEvaluation.grade}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 max-w-md mt-1 leading-relaxed">
                      {currentEvaluation.summary}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                  {/* Sync to Skills Button */}
                  <button
                    onClick={handleSyncToSkillScore}
                    disabled={hasSyncedSkill}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                      hasSyncedSkill
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-default'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs'
                    }`}
                  >
                    {hasSyncedSkill ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Updated Interview Score ({profile.skills['Interview Skills']?.score ?? profile.interviewReadinessScore}%)</span>
                      </>
                    ) : (
                      <>
                        <TrendingUp className="w-4 h-4" />
                        <span>Update Interview Skills Score</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleGenerateFreshQuestion()}
                    disabled={isGeneratingQuestion}
                    className="px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingQuestion ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>{isGeneratingQuestion ? 'Preparing next question...' : 'Next Fresh Question'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={navigateToAnalytics}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <BarChart3 className="w-4 h-4" />
                    <span>View Updated Analytics</span>
                  </button>
                </div>
              </div>

              {/* Rubric Breakdown Grid */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Interviewer Rubric Breakdown
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <div className="text-xs text-slate-500 mb-1">Technical Accuracy</div>
                    <div className="text-lg font-bold text-slate-900">
                      {currentEvaluation.rubricScores.technicalAccuracy}/10
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <div className="text-xs text-slate-500 mb-1">Structure & Clarity</div>
                    <div className="text-lg font-bold text-slate-900">
                      {currentEvaluation.rubricScores.structureAndClarity}/10
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <div className="text-xs text-slate-500 mb-1">Commercial Awareness</div>
                    <div className="text-lg font-bold text-slate-900">
                      {currentEvaluation.rubricScores.commercialAwareness}/10
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <div className="text-xs text-slate-500 mb-1">Depth of Examples</div>
                    <div className="text-lg font-bold text-slate-900">
                      {currentEvaluation.rubricScores.depthOfExamples}/10
                    </div>
                  </div>
                </div>
              </div>

              {/* Strengths & Improvements Side-by-Side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Strengths */}
                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Key Strengths Observed</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-emerald-950">
                    {currentEvaluation.strengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Areas for Improvement */}
                <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span>Areas for Constructive Improvement</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-amber-950">
                    {currentEvaluation.areasForImprovement.map((imp, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-amber-600 font-bold">•</span>
                        <span>{imp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

              </div>

              {/* Collapsible Recruiter Guide & Sample Answer */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setIsRecruiterGuideOpen((prev) => !prev)}
                  aria-expanded={isRecruiterGuideOpen}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-900 text-amber-300 flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">
                        Recruiter Guide & Sample Answer
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        3 key points expected · 60-second spoken answer for {targetRole} ({companyMeta.label})
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 shrink-0">
                    <span className="hidden sm:inline">
                      {isRecruiterGuideOpen ? 'Hide Guide' : 'Show Guide'}
                    </span>
                    {isRecruiterGuideOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {isRecruiterGuideOpen && (() => {
                  const fallbackGuide = buildTailoredRecruiterGuide({
                    specialization: profile.specialization,
                    role: targetRole,
                    companyType,
                    baseKeyPoints: activeQuestion.expectedKeyPoints,
                    baseAnswer: currentEvaluation.benchmarkModelResponse || activeQuestion.modelAnswer,
                    questionCategory: selectedType,
                    questionText: activeQuestion.question,
                  });
                  const keyPoints =
                    currentEvaluation.recruiterKeyPoints &&
                    currentEvaluation.recruiterKeyPoints.length >= 3
                      ? currentEvaluation.recruiterKeyPoints.slice(0, 3)
                      : fallbackGuide.keyPointsExpected;
                  const sampleAnswer =
                    currentEvaluation.benchmarkModelResponse || fallbackGuide.sampleStrongAnswer;

                  return (
                    <div className="border-t border-slate-200 bg-slate-900 text-white p-5 space-y-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                            Key Points Expected
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {currentSpecMeta.title} · {companyMeta.label}
                          </span>
                        </div>
                        <ul className="space-y-1.5 text-xs text-slate-200">
                          {keyPoints.map((kp, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-emerald-400 font-bold mt-0.5">•</span>
                              <span className="leading-relaxed">{kp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-3 border-t border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Award className="w-4 h-4 text-amber-400 shrink-0" />
                            <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                              Sample Strong Answer
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">~60-sec spoken delivery</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                          {sampleAnswer}
                        </p>
                        <div className="pt-1 flex justify-end">
                          <button
                            onClick={() =>
                              onAskAIAssistant(
                                `How can I practice and deliver this 60-second ${targetRole} answer smoothly for ${companyMeta.label}: "${sampleAnswer.slice(0, 150)}..."`
                              )
                            }
                            className="text-xs text-indigo-300 hover:text-white underline cursor-pointer"
                          >
                            Practice delivery techniques with AI Assistant →
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

            </div>
          )}

        </div>

      </div>

      {/* Modal for viewing past record details */}
      {viewHistoryRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="text-xs font-bold text-indigo-600 uppercase">Interview Record</span>
                <h3 className="text-base font-bold text-slate-900">{stripCategoryPrefix(viewHistoryRecord.question)}</h3>
              </div>
              <button
                onClick={() => setViewHistoryRecord(null)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-500 uppercase mb-1">Your Submitted Answer</div>
              <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed whitespace-pre-wrap">
                {viewHistoryRecord.studentAnswer}
              </p>
            </div>

            <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900">
                  Score: {viewHistoryRecord.evaluation.score}/100 ({viewHistoryRecord.evaluation.grade})
                </span>
              </div>
              <p className="text-xs text-slate-700">{viewHistoryRecord.evaluation.summary}</p>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setViewHistoryRecord(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}

    </div>
  );
};
