import { SpecializationType } from '../types';
import { SPECIALIZATIONS } from './specializationData';

export type PartnerRoleType = 'Peer' | 'Mentor';

export type PeerInterviewFormat =
  | 'Technical'
  | 'Behavioral & HR'
  | 'Case-based'
  | 'Full Mixed Round';

export interface PartnerTimeSlot {
  id: string;
  dayLabel: string;
  dateIso: string;
  timeLabel: string;
  durationMin: number;
}

export interface PeerMentorProfile {
  id: string;
  name: string;
  initials: string;
  partnerType: PartnerRoleType;
  specialization: SpecializationType;
  roleTitle: string;
  organizationOrBatch: string;
  experienceSummary: string;
  rating: number;
  completedMocks: number;
  focusAreas: string[];
  bio: string;
  availableSlots: PartnerTimeSlot[];
}

export interface ScheduledPeerSession {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerType: PartnerRoleType;
  partnerOrg: string;
  specialization: SpecializationType;
  targetRole: string;
  interviewFormat: PeerInterviewFormat;
  dateIso: string;
  dayLabel: string;
  timeLabel: string;
  durationMin: number;
  meetingRoomCode: string;
  prepNotes: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  selfScore?: number;
  takeawayNote?: string;
}

const PEER_SESSIONS_STORAGE_KEY = 'pathway_peer_mock_sessions_v1';

function futureDaySlot(daysAhead: number, hour24: number, minute = 0): {
  dateIso: string;
  dayLabel: string;
  timeLabel: string;
} {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour24, minute, 0, 0);
  const dayLabel =
    daysAhead === 0
      ? 'Today'
      : daysAhead === 1
      ? 'Tomorrow'
      : d.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
  const timeLabel = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return {
    dateIso: d.toISOString(),
    dayLabel,
    timeLabel,
  };
}

function buildSlotsForPartner(seedIndex: number): PartnerTimeSlot[] {
  const offsets = [
    { days: 1, hr: 18 + (seedIndex % 2), min: 0 },
    { days: 2, hr: 19 + (seedIndex % 2), min: 30 },
    { days: 4, hr: 11 + (seedIndex % 4), min: 0 },
  ];
  return offsets.map((o, idx) => {
    const slot = futureDaySlot(o.days, o.hr, o.min);
    return {
      id: `slot_${seedIndex}_${idx}`,
      dayLabel: slot.dayLabel,
      dateIso: slot.dateIso,
      timeLabel: slot.timeLabel,
      durationMin: 30,
    };
  });
}

const CORE_PARTNER_DIRECTORY: Omit<PeerMentorProfile, 'availableSlots'>[] = [
  // Finance
  {
    id: 'pm_fin_mentor_1',
    name: 'Rohan Kulkarni',
    initials: 'RK',
    partnerType: 'Mentor',
    specialization: 'Finance',
    roleTitle: 'Senior FP&A Associate',
    organizationOrBatch: 'Deloitte Advisory · Class of 2023 Alumnus',
    experienceSummary: '3 yrs FP&A & Corporate Valuation',
    rating: 4.9,
    completedMocks: 38,
    focusAreas: ['3-Statement Walkthroughs', 'DCF & WACC', 'Variance Analysis'],
    bio: 'Helps final-year management students structure concise 60-second finance answers and avoid common DCF pitfalls.',
  },
  {
    id: 'pm_fin_peer_1',
    name: 'Ananya Sharma',
    initials: 'AS',
    partnerType: 'Peer',
    specialization: 'Finance',
    roleTitle: 'Financial Analyst Candidate',
    organizationOrBatch: 'PGDM 2026 · Finance Club Co-Lead',
    experienceSummary: 'Cleared 2 summer IB/FP&A shortlists',
    rating: 4.7,
    completedMocks: 14,
    focusAreas: ['Corporate Finance', 'Excel Modeling', 'Behavioral STAR'],
    bio: 'Looking for 30-minute reciprocal technical + HR mock swaps ahead of campus placement week.',
  },
  // Business Analytics
  {
    id: 'pm_ba_mentor_1',
    name: 'Meera Krishnan',
    initials: 'MK',
    partnerType: 'Mentor',
    specialization: 'Business Analytics',
    roleTitle: 'Lead Analytics Consultant',
    organizationOrBatch: 'ZS Associates · Alumni Mentor',
    experienceSummary: '4 yrs SQL, BI & Experimentation',
    rating: 4.9,
    completedMocks: 44,
    focusAreas: ['SQL Window Functions', 'A/B Testing', 'Executive Storytelling'],
    bio: 'Coaches candidates on translating SQL/Python analysis into crisp business recommendations for consulting panels.',
  },
  {
    id: 'pm_ba_peer_1',
    name: 'Kabir Mehta',
    initials: 'KM',
    partnerType: 'Peer',
    specialization: 'Business Analytics',
    roleTitle: 'Business Analyst Candidate',
    organizationOrBatch: 'PGDM 2026 · Analytics Guild',
    experienceSummary: 'Built 4 Power BI & Churn case decks',
    rating: 4.6,
    completedMocks: 11,
    focusAreas: ['Data Interpretation', 'KPI Trees', 'Case Diagnostics'],
    bio: 'Available weekday evenings for live SQL whiteboard and profitability case mock exchanges.',
  },
  // Marketing
  {
    id: 'pm_mkt_mentor_1',
    name: 'Siddharth Nair',
    initials: 'SN',
    partnerType: 'Mentor',
    specialization: 'Marketing',
    roleTitle: 'Brand Manager',
    organizationOrBatch: 'ITC FMCG · Placement Mentor',
    experienceSummary: '5 yrs Brand Strategy & GTM',
    rating: 4.8,
    completedMocks: 29,
    focusAreas: ['GTM Launches', 'CAC / LTV Economics', 'Brand Positioning'],
    bio: 'Simulates FMCG management trainee interviews with real consumer funnel trade-offs and campaign critiques.',
  },
  {
    id: 'pm_mkt_peer_1',
    name: 'Tanvi Deshmukh',
    initials: 'TD',
    partnerType: 'Peer',
    specialization: 'Marketing',
    roleTitle: 'Growth Marketing Candidate',
    organizationOrBatch: 'PGDM 2026 · Marketing Cell',
    experienceSummary: 'Summer intern at B2C D2C brand',
    rating: 4.7,
    completedMocks: 12,
    focusAreas: ['Digital Funnels', 'Consumer Insights', 'HR Fit'],
    bio: 'Practicing structured 4Ps and attribution questions for corporate & startup marketing drives.',
  },
  // HR
  {
    id: 'pm_hr_mentor_1',
    name: 'Priya Menon',
    initials: 'PM',
    partnerType: 'Mentor',
    specialization: 'Human Resources (HR)',
    roleTitle: 'HR Business Partner',
    organizationOrBatch: 'Tata Group · Alumni Mentor',
    experienceSummary: '4 yrs Talent & Org Design',
    rating: 4.9,
    completedMocks: 31,
    focusAreas: ['People Analytics', 'Conflict Escalations', 'Competency STAR'],
    bio: 'Guides HR candidates on balancing empathy with measurable attrition and productivity metrics.',
  },
  // Operations & Supply Chain
  {
    id: 'pm_ops_mentor_1',
    name: 'Vikramaditya Rao',
    initials: 'VR',
    partnerType: 'Mentor',
    specialization: 'Operations Management',
    roleTitle: 'Operations Strategy Lead',
    organizationOrBatch: 'Amazon Ops · Alumni Mentor',
    experienceSummary: '4 yrs Lean Six Sigma & Fulfillment',
    rating: 4.8,
    completedMocks: 26,
    focusAreas: ['Bottleneck Math', 'Lean & Six Sigma', 'SLA Escalations'],
    bio: 'Drills practical throughput, capacity planning, and root-cause operational questions.',
  },
  {
    id: 'pm_scm_peer_1',
    name: 'Neha Verma',
    initials: 'NV',
    partnerType: 'Peer',
    specialization: 'Supply Chain Management',
    roleTitle: 'Supply Chain Analyst Candidate',
    organizationOrBatch: 'PGDM 2026 · Ops & SCM Forum',
    experienceSummary: 'Completed S&OP capstone project',
    rating: 4.6,
    completedMocks: 9,
    focusAreas: ['Safety Stock', 'S&OP Trade-offs', 'Vendor KPIs'],
    bio: 'Up for quick 30-minute reciprocal supply chain case and situational interview practice.',
  },
  // Software Engineering & Tech
  {
    id: 'pm_tech_mentor_1',
    name: 'Arjun Subramanian',
    initials: 'AS',
    partnerType: 'Mentor',
    specialization: 'Software Engineering & Tech',
    roleTitle: 'SDE-2 · Platform Engineering',
    organizationOrBatch: 'Atlassian · Alumni Mentor',
    experienceSummary: '4 yrs Distributed Systems & APIs',
    rating: 4.9,
    completedMocks: 41,
    focusAreas: ['System Design', 'Clean APIs & DBs', 'Behavioral Ownership'],
    bio: 'Runs realistic entry-level SDE technical walkthroughs and project deep-dive mock interviews.',
  },
  {
    id: 'pm_tech_peer_1',
    name: 'Ishaan Gupta',
    initials: 'IG',
    partnerType: 'Peer',
    specialization: 'Software Engineering & Tech',
    roleTitle: 'Software Engineer Candidate',
    organizationOrBatch: 'Class of 2026 · Dev Circle',
    experienceSummary: 'Full-stack TypeScript & SQL builder',
    rating: 4.7,
    completedMocks: 15,
    focusAreas: ['DSA Reasoning', 'API Trade-offs', 'STAR Stories'],
    bio: 'Looking to swap 30-minute coding/architecture explanation mocks with fellow tech candidates.',
  },
  // Product & Consulting
  {
    id: 'pm_pm_mentor_1',
    name: 'Divya Krishnan',
    initials: 'DK',
    partnerType: 'Mentor',
    specialization: 'Product Management',
    roleTitle: 'Product Manager',
    organizationOrBatch: 'Razorpay · Alumni Mentor',
    experienceSummary: '4 yrs Fintech Product & Growth',
    rating: 4.9,
    completedMocks: 35,
    focusAreas: ['Product Sense', 'North Star Metrics', 'RCA & Trade-offs'],
    bio: 'Focuses on structured user-segmentation, prioritization frameworks, and crisp metric diagnosis.',
  },
  {
    id: 'pm_cons_mentor_1',
    name: 'Aditya Sen',
    initials: 'AS',
    partnerType: 'Mentor',
    specialization: 'Management Consulting & Strategy',
    roleTitle: 'Consultant',
    organizationOrBatch: 'Bain & Company · Alumni Mentor',
    experienceSummary: '3 yrs Commercial Strategy Cases',
    rating: 4.9,
    completedMocks: 48,
    focusAreas: ['Profitability Cases', 'Market Entry', 'MECE Issue Trees'],
    bio: 'Conducts authentic 30-minute consulting case drills with structured synthesis feedback.',
  },
];

export function getPartnerDirectory(
  activeSpecialization: SpecializationType
): PeerMentorProfile[] {
  const withSlots: PeerMentorProfile[] = CORE_PARTNER_DIRECTORY.map(
    (entry, idx) => ({
      ...entry,
      availableSlots: buildSlotsForPartner(idx + 1),
    })
  );

  // Guarantee at least one Mentor and one Peer specifically for the active specialization
  const hasSpecPeer = withSlots.some(
    (p) => p.specialization === activeSpecialization && p.partnerType === 'Peer'
  );
  const hasSpecMentor = withSlots.some(
    (p) => p.specialization === activeSpecialization && p.partnerType === 'Mentor'
  );

  const specMeta =
    SPECIALIZATIONS.find((s) => s.id === activeSpecialization) || SPECIALIZATIONS[0];
  const subjects = specMeta.subjects || ['Core Concepts', 'Applied Strategy'];
  const primaryRole = specMeta.roles[0] || 'Analyst';

  if (!hasSpecMentor) {
    withSlots.unshift({
      id: `pm_dyn_mentor_${activeSpecialization.replace(/\W+/g, '_').toLowerCase()}`,
      name: 'Nandini Iyer',
      initials: 'NI',
      partnerType: 'Mentor',
      specialization: activeSpecialization,
      roleTitle: `Lead ${primaryRole}`,
      organizationOrBatch: `${specMeta.title} Industry Alumni Mentor`,
      experienceSummary: `4 yrs ${specMeta.title} Practice`,
      rating: 4.8,
      completedMocks: 27,
      focusAreas: [subjects[0], subjects[1] || 'Case Framing', 'Executive Delivery'],
      bio: `Coaches ${specMeta.title} candidates on structured technical walkthroughs and realistic company-level scenarios.`,
      availableSlots: buildSlotsForPartner(20),
    });
  }

  if (!hasSpecPeer) {
    withSlots.unshift({
      id: `pm_dyn_peer_${activeSpecialization.replace(/\W+/g, '_').toLowerCase()}`,
      name: 'Siddhant Joshi',
      initials: 'SJ',
      partnerType: 'Peer',
      specialization: activeSpecialization,
      roleTitle: `${primaryRole} Candidate`,
      organizationOrBatch: `Class of 2026 · ${specMeta.title} Study Group`,
      experienceSummary: 'Preparing for campus placement interviews',
      rating: 4.7,
      completedMocks: 10,
      focusAreas: [subjects[0], subjects[2] || 'Scenario Questions', '60s Concise Answers'],
      bio: `Available for reciprocal 30-minute ${specMeta.title} peer mock sessions with structured feedback exchange.`,
      availableSlots: buildSlotsForPartner(21),
    });
  }

  return withSlots;
}

export function computePartnerMatchScore(
  partner: PeerMentorProfile,
  activeSpecialization: SpecializationType,
  targetRole: string
): number {
  let score = 74;
  if (partner.specialization === activeSpecialization) {
    score += 18;
  }
  const roleTokens = targetRole
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 3);
  const partnerText = `${partner.roleTitle} ${partner.focusAreas.join(' ')}`.toLowerCase();
  const tokenHits = roleTokens.filter((tok) => partnerText.includes(tok)).length;
  score += Math.min(5, tokenHits * 2);
  if (partner.partnerType === 'Mentor') score += 2;
  return Math.min(98, score);
}

export function loadScheduledPeerSessions(
  activeSpecialization: SpecializationType,
  targetRole: string
): ScheduledPeerSession[] {
  try {
    const raw = localStorage.getItem(PEER_SESSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Unable to load scheduled peer sessions:', err);
  }

  const directory = getPartnerDirectory(activeSpecialization);
  const bestMentor =
    directory.find(
      (p) => p.specialization === activeSpecialization && p.partnerType === 'Mentor'
    ) || directory[0];
  const slot = bestMentor.availableSlots[0];

  const seed: ScheduledPeerSession[] = [
    {
      id: `peer_seed_${Date.now()}`,
      partnerId: bestMentor.id,
      partnerName: bestMentor.name,
      partnerType: bestMentor.partnerType,
      partnerOrg: bestMentor.organizationOrBatch,
      specialization: bestMentor.specialization,
      targetRole: targetRole || bestMentor.roleTitle,
      interviewFormat: 'Full Mixed Round',
      dateIso: slot.dateIso,
      dayLabel: slot.dayLabel,
      timeLabel: slot.timeLabel,
      durationMin: slot.durationMin,
      meetingRoomCode: `PW-${bestMentor.initials}-402`,
      prepNotes: `Focus on concise 60-second structure and ${bestMentor.focusAreas[0]}.`,
      status: 'Scheduled',
    },
  ];
  saveScheduledPeerSessions(seed);
  return seed;
}

export function saveScheduledPeerSessions(
  sessions: ScheduledPeerSession[]
): void {
  try {
    localStorage.setItem(PEER_SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
  } catch (err) {
    console.warn('Unable to persist scheduled peer sessions:', err);
  }
}

export function downloadCalendarInviteIcs(session: ScheduledPeerSession): void {
  const start = new Date(session.dateIso);
  const end = new Date(start.getTime() + session.durationMin * 60000);

  const toIcsUtc = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PathWay AI//Peer Mock Interview//EN',
    'BEGIN:VEVENT',
    `UID:${session.id}@pathway-ai`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:PathWay Mock Interview (${session.interviewFormat}) with ${session.partnerName}`,
    `DESCRIPTION:Specialization: ${session.specialization} | Target Role: ${session.targetRole} | Room Code: ${session.meetingRoomCode} | Notes: ${session.prepNotes || 'Live practice exchange'}`,
    `LOCATION:PathWay Live Room ${session.meetingRoomCode}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PathWay_Mock_${session.meetingRoomCode}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
