import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  PhoneOff,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Award,
  Clock,
  Send,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Building2,
  Briefcase,
  Sparkles,
  User,
  RotateCcw,
  MessageSquare,
  BookOpen,
  ExternalLink,
  Loader2,
  BarChart3,
} from 'lucide-react';
import {
  StudentProfile,
  VirtualInterviewQuestion,
  VirtualQuestionAttempt,
  VirtualQuestionCategory,
  InterviewEvaluationResult,
  TargetCompanyType,
  NewSessionHistoryInput,
  InterviewPillarScores,
} from '../types';
import {
  buildFreshLocalVirtualInterviewPlan,
  buildTailoredRecruiterGuide,
  getCompanyTypeMeta,
  stripCategoryPrefix,
} from '../data/virtualPlanBank';
import { useSessionHistory } from '../context/SessionHistoryContext';
import {
  getSeenCountForTrack,
  getSeenQuestionTexts,
  getCompactSeenRefs,
  recordSeenQuestions,
  resetSeenQuestions,
} from '../utils/seenQuestionsStorage';

interface VirtualVideoInterviewProps {
  profile: StudentProfile;
  targetRole: string;
  companyType?: TargetCompanyType;
  onChangeCompanyType?: (ct: TargetCompanyType) => void;
  onUpdateProfile: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onAskAIAssistant: (query: string) => void;
  onRecordAnalyticsSession?: (entry: NewSessionHistoryInput) => void;
  onInterviewFocusChange?: (isActive: boolean) => void;
}

type SessionPhase = 'lobby' | 'live' | 'summary';

const CATEGORY_ORDER: VirtualQuestionCategory[] = [
  'Technical',
  'Scenario-based',
  'Attitude-based',
  'Placement & Company',
  'Conceptual',
];

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function scoreToGrade(score: number): 'A+' | 'A' | 'B+' | 'B' | 'C' | 'Needs Work' {
  if (score >= 92) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 78) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'Needs Work';
}

export const VirtualVideoInterview: React.FC<VirtualVideoInterviewProps> = ({
  profile,
  targetRole,
  companyType = 'Corporate / MNC',
  onUpdateProfile,
  onAskAIAssistant,
  onRecordAnalyticsSession,
  onInterviewFocusChange,
}) => {
  const { navigateToAnalytics } = useSessionHistory();
  const companyMeta = getCompanyTypeMeta(companyType);
  const [phase, setPhase] = useState<SessionPhase>('lobby');
  const [targetCompany, setTargetCompany] = useState<string>('');
  const [plan, setPlan] = useState<VirtualInterviewQuestion[]>(() => {
    const initial = buildFreshLocalVirtualInterviewPlan({
      specialization: profile.specialization,
      targetRole,
      targetCompany: 'Leading Industry Employer',
      companyType,
      excludeQuestions: getSeenQuestionTexts(profile.specialization, targetRole),
    });
    return initial.plan;
  });
  const [isLoadingPlan, setIsLoadingPlan] = useState<boolean>(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [exhaustedFallback, setExhaustedFallback] = useState<boolean>(false);
  const [seenCount, setSeenCount] = useState<number>(() =>
    getSeenCountForTrack(profile.specialization)
  );

  // Live Call States
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answerText, setAnswerText] = useState<string>('');
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [currentEvaluation, setCurrentEvaluation] = useState<InterviewEvaluationResult | null>(null);
  const [isRecruiterGuideOpen, setIsRecruiterGuideOpen] = useState<boolean>(false);
  const [attempts, setAttempts] = useState<VirtualQuestionAttempt[]>([]);
  const [showHints, setShowHints] = useState<boolean>(false);
  const [expandedReviewIds, setExpandedReviewIds] = useState<Record<string, boolean>>({});
  const hasPrefetchedSecondHalfRef = useRef<boolean>(false);

  // Timers
  const [totalElapsedSec, setTotalElapsedSec] = useState<number>(0);
  const [questionElapsedSec, setQuestionElapsedSec] = useState<number>(0);

  // Video & Audio Hardware States
  const [cameraEnabled, setCameraEnabled] = useState<boolean>(false);
  const [micStreamActive, setMicStreamActive] = useState<boolean>(false);
  const [hardwareMessage, setHardwareMessage] = useState<string>(
    'Camera off — enable webcam for live self-view or proceed in virtual stage mode.'
  );
  const [aiVoiceEnabled, setAiVoiceEnabled] = useState<boolean>(true);
  const [isAiSpeaking, setIsAiSpeaking] = useState<boolean>(false);
  const [isDictating, setIsDictating] = useState<boolean>(false);
  const [voiceMode, setVoiceMode] = useState<'none' | 'speech' | 'recorder'>('none');
  const [isTranscribingAudio, setIsTranscribingAudio] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);
  const [mediaRecorderSupported, setMediaRecorderSupported] = useState<boolean>(false);
  const [micStatusMessage, setMicStatusMessage] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [voiceElapsedSec, setVoiceElapsedSec] = useState<number>(0);
  const [voiceAudioLevel, setVoiceAudioLevel] = useState<number>(0);
  const [audioLevel, setAudioLevel] = useState<number>(0);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const lobbyVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserIntervalRef = useRef<number | null>(null);

  // Synchronous answer & voice capture refs
  const answerTextRef = useRef<string>('');
  const shouldKeepListeningRef = useRef<boolean>(false);
  const speechBlockedRef = useRef<boolean>(false);
  const speechErrorHandledRef = useRef<boolean>(false);
  const speechRestartCountRef = useRef<number>(0);
  const answerBeforeDictationRef = useRef<string>('');
  const sessionFinalTranscriptRef = useRef<string>('');
  const sessionInterimTranscriptRef = useRef<string>('');
  const consumedResultCountRef = useRef<number>(0);
  const lastSeenResultCountRef = useRef<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceMimeTypeRef = useRef<string>('audio/webm');
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceAudioContextRef = useRef<AudioContext | null>(null);
  const voiceAnalyserIntervalRef = useRef<number | null>(null);
  const voiceTimerIntervalRef = useRef<number | null>(null);

  const updateAnswerText = useCallback((next: string) => {
    answerTextRef.current = next;
    setAnswerText(next);
  }, []);

  // Check Web Speech API & MediaRecorder audio fallback support
  useEffect(() => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRec));
    setMediaRecorderSupported(
      Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined')
    );
  }, []);

  useEffect(() => {
    const isFocusActive =
      phase === 'live' || cameraEnabled || isDictating || micStreamActive;
    onInterviewFocusChange?.(isFocusActive);
  }, [phase, cameraEnabled, isDictating, micStreamActive, onInterviewFocusChange]);

  useEffect(() => {
    return () => {
      onInterviewFocusChange?.(false);
    };
  }, [onInterviewFocusChange]);

  const planAbortRef = useRef<AbortController | null>(null);

  const planRef = useRef<VirtualInterviewQuestion[]>(plan);
  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  // Fetch 4-question lean batch upfront (merge with local Q5-Q10, then upgrade Q5-Q10 quietly while live)
  const fetchPlan = useCallback(
    async (options?: { ignoreCurrentPlan?: boolean }) => {
      if (planAbortRef.current) {
        planAbortRef.current.abort();
      }
      const controller = new AbortController();
      planAbortRef.current = controller;
      hasPrefetchedSecondHalfRef.current = false;

      const cleanCompany = targetCompany.trim() || 'Leading Industry Employer';
      const seenHistory = getSeenQuestionTexts(profile.specialization, targetRole);
      const excludeList = options?.ignoreCurrentPlan
        ? seenHistory
        : Array.from(
            new Set([
              ...seenHistory,
              ...planRef.current.map((q) => stripCategoryPrefix(q.question)),
            ])
          ).slice(0, 40);
      const refs = getCompactSeenRefs(profile.specialization, targetRole, 8);
      const excludeSummaries = options?.ignoreCurrentPlan
        ? refs.excludeSummaries
        : Array.from(
            new Set([
              ...refs.excludeSummaries,
              ...planRef.current.slice(0, 2).map((q) => stripCategoryPrefix(q.question).slice(0, 55)),
            ])
          ).slice(0, 8);
      const sessionNonce = Date.now() ^ Math.floor(Math.random() * 1000000);

      setIsLoadingPlan(true);
      setPlanError(null);

      const requestOnce = async () => {
        const timeoutId = window.setTimeout(() => controller.abort(), 8500);
        try {
          const res = await fetch('/api/interview/virtual-plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              specialization: profile.specialization,
              targetRole,
              targetCompany: cleanCompany,
              companyType,
              excludeIds: refs.excludeIds,
              excludeSummaries,
              count: 4,
              startIndex: 1,
              sessionNonce,
            }),
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = await res.json();
          if (Array.isArray(data.plan) && data.plan.length > 0) {
            const firstHalf = (data.plan as VirtualInterviewQuestion[]).map((q) => ({
              ...q,
              title: stripCategoryPrefix(q.title),
              question: stripCategoryPrefix(q.question),
            }));
            const localFull = buildFreshLocalVirtualInterviewPlan({
              specialization: profile.specialization,
              targetRole,
              targetCompany: cleanCompany,
              companyType,
              excludeQuestions: [
                ...excludeList,
                ...firstHalf.map((q) => stripCategoryPrefix(q.question)),
              ],
              sessionSeed: sessionNonce + 31,
            });
            const combined = [
              ...firstHalf,
              ...localFull.plan.slice(firstHalf.length, 10).map((q, idx) => ({
                ...q,
                questionNumber: firstHalf.length + idx + 1,
              })),
            ];
            return {
              plan: combined,
              exhaustedFallback: Boolean(data.exhaustedFallback),
            };
          }
          throw new Error('Empty interview plan returned');
        } finally {
          window.clearTimeout(timeoutId);
        }
      };

      try {
        let nextResult: {
          plan: VirtualInterviewQuestion[];
          exhaustedFallback: boolean;
        } | null = null;
        try {
          nextResult = await requestOnce();
        } catch (firstErr: any) {
          if (controller.signal.aborted && planAbortRef.current !== controller) {
            return;
          }
          if (firstErr?.name !== 'AbortError') {
            await new Promise((r) => window.setTimeout(r, 400));
            if (!controller.signal.aborted) {
              nextResult = await requestOnce();
            }
          } else {
            throw firstErr;
          }
        }

        if (nextResult && planAbortRef.current === controller) {
          setPlan(nextResult.plan);
          setExhaustedFallback(nextResult.exhaustedFallback);
        }
      } catch {
        if (planAbortRef.current !== controller) {
          return;
        }
        const localFresh = buildFreshLocalVirtualInterviewPlan({
          specialization: profile.specialization,
          targetRole,
          targetCompany: cleanCompany,
          companyType,
          excludeQuestions: excludeList,
          sessionSeed: sessionNonce,
        });
        setPlan(localFresh.plan);
        setExhaustedFallback(localFresh.exhaustedFallback);
        setPlanError(null);
      } finally {
        if (planAbortRef.current === controller) {
          setIsLoadingPlan(false);
        }
      }
    },
    [profile.specialization, targetRole, targetCompany, companyType]
  );

  // Quietly prefetch fresh AI prompts for Q5-Q10 once the candidate advances to Q2+
  useEffect(() => {
    if (phase !== 'live' || hasPrefetchedSecondHalfRef.current || currentIdx < 1 || currentIdx >= 4) {
      return;
    }
    hasPrefetchedSecondHalfRef.current = true;
    const controller = new AbortController();
    const cleanCompany = targetCompany.trim() || 'Leading Industry Employer';
    const firstBatchSummaries = planRef.current
      .slice(0, 4)
      .map((q) => stripCategoryPrefix(q.question).slice(0, 55));
    const refs = getCompactSeenRefs(profile.specialization, targetRole, 4);
    const excludeSummaries = Array.from(
      new Set([...firstBatchSummaries, ...refs.excludeSummaries])
    ).slice(0, 8);

    fetch('/api/interview/virtual-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        specialization: profile.specialization,
        targetRole,
        targetCompany: cleanCompany,
        companyType,
        excludeIds: refs.excludeIds,
        excludeSummaries,
        count: 6,
        startIndex: 5,
        sessionNonce: Date.now() ^ 0x5a5a,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.plan) || data.plan.length === 0) return;
        const remainingHalf = (data.plan as VirtualInterviewQuestion[]).map((q, idx) => ({
          ...q,
          questionNumber: 5 + idx,
          title: stripCategoryPrefix(q.title),
          question: stripCategoryPrefix(q.question),
        }));
        setPlan((prev) => {
          if (prev.length < 4) return prev;
          return [...prev.slice(0, 4), ...remainingHalf].slice(0, 10);
        });
      })
      .catch(() => {
        // Ignore silent background prefetch errors
      });

    return () => controller.abort();
  }, [phase, currentIdx, profile.specialization, targetRole, targetCompany, companyType]);

  const handleResetQuestionHistory = useCallback(() => {
    resetSeenQuestions(profile.specialization);
    setSeenCount(0);
    setExhaustedFallback(false);
    fetchPlan({ ignoreCurrentPlan: true });
  }, [profile.specialization, fetchPlan]);

  const prevSpecRef = useRef(profile.specialization);

  useEffect(() => {
    const specChanged = prevSpecRef.current !== profile.specialization;
    setSeenCount(getSeenCountForTrack(profile.specialization));
    const localFresh = buildFreshLocalVirtualInterviewPlan({
      specialization: profile.specialization,
      targetRole,
      targetCompany: targetCompany.trim() || 'Leading Industry Employer',
      companyType,
      excludeQuestions: getSeenQuestionTexts(profile.specialization, targetRole),
    });

    let debounceTimer: number | undefined;

    if (specChanged) {
      prevSpecRef.current = profile.specialization;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      shouldKeepListeningRef.current = false;
      if (recognitionRef.current) {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      setIsDictating(false);
      setVoiceMode('none');
      setMicStatusMessage(null);
      setMicError(null);
      setIsAiSpeaking(false);
      setPhase('lobby');
      setCurrentIdx(0);
      updateAnswerText('');
      setCurrentEvaluation(null);
      setIsRecruiterGuideOpen(false);
      setAttempts([]);
      setPlan(localFresh.plan);
      setExhaustedFallback(localFresh.exhaustedFallback);
      debounceTimer = window.setTimeout(() => {
        void fetchPlan({ ignoreCurrentPlan: true });
      }, 300);
    } else if (phase === 'lobby') {
      setPlan(localFresh.plan);
      setExhaustedFallback(localFresh.exhaustedFallback);
      debounceTimer = window.setTimeout(() => {
        void fetchPlan({ ignoreCurrentPlan: true });
      }, 350);
    }
    return () => {
      if (debounceTimer !== undefined) {
        window.clearTimeout(debounceTimer);
      }
      if (planAbortRef.current) {
        planAbortRef.current.abort();
      }
    };
  }, [profile.specialization, targetRole, companyType]);

  // Attach media stream cleanly to active video element
  const syncVideoElement = useCallback(() => {
    const stream = mediaStreamRef.current;
    if (lobbyVideoRef.current) {
      lobbyVideoRef.current.srcObject = cameraEnabled && stream ? stream : null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = cameraEnabled && stream ? stream : null;
    }
  }, [cameraEnabled, phase]);

  useEffect(() => {
    syncVideoElement();
  }, [syncVideoElement]);

  const stopVoiceCaptureResources = useCallback(() => {
    shouldKeepListeningRef.current = false;
    if (voiceTimerIntervalRef.current) {
      window.clearInterval(voiceTimerIntervalRef.current);
      voiceTimerIntervalRef.current = null;
    }
    if (voiceAnalyserIntervalRef.current) {
      window.clearInterval(voiceAnalyserIntervalRef.current);
      voiceAnalyserIntervalRef.current = null;
    }
    if (voiceAudioContextRef.current) {
      voiceAudioContextRef.current.close().catch(() => {});
      voiceAudioContextRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.ondataavailable = null;
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    if (voiceStreamRef.current) {
      voiceStreamRef.current.getTracks().forEach((track) => track.stop());
      voiceStreamRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onend = null;
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsDictating(false);
    setVoiceMode('none');
    setIsTranscribingAudio(false);
    setMicStatusMessage(null);
    setVoiceElapsedSec(0);
    setVoiceAudioLevel(0);
  }, []);

  // Cleanup camera/mic/speech on unmount
  const stopAllMedia = useCallback(() => {
    if (analyserIntervalRef.current) {
      window.clearInterval(analyserIntervalRef.current);
      analyserIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    stopVoiceCaptureResources();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setCameraEnabled(false);
    setMicStreamActive(false);
    setIsAiSpeaking(false);
    setAudioLevel(0);
  }, [stopVoiceCaptureResources]);

  useEffect(() => {
    return () => {
      stopAllMedia();
    };
  }, [stopAllMedia]);

  // Toggle Camera & Microphone Stream
  const handleToggleCamera = async () => {
    if (cameraEnabled && mediaStreamRef.current) {
      stopAllMedia();
      setHardwareMessage('Camera turned off. Virtual avatar mode active.');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setHardwareMessage('Webcam API unavailable in this browser. Running in Virtual Stage mode.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true,
      });
      mediaStreamRef.current = stream;
      setCameraEnabled(true);
      setMicStreamActive(stream.getAudioTracks().length > 0);
      setHardwareMessage('Camera and microphone connected.');

      // Audio level meter for visual feedback
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx && stream.getAudioTracks().length > 0) {
          const ctx = new AudioCtx();
          audioContextRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          analyserIntervalRef.current = window.setInterval(() => {
            analyser.getByteFrequencyData(dataArray);
            const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
            setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
          }, 120);
        }
      } catch {
        // Audio visualizer optional
      }
    } catch {
      try {
        const videoOnly = await navigator.mediaDevices.getUserMedia({ video: true });
        mediaStreamRef.current = videoOnly;
        setCameraEnabled(true);
        setMicStreamActive(false);
        setHardwareMessage('Camera connected (microphone muted or unavailable).');
      } catch {
        setCameraEnabled(false);
        setMicStreamActive(false);
        setHardwareMessage(
          'Camera permission blocked or no webcam detected. Continuing in Virtual Stage mode.'
        );
      }
    }
  };

  // Speak active question with Web Speech Synthesis
  const speakQuestion = useCallback(
    (text: string) => {
      if (!aiVoiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.onstart = () => setIsAiSpeaking(true);
      utterance.onend = () => setIsAiSpeaking(false);
      utterance.onerror = () => setIsAiSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [aiVoiceEnabled]
  );

  // Stop speech when muted
  useEffect(() => {
    if (!aiVoiceEnabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsAiSpeaking(false);
    }
  }, [aiVoiceEnabled]);

  // Live Call Timers
  useEffect(() => {
    if (phase !== 'live') return;
    const timer = window.setInterval(() => {
      setTotalElapsedSec((prev) => prev + 1);
      setQuestionElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Speak direct question (without category label) & record as seen when presented
  useEffect(() => {
    if (phase === 'live' && plan[currentIdx]) {
      const currentQ = plan[currentIdx];
      recordSeenQuestions([currentQ], profile.specialization, targetRole);
      setSeenCount(getSeenCountForTrack(profile.specialization));
      speakQuestion(stripCategoryPrefix(currentQ.question));
    }
  }, [phase, currentIdx, plan, speakQuestion, profile.specialization, targetRole]);

  const activeQuestion = plan[currentIdx];
  const wordCount = answerText.trim() ? answerText.trim().split(/\s+/).length : 0;
  const isEmbeddedFrame = typeof window !== 'undefined' && window.self !== window.top;

  const formatMicPermissionError = useCallback(
    (err: any): string => {
      const name = String(err?.name || '');
      if (
        name === 'NotAllowedError' ||
        name === 'PermissionDeniedError' ||
        name === 'SecurityError'
      ) {
        return isEmbeddedFrame
          ? 'Microphone access was blocked or denied in this embedded preview frame. Allow microphone permission in your browser bar or open this app in a full browser tab.'
          : 'Microphone permission was denied. Allow microphone access in your browser site settings and click "Answer by Voice" again, or type your response below.';
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return 'No microphone was detected on this device. Connect a microphone or type your response below.';
      }
      if (name === 'NotReadableError' || name === 'TrackStartError') {
        return 'Your microphone appears busy in another tab or application. Close the other audio session and try again.';
      }
      return 'Could not access your microphone. Please check browser audio permissions or type your response below.';
    },
    [isEmbeddedFrame]
  );

  const commitSpeechSessionToAnswer = useCallback((): string => {
    const merged = [
      answerBeforeDictationRef.current.trim(),
      sessionFinalTranscriptRef.current.trim(),
      sessionInterimTranscriptRef.current.trim(),
    ]
      .filter(Boolean)
      .join(' ');
    answerBeforeDictationRef.current = merged;
    sessionFinalTranscriptRef.current = '';
    sessionInterimTranscriptRef.current = '';
    updateAnswerText(merged);
    return merged;
  }, [updateAnswerText]);

  const stopMediaRecorderAndTranscribe = useCallback(
    async (skipTranscribe = false): Promise<string> => {
      if (voiceTimerIntervalRef.current) {
        window.clearInterval(voiceTimerIntervalRef.current);
        voiceTimerIntervalRef.current = null;
      }
      if (voiceAnalyserIntervalRef.current) {
        window.clearInterval(voiceAnalyserIntervalRef.current);
        voiceAnalyserIntervalRef.current = null;
      }
      if (voiceAudioContextRef.current) {
        voiceAudioContextRef.current.close().catch(() => {});
        voiceAudioContextRef.current = null;
      }

      const recorder = mediaRecorderRef.current;
      const mimeType = voiceMimeTypeRef.current || 'audio/webm';

      if (recorder && recorder.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (!settled) {
              settled = true;
              resolve();
            }
          };
          recorder.onstop = finish;
          const safetyTimer = window.setTimeout(finish, 1500);
          try {
            recorder.stop();
          } catch {
            window.clearTimeout(safetyTimer);
            finish();
          }
        });
      }

      mediaRecorderRef.current = null;
      if (voiceStreamRef.current) {
        voiceStreamRef.current.getTracks().forEach((t) => t.stop());
        voiceStreamRef.current = null;
      }

      const chunks = [...audioChunksRef.current];
      audioChunksRef.current = [];
      setIsDictating(false);
      setVoiceMode('none');
      setVoiceAudioLevel(0);
      setVoiceElapsedSec(0);

      if (skipTranscribe) {
        setMicStatusMessage(null);
        return answerTextRef.current;
      }

      const audioBlob = new Blob(chunks, { type: mimeType });
      if (audioBlob.size < 400) {
        setMicStatusMessage(null);
        setMicError('No spoken audio was captured. Please speak closer to your mic or try again.');
        return answerTextRef.current;
      }

      setIsTranscribingAudio(true);
      setMicStatusMessage('Transcribing spoken answer…');
      setMicError(null);

      try {
        const audioBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            const base64 = result.includes(',') ? result.split(',')[1] : result;
            if (base64) resolve(base64);
            else reject(new Error('Failed to encode audio clip'));
          };
          reader.onerror = () => reject(new Error('Failed to read recorded audio'));
          reader.readAsDataURL(audioBlob);
        });

        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 16000);
        try {
          const res = await fetch('/api/interview/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              audioBase64,
              mimeType: audioBlob.type || mimeType,
              question: activeQuestion?.question || '',
              specialization: profile.specialization,
              role: targetRole,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.error || `Transcription failed (HTTP ${res.status})`);
          }
          const transcript = typeof data?.transcript === 'string' ? data.transcript.trim() : '';
          if (!transcript) {
            setMicError('No clear speech was detected in your recording. Please try again or type your answer.');
            return answerTextRef.current;
          }
          const combined = answerTextRef.current.trim()
            ? `${answerTextRef.current.trim()} ${transcript}`
            : transcript;
          updateAnswerText(combined);
          answerBeforeDictationRef.current = combined;
          return combined;
        } finally {
          window.clearTimeout(timeoutId);
        }
      } catch (err: any) {
        setMicError(
          err?.name === 'AbortError'
            ? 'Audio transcription timed out. Please try a shorter recording or type your response.'
            : err?.message || 'Unable to transcribe audio right now. Please try again or type your response.'
        );
        return answerTextRef.current;
      } finally {
        setIsTranscribingAudio(false);
        setMicStatusMessage(null);
      }
    },
    [activeQuestion?.question, profile.specialization, targetRole, updateAnswerText]
  );

  const startMediaRecorderFallback = useCallback(
    async (statusPrefix?: string) => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setMicError(
          isEmbeddedFrame
            ? 'Voice recording is unavailable in this embedded preview frame. Open the app in a full browser tab or type your response below.'
            : 'Audio recording is unavailable in this browser. Please type your response below.'
        );
        setIsDictating(false);
        setVoiceMode('none');
        return;
      }

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        setIsAiSpeaking(false);
      }

      setMicError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        voiceStreamRef.current = stream;

        const preferredMime =
          ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'].find(
            (type) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type)
          ) || '';

        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);

        voiceMimeTypeRef.current = recorder.mimeType || preferredMime || 'audio/webm';
        audioChunksRef.current = [];
        recorder.ondataavailable = (evt: BlobEvent) => {
          if (evt.data && evt.data.size > 0) {
            audioChunksRef.current.push(evt.data);
          }
        };

        mediaRecorderRef.current = recorder;
        recorder.start(250);

        setVoiceMode('recorder');
        setIsDictating(true);
        setVoiceElapsedSec(0);
        setMicStatusMessage(
          statusPrefix || 'Listening… speak now (Audio Recorder — click Stop when finished to transcribe)'
        );

        if (voiceTimerIntervalRef.current) {
          window.clearInterval(voiceTimerIntervalRef.current);
        }
        voiceTimerIntervalRef.current = window.setInterval(() => {
          setVoiceElapsedSec((prev) => prev + 1);
        }, 1000);

        try {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioCtx && stream.getAudioTracks().length > 0) {
            const ctx = new AudioCtx();
            voiceAudioContextRef.current = ctx;
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            src.connect(analyser);
            const dataArray = new Uint8Array(analyser.frequencyBinCount);
            voiceAnalyserIntervalRef.current = window.setInterval(() => {
              analyser.getByteFrequencyData(dataArray);
              const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
              setVoiceAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
            }, 120);
          }
        } catch {
          // Audio level meter is optional
        }
      } catch (err) {
        setIsDictating(false);
        setVoiceMode('none');
        setMicStatusMessage(null);
        setMicError(formatMicPermissionError(err));
      }
    },
    [formatMicPermissionError, isEmbeddedFrame]
  );

  const launchSpeechSession = useCallback(() => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      consumedResultCountRef.current = 0;
      lastSeenResultCountRef.current = 0;
      sessionFinalTranscriptRef.current = '';
      sessionInterimTranscriptRef.current = '';
      speechErrorHandledRef.current = false;

      recognition.onstart = () => {
        setIsDictating(true);
        setVoiceMode('speech');
        setMicError(null);
        setMicStatusMessage('Listening… speak now');
      };

      recognition.onresult = (event: any) => {
        const startIdx = Math.min(consumedResultCountRef.current, event.results.length);
        let finalPart = '';
        let interimPart = '';

        for (let i = startIdx; i < event.results.length; i++) {
          const transcriptPiece = event.results[i]?.[0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalPart += `${transcriptPiece} `;
          } else {
            interimPart += `${transcriptPiece} `;
          }
        }

        lastSeenResultCountRef.current = event.results.length;
        sessionFinalTranscriptRef.current = finalPart.trim();
        sessionInterimTranscriptRef.current = interimPart.trim();

        const liveCombined = [
          answerBeforeDictationRef.current.trim(),
          sessionFinalTranscriptRef.current,
          sessionInterimTranscriptRef.current,
        ]
          .filter(Boolean)
          .join(' ');
        updateAnswerText(liveCombined);
      };

      recognition.onerror = (event: any) => {
        const code = String(event?.error || '');
        if (code === 'no-speech') {
          setMicStatusMessage('Listening… no speech detected yet, keep speaking');
          return;
        }
        if (code === 'aborted') {
          return;
        }

        speechErrorHandledRef.current = true;
        commitSpeechSessionToAnswer();

        if (
          code === 'service-not-allowed' ||
          code === 'network' ||
          code === 'language-not-supported'
        ) {
          speechBlockedRef.current = true;
          shouldKeepListeningRef.current = false;
          recognitionRef.current = null;
          setIsDictating(false);
          setVoiceMode('none');
          void startMediaRecorderFallback(
            'Listening… speak now (Audio Recorder fallback — click Stop when finished to transcribe)'
          );
          return;
        }

        if (code === 'not-allowed' || code === 'audio-capture') {
          shouldKeepListeningRef.current = false;
          recognitionRef.current = null;
          setIsDictating(false);
          setVoiceMode('none');
          void startMediaRecorderFallback();
          return;
        }

        shouldKeepListeningRef.current = false;
        recognitionRef.current = null;
        setIsDictating(false);
        setVoiceMode('none');
        setMicStatusMessage(null);
        setMicError('Live speech recognition stopped unexpectedly. Click "Answer by Voice" to continue or type your answer.');
      };

      recognition.onend = () => {
        commitSpeechSessionToAnswer();
        if (
          shouldKeepListeningRef.current &&
          !speechErrorHandledRef.current &&
          speechRestartCountRef.current < 8
        ) {
          speechRestartCountRef.current += 1;
          try {
            launchSpeechSession();
            return;
          } catch {
            // Fall through to stopped state
          }
        }
        shouldKeepListeningRef.current = false;
        recognitionRef.current = null;
        if (voiceTimerIntervalRef.current) {
          window.clearInterval(voiceTimerIntervalRef.current);
          voiceTimerIntervalRef.current = null;
        }
        setIsDictating(false);
        setVoiceMode('none');
        setMicStatusMessage(null);
        setVoiceElapsedSec(0);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      speechBlockedRef.current = true;
      shouldKeepListeningRef.current = false;
      recognitionRef.current = null;
      void startMediaRecorderFallback();
    }
  }, [commitSpeechSessionToAnswer, startMediaRecorderFallback, updateAnswerText]);

  const stopVoiceCaptureAndFlush = useCallback(async (): Promise<string> => {
    if (voiceMode === 'recorder' || mediaRecorderRef.current) {
      return stopMediaRecorderAndTranscribe(false);
    }

    shouldKeepListeningRef.current = false;
    if (voiceTimerIntervalRef.current) {
      window.clearInterval(voiceTimerIntervalRef.current);
      voiceTimerIntervalRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onend = null;
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    const flushed = commitSpeechSessionToAnswer();
    setIsDictating(false);
    setVoiceMode('none');
    setMicStatusMessage(null);
    setVoiceElapsedSec(0);
    return flushed;
  }, [commitSpeechSessionToAnswer, stopMediaRecorderAndTranscribe, voiceMode]);

  // Toggle Voice Dictation (Web Speech API with automatic MediaRecorder + Gemini fallback)
  const handleToggleDictation = async () => {
    if (isEvaluating || isTranscribingAudio) return;

    if (isDictating) {
      await stopVoiceCaptureAndFlush();
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsAiSpeaking(false);
    }

    setMicError(null);
    setVoiceElapsedSec(0);

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRec && !speechBlockedRef.current) {
      answerBeforeDictationRef.current = answerTextRef.current;
      shouldKeepListeningRef.current = true;
      speechRestartCountRef.current = 0;

      if (voiceTimerIntervalRef.current) {
        window.clearInterval(voiceTimerIntervalRef.current);
      }
      voiceTimerIntervalRef.current = window.setInterval(() => {
        setVoiceElapsedSec((prev) => prev + 1);
      }, 1000);

      setIsDictating(true);
      setVoiceMode('speech');
      setMicStatusMessage('Listening… speak now');
      launchSpeechSession();
      return;
    }

    await startMediaRecorderFallback();
  };

  // Start the 10-question Live Call
  const handleStartLiveCall = () => {
    if (plan.length === 0) return;
    stopVoiceCaptureResources();
    setCurrentIdx(0);
    updateAnswerText('');
    setCurrentEvaluation(null);
    setIsRecruiterGuideOpen(false);
    setAttempts([]);
    setTotalElapsedSec(0);
    setQuestionElapsedSec(0);
    setShowHints(false);
    setMicError(null);
    setPhase('live');
  };

  // Submit active question for AI Evaluation
  const handleSubmitQuestionAnswer = async () => {
    if (!activeQuestion || isEvaluating || isTranscribingAudio) return;

    let effectiveAnswer = answerTextRef.current;
    if (isDictating) {
      effectiveAnswer = await stopVoiceCaptureAndFlush();
    }

    const effectiveWordCount = effectiveAnswer.trim()
      ? effectiveAnswer.trim().split(/\s+/).length
      : 0;

    if (effectiveWordCount < 5) {
      setMicError('Please speak or type at least 5 words before submitting your answer.');
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsAiSpeaking(false);
    }

    setMicError(null);
    setIsEvaluating(true);
    setCurrentEvaluation(null);
    setIsRecruiterGuideOpen(false);
    const evalController = new AbortController();
    const evalTimeout = window.setTimeout(() => evalController.abort(), 9000);
    try {
      const res = await fetch('/api/interview/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: evalController.signal,
        body: JSON.stringify({
          type: activeQuestion.category,
          role: targetRole,
          specialization: profile.specialization,
          companyType,
          question: activeQuestion.question,
          answer: effectiveAnswer,
          expectedKeyPoints: activeQuestion.expectedKeyPoints,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      const rawEval = data.evaluation as InterviewEvaluationResult;
      const fallbackGuide = buildTailoredRecruiterGuide({
        specialization: profile.specialization,
        role: targetRole,
        companyType,
        baseKeyPoints: activeQuestion.expectedKeyPoints,
        baseAnswer: rawEval.benchmarkModelResponse || activeQuestion.modelAnswer,
        questionCategory: activeQuestion.category,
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

      const attempt: VirtualQuestionAttempt = {
        questionId: activeQuestion.id,
        questionNumber: activeQuestion.questionNumber,
        category: activeQuestion.category,
        title: activeQuestion.title,
        question: activeQuestion.question,
        answer: effectiveAnswer,
        timeSpentSeconds: questionElapsedSec,
        evaluation: evalResult,
      };

      setAttempts((prev) => {
        const filtered = prev.filter((a) => a.questionId !== activeQuestion.id);
        return [...filtered, attempt].sort((a, b) => a.questionNumber - b.questionNumber);
      });
    } catch {
      const fallbackGuide = buildTailoredRecruiterGuide({
        specialization: profile.specialization,
        role: targetRole,
        companyType,
        baseKeyPoints: activeQuestion.expectedKeyPoints,
        baseAnswer: activeQuestion.modelAnswer,
        questionCategory: activeQuestion.category,
        questionText: activeQuestion.question,
      });
      const fallbackEval: InterviewEvaluationResult = {
        score: effectiveWordCount >= 55 ? 84 : 74,
        grade: effectiveWordCount >= 55 ? 'A' : 'B',
        summary: `Clear Campus Placement / Entry-Level ${activeQuestion.category} response for ${targetRole} at ${companyType}. Adding concrete metrics or a brief example will make your spoken answer stand out even more.`,
        strengths: [
          `Addressed the ${activeQuestion.category} prompt directly`,
          `Used clear domain reasoning aligned with ${companyType}`,
        ],
        areasForImprovement: [
          `Cover key rubric anchor: ${fallbackGuide.keyPointsExpected[0]}`,
          'Deliver response in structured 1-2-3 steps',
        ],
        recruiterKeyPoints: fallbackGuide.keyPointsExpected,
        benchmarkModelResponse: fallbackGuide.sampleStrongAnswer,
        rubricScores: {
          technicalAccuracy: 8,
          structureAndClarity: 8,
          commercialAwareness: 8,
          depthOfExamples: effectiveWordCount >= 50 ? 8 : 7,
        },
      };
      setCurrentEvaluation(fallbackEval);
      setAttempts((prev) => {
        const filtered = prev.filter((a) => a.questionId !== activeQuestion.id);
        return [
          ...filtered,
          {
            questionId: activeQuestion.id,
            questionNumber: activeQuestion.questionNumber,
            category: activeQuestion.category,
            title: activeQuestion.title,
            question: activeQuestion.question,
            answer: effectiveAnswer,
            timeSpentSeconds: questionElapsedSec,
            evaluation: fallbackEval,
          },
        ].sort((a, b) => a.questionNumber - b.questionNumber);
      });
    } finally {
      window.clearTimeout(evalTimeout);
      setIsEvaluating(false);
    }
  };

  // Finish call and update profile readiness
  const finalizeInterviewSummary = (finalAttempts: VirtualQuestionAttempt[]) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsAiSpeaking(false);
    }
    stopVoiceCaptureResources();
    setMicError(null);

    if (finalAttempts.length > 0) {
      const avg = Math.round(
        finalAttempts.reduce((acc, a) => acc + a.evaluation.score, 0) / finalAttempts.length
      );
      if (avg >= 78) {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      }
      onUpdateProfile((prev) => {
        const nextInterviewScore = Math.round((prev.interviewReadinessScore * 2 + avg) / 3);
        const skillVals = Object.values(prev.skills) as Array<{ score: number }>;
        const avgSkill =
          skillVals.length > 0
            ? Math.round(skillVals.reduce((s, k) => s + k.score, 0) / skillVals.length)
            : prev.overallSkillScore;
        const placementReadinessScore = Math.round(
          avgSkill * 0.45 + (prev.academicScore || 82) * 0.25 + nextInterviewScore * 0.3
        );
        return {
          ...prev,
          completedInterviewsCount: prev.completedInterviewsCount + 1,
          interviewReadinessScore: nextInterviewScore,
          placementReadinessScore,
        };
      });

      if (onRecordAnalyticsSession) {
        const count = finalAttempts.length;
        const technicalKnowledge = Math.round(
          (finalAttempts.reduce((s, a) => s + a.evaluation.rubricScores.technicalAccuracy, 0) /
            count) *
            10
        );
        const problemSolving = Math.round(
          (finalAttempts.reduce(
            (s, a) =>
              s +
              (a.evaluation.rubricScores.commercialAwareness +
                a.evaluation.rubricScores.depthOfExamples) /
                2,
            0
          ) /
            count) *
            10
        );
        const communicationClarity = Math.round(
          (finalAttempts.reduce((s, a) => s + a.evaluation.rubricScores.structureAndClarity, 0) /
            count) *
            10
        );
        const avgWords =
          finalAttempts.reduce(
            (s, a) => s + a.answer.trim().split(/\s+/).filter(Boolean).length,
            0
          ) / count;
        const fluencyOffset = avgWords >= 40 ? 2 : -5;
        const communicationFluency = Math.min(
          100,
          Math.max(45, communicationClarity + fluencyOffset)
        );

        const sortedCats = [...finalAttempts].sort(
          (a, b) => b.evaluation.score - a.evaluation.score
        );

        // Derive pillar-by-pillar scores (Technical, Problem Solving, Behavioral, Attitude-based)
        const pillarBuckets: Record<keyof InterviewPillarScores, number[]> = {
          Technical: [],
          'Problem Solving': [],
          Behavioral: [],
          'Attitude-based': [],
        };
        finalAttempts.forEach((a) => {
          if (a.category === 'Technical') {
            pillarBuckets.Technical.push(a.evaluation.score);
          } else if (a.category === 'Scenario-based' || a.category === 'Conceptual') {
            pillarBuckets['Problem Solving'].push(a.evaluation.score);
          } else if (a.category === 'Placement & Company') {
            pillarBuckets.Behavioral.push(a.evaluation.score);
          } else if (a.category === 'Attitude-based') {
            pillarBuckets['Attitude-based'].push(a.evaluation.score);
          }
        });

        const avgOrFallback = (vals: number[], fallback: number) =>
          vals.length > 0
            ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
            : fallback;

        const pillarScores: InterviewPillarScores = {
          Technical: avgOrFallback(pillarBuckets.Technical, technicalKnowledge),
          'Problem Solving': avgOrFallback(pillarBuckets['Problem Solving'], problemSolving),
          Behavioral: avgOrFallback(pillarBuckets.Behavioral, communicationClarity),
          'Attitude-based': avgOrFallback(pillarBuckets['Attitude-based'], communicationFluency),
        };

        onRecordAnalyticsSession({
          type: 'interview',
          moduleType: 'Virtual Interview',
          specialization: profile.specialization,
          topicOrRole: `${targetRole} · ${count}-Question Virtual Panel`,
          topicPillar: `${targetRole} Panel`,
          score: avg,
          scorePercent: avg,
          durationSec: Math.max(1, totalElapsedSec),
          technicalKnowledge,
          problemSolving,
          communicationClarity,
          communicationFluency,
          pillarScores,
          strongAreas: sortedCats[0] ? [sortedCats[0].category] : undefined,
          weakAreas:
            sortedCats[sortedCats.length - 1] &&
            sortedCats[sortedCats.length - 1].evaluation.score < 78
              ? [sortedCats[sortedCats.length - 1].category]
              : undefined,
        });
      }
    }

    setPhase('summary');
  };

  const handleNextQuestion = () => {
    stopVoiceCaptureResources();
    setMicError(null);
    if (currentIdx + 1 < plan.length) {
      setCurrentIdx((prev) => prev + 1);
      updateAnswerText('');
      setCurrentEvaluation(null);
      setIsRecruiterGuideOpen(false);
      setQuestionElapsedSec(0);
      setShowHints(false);
    } else {
      finalizeInterviewSummary(attempts);
    }
  };

  const handleEndCall = () => {
    if (attempts.length > 0) {
      finalizeInterviewSummary(attempts);
    } else {
      stopAllMedia();
      setMicError(null);
      const localFresh = buildFreshLocalVirtualInterviewPlan({
        specialization: profile.specialization,
        targetRole,
        targetCompany: targetCompany.trim() || 'Leading Industry Employer',
        companyType,
        excludeQuestions: Array.from(
          new Set([
            ...getSeenQuestionTexts(profile.specialization, targetRole),
            ...planRef.current.map((q) => stripCategoryPrefix(q.question)),
          ])
        ),
      });
      setPlan(localFresh.plan);
      setExhaustedFallback(localFresh.exhaustedFallback);
      setPhase('lobby');
      void fetchPlan();
    }
  };

  // =========================================================================
  // PHASE 1: PRE-CALL STUDIO CHECK
  // =========================================================================
  if (phase === 'lobby') {
    return (
      <div className="space-y-5">
        {/* Top Setup & Company Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span>Live Interview Simulation</span>
                <span aria-hidden="true">·</span>
                <span>{profile.specialization}</span>
                <span aria-hidden="true">·</span>
                <span>{companyMeta.label}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                Virtual Video Interview Studio
              </h2>
              <p className="text-sm text-slate-600 max-w-2xl">
                Answer live, role-specific interview questions one at a time with instant AI rubric evaluation and a post-answer recruiter guide.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 min-w-0">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={targetCompany}
                  onChange={(e) => setTargetCompany(e.target.value)}
                  placeholder="Target organization (optional)"
                  className="bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden w-full sm:w-52 min-w-0"
                />
              </div>
              <button
                onClick={() => fetchPlan()}
                disabled={isLoadingPlan}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 transition-colors whitespace-normal sm:whitespace-nowrap text-center shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isLoadingPlan ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{isLoadingPlan ? 'Loading questions...' : 'Refresh Questions'}</span>
              </button>
              {seenCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetQuestionHistory}
                  disabled={isLoadingPlan}
                  title="Clear seen question history for this track to unlock all variations again"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Reset History</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {exhaustedFallback && (
          <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              You have practiced all offline variations for {profile.specialization}. Reset Question History to rotate fresh prompts or refresh when connected.
            </span>
            <button
              type="button"
              onClick={handleResetQuestionHistory}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer shrink-0"
            >
              Reset Question History
            </button>
          </div>
        )}

        {planError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            {planError}
          </div>
        )}

        {/* Unified Studio Pre-Flight Card */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xs p-4 sm:p-6 text-white">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left: Camera / Avatar Viewport (7 cols) */}
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-300">Studio Pre-Flight Check</span>
                <span className="text-xs text-slate-400">
                  {cameraEnabled ? 'Camera Active' : 'Simulated Stage'}
                </span>
              </div>

              <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex flex-col">
                <div className="relative min-h-[220px] sm:min-h-[260px] flex items-center justify-center">
                  {cameraEnabled ? (
                    <video
                      ref={lobbyVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full aspect-video object-cover scale-x-[-1]"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center px-6 py-8 space-y-2">
                      <div className="w-16 h-16 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-lg font-bold text-slate-200 mb-1">
                        {profile.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <p className="text-sm font-medium text-slate-200">{profile.name}</p>
                      <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                        Enable webcam for live video presence, or interview directly with voice & text.
                      </p>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-800/80 bg-slate-900/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-medium text-slate-200 leading-snug">
                    {targetRole}
                    {targetCompany.trim() ? ` · ${targetCompany.trim()}` : ''}
                  </div>
                  <div className="text-slate-400 leading-snug">
                    {micStreamActive ? `Mic Level: ${audioLevel}%` : 'Text / Voice Input'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Hardware Controls & Direct Launch (5 cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
              <div className="space-y-2">
                <h3 className="text-base font-bold text-white">
                  Ready for Your Interview
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Questions appear one at a time inside the live studio, calibrated for{' '}
                  <span className="font-semibold text-white">{targetRole}</span> ({companyMeta.label}).
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">{hardwareMessage}</p>
              </div>

              <div className="pt-4 border-t border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
                  <button
                    onClick={handleToggleCamera}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-normal sm:whitespace-nowrap text-center cursor-pointer ${
                      cameraEnabled
                        ? 'bg-slate-800 text-white border border-slate-700 hover:bg-slate-700'
                        : 'bg-indigo-600 text-white hover:bg-indigo-500'
                    }`}
                  >
                    {cameraEnabled ? <VideoOff className="w-4 h-4 shrink-0" /> : <Video className="w-4 h-4 shrink-0" />}
                    <span>{cameraEnabled ? 'Turn Camera Off' : 'Enable Camera & Mic'}</span>
                  </button>

                  <button
                    onClick={() => setAiVoiceEnabled((prev) => !prev)}
                    className="py-2.5 px-3 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center gap-2 transition-colors whitespace-normal sm:whitespace-nowrap text-center cursor-pointer"
                  >
                    {aiVoiceEnabled ? <Volume2 className="w-4 h-4 text-indigo-400 shrink-0" /> : <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />}
                    <span>{aiVoiceEnabled ? 'Interviewer Voice On' : 'Interviewer Voice Muted'}</span>
                  </button>
                </div>

                <button
                  onClick={handleStartLiveCall}
                  disabled={isLoadingPlan || plan.length === 0}
                  className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-normal sm:whitespace-nowrap text-center cursor-pointer"
                >
                  {isLoadingPlan ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Preparing next question...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span>Start Virtual Interview</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }


  // =========================================================================
  // PHASE 3: 10-QUESTION VIRTUAL INTERVIEW SCORECARD SUMMARY
  // =========================================================================
  if (phase === 'summary') {
    const overallScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((s, a) => s + a.evaluation.score, 0) / attempts.length)
        : 0;
    const overallGrade = scoreToGrade(overallScore);

    const categoryAverages = CATEGORY_ORDER.map((cat) => {
      const catAttempts = attempts.filter((a) => a.category === cat);
      const avg =
        catAttempts.length > 0
          ? Math.round(catAttempts.reduce((s, a) => s + a.evaluation.score, 0) / catAttempts.length)
          : null;
      return { category: cat, avg, count: catAttempts.length };
    });

    const weakestCat = categoryAverages
      .filter((c) => c.avg !== null)
      .sort((a, b) => (a.avg ?? 100) - (b.avg ?? 100))[0];

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center font-bold tabular-nums">
                <span className="text-2xl">{overallScore}</span>
                <span className="text-xs text-slate-400">/100</span>
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Virtual Interview Complete</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{attempts.length}/10 Answered</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatTime(totalElapsedSec)}</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">
                  Panel Grade: {overallGrade}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Role: {targetRole}
                  {targetCompany.trim() ? ` · Target Company: ${targetCompany.trim()}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {weakestCat && (
                <button
                  onClick={() =>
                    onAskAIAssistant(
                      `I just completed a 10-question virtual interview for ${targetRole} and scored ${weakestCat.avg}/100 on ${weakestCat.category} questions. Help me drill and improve my ${weakestCat.category} interview answers.`
                    )
                  }
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-2 whitespace-normal sm:whitespace-nowrap text-center cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Drill Weakest Category ({weakestCat.category})</span>
                </button>
              )}
              <button
                type="button"
                onClick={navigateToAnalytics}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 whitespace-normal sm:whitespace-nowrap text-center cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span>View Updated Analytics</span>
              </button>
              <button
                onClick={() => {
                  stopAllMedia();
                  const localFresh = buildFreshLocalVirtualInterviewPlan({
                    specialization: profile.specialization,
                    targetRole,
                    targetCompany: targetCompany.trim() || 'Leading Industry Employer',
                    companyType,
                    excludeQuestions: Array.from(
                      new Set([
                        ...getSeenQuestionTexts(profile.specialization, targetRole),
                        ...planRef.current.map((q) => stripCategoryPrefix(q.question)),
                      ])
                    ),
                  });
                  setPlan(localFresh.plan);
                  setExhaustedFallback(localFresh.exhaustedFallback);
                  setPhase('lobby');
                  void fetchPlan();
                }}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 whitespace-normal sm:whitespace-nowrap text-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Start New Virtual Interview</span>
              </button>
            </div>
          </div>

          {/* Performance Breakdown by Category */}
          <div className="mt-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Performance Breakdown by Category
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {categoryAverages.map((item) => (
                <div
                  key={item.category}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-700">{item.category}</div>
                    <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {item.count}/2 answered
                    </div>
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline justify-between mb-1">
                      <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                        {item.avg !== null ? `${item.avg}%` : '—'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {item.avg !== null ? scoreToGrade(item.avg) : 'Skipped'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 transition-all"
                        style={{ width: `${item.avg ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Question-by-Question Review */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            Question-by-Question Transcript & Panel Feedback
          </h3>
          <div className="divide-y divide-slate-100">
            {attempts.map((att) => {
              const isExpanded = Boolean(expandedReviewIds[att.questionId]);
              return (
                <div key={att.questionId} className="py-4 first:pt-0 last:pb-0">
                  <button
                    onClick={() =>
                      setExpandedReviewIds((prev) => ({
                        ...prev,
                        [att.questionId]: !prev[att.questionId],
                      }))
                    }
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">Q{String(att.questionNumber).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatTime(att.timeSpentSeconds)}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                        {stripCategoryPrefix(att.question)}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold text-slate-900 font-mono tabular-nums">
                        {att.evaluation.score}/100 ({att.evaluation.grade})
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-4 space-y-3 text-xs pl-0 sm:pl-4">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="font-semibold text-slate-700 mb-1">Your Response</div>
                        <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{att.answer}</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                          <div className="font-semibold text-emerald-900 mb-1">Strengths</div>
                          <ul className="space-y-1 text-emerald-950">
                            {att.evaluation.strengths.map((s, i) => (
                              <li key={i}>• {s}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                          <div className="font-semibold text-amber-900 mb-1">Areas to Sharpen</div>
                          <ul className="space-y-1 text-amber-950">
                            {att.evaluation.areasForImprovement.map((s, i) => (
                              <li key={i}>• {s}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-900 text-slate-100 space-y-3">
                        {att.evaluation.recruiterKeyPoints && att.evaluation.recruiterKeyPoints.length > 0 && (
                          <div>
                            <div className="font-semibold text-amber-300 uppercase tracking-wider mb-1">
                              Key Points Expected ({companyMeta.label})
                            </div>
                            <ul className="space-y-1 text-slate-200">
                              {att.evaluation.recruiterKeyPoints.slice(0, 3).map((kp, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="text-emerald-400 font-bold">•</span>
                                  <span>{kp}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className={att.evaluation.recruiterKeyPoints && att.evaluation.recruiterKeyPoints.length > 0 ? 'pt-2.5 border-t border-slate-800' : ''}>
                          <div className="font-semibold text-amber-300 uppercase tracking-wider mb-1">
                            Sample Strong Answer (~60-sec spoken delivery)
                          </div>
                          <p className="leading-relaxed text-slate-200">{att.evaluation.benchmarkModelResponse}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 2: LIVE VIRTUAL VIDEO INTERVIEW STAGE
  // =========================================================================
  const existingAttemptForCurrent = attempts.find((a) => a.questionId === activeQuestion?.id);

  return (
    <div className="space-y-5">
      {/* 10-Question Progress Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
          <div className="flex items-center gap-2 text-slate-700 font-semibold">
            <span>Virtual Interview Progress</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-indigo-700">
              Question {currentIdx + 1} of {plan.length}
            </span>
          </div>
          <div className="flex items-center gap-4 text-slate-500 font-mono tabular-nums">
            <span>Q Timer: {formatTime(questionElapsedSec)}</span>
            <span>Call Total: {formatTime(totalElapsedSec)}</span>
          </div>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {plan.map((q, idx) => {
            const done = attempts.find((a) => a.questionId === q.id);
            const isCurrent = idx === currentIdx;
            return (
              <button
                key={q.id}
                onClick={() => {
                  stopVoiceCaptureResources();
                  setMicError(null);
                  setCurrentIdx(idx);
                  const prevAttempt = attempts.find((a) => a.questionId === q.id);
                  updateAnswerText(prevAttempt ? prevAttempt.answer : '');
                  setCurrentEvaluation(prevAttempt ? prevAttempt.evaluation : null);
                  setIsRecruiterGuideOpen(false);
                  setQuestionElapsedSec(0);
                  setShowHints(false);
                }}
                title={`Question ${q.questionNumber}`}
                className={`py-2 px-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : done
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <div className="text-[11px] font-bold font-mono tabular-nums">
                  {String(q.questionNumber).padStart(2, '0')}
                </div>
                <div className="text-[10px] truncate mt-0.5">
                  {done ? `${done.evaluation.score}%` : `Q${q.questionNumber}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Dark Slate Virtual Video Call Studio */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden text-white">
        {/* Video Feed Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5">
          {/* AI Panelist Video Tile (8 cols) */}
          <div className="lg:col-span-8 relative rounded-xl bg-slate-900 border border-slate-800 min-h-[300px] sm:min-h-[340px] flex flex-col justify-between p-5 overflow-hidden">
            {/* Top Bar inside AI Interviewer Tile */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 z-10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-white">Dr. Maya Lin</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">Lead Virtual Panelist</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-slate-300">
                <span>{isAiSpeaking ? 'Speaking Prompt' : 'Listening'}</span>
              </div>
            </div>

            {/* Center Virtual Interviewer Avatar + Dynamic Voice Waveform */}
            <div className="my-4 flex flex-col items-center justify-center text-center z-10">
              <div
                className={`w-20 h-20 rounded-full border-2 flex items-center justify-center transition-transform ${
                  isAiSpeaking
                    ? 'border-indigo-400 bg-indigo-950/60 scale-105'
                    : 'border-slate-700 bg-slate-800'
                }`}
              >
                <User className="w-9 h-9 text-slate-200" />
              </div>

              {/* Acoustic Voice Bars */}
              <div className="flex items-center gap-1 h-5 mt-3" aria-hidden="true">
                {[0.5, 0.9, 0.65, 1, 0.75, 0.85, 0.5].map((h, i) => (
                  <span
                    key={i}
                    className={`w-1 rounded-full transition-all ${
                      isAiSpeaking ? 'bg-indigo-400 animate-pulse' : 'bg-slate-700'
                    }`}
                    style={{
                      height: isAiSpeaking ? `${Math.round(h * 18)}px` : '4px',
                      animationDelay: `${i * 90}ms`,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Bottom Measured Contrast Scrim with Direct Interview Question */}
            {activeQuestion && (
              <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-4 z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-1.5">
                  <span>
                    Question {activeQuestion.questionNumber} of {plan.length}
                  </span>
                  <span className="font-mono tabular-nums">
                    Target {formatTime(activeQuestion.recommendedSeconds)}
                  </span>
                </div>
                <p className="text-sm sm:text-base font-semibold text-white leading-snug">
                  "{stripCategoryPrefix(activeQuestion.question)}"
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>{activeQuestion.promptContext}</span>
                  <button
                    onClick={() => setShowHints((prev) => !prev)}
                    className="text-indigo-300 hover:text-indigo-200 underline whitespace-nowrap cursor-pointer"
                  >
                    {showHints ? 'Hide Panel Rubric Hints' : 'View Panel Rubric Hints'}
                  </button>
                </div>
                {showHints && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-800 text-xs text-slate-300">
                    <span className="font-semibold text-slate-200">Key Evaluation Anchors: </span>
                    {activeQuestion.expectedKeyPoints.join(' · ')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Candidate Local Video Tile (4 cols) */}
          <div className="lg:col-span-4 relative rounded-xl bg-slate-900 border border-slate-800 min-h-[220px] sm:min-h-[340px] overflow-hidden flex flex-col justify-between">
            {cameraEnabled ? (
              <video
                ref={liveVideoRef}
                autoPlay
                muted
                playsInline
                className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-16 h-16 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-lg font-bold text-slate-200 mb-2">
                  {profile.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="text-sm font-medium text-slate-200">{profile.name}</div>
                <div className="text-xs text-slate-400 mt-1">Camera Off · Virtual Audio/Text Mode</div>
              </div>
            )}

            {/* Top Overlay inside Candidate Tile */}
            <div className="relative z-10 p-3 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent text-xs text-slate-200">
              <span>You ({targetRole})</span>
              <span className="flex items-center gap-1.5">
                {isDictating && (
                  <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" aria-hidden="true" />
                )}
                <span>
                  {isTranscribingAudio
                    ? 'Transcribing…'
                    : isDictating
                    ? 'Listening…'
                    : cameraEnabled
                    ? 'Video Live'
                    : 'Cam Off'}
                </span>
              </span>
            </div>

            {/* Bottom Audio Meter Scrim */}
            <div className="relative z-10 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between text-xs text-slate-200">
              <span>
                {isTranscribingAudio
                  ? 'Transcribing Audio…'
                  : isDictating
                  ? voiceMode === 'recorder'
                    ? 'Recording Audio'
                    : 'Speech Recognition On'
                  : micStreamActive
                  ? 'Mic Connected'
                  : 'Keyboard / Voice'}
              </span>
              {(micStreamActive || (isDictating && voiceMode === 'recorder')) && (
                <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      isDictating && voiceMode === 'recorder' ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                    style={{
                      width: `${isDictating && voiceMode === 'recorder' ? voiceAudioLevel : audioLevel}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Meeting Control Bar */}
        <div className="border-t border-slate-800 bg-slate-900/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleToggleCamera}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cameraEnabled
                  ? 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-700'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 border border-slate-700'
              }`}
            >
              {cameraEnabled ? <Video className="w-4 h-4 text-emerald-400" /> : <VideoOff className="w-4 h-4 text-slate-400" />}
              <span>{cameraEnabled ? 'Cam On' : 'Turn Cam On'}</span>
            </button>

            <button
              onClick={handleToggleDictation}
              disabled={isEvaluating || isTranscribingAudio}
              title={
                speechSupported
                  ? 'Speak your answer to transcribe directly into the response box'
                  : mediaRecorderSupported
                  ? 'Record your spoken answer and transcribe into the response box'
                  : 'Click to check browser voice input availability'
              }
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                isDictating
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
              }`}
            >
              {isTranscribingAudio ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-300" />
                  <span>Transcribing…</span>
                </>
              ) : isDictating ? (
                <>
                  <Mic className="w-4 h-4 animate-pulse" />
                  <span>Stop Voice Answer</span>
                </>
              ) : (
                <>
                  <MicOff className="w-4 h-4 text-slate-400" />
                  <span>Answer by Voice</span>
                </>
              )}
            </button>

            <button
              onClick={() => activeQuestion && speakQuestion(stripCategoryPrefix(activeQuestion.question))}
              disabled={!aiVoiceEnabled}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-indigo-400" />
              <span>Replay Question</span>
            </button>

            <button
              onClick={() => setAiVoiceEnabled((v) => !v)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {aiVoiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              <span>{aiVoiceEnabled ? 'Voice On' : 'Muted'}</span>
            </button>
          </div>

          <button
            onClick={handleEndCall}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            <span>{attempts.length > 0 ? 'End Call & View Report' : 'Leave Studio'}</span>
          </button>
        </div>
      </div>

      {/* Candidate Answer Input & Real-Time Panel Scoring */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label htmlFor="virtual-interview-response" className="text-xs font-bold text-slate-800">
              Your Spoken Transcript / Written Response
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleToggleDictation}
                disabled={isEvaluating || isTranscribingAudio}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 ${
                  isDictating
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                }`}
              >
                {isTranscribingAudio ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Transcribing…</span>
                  </>
                ) : isDictating ? (
                  <>
                    <Mic className="w-3.5 h-3.5 animate-pulse" />
                    <span>Stop Mic</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>Speak Answer</span>
                  </>
                )}
              </button>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                {wordCount} words · recommended 50–180 words
              </div>
            </div>
          </div>

          {(isDictating || isTranscribingAudio) && (
            <div
              className={`mb-3 rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                isTranscribingAudio
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {isTranscribingAudio ? (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                ) : (
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600" />
                  </span>
                )}
                <span className="font-semibold">
                  {micStatusMessage || 'Listening… speak now'}
                </span>
                {isDictating && (
                  <span className="font-mono tabular-nums text-rose-700">
                    ({formatTime(voiceElapsedSec)})
                  </span>
                )}
              </div>

              {isDictating && (
                <div className="flex items-center gap-2 shrink-0">
                  {voiceMode === 'recorder' && (
                    <div className="w-16 h-1.5 bg-rose-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-600 transition-all"
                        style={{ width: `${voiceAudioLevel}%` }}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleDictation}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                  >
                    Stop & Save
                  </button>
                </div>
              )}
            </div>
          )}

          {micError && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
              {isEmbeddedFrame && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 hover:text-indigo-800 underline whitespace-nowrap shrink-0"
                >
                  <span>Open in full browser tab</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          <textarea
            id="virtual-interview-response"
            rows={5}
            value={answerText}
            onChange={(e) => {
              const val = e.target.value;
              updateAnswerText(val);
              answerBeforeDictationRef.current = val;
              sessionFinalTranscriptRef.current = '';
              sessionInterimTranscriptRef.current = '';
              consumedResultCountRef.current = lastSeenResultCountRef.current;
            }}
            disabled={isEvaluating || isTranscribingAudio}
            placeholder={
              speechSupported || mediaRecorderSupported
                ? 'Click "Answer by Voice" or "Speak Answer" to dictate your response, or type your structured answer here...'
                : 'Type your structured interview response here...'
            }
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 p-4 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 leading-relaxed"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                if (activeQuestion) {
                  updateAnswerText(activeQuestion.modelAnswer);
                  answerBeforeDictationRef.current = activeQuestion.modelAnswer;
                  sessionFinalTranscriptRef.current = '';
                  sessionInterimTranscriptRef.current = '';
                  consumedResultCountRef.current = lastSeenResultCountRef.current;
                }
              }}
              className="text-xs text-slate-500 hover:text-indigo-600 underline cursor-pointer"
            >
              Load sample benchmark response
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleNextQuestion}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
              >
                {currentIdx + 1 < plan.length ? 'Skip to Next Question' : 'Finish Interview'}
              </button>

              <button
                onClick={handleSubmitQuestionAnswer}
                disabled={isEvaluating || isTranscribingAudio || (wordCount < 5 && !isDictating)}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Evaluating response...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      {isDictating
                        ? 'Stop & Submit Answer'
                        : existingAttemptForCurrent
                        ? 'Re-Evaluate Answer'
                        : 'Submit & Evaluate'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Immediate Scoring Indicator While Evaluating */}
        {!currentEvaluation && isEvaluating && (
          <div className="pt-5 border-t border-indigo-200 space-y-3" aria-live="polite">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Scoring Question {activeQuestion.questionNumber}...
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Checking domain accuracy, key strength, and improvement tips.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse">
              <div className="h-14 rounded-xl bg-slate-100" />
              <div className="h-14 rounded-xl bg-slate-100" />
            </div>
          </div>
        )}

        {/* Immediate Feedback After Evaluating Current Question */}
        {currentEvaluation && (
          <div className="pt-5 border-t border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col items-center justify-center font-bold text-indigo-700 font-mono tabular-nums">
                  <span className="text-lg">{currentEvaluation.score}</span>
                  <span className="text-[10px] text-slate-500">/100</span>
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Question {activeQuestion.questionNumber} Grade: {currentEvaluation.grade}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 max-w-2xl leading-relaxed">
                    {currentEvaluation.summary}
                  </p>
                </div>
              </div>

              <button
                onClick={handleNextQuestion}
                className="min-h-[40px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {currentIdx + 1 < plan.length
                    ? `Next Question (${currentIdx + 2}/${plan.length})`
                    : 'Complete & View Full Report'}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900 mb-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Observed Strengths</span>
                </div>
                <ul className="space-y-1 text-emerald-950">
                  {currentEvaluation.strengths.map((s, idx) => (
                    <li key={idx}>• {s}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                <div className="flex items-center gap-1.5 font-bold text-amber-900 mb-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  <span>Improve Next Time</span>
                </div>
                <ul className="space-y-1 text-amber-950">
                  {currentEvaluation.areasForImprovement.map((imp, idx) => (
                    <li key={idx}>• {imp}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setIsRecruiterGuideOpen((prev) => !prev)}
                aria-expanded={isRecruiterGuideOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-slate-900 text-amber-300 flex items-center justify-center shrink-0">
                    <BookOpen className="w-3.5 h-3.5" />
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
                  baseAnswer:
                    currentEvaluation.benchmarkModelResponse || activeQuestion.modelAnswer,
                  questionCategory: activeQuestion.category,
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
                  <div className="border-t border-slate-200 bg-slate-900 text-white p-4 space-y-3.5 text-xs">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-bold uppercase tracking-wider text-amber-300">
                          Key Points Expected
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {profile.specialization} · {companyMeta.label}
                        </span>
                      </div>
                      <ul className="space-y-1.5 text-slate-200">
                        {keyPoints.map((kp, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-emerald-400 font-bold mt-0.5">•</span>
                            <span className="leading-relaxed">{kp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-300">
                          <Award className="w-4 h-4" />
                          <span>Sample Strong Answer</span>
                        </div>
                        <span className="text-[11px] text-slate-400">~60-sec spoken delivery</span>
                      </div>
                      <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {sampleAnswer}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
