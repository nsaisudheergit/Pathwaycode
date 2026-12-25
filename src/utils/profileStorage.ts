import { SkillCategoryData, SpecializationType, StudentProfile } from '../types';
import {
  getDefaultSkillsForSpecialization,
  SPECIALIZATIONS,
} from '../data/specializationData';

export const PROFILE_STORAGE_KEY = 'careerbridge_profile_data';
export const PROFILE_COMPLETED_FLAG_KEY = 'pathway_profile_completed';

export function isProfileOnboardingCompleted(): boolean {
  try {
    return localStorage.getItem(PROFILE_COMPLETED_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markProfileOnboardingCompleted(completed: boolean): void {
  try {
    localStorage.setItem(PROFILE_COMPLETED_FLAG_KEY, completed ? 'true' : 'false');
  } catch {
    // ignore storage failures
  }
}

export function createFreshStudentProfile(
  name: string,
  specialization: SpecializationType
): StudentProfile {
  const specMeta =
    SPECIALIZATIONS.find((s) => s.id === specialization) || SPECIALIZATIONS[0];
  const skills = getDefaultSkillsForSpecialization(specMeta.id);
  const skillValues = Object.values(skills) as SkillCategoryData[];
  const avgSkill =
    skillValues.length > 0
      ? Math.round(
          skillValues.reduce((sum, s) => sum + s.score, 0) / skillValues.length
        )
      : 74;

  const academicScore = 82;
  const interviewReadinessScore = 76;
  const placementReadinessScore = Math.round(
    avgSkill * 0.45 + academicScore * 0.25 + interviewReadinessScore * 0.3
  );

  return {
    id: `std_${Date.now().toString(36)}`,
    name: name.trim(),
    email: '',
    college: 'PathWay Learning Track',
    degree: 'PGDM',
    course: 'PGDM',
    specialization: specMeta.id,
    targetRole: specMeta.roles[0] || 'Financial Analyst (FP&A)',
    graduationYear: 2026,
    academicScore,
    overallSkillScore: avgSkill,
    interviewReadinessScore,
    placementReadinessScore,
    placementStatus:
      placementReadinessScore >= 85
        ? 'Highly Competitive'
        : placementReadinessScore >= 75
        ? 'Placement Ready'
        : 'Building Foundations',
    completedQuizzesCount: 0,
    completedInterviewsCount: 0,
    questionsAskedCount: 0,
    skills,
  };
}

export function loadSavedStudentProfile(): StudentProfile | null {
  if (!isProfileOnboardingCompleted()) {
    return null;
  }
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    if (!parsed || typeof parsed.name !== 'string' || !parsed.name.trim()) {
      return null;
    }
    const specExists = SPECIALIZATIONS.some((s) => s.id === parsed.specialization);
    const specialization: SpecializationType = specExists
      ? (parsed.specialization as SpecializationType)
      : 'Finance';
    const specMeta =
      SPECIALIZATIONS.find((s) => s.id === specialization) || SPECIALIZATIONS[0];
    const validTargetRole =
      parsed.targetRole && specMeta.roles.includes(parsed.targetRole)
        ? parsed.targetRole
        : specMeta.roles[0];
    const skills =
      parsed.skills && Object.keys(parsed.skills).length > 0
        ? parsed.skills
        : getDefaultSkillsForSpecialization(specialization);

    return {
      ...createFreshStudentProfile(parsed.name, specialization),
      ...parsed,
      name: parsed.name.trim(),
      specialization,
      targetRole: validTargetRole,
      skills,
    };
  } catch (err) {
    console.warn('Failed to load saved student profile:', err);
    return null;
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch (err) {
    console.warn('Failed to persist student profile:', err);
  }
}
