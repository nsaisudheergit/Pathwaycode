import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Calendar,
  Clock,
  Video,
  VideoOff,
  CheckCircle2,
  Search,
  Sparkles,
  Download,
  X,
  UserCheck,
  Star,
  Copy,
  Check,
  Plus,
  Play,
  PhoneOff,
  RefreshCw,
} from 'lucide-react';
import {
  NewSessionHistoryInput,
  StudentProfile,
  TargetCompanyType,
} from '../types';
import {
  computePartnerMatchScore,
  downloadCalendarInviteIcs,
  getPartnerDirectory,
  loadScheduledPeerSessions,
  PartnerRoleType,
  PartnerTimeSlot,
  PeerInterviewFormat,
  PeerMentorProfile,
  saveScheduledPeerSessions,
  ScheduledPeerSession,
} from '../data/peerPartnersData';
import {
  buildFreshLocalVirtualInterviewPlan,
  stripCategoryPrefix,
} from '../data/virtualPlanBank';
import { getSeenQuestionTexts, recordSeenQuestions } from '../utils/seenQuestionsStorage';

interface PeerMockSchedulerProps {
  profile: StudentProfile;
  targetRole: string;
  companyType: TargetCompanyType;
  onAskAIAssistant: (query: string) => void;
  onRecordAnalyticsSession?: (entry: NewSessionHistoryInput) => void;
  onInterviewFocusChange?: (isActive: boolean) => void;
}

const FORMAT_OPTIONS: PeerInterviewFormat[] = [
  'Technical',
  'Behavioral & HR',
  'Case-based',
  'Full Mixed Round',
];

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PeerMockScheduler: React.FC<PeerMockSchedulerProps> = ({
  profile,
  targetRole,
  companyType,
  onAskAIAssistant,
  onRecordAnalyticsSession,
  onInterviewFocusChange,
}) => {
  const [partnerFilter, setPartnerFilter] = useState<'All' | PartnerRoleType>('All');
  const [trackOnly, setTrackOnly] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFormat, setSelectedFormat] =
    useState<PeerInterviewFormat>('Full Mixed Round');

  const [scheduledSessions, setScheduledSessions] = useState<
    ScheduledPeerSession[]
  >(() => loadScheduledPeerSessions(profile.specialization, targetRole));

  // Booking modal state
  const [bookingTarget, setBookingTarget] = useState<{
    partner: PeerMentorProfile;
    slot: PartnerTimeSlot;
  } | null>(null);
  const [prepNotes, setPrepNotes] = useState<string>('');
  const [bookingBanner, setBookingBanner] = useState<string | null>(null);

  // Custom peer availability request modal
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const [customDay, setCustomDay] = useState<string>('Tomorrow');
  const [customTime, setCustomTime] = useState<string>('7:00 PM');
  const [customPartnerPref, setCustomPartnerPref] =
    useState<PartnerRoleType>('Peer');
  const [customFocus, setCustomFocus] = useState<string>('');

  // Live practice room state
  const [liveSession, setLiveSession] = useState<ScheduledPeerSession | null>(
    null
  );
  const [liveElapsedSec, setLiveElapsedSec] = useState<number>(0);
  const [cameraOn, setCameraOn] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selfScore, setSelfScore] = useState<number>(82);
  const [takeawayNote, setTakeawayNote] = useState<string>('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [rubricChecks, setRubricChecks] = useState<Record<string, boolean>>({
    structure: false,
    examples: false,
    pacing: false,
    feedbackSwap: false,
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const directory = useMemo(
    () => getPartnerDirectory(profile.specialization),
    [profile.specialization]
  );

  const rankedPartners = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return directory
      .map((partner) => ({
        partner,
        matchScore: computePartnerMatchScore(
          partner,
          profile.specialization,
          targetRole
        ),
      }))
      .filter(({ partner }) => {
        if (partnerFilter !== 'All' && partner.partnerType !== partnerFilter) {
          return false;
        }
        if (trackOnly && partner.specialization !== profile.specialization) {
          return false;
        }
        if (query) {
          const hay =
            `${partner.name} ${partner.roleTitle} ${partner.organizationOrBatch} ${partner.focusAreas.join(' ')} ${partner.specialization}`.toLowerCase();
          return hay.includes(query);
        }
        return true;
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [
    directory,
    partnerFilter,
    trackOnly,
    searchQuery,
    profile.specialization,
    targetRole,
  ]);

  const [promptSeed, setPromptSeed] = useState<number>(() => Date.now());

  const practicePrompts = useMemo(() => {
    const result = buildFreshLocalVirtualInterviewPlan({
      specialization: profile.specialization,
      targetRole,
      targetCompany: 'Peer Practice Exchange',
      companyType,
      excludeQuestions: getSeenQuestionTexts(profile.specialization, targetRole),
      sessionSeed: promptSeed,
    });
    return result.plan.slice(0, 4);
  }, [profile.specialization, targetRole, companyType, promptSeed]);

  // Persist scheduled sessions whenever modified
  useEffect(() => {
    saveScheduledPeerSessions(scheduledSessions);
  }, [scheduledSessions]);

  // Hide floating Ask AI when Live Peer Room is open
  useEffect(() => {
    onInterviewFocusChange?.(Boolean(liveSession));
  }, [liveSession, onInterviewFocusChange]);

  useEffect(() => {
    return () => {
      onInterviewFocusChange?.(false);
    };
  }, [onInterviewFocusChange]);

  // Live session timer
  useEffect(() => {
    if (!liveSession) return;
    const timer = window.setInterval(() => {
      setLiveElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [liveSession]);

  // Cleanup camera stream cleanly
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject =
        cameraOn && streamRef.current ? streamRef.current : null;
    }
  }, [cameraOn, liveSession]);

  const handleToggleCamera = async () => {
    if (cameraOn) {
      stopCamera();
      return;
    }
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera unavailable in this browser; continue via audio/notes.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      setCameraError('Camera permission declined; continuing in audio/notes mode.');
      setCameraOn(false);
    }
  };

  const handleAutoMatch = () => {
    const topMatch =
      rankedPartners[0] ||
      directory
        .map((partner) => ({
          partner,
          matchScore: computePartnerMatchScore(
            partner,
            profile.specialization,
            targetRole
          ),
        }))
        .sort((a, b) => b.matchScore - a.matchScore)[0];

    if (topMatch && topMatch.partner.availableSlots[0]) {
      setBookingTarget({
        partner: topMatch.partner,
        slot: topMatch.partner.availableSlots[0],
      });
      setPrepNotes(
        `Targeting ${targetRole} (${companyType}). Focus on ${topMatch.partner.focusAreas[0]}.`
      );
    }
  };

  const handleConfirmBooking = () => {
    if (!bookingTarget) return;
    const { partner, slot } = bookingTarget;
    const code = `PW-${partner.initials}-${Math.floor(100 + Math.random() * 899)}`;
    const newSession: ScheduledPeerSession = {
      id: `peer_sess_${Date.now()}`,
      partnerId: partner.id,
      partnerName: partner.name,
      partnerType: partner.partnerType,
      partnerOrg: partner.organizationOrBatch,
      specialization: profile.specialization,
      targetRole,
      interviewFormat: selectedFormat,
      dateIso: slot.dateIso,
      dayLabel: slot.dayLabel,
      timeLabel: slot.timeLabel,
      durationMin: slot.durationMin,
      meetingRoomCode: code,
      prepNotes:
        prepNotes.trim() ||
        `${selectedFormat} practice calibrated for ${targetRole}`,
      status: 'Scheduled',
    };

    setScheduledSessions((prev) => [newSession, ...prev]);
    setBookingTarget(null);
    setPrepNotes('');
    setBookingBanner(
      `Scheduled ${selectedFormat} session with ${partner.name} (${slot.dayLabel} at ${slot.timeLabel}).`
    );
  };

  const handleCreateCustomRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const matched =
      directory.find(
        (p) =>
          p.specialization === profile.specialization &&
          p.partnerType === customPartnerPref
      ) || directory[0];

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + (customDay === 'Today' ? 0 : 1));
    tomorrow.setHours(19, 0, 0, 0);

    const code = `PW-${matched.initials}-${Math.floor(100 + Math.random() * 899)}`;
    const newSession: ScheduledPeerSession = {
      id: `peer_req_${Date.now()}`,
      partnerId: matched.id,
      partnerName: matched.name,
      partnerType: customPartnerPref,
      partnerOrg: matched.organizationOrBatch,
      specialization: profile.specialization,
      targetRole,
      interviewFormat: selectedFormat,
      dateIso: tomorrow.toISOString(),
      dayLabel: customDay,
      timeLabel: customTime,
      durationMin: 30,
      meetingRoomCode: code,
      prepNotes:
        customFocus.trim() ||
        `${selectedFormat} mock exchange for ${targetRole}`,
      status: 'Scheduled',
    };

    setScheduledSessions((prev) => [newSession, ...prev]);
    setIsCustomModalOpen(false);
    setCustomFocus('');
    setBookingBanner(
      `Matched your ${customDay} ${customTime} request with ${matched.name} (${customPartnerPref}).`
    );
  };

  const handleCancelSession = (id: string) => {
    setScheduledSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'Cancelled' } : s))
    );
  };

  const handleCopyCode = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCodeId(id);
    window.setTimeout(() => setCopiedCodeId(null), 1600);
  };

  const handleOpenLiveRoom = (sess: ScheduledPeerSession) => {
    setPromptSeed(Date.now() ^ Math.floor(Math.random() * 100000));
    setLiveSession(sess);
    setLiveElapsedSec(0);
    setSelfScore(82);
    setTakeawayNote('');
    setCameraError(null);
    setRubricChecks({
      structure: false,
      examples: false,
      pacing: false,
      feedbackSwap: false,
    });
  };

  const handleCompleteLiveSession = () => {
    if (!liveSession) return;
    const clampedScore = Math.max(40, Math.min(100, selfScore));
    const checkedCount = Object.values(rubricChecks).filter(Boolean).length;
    const clarityScore = Math.min(100, clampedScore + (checkedCount >= 3 ? 3 : -2));
    const fluencyScore = Math.min(100, clampedScore + (checkedCount >= 2 ? 2 : -3));

    setScheduledSessions((prev) =>
      prev.map((s) =>
        s.id === liveSession.id
          ? {
              ...s,
              status: 'Completed',
              selfScore: clampedScore,
              takeawayNote:
                takeawayNote.trim() ||
                `Completed ${liveSession.durationMin}-min ${liveSession.partnerType.toLowerCase()} practice with ${liveSession.partnerName}.`,
            }
          : s
      )
    );

    if (onRecordAnalyticsSession) {
      onRecordAnalyticsSession({
        type: 'interview',
        moduleType: 'Mock Interview',
        specialization: liveSession.specialization,
        topicOrRole: `${liveSession.partnerType} Session · ${liveSession.targetRole}`,
        topicPillar: liveSession.interviewFormat,
        score: clampedScore,
        scorePercent: clampedScore,
        durationSec: Math.max(60, liveSession.durationMin * 60),
        technicalKnowledge: clampedScore,
        problemSolving: Math.min(100, clampedScore + 1),
        communicationClarity: clarityScore,
        communicationFluency: fluencyScore,
        pillarScores: {
          Technical: clampedScore,
          'Problem Solving': Math.min(100, clampedScore + 1),
          Behavioral: clarityScore,
          'Attitude-based': fluencyScore,
        },
        strongAreas:
          clampedScore >= 78
            ? [`Live ${liveSession.partnerType} Practice (${liveSession.interviewFormat})`]
            : undefined,
        weakAreas:
          clampedScore < 78
            ? [`${liveSession.interviewFormat} Pacing`]
            : undefined,
      });
    }

    stopCamera();
    setBookingBanner(
      `Logged completed session with ${liveSession.partnerName} (${clampedScore}%) to your Analytics & Streak Tracker.`
    );
    setLiveSession(null);
  };

  const upcomingSessions = scheduledSessions.filter(
    (s) => s.status === 'Scheduled'
  );
  const pastSessions = scheduledSessions.filter(
    (s) => s.status === 'Completed'
  );

  // =========================================================================
  // LIVE PEER / MENTOR PRACTICE ROOM VIEW
  // =========================================================================
  if (liveSession) {
    return (
      <div className="space-y-5">
        <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 sm:p-6 text-white space-y-5">
          {/* Room Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Live Practice Room {liveSession.meetingRoomCode}</span>
                <span aria-hidden="true">·</span>
                <span>{liveSession.partnerType} Session</span>
                <span aria-hidden="true">·</span>
                <span>{liveSession.interviewFormat}</span>
              </div>
              <h2 className="text-lg font-bold text-white mt-1">
                Practicing with {liveSession.partnerName} ({liveSession.partnerOrg})
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-mono tabular-nums text-slate-300 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
                Elapsed: {formatElapsed(liveElapsedSec)} / {liveSession.durationMin}:00
              </span>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setLiveSession(null);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>Leave Room</span>
              </button>
            </div>
          </div>

          {/* Two-Participant Video / Stage Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Partner Tile */}
            <div className="lg:col-span-6 rounded-xl bg-slate-900 border border-slate-800 min-h-[240px] p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-white">
                  {liveSession.partnerName}
                </span>
                <span>{liveSession.partnerType} · Active Stage</span>
              </div>

              <div className="my-6 flex flex-col items-center justify-center text-center space-y-2">
                <div className="w-16 h-16 rounded-full bg-indigo-950 border border-indigo-500/40 flex items-center justify-center text-lg font-bold text-indigo-200">
                  {liveSession.partnerName
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                  Prep Focus: {liveSession.prepNotes}
                </p>
              </div>

              <div className="text-xs text-slate-400 flex items-center justify-between border-t border-slate-800 pt-3">
                <span>Role: {liveSession.targetRole}</span>
                <span className="font-mono">{liveSession.meetingRoomCode}</span>
              </div>
            </div>

            {/* Candidate Self-View Tile */}
            <div className="lg:col-span-6 rounded-xl bg-slate-900 border border-slate-800 min-h-[240px] relative overflow-hidden flex flex-col justify-between">
              {cameraOn ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <div className="w-16 h-16 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-lg font-bold text-slate-200">
                    {profile.name
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="text-sm font-medium text-slate-200">
                    {profile.name} (You)
                  </div>
                  <div className="text-xs text-slate-400">
                    {cameraError || 'Enable webcam for live presence or practice via voice'}
                  </div>
                </div>
              )}

              <div className="relative z-10 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between">
                <span className="text-xs text-slate-200">
                  {cameraOn ? 'Webcam On' : 'Audio / Notes Mode'}
                </span>
                <button
                  type="button"
                  onClick={handleToggleCamera}
                  className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {cameraOn ? (
                    <>
                      <VideoOff className="w-3.5 h-3.5" />
                      <span>Cam Off</span>
                    </>
                  ) : (
                    <>
                      <Video className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Enable Cam</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Practice Prompts + Completion Scorecard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Shared Prompt Pack */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Suggested Questions for Your Live Exchange
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Take turns asking 2 questions each (~60–90 seconds per spoken answer)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  recordSeenQuestions(practicePrompts, profile.specialization, targetRole);
                  setPromptSeed(Date.now() ^ Math.floor(Math.random() * 100000));
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-indigo-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Fresh Prompts</span>
              </button>
            </div>

            <div className="space-y-3">
              {practicePrompts.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono font-semibold text-indigo-700">
                      Prompt 0{idx + 1}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 leading-relaxed">
                    "{stripCategoryPrefix(q.question)}"
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Look for: {q.expectedKeyPoints.slice(0, 2).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Rubric & Log Completion */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Peer Rubric &amp; Session Wrap-Up
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Check off completed milestones and log your score to Analytics &amp; XP
              </p>
            </div>

            <div className="space-y-2 text-xs">
              {(
                [
                  { id: 'structure', label: 'Led with structured 1-2-3 or STAR framing' },
                  { id: 'examples', label: 'Cited concrete metrics or project outcomes' },
                  { id: 'pacing', label: 'Stayed concise within ~60-90 sec target' },
                  { id: 'feedbackSwap', label: 'Exchanged constructive peer/mentor feedback' },
                ] as const
              ).map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(rubricChecks[item.id])}
                    onChange={(e) =>
                      setRubricChecks((prev) => ({
                        ...prev,
                        [item.id]: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-slate-700 font-medium">{item.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="peer-self-score"
                  className="font-semibold text-slate-700"
                >
                  Session Self / Peer Rating
                </label>
                <span className="font-mono tabular-nums font-bold text-indigo-700">
                  {selfScore}%
                </span>
              </div>
              <input
                id="peer-self-score"
                type="range"
                min={50}
                max={100}
                value={selfScore}
                onChange={(e) => setSelfScore(Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="peer-takeaway"
                className="block text-xs font-semibold text-slate-700"
              >
                Key Feedback Takeaway
              </label>
              <textarea
                id="peer-takeaway"
                rows={3}
                value={takeawayNote}
                onChange={(e) => setTakeawayNote(e.target.value)}
                placeholder="e.g., Tighten WACC definition to 20 seconds before walking through sensitivity table..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={handleCompleteLiveSession}
              className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Complete &amp; Log Practice Session</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN PEER & MENTOR SCHEDULER WORKSPACE
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Top Matching Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Peer &amp; Mentor Mock Scheduling
              </span>
              <span aria-hidden="true">·</span>
              <span>Sample Partner Directory &amp; Local Scheduling</span>
              <span aria-hidden="true">·</span>
              <span>{profile.specialization}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Match with Peers or Industry Mentors for Live Practice
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
              Book 30-minute reciprocal peer swaps or alumni mentor mock interviews calibrated for{' '}
              <strong className="text-slate-900">{targetRole}</strong> ({companyType}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsCustomModalOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-indigo-600" />
              <span>Request Custom Slot</span>
            </button>

            <button
              type="button"
              id="auto-match-partner-btn"
              onClick={handleAutoMatch}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto-Match Best Partner</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-0.5 sm:pb-0">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0">
              {(['All', 'Peer', 'Mentor'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPartnerFilter(type)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    partnerFilter === type
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {type === 'All'
                    ? 'All Partners'
                    : type === 'Peer'
                    ? 'Peers'
                    : 'Mentors'}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setTrackOnly(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  trackOnly
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {profile.specialization}
              </button>
              <button
                type="button"
                onClick={() => setTrackOnly(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  !trackOnly
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Tracks
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Interview Format"
              value={selectedFormat}
              onChange={(e) =>
                setSelectedFormat(e.target.value as PeerInterviewFormat)
              }
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {FORMAT_OPTIONS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  Format: {fmt}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search skill, name or org..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>
      </div>

      {bookingBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{bookingBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBookingBanner(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Two-Column Directory & Scheduled Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Available Peers & Mentors (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span className="font-semibold text-slate-700">
              Matched Peers &amp; Alumni Mentors
            </span>
            <span className="font-mono tabular-nums">
              {rankedPartners.length} available
            </span>
          </div>

          {rankedPartners.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800">
                No partners match those filters right now
              </p>
              <button
                type="button"
                onClick={() => {
                  setPartnerFilter('All');
                  setTrackOnly(false);
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                Show All Tracks &amp; Partners
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {rankedPartners.map(({ partner, matchScore }) => (
                <div
                  key={partner.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 ${
                          partner.partnerType === 'Mentor'
                            ? 'bg-slate-900 text-white'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}
                      >
                        {partner.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-bold text-sm text-slate-900">
                            {partner.name}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              partner.partnerType === 'Mentor'
                                ? 'text-indigo-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {partner.partnerType}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{partner.specialization}</span>
                        </div>
                        <div className="text-xs font-medium text-slate-700 mt-0.5">
                          {partner.roleTitle} — {partner.organizationOrBatch}
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 font-mono tabular-nums">
                      <span className="text-xs font-bold text-emerald-700">
                        {matchScore}% match
                      </span>
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span>
                          {partner.rating} ({partner.completedMocks} mocks)
                        </span>
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {partner.bio}
                  </p>

                  <div className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Focus: </span>
                    {partner.focusAreas.join(' · ')}
                  </div>

                  {/* Available Time Slots */}
                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {partner.availableSlots.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            setBookingTarget({ partner, slot });
                            setPrepNotes(
                              `Practicing ${selectedFormat} round for ${targetRole}`
                            );
                          }}
                          className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-xs font-medium text-slate-700 hover:text-indigo-900 transition-colors cursor-pointer font-mono tabular-nums whitespace-nowrap"
                        >
                          {slot.dayLabel} · {slot.timeLabel}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setBookingTarget({
                          partner,
                          slot: partner.availableSlots[0],
                        });
                        setPrepNotes(
                          `Practicing ${selectedFormat} round for ${targetRole}`
                        );
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Schedule</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Scheduled & Completed Sessions (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Your Scheduled Sessions
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {upcomingSessions.length} upcoming
              </span>
            </div>

            {upcomingSessions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 space-y-2">
                <p>No upcoming peer or mentor sessions scheduled yet.</p>
                <p>Pick a time slot on the left or click Auto-Match Best Partner.</p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {upcomingSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">
                          {sess.partnerName}{' '}
                          <span className="font-normal text-slate-500">
                            · {sess.partnerType}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {sess.partnerOrg}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(sess.id, sess.meetingRoomCode)
                        }
                        title="Copy live room code"
                        className="text-[11px] font-mono tabular-nums text-slate-600 hover:text-indigo-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <span>{sess.meetingRoomCode}</span>
                        {copiedCodeId === sess.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{sess.dayLabel}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        <span>
                          {sess.timeLabel} ({sess.durationMin}m)
                        </span>
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 leading-relaxed">
                      <strong className="text-slate-800">
                        {sess.interviewFormat}:
                      </strong>{' '}
                      {sess.prepNotes}
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenLiveRoom(sess)}
                        className="min-h-[36px] flex-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Join Live Room</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadCalendarInviteIcs(sess)}
                        title="Download calendar invite (.ics)"
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-500" />
                        <span>.ICS</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCancelSession(sess.id)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 text-xs font-semibold text-slate-600 hover:text-rose-700 cursor-pointer whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Completed Peer/Mentor Sessions */}
            {pastSessions.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">
                    Completed Practice Logs
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {pastSessions.length} logged
                  </span>
                </div>
                {pastSessions.slice(0, 4).map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {sess.partnerName} ({sess.interviewFormat})
                      </span>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        {sess.selfScore ?? 80}%
                      </span>
                    </div>
                    {sess.takeawayNote && (
                      <p className="text-[11px] text-slate-600 leading-snug">
                        {sess.takeawayNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ask AI Prep Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Need Peer Icebreakers or Questions?</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Generate a tailored 30-minute peer interview agenda with follow-up probes for {targetRole}.
            </p>
            <button
              type="button"
              onClick={() =>
                onAskAIAssistant(
                  `Create a structured 30-minute peer mock interview script for ${targetRole} in ${profile.specialization} (${companyType}), with 3 high-signal questions and what to look for in each answer.`
                )
              }
              className="w-full min-h-[38px] px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-xs font-semibold text-indigo-800 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Peer Agenda with Ask AI</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirm Booking Modal */}
      {bookingTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Peer or Mentor Mock Session"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs font-semibold text-indigo-700">
                  Confirm Live Practice Slot
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {bookingTarget.partner.name} · {bookingTarget.partner.partnerType}
                </h3>
                <p className="text-xs text-slate-500">
                  {bookingTarget.partner.roleTitle} ({bookingTarget.partner.organizationOrBatch})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingTarget(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Select Available Slot
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {bookingTarget.partner.availableSlots.map((slot) => {
                    const active = bookingTarget.slot.id === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() =>
                          setBookingTarget((prev) =>
                            prev ? { ...prev, slot } : null
                          )
                        }
                        className={`p-2.5 rounded-xl border text-left font-mono tabular-nums flex items-center justify-between cursor-pointer ${
                          active
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-950 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>
                          {slot.dayLabel} · {slot.timeLabel}
                        </span>
                        <span>{slot.durationMin} min</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-format-select"
                  className="block font-semibold text-slate-700 mb-1"
                >
                  Interview Format
                </label>
                <select
                  id="booking-format-select"
                  value={selectedFormat}
                  onChange={(e) =>
                    setSelectedFormat(e.target.value as PeerInterviewFormat)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  {FORMAT_OPTIONS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="booking-prep-notes"
                  className="block font-semibold text-slate-700 mb-1"
                >
                  Practice Focus &amp; Notes
                </label>
                <textarea
                  id="booking-prep-notes"
                  rows={3}
                  value={prepNotes}
                  onChange={(e) => setPrepNotes(e.target.value)}
                  placeholder="Share specific topics or weak areas you want feedback on..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookingTarget(null)}
                className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBooking}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Booking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request Custom Slot Modal */}
      {isCustomModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request Custom Practice Slot"
        >
          <form
            onSubmit={handleCreateCustomRequest}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Post Preferred Practice Slot
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Auto-match with an available {profile.specialization} partner at your preferred time
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Preferred Day
                  </label>
                  <select
                    value={customDay}
                    onChange={(e) => setCustomDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold text-slate-800"
                  >
                    <option value="Today">Today</option>
                    <option value="Tomorrow">Tomorrow</option>
                    <option value="This Weekend">This Weekend</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Preferred Time
                  </label>
                  <select
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold text-slate-800"
                  >
                    <option value="5:30 PM">5:30 PM</option>
                    <option value="7:00 PM">7:00 PM</option>
                    <option value="8:30 PM">8:30 PM</option>
                    <option value="10:30 AM">10:30 AM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Partner Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Peer', 'Mentor'] as const).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setCustomPartnerPref(pt)}
                      className={`py-2 rounded-xl border font-semibold cursor-pointer ${
                        customPartnerPref === pt
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-900'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Practice Focus
                </label>
                <input
                  type="text"
                  value={customFocus}
                  onChange={(e) => setCustomFocus(e.target.value)}
                  placeholder={`e.g., ${targetRole} technical + STAR conflict round`}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[38px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                Match &amp; Schedule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
