import React, { useState } from 'react';
import { GraduationCap, ArrowRight, CheckCircle2, Layers, User } from 'lucide-react';
import { SpecializationType } from '../types';
import { SPECIALIZATIONS } from '../data/specializationData';

interface FirstTimeSetupCardProps {
  onCompleteSetup: (data: {
    name: string;
    specialization: SpecializationType;
  }) => void;
}

const PRIORITY_TRACK_ORDER: SpecializationType[] = [
  'Finance',
  'Business Analytics',
  'Marketing',
  'Human Resources (HR)',
  'Management Consulting & Strategy',
  'Product Management',
  'Software Engineering & Tech',
  'AI & Data Science',
  'Operations Management',
  'Supply Chain Management',
  'UI/UX & Product Design',
  'Healthcare Management',
  'Agri-Business Management',
];

export const FirstTimeSetupCard: React.FC<FirstTimeSetupCardProps> = ({
  onCompleteSetup,
}) => {
  const [name, setName] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] =
    useState<SpecializationType>('Finance');
  const [errorMsg, setErrorMsg] = useState('');

  const orderedSpecializations = React.useMemo(() => {
    const byId = new Map(SPECIALIZATIONS.map((s) => [s.id, s]));
    const ordered = PRIORITY_TRACK_ORDER.map((id) => byId.get(id)).filter(
      (s): s is (typeof SPECIALIZATIONS)[number] => Boolean(s)
    );
    const remaining = SPECIALIZATIONS.filter(
      (s) => !PRIORITY_TRACK_ORDER.includes(s.id)
    );
    return [...ordered, ...remaining];
  }, []);

  const selectedMeta =
    orderedSpecializations.find((s) => s.id === selectedSpecialization) ||
    orderedSpecializations[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your name to personalize your workspace.');
      return;
    }
    setErrorMsg('');
    onCompleteSetup({
      name: trimmed,
      specialization: selectedSpecialization,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 sm:px-6 py-8 sm:py-12">
      <div className="max-w-2xl w-full mx-auto space-y-6">
        {/* Compact Brand Header */}
        <div className="flex items-center justify-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">
            PathWay AI
          </span>
        </div>

        {/* Clean Onboarding Setup Card */}
        <section
          aria-label="Profile Setup"
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-8 space-y-6"
        >
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Set up your learning profile
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Enter your name and pick your specialization track to calibrate quizzes, mock interviews, and career readiness benchmarks. You can change these anytime.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Name Field */}
            <div className="space-y-2">
              <label
                htmlFor="onboarding-name"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <User className="w-3.5 h-3.5 text-indigo-600" />
                <span>Your Name</span>
              </label>
              <input
                id="onboarding-name"
                type="text"
                autoFocus
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Enter your full name"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50/70 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
              />
              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {errorMsg}
                </p>
              )}
            </div>

            {/* Specialization Picker */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Choose Your Specialization</span>
                </label>
                {selectedMeta && (
                  <span className="text-[11px] text-slate-500 truncate max-w-[260px]">
                    Default role: <strong className="text-slate-700">{selectedMeta.roles[0]}</strong>
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Specialization tracks"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1"
              >
                {orderedSpecializations.map((spec) => {
                  const isSelected = selectedSpecialization === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedSpecialization(spec.id)}
                      className={`min-h-[48px] text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                        isSelected
                          ? 'bg-indigo-50/80 border-indigo-600 ring-1 ring-indigo-600'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-bold leading-snug ${
                            isSelected ? 'text-indigo-950' : 'text-slate-900'
                          }`}
                        >
                          {spec.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {spec.roles[0]}
                        </div>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
              <p className="text-[11px] text-slate-500">
                Your profile and practice history stay saved locally on this device.
              </p>
              <button
                type="submit"
                id="complete-onboarding-btn"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Start Learning</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
