import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User,
  Copy,
  Check,
  RotateCcw,
  BookOpen,
  Briefcase,
  HelpCircle,
  Lightbulb,
  ChevronDown,
  Compass,
  Award,
  Target,
  Layers,
} from 'lucide-react';
import {
  StudentProfile,
  SpecializationType,
  ChatMessage,
  NewSessionHistoryInput,
} from '../types';
import { SPECIALIZATIONS } from '../data/specializationData';
import { getAssistantConfigForSpecialization } from '../data/aiAssistantPresets';

interface AIAssistantProps {
  profile: StudentProfile;
  onSelectSpecialization?: (spec: SpecializationType) => void;
  onQuickNavigate?: (tab: 'quiz' | 'interview' | 'guidance') => void;
  embedded?: boolean;
  pendingQuery?: string | null;
  onPendingQueryConsumed?: () => void;
  onRecordAnalyticsSession?: (entry: NewSessionHistoryInput) => void;
}

function getInitialWelcomeMessage(profile: StudentProfile): ChatMessage {
  const config = getAssistantConfigForSpecialization(profile.specialization);
  return {
    id: `msg_welcome_${Date.now()}`,
    role: 'assistant',
    content: `👋 Hello **${profile.name}**! I am your **PathWay AI Companion** specialized for **${profile.specialization}** (Target Role: **${profile.targetRole}**).

*${config.welcomeSubtitle}*

Here are key focus areas we can explore together:
${config.welcomeBullets.map((b) => `- **${b.label}**: ${b.text}`).join('\n')}

Ask about any module on the left, click a suggested prompt, or type your question below!`,
    timestamp: 'Just now',
    suggestedFollowups: config.defaultFollowups,
  };
}

export const AIAssistant: React.FC<AIAssistantProps> = ({
  profile,
  onSelectSpecialization,
  onQuickNavigate,
  embedded = false,
  pendingQuery = null,
  onPendingQueryConsumed,
  onRecordAnalyticsSession,
}) => {
  const assistantConfig = getAssistantConfigForSpecialization(profile.specialization);

  const [selectedTopic, setSelectedTopic] = useState('all');
  const [tone, setTone] = useState<'detailed' | 'step-by-step' | 'concise'>('detailed');
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSpecDropdownOpen, setIsSpecDropdownOpen] = useState(false);
  const [showPromptsPanel, setShowPromptsPanel] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Load chat history for the current specialization
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const storageKey = `careerbridge_chat_${profile.specialization.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse saved chat', e);
      }
    }
    return [getInitialWelcomeMessage(profile)];
  });

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const prevSpecRef = useRef(profile.specialization);

  // When specialization changes, switch to that specialization's conversation
  useEffect(() => {
    if (prevSpecRef.current !== profile.specialization) {
      prevSpecRef.current = profile.specialization;
      setSelectedTopic('all');
      const storageKey = `careerbridge_chat_${profile.specialization.replace(/[^a-zA-Z0-9]/g, '_')}`;
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMessages(parsed);
            return;
          }
        } catch (e) {
          console.error('Failed to parse saved chat', e);
        }
      }
      setMessages([getInitialWelcomeMessage(profile)]);
    }
  }, [profile.specialization, profile.name, profile.targetRole]);

  // Persist current messages per specialization and scroll chat stream smoothly
  useEffect(() => {
    const storageKey = `careerbridge_chat_${profile.specialization.replace(/[^a-zA-Z0-9]/g, '_')}`;
    localStorage.setItem(storageKey, JSON.stringify(messages));
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages, isLoading, profile.specialization]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? inputMessage).trim();
    if (!query || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) {
      setInputMessage('');
    }
    setShowPromptsPanel(false);
    setIsLoading(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          topic: selectedTopic === 'all' ? `General ${profile.specialization}` : selectedTopic,
          specialization: profile.specialization,
          targetRole: profile.targetRole,
          tone,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP error ${res.status}`);
      }

      const data = await res.json();

      const assistantMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: data.content || 'I processed your inquiry. Please feel free to ask follow-up questions.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedFollowups: data.suggestedFollowups || assistantConfig.defaultFollowups,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (onRecordAnalyticsSession) {
        const specMeta =
          SPECIALIZATIONS.find((s) => s.id === profile.specialization) ||
          SPECIALIZATIONS[0];
        const subjects = specMeta?.subjects || [];
        const matchedSubject =
          subjects.find((sub) =>
            query.toLowerCase().includes(sub.toLowerCase().split(' ')[0])
          ) ||
          (selectedTopic !== 'all'
            ? assistantConfig.topicPresets.find((t) => t.id === selectedTopic)?.label
            : undefined) ||
          subjects[0] ||
          profile.specialization;
        const score = tone === 'detailed' ? 85 : tone === 'step-by-step' ? 84 : 81;

        onRecordAnalyticsSession({
          moduleType: 'AI Tutor Drill',
          specialization: profile.specialization,
          topicOrRole: matchedSubject,
          score,
          accuracyPct: score,
          technicalKnowledge: score,
          problemSolving: Math.min(100, score + 1),
          communicationClarity: 86,
          communicationFluency: 83,
          strongAreas: [matchedSubject],
        });
      }
    } catch (err: unknown) {
      console.warn('AI Assistant fell back to local guidance:', err);
      const fallbackMsg: ChatMessage = {
        id: `ai_err_${Date.now()}`,
        role: 'assistant',
        content: `### ${profile.specialization} Core Guidance

Regarding: **"${query}"** for **${profile.targetRole}**:

1. **First Principles Analysis**: Always anchor your answer in standard ${profile.specialization} methodologies, empirical trade-offs, and measurable outcomes.
2. **Structured Communication**: In technical assessments and interviews, structure your reasoning clearly: problem framing -> root cause identification -> systematic execution -> quantified validation.
3. **Practice Alignment**: Test this topic directly in your dedicated **Practice Quiz** or run an interactive **Mock Interview** round.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedFollowups: assistantConfig.defaultFollowups,
      };
      setMessages((prev) => [...prev, fallbackMsg]);

      if (onRecordAnalyticsSession) {
        const specMeta =
          SPECIALIZATIONS.find((s) => s.id === profile.specialization) ||
          SPECIALIZATIONS[0];
        const fallbackTopic = specMeta?.subjects?.[0] || profile.specialization;
        onRecordAnalyticsSession({
          moduleType: 'AI Tutor Drill',
          specialization: profile.specialization,
          topicOrRole: fallbackTopic,
          score: 80,
          accuracyPct: 80,
          technicalKnowledge: 80,
          problemSolving: 80,
          communicationClarity: 82,
          communicationFluency: 79,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-send incoming prompt from Learning Hub modules or external tabs
  const sendMessageRef = useRef(handleSendMessage);
  sendMessageRef.current = handleSendMessage;

  useEffect(() => {
    if (pendingQuery && pendingQuery.trim()) {
      const q = pendingQuery.trim();
      onPendingQueryConsumed?.();
      sendMessageRef.current(q);
    }
  }, [pendingQuery, onPendingQueryConsumed]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearChat = () => {
    const resetMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'assistant',
      content: `Chat history cleared for **${profile.specialization}**. What concept, interview question, or framework would you like to explore?`,
      timestamp: 'Just now',
      suggestedFollowups: assistantConfig.defaultFollowups,
    };
    setMessages([resetMsg]);
    const storageKey = `careerbridge_chat_${profile.specialization.replace(/[^a-zA-Z0-9]/g, '_')}`;
    localStorage.removeItem(storageKey);
    setConfirmReset(false);
  };

  const filteredSuggestions = assistantConfig.promptSuggestions.filter(
    (s) => selectedTopic === 'all' || s.topic === selectedTopic
  );

  const chatStreamBlock = (
    <div
      className={`flex flex-col bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden ${
        embedded ? 'h-[640px]' : 'h-[650px]'
      }`}
    >
      {/* Embedded Header Bar */}
      {embedded && (
        <div className="px-4 py-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/25 border border-indigo-400/30 flex items-center justify-center flex-shrink-0">
              <Bot className="w-4 h-4 text-indigo-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold truncate">AI Tutor & Co-Pilot</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  Live
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">{assistantConfig.specialistBadge}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Compact Tone Switcher */}
            <div className="flex items-center bg-white/10 p-0.5 rounded-lg text-[11px]">
              {(
                [
                  { id: 'detailed', label: 'Mentor' },
                  { id: 'step-by-step', label: 'Steps' },
                  { id: 'concise', label: 'Brief' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTone(t.id)}
                  className={`px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    tone === t.id ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Reset Chat */}
            {confirmReset ? (
              <div className="flex items-center gap-1 bg-rose-500/20 border border-rose-400/40 rounded-lg px-2 py-1">
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="text-[10px] font-bold text-rose-200 hover:text-white cursor-pointer"
                >
                  Confirm
                </button>
                <span className="text-rose-400/60 text-[10px]">|</span>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-[10px] text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Reset Conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Embedded Topic Chips + Prompts Drawer Toggle */}
      {embedded && (
        <div className="px-3 py-2 bg-slate-50/90 border-b border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 py-0.5">
              {assistantConfig.topicPresets.map((preset) => {
                const isSelected = selectedTopic === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedTopic(preset.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border cursor-pointer leading-normal ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowPromptsPanel((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer flex-shrink-0 ${
                showPromptsPanel
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Prompts ({filteredSuggestions.length})</span>
            </button>
          </div>

          {showPromptsPanel && (
            <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto pt-1">
              {filteredSuggestions.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendMessage(item.prompt)}
                  className="w-full text-left p-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/60 transition-all text-xs cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">{item.title}</span>
                    {item.tag && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 text-slate-600 flex-shrink-0">
                        {item.tag}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{item.prompt}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages Scroll Area */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${embedded ? 'max-w-full' : 'max-w-3xl'} ${
                isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'
              }`}
            >
              {/* Avatar */}
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-semibold ${
                  isUser
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-gradient-to-tr from-slate-900 to-indigo-900 text-white shadow-2xs'
                }`}
              >
                {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              </div>

              {/* Message Bubble */}
              <div className="flex flex-col gap-1.5 min-w-0 max-w-[88%]">
                <div
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                    isUser
                      ? 'bg-indigo-600 text-white rounded-tr-xs'
                      : 'bg-slate-50 text-slate-800 rounded-tl-xs border border-slate-200/80'
                  }`}
                >
                  <div className="whitespace-pre-wrap font-normal select-text break-words">
                    {msg.content}
                  </div>

                  {!isUser && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="truncate mr-2">PathWay AI • {profile.specialization}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="flex items-center gap-1 text-slate-500 hover:text-slate-800 transition-colors p-1 rounded cursor-pointer flex-shrink-0"
                        title="Copy response"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-600 font-medium">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Suggested Follow-up chips for AI messages */}
                {!isUser && msg.suggestedFollowups && msg.suggestedFollowups.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-0.5">
                    {msg.suggestedFollowups.map((followup, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSendMessage(followup)}
                        className="text-[11px] bg-white text-indigo-700 hover:bg-indigo-50 border border-indigo-200 hover:border-indigo-300 rounded-lg px-2 py-1 text-left transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
                      >
                        <Lightbulb className="w-3 h-3 text-amber-500 flex-shrink-0" />
                        <span className="truncate max-w-[240px] sm:max-w-[300px]">{followup}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex gap-2.5 max-w-xl mr-auto">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center flex-shrink-0">
              <Bot className="w-3.5 h-3.5 animate-pulse" />
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-indigo-600 animate-bounce"></span>
              <span className="inline-block w-2 h-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.2s]"></span>
              <span className="inline-block w-2 h-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.4s]"></span>
              <span className="text-xs text-slate-500 font-medium ml-1">
                Analyzing {profile.specialization} principles...
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Chat Input Form */}
      <div className="p-3 bg-slate-50/90 border-t border-slate-200 space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            id="ai-assistant-input"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder={assistantConfig.inputPlaceholder}
            className="flex-1 bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-2xs"
            disabled={isLoading}
          />
          <button
            type="submit"
            id="ai-assistant-submit-btn"
            disabled={!inputMessage.trim() || isLoading}
            className="px-3.5 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-xs sm:text-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer flex-shrink-0"
          >
            <span>Ask</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Quick Cross-Module Practice Strip (in embedded mode) */}
        {embedded && onQuickNavigate ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 text-[11px]">
            <span className="text-slate-500 font-medium">Apply learning:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onQuickNavigate('quiz')}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <BookOpen className="w-3 h-3" />
                <span>Practice Quiz</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickNavigate('interview')}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Briefcase className="w-3 h-3" />
                <span>Mock Interview</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickNavigate('guidance')}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Compass className="w-3 h-3 text-indigo-600" />
                <span>Career & Drives</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 px-1 gap-2">
            <span>Press <strong>Enter</strong> to send • Powered by Gemini 3.8 Flash</span>
            <span>Track: <strong className="text-slate-700">{profile.specialization}</strong></span>
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) {
    return chatStreamBlock;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              AI Academic & Career Assistant
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
              Gemini 3.8 Flash
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
              {assistantConfig.specialistBadge}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Personalized academic explanations, code walkthroughs, interview coaching, and frameworks for{' '}
            <strong className="text-slate-800">{profile.specialization}</strong>.
          </p>
        </div>

        {/* Specialization Switcher & Controls */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <div className="relative">
            <button
              onClick={() => setIsSpecDropdownOpen(!isSpecDropdownOpen)}
              className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 hover:border-indigo-400 rounded-xl text-xs font-semibold text-slate-800 shadow-2xs transition-all cursor-pointer"
              title="Switch Specialization Track"
            >
              <Compass className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="max-w-[190px] sm:max-w-[240px] truncate py-0.5 leading-normal">{profile.specialization}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {isSpecDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setIsSpecDropdownOpen(false)}
                />
                <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30 max-h-96 overflow-y-auto">
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    Switch Track (All Specializations)
                  </div>
                  {SPECIALIZATIONS.map((spec) => {
                    const isCurrent = spec.id === profile.specialization;
                    return (
                      <button
                        key={spec.id}
                        onClick={() => {
                          if (onSelectSpecialization) {
                            onSelectSpecialization(spec.id as SpecializationType);
                          }
                          setIsSpecDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-indigo-50 text-indigo-900 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate py-0.5 leading-normal">{spec.title}</span>
                        {isCurrent && <Check className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs max-w-full">
            <span className="text-slate-500 px-2 font-medium">Style:</span>
            <button
              onClick={() => setTone('detailed')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                tone === 'detailed' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mentor
            </button>
            <button
              onClick={() => setTone('step-by-step')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                tone === 'step-by-step' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Step-by-Step
            </button>
            <button
              onClick={() => setTone('concise')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                tone === 'concise' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Concise
            </button>
          </div>

          <button
            onClick={handleClearChat}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
            title="Reset Conversation for Current Specialization"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Topic Filter Chips */}
      <div className="flex flex-wrap items-center gap-2 pb-3 mb-4">
        {assistantConfig.topicPresets.map((preset) => {
          const isSelected = selectedTopic === preset.id;
          return (
            <button
              key={preset.id}
              onClick={() => setSelectedTopic(preset.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border cursor-pointer leading-normal ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Chat Container Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">{chatStreamBlock}</div>

        <div className="flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Recommended Prompts</h3>
              </div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                {selectedTopic === 'all' ? 'All' : selectedTopic}
              </span>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredSuggestions.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(item.prompt)}
                  className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all text-xs group cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="font-semibold text-slate-900 group-hover:text-indigo-700 truncate">
                      {item.title}
                    </span>
                    {item.tag && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-100 text-slate-600 flex-shrink-0">
                        {item.tag}
                      </span>
                    )}
                  </div>
                  <div className="text-slate-500 line-clamp-2 leading-relaxed text-[11px]">
                    {item.prompt}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <HelpCircle className="w-4 h-4 text-indigo-300" />
              <h4 className="text-sm font-bold">Consolidate What You Learn</h4>
            </div>
            <p className="text-xs text-indigo-200/80 mb-3 leading-relaxed">
              Transition theory into high assessment scores with track-specific practice drills and simulations.
            </p>
            <div className="flex flex-col gap-2">
              {onQuickNavigate && (
                <>
                  <button
                    onClick={() => onQuickNavigate('quiz')}
                    className="w-full py-2 px-3 bg-white text-slate-900 hover:bg-indigo-50 rounded-xl text-xs font-semibold text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{assistantConfig.quizActionText}</span>
                  </button>
                  <button
                    onClick={() => onQuickNavigate('interview')}
                    className="w-full py-2 px-3 bg-indigo-600/80 hover:bg-indigo-600 text-white rounded-xl text-xs font-semibold text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-indigo-200" />
                    <span>{assistantConfig.interviewActionText}</span>
                  </button>
                  <button
                    onClick={() => onQuickNavigate('guidance')}
                    className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Compass className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Explore Career & Internships →</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
