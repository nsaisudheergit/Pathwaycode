import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { StudentProfile, SpecializationType, SkillCategoryData } from '../types';
import { SPECIALIZATIONS, getDefaultSkillsForSpecialization } from '../data/specializationData';

interface StudentProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: StudentProfile;
  onUpdateProfile: (updater: (prev: StudentProfile) => StudentProfile) => void;
}

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  onUpdateProfile,
}) => {
  const [fullName, setFullName] = useState(profile.name);
  const [course, setCourse] = useState(profile.course || profile.degree || '');
  const [specialization, setSpecialization] = useState<SpecializationType>(profile.specialization);
  const [gradYear, setGradYear] = useState<number | string>(profile.graduationYear || 2026);
  const [targetRole, setTargetRole] = useState(profile.targetRole);
  const [isSaved, setIsSaved] = useState(false);

  // Sync state whenever modal opens or profile changes
  useEffect(() => {
    if (isOpen) {
      const meta = SPECIALIZATIONS.find((s) => s.id === profile.specialization) || SPECIALIZATIONS[0];
      setFullName(profile.name);
      setCourse(profile.course || profile.degree || '');
      setSpecialization(profile.specialization);
      setGradYear(profile.graduationYear || 2026);
      setTargetRole(
        meta.roles.includes(profile.targetRole) ? profile.targetRole : meta.roles[0] || ''
      );
      setIsSaved(false);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  // Selected specialization metadata & dynamic roles
  const currentSpecMeta = SPECIALIZATIONS.find((s) => s.id === specialization) || SPECIALIZATIONS[0];

  const handleSpecializationChange = (newSpec: SpecializationType) => {
    setSpecialization(newSpec);
    const meta = SPECIALIZATIONS.find((s) => s.id === newSpec) || SPECIALIZATIONS[0];
    if (meta.roles.length > 0) {
      if (!meta.roles.includes(targetRole)) {
        setTargetRole(meta.roles[0]);
      }
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const specChanged = specialization !== profile.specialization;

    onUpdateProfile((prev) => {
      const newSkills = specChanged ? getDefaultSkillsForSpecialization(specialization) : prev.skills;
      const skillScores = (Object.values(newSkills) as SkillCategoryData[]).map((s) => s.score);
      const avgSkill = Math.round(skillScores.reduce((a, b) => a + b, 0) / (skillScores.length || 1));
      const academicScore = prev.academicScore || 82;
      const interviewReadiness = prev.interviewReadinessScore || 78;
      const placementReadinessScore = Math.round(avgSkill * 0.45 + academicScore * 0.25 + interviewReadiness * 0.3);

      return {
        ...prev,
        name: fullName.trim() || prev.name,
        course: course.trim() || prev.course || 'PGDM',
        degree: course.trim() || prev.degree,
        specialization,
        graduationYear: Number(gradYear) || 2026,
        targetRole: targetRole || currentSpecMeta.roles[0] || prev.targetRole,
        skills: newSkills,
        overallSkillScore: avgSkill,
        placementReadinessScore,
      };
    });

    try {
      localStorage.setItem('pathway_profile_completed', 'true');
    } catch {
      // ignore storage failures
    }

    setIsSaved(true);
    setTimeout(() => {
      setIsSaved(false);
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 animate-fadeIn relative max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Close Modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-5 pr-8">
          <h2 className="text-xl font-bold text-slate-900">Personal Information</h2>
        </div>

        {/* Personal Information Modal Form */}
        <form id="profile-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              id="fullName"
              placeholder="Enter full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
              required
            />
          </div>

          <div>
            <label htmlFor="course" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Course
            </label>
            <input
              type="text"
              id="course"
              placeholder="e.g., B.Com / PGDM"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
            />
          </div>

          <div>
            <label htmlFor="specialization" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Specialization
            </label>
            <select
              id="specialization"
              value={specialization}
              onChange={(e) => handleSpecializationChange(e.target.value as SpecializationType)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer transition-all"
            >
              {SPECIALIZATIONS.map((spec) => (
                <option key={spec.id} value={spec.id}>
                  {spec.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="gradYear" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Graduation Year
            </label>
            <input
              type="number"
              id="gradYear"
              placeholder="2026"
              value={gradYear}
              onChange={(e) => setGradYear(e.target.value)}
              min="2020"
              max="2035"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
            />
          </div>

          <div>
            <label htmlFor="targetRole" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Primary Target Placement Role
            </label>
            <select
              id="targetRole"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer transition-all"
            >
              {currentSpecMeta.roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-sm font-semibold cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="save-profile-btn"
              className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
            >
              {isSaved ? <Check className="w-4 h-4" /> : null}
              <span>{isSaved ? 'Saved!' : 'Save'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
