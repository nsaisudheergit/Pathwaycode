import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  X,
  Send,
  BookOpen,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import {
  NewSessionHistoryInput,
  SpecializationType,
  StudentNavTab,
} from '../types';
import {
  AnalyticsChatContext,
  normalizeRagSpecialization,
  retrieveGroundedReferences,
} from '../data/ragKnowledgeBase';

interface RagReferenceTag {
  id: string;
  title: string;
  sourceLabel: string;
  category: string;
}

interface FloatingChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  grounded?: boolean;
  references?: RagReferenceTag[];
}

interface FloatingAskAIProps {
  activeTab: StudentNavTab;
  specialization: SpecializationType;
  targetRole: string;
  analyticsContext: AnalyticsChatContext;
  isBlocked: boolean;
  externalQuery?: string | null;
  onConsumeExternalQuery?: () => void;
  onRecordAnalyticsSession?: (entry: NewSessionHistoryInput) => void;
}

const SCREEN_LABELS: Record<StudentNavTab, string> = {
  dashboard: 'Dashboard',
  quiz: 'Practice Quiz',
  interview: 'Mock Interview',
  guidance: 'Career Guidance',
  analytics: 'Performance Analytics',
};

function getQuickPromptChips(
  activeTab: StudentNavTab,
  specialization: string,
  weakestTopic?: string
): string[] {
  const canonicalSpec = normalizeRagSpecialization(specialization);
  const weakChip = weakestTopic
    ? `How do I improve ${weakestTopic}?`
    : 'How do I improve my weak topic?';

  if (activeTab === 'interview') {
    return [
      'Give a 60s interview structure',
      `Explain a core ${canonicalSpec} concept`,
      weakChip,
    ];
  }
  if (activeTab === 'analytics') {
    return [
      weakChip,
      'Explain the 80% target benchmark',
      'Give a 60s interview structure',
    ];
  }
  if (activeTab === 'quiz') {
    return [
      'Explain this concept',
      weakChip,
      'Give a 60s interview structure',
    ];
  }
  if (activeTab === 'guidance') {
    return [
      'How is placement readiness calculated?',
      'Give a 60s interview structure',
      weakChip,
    ];
  }
  return [
    'Explain this concept',
    'Give a 60s interview structure',
    weakChip,
  ];
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMessageBody({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-slate-700">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={i} className="flex items-start gap-1.5 pl-1">
              <span className="text-indigo-600 mt-0.5 select-none">•</span>
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export const FloatingAskAI: React.FC<FloatingAskAIProps> = ({
  activeTab,
  specialization,
  targetRole,
  analyticsContext,
  isBlocked,
  externalQuery,
  onConsumeExternalQuery,
  onRecordAnalyticsSession,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<FloatingChatItem[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const canonicalSpec = normalizeRagSpecialization(specialization);
  const screenLabel = SCREEN_LABELS[activeTab] || 'Dashboard';

  const quickChips = useMemo(
    () =>
      getQuickPromptChips(
        activeTab,
        specialization,
        analyticsContext.weakestTopics?.[0]
      ),
    [activeTab, specialization, analyticsContext.weakestTopics]
  );

  // Automatically collapse drawer when active quiz or live webcam interview starts
  useEffect(() => {
    if (isBlocked && isOpen) {
      setIsOpen(false);
    }
  }, [isBlocked, isOpen]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isSending]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  const sendMessage = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || isSending) return;

    const userItem: FloatingChatItem = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userItem];
    setMessages(nextHistory);
    setInputValue('');
    setIsSending(true);

    try {
      const res = await fetch('/api/assistant/rag-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          specialization,
          targetRole,
          screen: activeTab,
          screenLabel,
          analyticsContext,
          history: nextHistory.slice(-4).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const assistantItem: FloatingChatItem = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content:
          typeof data.answer === 'string' && data.answer.trim()
            ? data.answer.trim()
            : 'I could not generate a response right now. Please try again.',
        grounded: Boolean(data.grounded),
        references: Array.isArray(data.references) ? data.references : [],
      };
      setMessages((prev) => [...prev, assistantItem]);

      if (onRecordAnalyticsSession && assistantItem.grounded) {
        const topicLabel =
          (Array.isArray(data.references) && data.references[0]?.title) ||
          analyticsContext.weakestTopics?.[0] ||
          `${canonicalSpec} Concept Drill`;
        onRecordAnalyticsSession({
          moduleType: 'AI Tutor Drill',
          specialization,
          topicOrRole: topicLabel,
          score: 84,
          accuracyPct: 84,
          technicalKnowledge: 85,
          problemSolving: 83,
          communicationClarity: 86,
          communicationFluency: 82,
          strongAreas: [topicLabel],
        });
      }
    } catch {
      // Deterministic client-side RAG fallback if network request fails
      const local = retrieveGroundedReferences({
        query: trimmed,
        specialization,
        screen: activeTab,
        analyticsContext,
        maxResults: 2,
      });

      const assistantItem: FloatingChatItem = local.hasGroundedMatch
        ? {
            id: `ai_${Date.now()}`,
            role: 'assistant',
            grounded: true,
            references: local.matchedNotes.map((n) => ({
              id: n.id,
              title: n.title,
              sourceLabel: n.sourceLabel,
              category: n.category,
            })),
            content: local.matchedNotes
              .map((n) => `**${n.title}**: ${n.content}`)
              .join('\n\n'),
          }
        : {
            id: `ai_${Date.now()}`,
            role: 'assistant',
            grounded: false,
            references: [],
            content: `I don't have a curated PathWay AI reference note covering that specific niche question for ${canonicalSpec}, so I won't guess or invent details.`,
          };

      setMessages((prev) => [...prev, assistantItem]);
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (externalQuery && externalQuery.trim() && !isBlocked) {
      setIsOpen(true);
      void sendMessage(externalQuery);
      onConsumeExternalQuery?.();
    }
  }, [externalQuery, isBlocked]);

  // Hide launcher and drawer completely during active timed quizzes or live interview recording
  if (isBlocked) {
    return null;
  }

  return (
    <div className="fixed bottom-[4.25rem] right-3 sm:right-4 md:bottom-5 md:right-6 z-40 flex flex-col items-end pointer-events-none">
      {isOpen && (
        <section
          aria-label="Ask AI Reference Assistant"
          className="pointer-events-auto mb-2.5 w-[calc(100vw-2rem)] sm:w-[390px] max-h-[68vh] md:max-h-[75vh] flex flex-col bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
        >
          {/* Compact Drawer Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-900 text-white shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
                <h2 className="text-sm font-bold tracking-tight truncate">
                  Ask AI
                </h2>
              </div>
              <p className="text-[11px] text-slate-300 truncate mt-0.5">
                {canonicalSpec} · {screenLabel}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close Ask AI"
                aria-label="Close Ask AI"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Grounded Context Strip */}
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200/80 text-[11px] text-slate-600 flex items-center justify-between gap-2 shrink-0">
            <span className="truncate">
              Role: <strong className="text-slate-900">{targetRole}</strong>
            </span>
            {analyticsContext.weakestTopics?.[0] && (
              <span className="truncate text-amber-700 font-medium">
                Focus: {analyticsContext.weakestTopics[0]}
              </span>
            )}
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 min-h-[160px] overflow-y-auto px-4 py-3 space-y-3 bg-white">
            {messages.length === 0 ? (
              <div className="space-y-2.5 py-1">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ask a question for <strong className="text-slate-900">{canonicalSpec}</strong>. Answers are grounded in curated study notes and your current {screenLabel.toLowerCase()} context.
                </p>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Quick prompts
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {quickChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => sendMessage(chip)}
                        disabled={isSending}
                        className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50/70 hover:border-indigo-200 text-xs font-medium text-slate-700 hover:text-indigo-900 transition-colors cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[92%] rounded-xl px-3 py-2.5 ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white text-[13px] leading-relaxed'
                          : 'bg-slate-50 border border-slate-200/90 text-slate-800'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p>{msg.content}</p>
                      ) : (
                        <>
                          <SafeMessageBody content={msg.content} />
                          {msg.grounded &&
                            msg.references &&
                            msg.references.length > 0 && (
                              <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                  <BookOpen className="w-3 h-3 text-indigo-600" />
                                  Sources:
                                </span>
                                {msg.references.map((ref) => (
                                  <span
                                    key={ref.id}
                                    title={ref.title}
                                    className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-600"
                                  >
                                    {ref.sourceLabel}
                                  </span>
                                ))}
                              </div>
                            )}
                          {msg.grounded === false && (
                            <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center gap-1.5 text-[11px] text-amber-700">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>No matching reference note in knowledge base</span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}

                {isSending && (
                  <div className="flex items-start">
                    <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                      Checking reference notes...
                    </div>
                  </div>
                )}
                <div ref={scrollEndRef} />
              </>
            )}
          </div>

          {/* Quick-Prompt Strip when thread has messages */}
          {messages.length > 0 && (
            <div className="px-3 py-1.5 border-t border-slate-100 bg-slate-50/70 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  disabled={isSending}
                  className="shrink-0 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-medium text-slate-600 hover:text-indigo-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(inputValue);
            }}
            className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={`Ask about ${canonicalSpec}...`}
              disabled={isSending}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 bg-slate-50/60"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isSending}
              aria-label="Send message"
              className="shrink-0 min-h-[36px] px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>
      )}

      {/* Compact Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close Ask AI assistant' : 'Open Ask AI assistant'}
        className="pointer-events-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white shadow-lg border border-slate-700/60 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4 shrink-0" />
            <span>Close AI</span>
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4 text-indigo-300 shrink-0" />
            <span>Ask AI</span>
          </>
        )}
      </button>
    </div>
  );
};
