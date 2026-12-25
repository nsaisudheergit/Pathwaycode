export type SpecializationType =
  | 'Software Engineering & Tech'
  | 'AI & Data Science'
  | 'Product Management'
  | 'Finance & FinTech'
  | 'Marketing & Growth'
  | 'Business Analytics'
  | 'Human Resources & People Ops'
  | 'UI/UX & Product Design'
  | 'Management Consulting & Strategy'
  | 'Healthcare & Life Sciences'
  | 'Finance'
  | 'Marketing'
  | 'Human Resources (HR)'
  | 'Agri-Business Management'
  | 'Healthcare Management'
  | 'Supply Chain Management'
  | 'Operations Management';

export type StudentNavTab =
  | 'dashboard'
  | 'quiz'
  | 'interview'
  | 'guidance'
  | 'analytics';

export type SkillName = string;

export interface SubSkill {
  name: string;
  score: number; // 0-100
  weight: number;
}

export interface SkillCategoryData {
  name: string;
  score: number; // 0-100
  benchmark: number; // Benchmark score for target role (e.g. 80)
  strengths: string[];
  weaknesses: string[];
  subSkills: SubSkill[];
  lastAssessedDate: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  college: string;
  degree: string;
  course?: string;
  specialization: SpecializationType;
  targetRole: string;
  graduationYear: number;
  cgpa?: number;
  academicScore: number; // 0-100
  overallSkillScore: number; // 0-100
  interviewReadinessScore: number; // 0-100
  placementReadinessScore: number; // 0-100 overall composite
  placementStatus: 'Building Foundations' | 'Placement Ready' | 'Highly Competitive';
  skills: Record<string, SkillCategoryData>;
  completedQuizzesCount: number;
  completedInterviewsCount: number;
  questionsAskedCount: number;
}

export type QuizSubject = string;

export interface QuizQuestion {
  id: string;
  specialization?: SpecializationType;
  subject: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  questionType?: 'Conceptual' | 'Numerical' | 'Case-based' | 'MCQ';
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  keyTakeaway?: string;
  formula?: string;
}

export interface QuizResult {
  id: string;
  specialization?: SpecializationType;
  subject: string;
  topic: string;
  difficulty: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  date: string;
  answers: {
    questionId: string;
    question: string;
    options: string[];
    userSelected: number;
    correctAnswer: number;
    isCorrect: boolean;
    explanation: string;
  }[];
  skillImpactSummary?: string;
  weakTopics?: string[];
}

export type InterviewType = 'HR' | 'Technical' | 'Situational' | 'Case-based';

export type TargetCompanyType =
  | 'Big 4 & Consulting'
  | 'Corporate / MNC'
  | 'Domain Specialists / Industry Leaders'
  | 'Startups';

export interface InterviewQuestionItem {
  id: string;
  specialization?: SpecializationType;
  type: InterviewType;
  role: string;
  title: string;
  question: string;
  promptContext: string;
  expectedKeyPoints: string[];
  modelAnswer: string;
}

export interface InterviewEvaluationResult {
  score: number; // 0 - 100
  grade: 'A+' | 'A' | 'B+' | 'B' | 'C' | 'Needs Work';
  summary: string;
  strengths: string[];
  areasForImprovement: string[];
  recruiterKeyPoints?: string[];
  benchmarkModelResponse: string;
  rubricScores: {
    technicalAccuracy: number; // 0-10
    structureAndClarity: number; // 0-10
    commercialAwareness: number; // 0-10
    depthOfExamples: number; // 0-10
  };
}

export interface SavedInterviewRecord {
  id: string;
  date: string;
  specialization?: SpecializationType;
  type: InterviewType;
  role: string;
  question: string;
  studentAnswer: string;
  evaluation: InterviewEvaluationResult;
}

export type VirtualQuestionCategory =
  | 'Technical'
  | 'Scenario-based'
  | 'Attitude-based'
  | 'Placement & Company'
  | 'Conceptual';

export interface VirtualInterviewQuestion {
  id: string;
  questionNumber: number;
  category: VirtualQuestionCategory;
  title: string;
  question: string;
  promptContext: string;
  expectedKeyPoints: string[];
  modelAnswer: string;
  companyContext?: string;
  recommendedSeconds: number;
}

export interface VirtualQuestionAttempt {
  questionId: string;
  questionNumber: number;
  category: VirtualQuestionCategory;
  title: string;
  question: string;
  answer: string;
  timeSpentSeconds: number;
  evaluation: InterviewEvaluationResult;
}

export interface CareerPathOption {
  id: string;
  specialization?: SpecializationType;
  title: string;
  matchScore: number; // 0-100
  description: string;
  averageStartingSalary: string;
  topEmployers: string[];
  coreCompetencies: string[];
  skillGap: string;
  typicalProgression: string;
  requiredCertifications?: string[];
}

export interface SkillRecommendation {
  id: string;
  title: string;
  category: string;
  priority: 'High' | 'Medium' | 'Low';
  estimatedHours: number;
  status: 'Not Started' | 'In Progress' | 'Completed';
  whyItMatters: string;
  recommendedActions: string[];
  linkedTopic: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  category?: string;
  suggestedFollowups?: string[];
}

export interface LearningHubModule {
  id: string;
  specialization: SpecializationType;
  title: string;
  subject: string;
  description: string;
  difficulty: 'Core' | 'Advanced' | 'Applied';
  keyConcepts: {
    title: string;
    description: string;
    frameworkOrFormula?: string;
  }[];
  interviewFocusQuestions: {
    question: string;
    modelKeyPoints: string;
  }[];
  quizTopicLink: string;
}

export interface OpportunityListing {
  id: string;
  company: string;
  logoColor: string;
  role: string;
  specialization: SpecializationType;
  type: 'Internship' | 'Final Placement';
  location: string;
  stipendOrSalary: string;
  minCgpa: number;
  applicationDeadline: string;
  openings: number;
  requiredSkills: { skill: string; minScore: number }[];
  recruitmentProcess: string[];
  description: string;
  preparationAdvice: string[];
  isFeatured?: boolean;
}

export type AnalyticsModuleType =
  | 'Practice Quiz'
  | 'Mock Interview'
  | 'Virtual Interview'
  | 'AI Tutor Drill';

export type AnalyticsTimeframe = 'daily' | 'weekly' | 'monthly';

export type SessionRecordType = 'quiz' | 'interview';

export type InterviewPillarName =
  | 'Technical'
  | 'Problem Solving'
  | 'Behavioral'
  | 'Attitude-based';

export interface TopicBreakdownEntry {
  topic: string;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export type InterviewPillarScores = Partial<Record<InterviewPillarName, number>>;

export interface AnalyticsSessionRecord {
  id: string;
  type: SessionRecordType;
  dateIso: string;
  timestamp: string;
  moduleType: AnalyticsModuleType;
  specialization: SpecializationType;
  topicOrRole: string;
  topicPillar?: string;
  score: number;
  scorePercent: number;
  accuracyPct?: number;
  durationSec: number;
  technicalKnowledge: number;
  problemSolving: number;
  communicationClarity: number;
  communicationFluency: number;
  topicBreakdown?: TopicBreakdownEntry[];
  pillarScores?: InterviewPillarScores;
  strongAreas?: string[];
  weakAreas?: string[];
  isStarterBaseline?: boolean;
}

export type NewSessionHistoryInput = Omit<
  AnalyticsSessionRecord,
  'id' | 'dateIso' | 'timestamp' | 'type' | 'scorePercent' | 'durationSec'
> & {
  type?: SessionRecordType;
  scorePercent?: number;
  durationSec?: number;
  dateIso?: string;
  timestamp?: string;
};

