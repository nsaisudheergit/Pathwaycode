import React, { useState, useRef, useEffect } from 'react';
import {
  GraduationCap,
  HelpCircle,
  Video,
  Compass,
  CheckCircle2,
  ChevronDown,
  Layers,
  LayoutDashboard,
  BarChart3,
} from 'lucide-react';
import { StudentProfile, StudentNavTab, SpecializationType } from '../types';
import { SPECIALIZATIONS } from '../data/specializationData';

interface HeaderProps {
  activeTab: StudentNavTab;
  setActiveTab: (tab: StudentNavTab) => void;
  profile: StudentProfile;
  sessionCounts?: { quizCount: number; interviewCount: number };
  onOpenProfileModal: () => void;
  onSelectSpecialization: (spec: SpecializationType) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  profile,
  onOpenProfileModal,
  onSelectSpecialization,
}) => {
  const [isSpecDropdownOpen, setIsSpecDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isSpecDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsSpecDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isSpecDropdownOpen]);

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
    { id: 'quiz' as const, label: 'Practice Quiz', mobileLabel: 'Quiz', icon: HelpCircle },
    { id: 'interview' as const, label: 'Mock Interview', mobileLabel: 'Interview', icon: Video },
    { id: 'guidance' as const, label: 'Careers', mobileLabel: 'Careers', icon: Compass },
    { id: 'analytics' as const, label: 'Analytics', mobileLabel: 'Analytics', icon: BarChart3 },
  ];

  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 md:h-16 gap-4">
            {/* Zone 1: Clean Single-Line Brand Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 whitespace-nowrap"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                PathWay AI
              </span>
            </button>

            {/* Zone 2: Desktop Single-Line Typography Navigation */}
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-5 lg:gap-7 overflow-x-auto no-scrollbar"
            >
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`nav-tab-${item.id}`}
                    onClick={() => setActiveTab(item.id)}
                    className={`relative py-5 text-xs lg:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-indigo-600'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-indigo-600 rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Track Selector + Student Profile */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsSpecDropdownOpen((prev) => !prev)}
                  className="min-h-[36px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors cursor-pointer max-w-[145px] sm:max-w-[190px]"
                  title="Switch Specialization"
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">{profile.specialization}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>

                {isSpecDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-lg border border-slate-200 py-1.5 z-50 text-xs max-h-[70vh] overflow-y-auto">
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-500 border-b border-slate-100">
                      Switch Specialization
                    </div>
                    {SPECIALIZATIONS.map((spec) => (
                      <button
                        key={spec.id}
                        type="button"
                        onClick={() => {
                          onSelectSpecialization(spec.id);
                          setIsSpecDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-indigo-50/50 cursor-pointer ${
                          profile.specialization === spec.id
                            ? 'font-semibold text-indigo-600 bg-indigo-50/40'
                            : 'text-slate-700'
                        }`}
                      >
                        <span className="truncate pr-2">{spec.title}</span>
                        {profile.specialization === spec.id && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                id="student-profile-button"
                onClick={onOpenProfileModal}
                aria-label="Open Student Profile"
                className="min-h-[36px] flex items-center gap-2 p-1 sm:px-2.5 sm:py-1 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors text-left cursor-pointer shrink-0"
              >
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {initials}
                </div>
                <div className="hidden lg:block leading-tight">
                  <div className="text-xs font-semibold text-slate-800 truncate max-w-[112px]">
                    {profile.name}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-stretch"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={`mobile-nav-tab-${item.id}`}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-1 min-h-[44px] transition-colors cursor-pointer ${
                isActive
                  ? 'text-indigo-600'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-0.5 bg-indigo-600 rounded-b-full"
                />
              )}
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
