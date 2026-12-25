import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  getSpecializationDomainDirective,
  getCompanyTypeCalibrationDirective,
  buildTailoredRecruiterGuide,
  buildFreshLocalVirtualInterviewPlan,
  pickFreshLocalSingleQuestion,
  pickFreshLocalQuestionBatch,
  stripCategoryPrefix,
  normalizeQuestionText,
} from './server/virtualPlanBank';
import {
  RAG_KNOWLEDGE_BASE,
  normalizeRagSpecialization,
  retrieveGroundedReferences,
  type AnalyticsChatContext,
  type RagReferenceNote,
} from './server/ragKnowledgeBase';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '25mb' }));

// Lazy initialize Gemini client
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Audio transcription (gemini-3.5-transcribe) requires v1beta
function getGeminiAudioClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Helper to enforce a strict timeout on async operations so clients never hang indefinitely.
 */
async function callWithTimeout<T>(promise: Promise<T>, timeoutMs = 6500): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Model call timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer!);
  }
}

/**
 * Fast, lightweight Interactions API JSON caller for routine turns & scoring.
 * Uses 'gemini-3.5-flash-lite' (minimal thinking = off) primary and 'gemini-4-hydrogen' (low thinking) fallback.
 */
async function runFastJsonInteraction<T = any>(
  ai: GoogleGenAI,
  options: {
    input: string;
    systemInstruction?: string;
    schema: Record<string, any>;
    timeoutMs?: number;
  }
): Promise<{ data: T; modelUsed: string }> {
  const candidates: Array<{ model: string; thinking_level: 'minimal' | 'low' }> = [
    { model: 'gemini-3.5-flash-lite', thinking_level: 'minimal' },
    { model: 'gemini-4-hydrogen', thinking_level: 'low' },
  ];
  const overallDeadline = Date.now() + (options.timeoutMs ?? 9000);
  let lastError: any = null;

  for (const cand of candidates) {
    const remainingMs = overallDeadline - Date.now();
    if (remainingMs < 1200) break;
    const perCallTimeout = Math.min(5500, remainingMs);

    try {
      const interaction = await callWithTimeout(
        ai.interactions.create({
          model: cand.model,
          input: options.input,
          ...(options.systemInstruction ? { system_instruction: options.systemInstruction } : {}),
          generation_config: {
            thinking_level: cand.thinking_level,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: options.schema,
          },
          store: false,
        }),
        perCallTimeout
      );
      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        throw new Error(`Empty JSON response from ${cand.model}`);
      }
      const parsed = JSON.parse(rawText) as T;
      return { data: parsed, modelUsed: cand.model };
    } catch (err: any) {
      lastError = err;
      const msg = err?.message || String(err);
      console.info(`[Fast Interactions] ${cand.model} unavailable (${msg.slice(0, 120)}). Trying next tier...`);
    }
  }

  throw lastError || new Error('Fast model call exceeded latency budget');
}

/**
 * Resilient Gemini caller with valid fast-tier fallback models and strict per-call timeout.
 */
async function generateWithGeminiResilience(
  ai: GoogleGenAI,
  options: {
    contents: any;
    config?: any;
    primaryModel?: string;
  }
): Promise<{ response: any; modelUsed: string }> {
  const candidateModels = [
    options.primaryModel,
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ];
  const models = Array.from(new Set(candidateModels.filter(Boolean) as string[]));
  const overallDeadline = Date.now() + 12000;

  let lastError: any = null;
  for (const model of models) {
    const remainingMs = overallDeadline - Date.now();
    if (remainingMs < 1500) {
      break;
    }
    const perCallTimeout = Math.min(5500, remainingMs);

    const sanitizedConfig = { ...(options.config || {}) };
    if (model.startsWith('gemini-4-')) {
      delete sanitizedConfig.temperature;
      delete sanitizedConfig.topP;
      delete sanitizedConfig.topK;
      delete sanitizedConfig.thinkingConfig;
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() + 1000 > overallDeadline) {
        break;
      }
      try {
        const response = await callWithTimeout(
          ai.models.generateContent({
            model,
            contents: options.contents,
            config: sanitizedConfig,
          }),
          perCallTimeout
        );
        return { response, modelUsed: model };
      } catch (err: any) {
        lastError = err;
        const msg = err?.message || String(err);

        const isQuotaExhausted =
          err?.status === 429 ||
          err?.code === 429 ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('Quota exceeded');

        if (isQuotaExhausted) {
          console.info(`[Gemini Resilience] Model ${model} is quota-exhausted (429). Switching immediately to next available model...`);
          break;
        }

        const isTransient503 =
          err?.status === 503 ||
          err?.code === 503 ||
          msg.includes('503') ||
          msg.includes('high demand') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('overloaded');

        if (isTransient503 && attempt === 0 && Date.now() + 2500 < overallDeadline) {
          const delayMs = 250;
          console.info(`[Gemini Resilience] Model ${model} experiencing brief demand spike (503). Retrying in ${delayMs}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }

        break;
      }
    }
    console.info(`[Gemini Resilience] Model ${model} unavailable or timed out. Moving to alternative model...`);
  }
  throw lastError || new Error('Gemini request exceeded latency budget');
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.length > 5);
  res.json({
    status: 'ok',
    appName: 'PathWay AI',
    tagline: 'AI-Powered Learning, Skill Assessment & Career Readiness for Everyone',
    hasGeminiKey: hasKey,
    model: 'gemini-3.8-flash',
  });
});

// 1. AI Assistant Chat Endpoint (Universal for all disciplines)
app.post('/api/assistant/chat', async (req, res) => {
  try {
    const {
      message,
      topic = 'General Career & Technical',
      specialization = 'Software Engineering & Tech',
      targetRole = 'Software Engineer',
      queryMode = 'concept',
      tone = 'detailed',
    } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required' });
    }

    const ai = getGeminiClient();

    if (!ai) {
      // Intelligent multi-domain local fallback response if API key is not configured
      const fallbackResponse = generateLocalAssistantResponse(message, topic, specialization, targetRole);
      return res.json({
        content: fallbackResponse.content,
        suggestedFollowups: fallbackResponse.suggestedFollowups,
        source: 'local_mentor',
        model: 'gemini-3.8-flash-fallback',
      });
    }

    const systemInstruction = `You are PathWay AI, an intelligent, empathetic, and rigorous academic and career mentor powered by Google Gemini.
You serve learners, university students, self-taught developers, and career switchers worldwide.
Current Learner Specialization: "${specialization}".
Target Job Role: "${targetRole}".
Topic/Context: "${topic}".
Mode: "${queryMode}".
Tone: ${
      tone === 'concise'
        ? 'Concise, high-density bullet points, zero fluff'
        : tone === 'step-by-step'
        ? 'Pedagogical step-by-step tutorial with numbered phases, code blocks or mathematical formulas'
        : 'Professional, encouraging, high-caliber tech & industry mentor'
    }.

Guidelines:
- If technical/engineering: Provide clean, idiomatic code snippets (TypeScript/Python/SQL), time/space complexity analysis (Big-O), or system design trade-offs.
- If data science/analytics: Explain statistical intuition, machine learning model mechanics, and data preparation techniques.
- If product/business/strategy: Use clear frameworks (e.g. MECE, STAR, RICE, Unit Economics, User Journey Maps).
- If finance/accounting: Explain balance sheet effects, valuation mechanics, and exact spreadsheet formula syntax.
- If interview preparation: Provide structured answers adhering to the STAR method (Situation, Task, Action, Result).
- Ensure formatting is clean Markdown with headers, bold highlights, and code/quote blocks.
- End your response with a labeled section "[Follow-ups]" containing 3 short, relevant suggested follow-up questions separated by newlines.`;

    const promptText = `Learner Question: "${message}"\nDomain: ${specialization} | Target Role: ${targetRole} | Topic: ${topic}`;

    const { response, modelUsed } = await generateWithGeminiResilience(ai, {
      primaryModel: 'gemini-3.5-flash-lite',
      contents: promptText,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    const rawText = response.text || '';

    // Parse suggested followups if present
    let content = rawText;
    let suggestedFollowups: string[] = [
      `How is this tested in a technical interview for ${targetRole}?`,
      'Can you provide a concrete, real-world project example?',
      'What are the common pitfalls or anti-patterns to avoid?',
    ];

    if (rawText.includes('[Follow-ups]')) {
      const parts = rawText.split('[Follow-ups]');
      content = parts[0].trim();
      const followUpLines = parts[1]
        .split('\n')
        .map((l) => l.replace(/^[-*•\d.]+\s*/, '').trim())
        .filter((l) => l.length > 5 && l.length < 120);
      if (followUpLines.length > 0) {
        suggestedFollowups = followUpLines.slice(0, 3);
      }
    }

    res.json({
      content,
      suggestedFollowups,
      source: 'gemini',
      model: modelUsed,
    });
  } catch (error: any) {
    console.info('[Assistant Chat] Peak demand encountered on primary model; serving PathWay AI verified mentor cache.');
    const fallback = generateLocalAssistantResponse(
      req.body.message || '',
      req.body.topic || '',
      req.body.specialization || 'Software Engineering & Tech',
      req.body.targetRole || 'Software Engineer'
    );
    res.json({
      content: `${fallback.content}\n\n*(Delivered via PathWay AI intelligent knowledge cache).*`,
      suggestedFollowups: fallback.suggestedFollowups,
      source: 'fallback',
      model: 'gemini-3.8-flash-cached',
    });
  }
});

function buildLocalGroundedRagReply(params: {
  message: string;
  canonicalSpec: string;
  targetRole: string;
  screenLabel: string;
  matchedNotes: RagReferenceNote[];
  hasGroundedMatch: boolean;
  analyticsContext?: AnalyticsChatContext;
}) {
  const {
    canonicalSpec,
    targetRole,
    screenLabel,
    matchedNotes,
    hasGroundedMatch,
    analyticsContext,
  } = params;

  if (!hasGroundedMatch || matchedNotes.length === 0) {
    const trackTopics = RAG_KNOWLEDGE_BASE.filter(
      (n) => n.specialization === canonicalSpec
    )
      .map((n) => n.title)
      .slice(0, 3);
    const topicHint =
      trackTopics.length > 0
        ? ` Covered reference notes for ${canonicalSpec} include: ${trackTopics.join(', ')}.`
        : '';

    return {
      answer: `I don't have a curated PathWay AI reference note covering that specific niche question, so I won't guess or invent details. Try asking about core ${canonicalSpec} concepts, 60-second interview answer structure, readiness benchmarks, or your weak topics on ${screenLabel}.${topicHint}`,
      grounded: false,
      references: [],
    };
  }

  const weakLine =
    analyticsContext?.weakestTopics && analyticsContext.weakestTopics.length > 0
      ? `\n\nBased on your current analytics (${analyticsContext.avgQuizAccuracy ?? '—'}% quiz accuracy, ${analyticsContext.interviewReadiness ?? '—'}% interview readiness), prioritize drilling **${analyticsContext.weakestTopics[0]}** toward the 80% target benchmark.`
      : '';

  const leadNote = matchedNotes[0];
  const secondaryNote = matchedNotes[1];
  const answerParts = [
    `For **${canonicalSpec}** (${targetRole}) on **${screenLabel}**:`,
    `**${leadNote.title}**: ${leadNote.content}`,
  ];
  if (secondaryNote) {
    answerParts.push(`**${secondaryNote.title}**: ${secondaryNote.content}`);
  }

  return {
    answer: `${answerParts.join('\n\n')}${weakLine}`,
    grounded: true,
    references: matchedNotes.map((n) => ({
      id: n.id,
      title: n.title,
      sourceLabel: n.sourceLabel,
      category: n.category,
    })),
  };
}

// 1b. Screen-Aware RAG Grounded Chat Endpoint for Floating Ask AI
app.post('/api/assistant/rag-chat', async (req, res) => {
  try {
    const {
      message,
      specialization = 'Finance',
      targetRole = 'Financial Analyst (FP&A)',
      screen = 'dashboard',
      screenLabel = 'Dashboard',
      analyticsContext,
      history = [],
    } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const trimmedMsg = message.trim();
    const canonicalSpec = normalizeRagSpecialization(specialization);

    // Enrich brief follow-ups (e.g. "give an example", "more detail") with prior user prompt
    let retrievalQuery = trimmedMsg;
    if (
      trimmedMsg.split(/\s+/).length <= 5 &&
      Array.isArray(history) &&
      history.length > 0 &&
      /^(more|example|another|why|how|elaborate|details|clarify|yes|explain more)/i.test(trimmedMsg)
    ) {
      const lastUserMsg = [...history]
        .reverse()
        .find((h) => h && h.role === 'user' && typeof h.content === 'string');
      if (lastUserMsg) {
        retrievalQuery = `${lastUserMsg.content} ${trimmedMsg}`;
      }
    }

    const retrieval = retrieveGroundedReferences({
      query: retrievalQuery,
      specialization: canonicalSpec,
      screen,
      analyticsContext,
      maxResults: 3,
    });

    // If no reference notes cover the niche question, respond honestly without inventing facts
    if (!retrieval.hasGroundedMatch || retrieval.matchedNotes.length === 0) {
      const localUnmatched = buildLocalGroundedRagReply({
        message: trimmedMsg,
        canonicalSpec,
        targetRole,
        screenLabel,
        matchedNotes: [],
        hasGroundedMatch: false,
        analyticsContext,
      });
      return res.json({
        ...localUnmatched,
        source: 'rag_abstain',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      const localFallback = buildLocalGroundedRagReply({
        message: trimmedMsg,
        canonicalSpec,
        targetRole,
        screenLabel,
        matchedNotes: retrieval.matchedNotes,
        hasGroundedMatch: true,
        analyticsContext,
      });
      return res.json({
        ...localFallback,
        source: 'local_rag_fallback',
      });
    }

    const referenceBlock = retrieval.matchedNotes
      .map(
        (note, idx) =>
          `[Ref ${idx + 1} | id=${note.id} | source="${note.sourceLabel}" | track=${note.specialization}]\nTitle: ${note.title}\nContent: ${note.content}`
      )
      .join('\n\n');

    const analyticsSummaryLines: string[] = [];
    if (analyticsContext && typeof analyticsContext === 'object') {
      if (typeof analyticsContext.totalSessions === 'number') {
        analyticsSummaryLines.push(`Completed Sessions: ${analyticsContext.totalSessions}`);
      }
      if (typeof analyticsContext.avgQuizAccuracy === 'number') {
        analyticsSummaryLines.push(`Average Quiz Accuracy: ${analyticsContext.avgQuizAccuracy}%`);
      }
      if (typeof analyticsContext.interviewReadiness === 'number') {
        analyticsSummaryLines.push(`Interview Readiness: ${analyticsContext.interviewReadiness}%`);
      }
      if (typeof analyticsContext.placementReadinessScore === 'number') {
        analyticsSummaryLines.push(
          `Placement Readiness: ${analyticsContext.placementReadinessScore}%`
        );
      }
      if (
        Array.isArray(analyticsContext.weakestTopics) &&
        analyticsContext.weakestTopics.length > 0
      ) {
        analyticsSummaryLines.push(
          `Weakest Topics (<80% benchmark): ${analyticsContext.weakestTopics.join(', ')}`
        );
      }
      if (
        Array.isArray(analyticsContext.strongestTopics) &&
        analyticsContext.strongestTopics.length > 0
      ) {
        analyticsSummaryLines.push(
          `Strongest Topics: ${analyticsContext.strongestTopics.join(', ')}`
        );
      }
    }

    const recentTurns = Array.isArray(history)
      ? history
          .slice(-4)
          .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && h.content)
          .map((h) => `${h.role === 'user' ? 'Learner' : 'Assistant'}: ${String(h.content).slice(0, 240)}`)
          .join('\n')
      : '';

    const systemInstruction = `You are PathWay AI's compact, grounded study and interview assistant.
Active Learner Context:
- Specialization: ${canonicalSpec}
- Target Role: ${targetRole}
- Current Screen: ${screenLabel} (${screen})
${analyticsSummaryLines.length > 0 ? `- Learner Analytics:\n  ${analyticsSummaryLines.join('\n  ')}` : '- Learner Analytics: Not provided'}

Reference Notes (ONLY authoritative facts allowed):
${referenceBlock}

Strict Grounding Rules:
1. Keep the answer concise (90-150 words), practical, and formatted cleanly with short paragraphs or bullets suited for a compact mobile chat drawer.
2. Tailor framing to ${canonicalSpec}, ${targetRole}, and the current screen (${screenLabel}). If the learner asks how to improve weak topics, reference their actual Weakest Topics and the 80% benchmark.
3. ONLY state factual definitions, formulas, benchmarks, or rules supported by the Reference Notes or Learner Analytics above.
4. If the user's question asks about a niche external fact, specific date/company policy, or subtopic NOT covered in the Reference Notes above, set "isCoveredByReferences": false, set "usedReferenceIds": [], and clearly tell the learner that PathWay AI's curated reference notes do not cover that niche topic rather than inventing facts.
5. Otherwise set "isCoveredByReferences": true and list ONLY the exact note "id" strings you relied on in "usedReferenceIds".`;

    const promptText = `${recentTurns ? `Recent Conversation:\n${recentTurns}\n\n` : ''}Learner Question: "${trimmedMsg}"`;

    const { response } = await generateWithGeminiResilience(ai, {
      primaryModel: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING },
            usedReferenceIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            isCoveredByReferences: { type: Type.BOOLEAN },
          },
          required: ['answer', 'usedReferenceIds', 'isCoveredByReferences'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    const answerText = typeof parsed.answer === 'string' && parsed.answer.trim() ? parsed.answer.trim() : '';
    if (!answerText) {
      throw new Error('Empty RAG response');
    }

    const isCovered = Boolean(parsed.isCoveredByReferences);
    const usedIds = new Set(
      Array.isArray(parsed.usedReferenceIds) ? parsed.usedReferenceIds.map(String) : []
    );

    const citedNotes = isCovered
      ? retrieval.matchedNotes.filter((n) => usedIds.has(n.id))
      : [];
    const finalRefs =
      isCovered && citedNotes.length === 0
        ? retrieval.matchedNotes.slice(0, 2)
        : citedNotes;

    return res.json({
      answer: answerText,
      grounded: isCovered && finalRefs.length > 0,
      references: finalRefs.map((n) => ({
        id: n.id,
        title: n.title,
        sourceLabel: n.sourceLabel,
        category: n.category,
      })),
      source: 'gemini_rag',
    });
  } catch {
    const reqBody = req.body || {};
    const canonicalSpec = normalizeRagSpecialization(reqBody.specialization || 'Finance');
    const fallbackRetrieval = retrieveGroundedReferences({
      query: reqBody.message || '',
      specialization: canonicalSpec,
      screen: reqBody.screen || 'dashboard',
      analyticsContext: reqBody.analyticsContext,
      maxResults: 3,
    });
    const localReply = buildLocalGroundedRagReply({
      message: reqBody.message || '',
      canonicalSpec,
      targetRole: reqBody.targetRole || 'Analyst',
      screenLabel: reqBody.screenLabel || 'Dashboard',
      matchedNotes: fallbackRetrieval.matchedNotes,
      hasGroundedMatch: fallbackRetrieval.hasGroundedMatch,
      analyticsContext: reqBody.analyticsContext,
    });
    return res.json({
      ...localReply,
      source: 'local_rag_fallback',
    });
  }
});

// 2. Quiz Generation Function & Endpoint (Batch 5–10 questions, fast model + lean prompt)
export async function generateQuiz(payload: {
  subject?: string;
  topic?: string;
  difficulty?: string;
  specialization?: string;
  targetRole?: string;
  count?: number;
  excludeSummaries?: string[];
}) {
  const {
    subject = 'Data Structures & Algorithms',
    topic = 'Dynamic Programming & Graphs',
    difficulty = 'Intermediate',
    specialization = 'Software Engineering & Tech',
    targetRole = 'Software Engineer',
    count = 5,
    excludeSummaries = [],
  } = payload;
  const targetCount = Math.min(Math.max(3, Number(count) || 5), 8);
  const ai = getGeminiClient();

  if (!ai) {
    return {
      questions: getCuratedQuizQuestions(subject, topic, specialization, targetCount, targetRole),
      source: 'curated_bank',
    };
  }

  const recentAvoid = Array.isArray(excludeSummaries)
    ? excludeSummaries
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 8)
        .map((s) => s.trim().slice(0, 55))
    : [];

  const prompt = `Generate ${targetCount} distinct MCQs for:
Track: ${specialization} | Role: ${targetRole} | Subject: ${subject} | Topic: ${topic} | Difficulty: ${difficulty}.
${recentAvoid.length > 0 ? `Avoid recent topics: ${recentAvoid.join(' ; ')}` : ''}
Rules:
- Practical, role-authentic questions (include exact numeric calculations where relevant).
- 4 plausible options, correctAnswerIndex (0-3).
- explanation: 1 concise sentence why the answer is right.
- keyTakeaway: 1 short sentence.
- formula: brief formula or rule if applicable, else empty string.`;

  const { data: parsed, modelUsed } = await runFastJsonInteraction<any[]>(ai, {
    input: prompt,
    systemInstruction: 'Fast assessment generator. Output crisp, accurate JSON with zero filler.',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctAnswerIndex: { type: 'integer' },
          explanation: { type: 'string' },
          keyTakeaway: { type: 'string' },
          formula: { type: 'string' },
        },
        required: ['question', 'options', 'correctAnswerIndex', 'explanation'],
      },
    },
    timeoutMs: 9500,
  });

  const formattedQuestions = (Array.isArray(parsed) ? parsed : []).slice(0, targetCount).map((q: any, idx: number) => ({
    id: `ai_q_${Date.now()}_${idx}`,
    specialization,
    subject,
    topic,
    difficulty,
    question: q.question,
    options: Array.isArray(q.options) && q.options.length === 4 ? q.options : ['Option A', 'Option B', 'Option C', 'Option D'],
    correctAnswerIndex: Math.min(Math.max(0, Number(q.correctAnswerIndex) || 0), 3),
    explanation: q.explanation || `Core concept rationale for ${specialization}.`,
    keyTakeaway: q.keyTakeaway || `Essential for ${targetRole} interviews.`,
    formula: q.formula || '',
  }));

  if (formattedQuestions.length === 0) {
    throw new Error('Empty questions array from model');
  }

  return {
    questions: formattedQuestions,
    source: 'gemini',
    model: modelUsed,
  };
}

app.post('/api/quiz/generate', async (req, res) => {
  try {
    const result = await generateQuiz(req.body || {});
    res.json(result);
  } catch {
    console.info('[Quiz API] Peak model demand encountered, smoothly serving verified curated question bank.');
    res.json({
      questions: getCuratedQuizQuestions(
        req.body?.subject || 'Data Structures & Algorithms',
        req.body?.topic || 'Dynamic Programming',
        req.body?.specialization || 'Software Engineering & Tech',
        Math.min(Math.max(3, Number(req.body?.count) || 5), 8),
        req.body?.targetRole || 'Software Engineer'
      ),
      source: 'curated_bank_fallback',
    });
  }
});

// Helper to normalize score -> letter grade
function scoreToGradeLetter(score: number): 'A+' | 'A' | 'B+' | 'B' | 'C' | 'Needs Work' {
  if (score >= 92) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 78) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'Needs Work';
}

function buildCompactEvalPrompt(params: {
  type: string;
  role: string;
  specialization: string;
  companyType: string;
  question: string;
  answer: string;
  expectedKeyPoints: string[];
}) {
  const { type, role, specialization, companyType, question, answer, expectedKeyPoints } = params;
  const trimmedKeyPoints = (Array.isArray(expectedKeyPoints) ? expectedKeyPoints : [])
    .slice(0, 2)
    .map((p) => String(p).slice(0, 65));

  return `Grade entry-level answer.
Track: ${specialization} | Role: ${role} | Company: ${companyType} | Round: ${type}
Q: ${String(question || '').slice(0, 180)}
Anchors: ${trimmedKeyPoints.join(' | ') || 'Clarity, domain accuracy, outcome'}
A: ${String(answer || '').slice(0, 1200)}`;
}

// 3. Mock Interview Evaluation Endpoint (Fast structured JSON: score, 1-line strength, 1-2 short tips)
app.post('/api/interview/evaluate', async (req, res) => {
  try {
    const {
      type = 'Technical',
      role = 'Software Engineer',
      specialization = 'Software Engineering & Tech',
      companyType = 'Corporate / MNC',
      question = '',
      answer = '',
      expectedKeyPoints = [],
    } = req.body || {};

    if (!answer || answer.trim().length < 5) {
      return res.status(400).json({ error: 'Please provide a more complete answer for evaluation.' });
    }

    const ai = getGeminiClient();

    if (!ai) {
      const fallbackEval = generateLocalInterviewEvaluation(
        type,
        role,
        question,
        answer,
        expectedKeyPoints,
        specialization,
        companyType
      );
      return res.json({ evaluation: fallbackEval, source: 'local_rubric' });
    }

    const prompt = `${buildCompactEvalPrompt({
      type,
      role,
      specialization,
      companyType,
      question,
      answer,
      expectedKeyPoints,
    })}

Return concise JSON:
- score: integer 0-100
- summary: 1 short sentence
- strength: 1 crisp strength line (<=14 words)
- tips: 1 to 2 short actionable improvement tips (<=12 words each)
- rubricScores: technicalAccuracy, structureAndClarity, commercialAwareness, depthOfExamples (1-10)`;

    const { data: parsed, modelUsed } = await runFastJsonInteraction<any>(ai, {
      input: prompt,
      systemInstruction: 'Fast, fair campus placement interviewer. Output concise structured JSON only.',
      schema: {
        type: 'object',
        properties: {
          score: { type: 'integer' },
          summary: { type: 'string' },
          strength: { type: 'string' },
          tips: { type: 'array', items: { type: 'string' } },
          rubricScores: {
            type: 'object',
            properties: {
              technicalAccuracy: { type: 'number' },
              structureAndClarity: { type: 'number' },
              commercialAwareness: { type: 'number' },
              depthOfExamples: { type: 'number' },
            },
            required: ['technicalAccuracy', 'structureAndClarity', 'commercialAwareness', 'depthOfExamples'],
          },
        },
        required: ['score', 'summary', 'strength', 'tips', 'rubricScores'],
      },
      timeoutMs: 7500,
    });

    const localGuide = buildTailoredRecruiterGuide({
      specialization,
      role,
      companyType,
      baseKeyPoints: expectedKeyPoints,
      questionCategory: type,
      questionText: question,
    });

    const cleanScore = Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 75)));
    const cleanStrength =
      typeof parsed.strength === 'string' && parsed.strength.trim()
        ? parsed.strength.trim()
        : `Clear core point aligned with ${role}`;
    const cleanTips = Array.isArray(parsed.tips)
      ? parsed.tips.filter((t: any) => typeof t === 'string' && t.trim()).slice(0, 2)
      : [];

    const evaluation = {
      score: cleanScore,
      grade: scoreToGradeLetter(cleanScore),
      summary: parsed.summary || `Solid ${type} response for ${role}.`,
      strengths: [cleanStrength],
      areasForImprovement:
        cleanTips.length > 0 ? cleanTips : ['Add one measurable metric or real example'],
      recruiterKeyPoints: localGuide.keyPointsExpected,
      benchmarkModelResponse: localGuide.sampleStrongAnswer,
      rubricScores: parsed.rubricScores || {
        technicalAccuracy: 8,
        structureAndClarity: 8,
        commercialAwareness: 7,
        depthOfExamples: 7,
      },
    };

    res.json({
      evaluation,
      source: 'gemini',
      model: modelUsed,
    });
  } catch {
    console.info('[Interview API] Peak demand encountered on primary model; evaluating candidate response with structured rubric.');
    const fallbackEval = generateLocalInterviewEvaluation(
      req.body?.type || 'Technical',
      req.body?.role || 'Software Engineer',
      req.body?.question || '',
      req.body?.answer || '',
      req.body?.expectedKeyPoints || [],
      req.body?.specialization || 'Software Engineering & Tech',
      req.body?.companyType || 'Corporate / MNC'
    );
    res.json({
      evaluation: fallbackEval,
      source: 'local_rubric_fallback',
    });
  }
});

// 3a-audio. Transcribe recorded spoken interview answer via Gemini
app.post('/api/interview/transcribe', async (req, res) => {
  try {
    const {
      audioBase64,
      mimeType = 'audio/webm',
      question = '',
      specialization = '',
      role = '',
    } = req.body || {};

    if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.trim().length < 16) {
      return res.status(400).json({ error: 'No recorded audio payload was received.' });
    }

    const audioAi = getGeminiAudioClient();
    const ai = getGeminiClient();
    if (!audioAi || !ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server for audio transcription.',
      });
    }

    // Strip codec parameters such as ";codecs=opus" to a clean IANA MIME type
    const normalizedMime =
      typeof mimeType === 'string' && mimeType.includes('/')
        ? mimeType.split(';')[0].trim().toLowerCase()
        : 'audio/webm';

    const cleanBase64 = audioBase64.includes(',')
      ? audioBase64.split(',').pop()!.trim()
      : audioBase64.trim();

    const contextHint = [specialization, role, question]
      .filter((s) => typeof s === 'string' && s.trim().length > 0)
      .join(' | ');

    const instructionPrompt = `Transcribe the candidate's spoken interview answer verbatim with clean punctuation and accurate domain terminology.${
      contextHint ? ` Context: ${contextHint}.` : ''
    } Return ONLY the spoken transcript text with no commentary, labels, or timestamps. If the audio is silent or unintelligible, return an empty string.`;

    let transcript = '';
    let modelUsed = 'gemini-3.5-transcribe';

    try {
      const interaction = await callWithTimeout(
        audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: cleanBase64,
              mime_type: normalizedMime,
            },
            {
              type: 'text',
              text: instructionPrompt,
            },
          ],
          store: false,
        }),
        14000
      );
      transcript = (interaction.output_text || '').trim();
    } catch (primaryErr: any) {
      console.info(
        '[Audio Transcribe] Primary gemini-3.5-transcribe fallback to gemini-4-hydrogen:',
        primaryErr?.message || primaryErr
      );
      modelUsed = 'gemini-4-hydrogen';
      const fallbackInteraction = await callWithTimeout(
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: [
            {
              type: 'audio',
              data: cleanBase64,
              mime_type: normalizedMime,
            },
            {
              type: 'text',
              text: instructionPrompt,
            },
          ],
          store: false,
        }),
        14000
      );
      transcript = (fallbackInteraction.output_text || '').trim();
    }

    return res.json({
      transcript,
      model: modelUsed,
      source: 'gemini',
    });
  } catch (err: any) {
    console.error('[Audio Transcribe] Transcription failed:', err?.message || err);
    return res.status(502).json({
      error:
        'Could not transcribe the recorded audio right now. Please try speaking again or edit your answer directly.',
    });
  }
});

const INTERVIEW_VARIATION_ANGLES = [
  'metrics diagnosis, unexpected dips or spikes, and data-backed trade-offs',
  'tight deadline conflicts, stakeholder alignment, and clear communication under pressure',
  'resource constraints, quality-vs-speed decisions, and customer or end-user empathy',
  'cross-functional handoffs, catching subtle errors early, and proactive ownership',
  'scaling an existing workflow, prioritizing competing requests, and practical execution',
];

function sanitizeExcludeList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const stripped = stripCategoryPrefix(item).slice(0, 220);
    const norm = normalizeQuestionText(stripped);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    clean.push(stripped);
    if (clean.length >= 50) break;
  }
  return clean;
}

// 3b. Virtual Video Interview Plan Generator Endpoint (Fast batch 3-10 with compact context)
app.post('/api/interview/virtual-plan', async (req, res) => {
  const {
    specialization = 'Software Engineering & Tech',
    targetRole = 'Software Engineer',
    targetCompany = 'Leading Industry Employer',
    companyType = 'Corporate / MNC',
    excludeQuestions = [],
    excludeIds = [],
    excludeSummaries = [],
    count = 4,
    startIndex = 1,
    sessionNonce,
  } = req.body || {};

  const targetCount = Math.min(Math.max(3, Number(count) || 4), 10);
  const startNum = Math.min(Math.max(1, Number(startIndex) || 1), 6);

  const cleanCompany =
    typeof targetCompany === 'string' && targetCompany.trim().length > 0
      ? targetCompany.trim()
      : 'Leading Industry Employer';
  const excludeList = sanitizeExcludeList(excludeQuestions);
  const compactAvoid = Array.from(
    new Set([
      ...(Array.isArray(excludeSummaries) ? excludeSummaries : []),
      ...excludeList,
    ])
  )
    .slice(0, 8)
    .map((q: any) => stripCategoryPrefix(String(q || '')).slice(0, 55))
    .filter(Boolean);
  const compactIds = Array.isArray(excludeIds)
    ? excludeIds.filter((id: any) => typeof id === 'string' && id.trim()).slice(0, 8)
    : [];

  const seedNum = Number(sessionNonce) || Date.now();
  const variationAngle =
    INTERVIEW_VARIATION_ANGLES[Math.abs(seedNum) % INTERVIEW_VARIATION_ANGLES.length];

  try {
    const ai = getGeminiClient();

    if (!ai) {
      const localResult = buildFreshLocalVirtualInterviewPlan({
        specialization,
        targetRole,
        targetCompany: cleanCompany,
        companyType,
        excludeQuestions: excludeList.length > 0 ? excludeList : compactAvoid,
        sessionSeed: seedNum,
      });
      const slice = localResult.plan.slice(startNum - 1, startNum - 1 + targetCount);
      return res.json({
        plan: slice,
        exhaustedFallback: localResult.exhaustedFallback,
        unseenRemainingCount: localResult.unseenRemainingCount,
        source: 'curated_virtual_plan',
      });
    }

    const canonicalCategories = [
      'Technical',
      'Technical',
      'Scenario-based',
      'Scenario-based',
      'Attitude-based',
      'Attitude-based',
      'Placement & Company',
      'Placement & Company',
      'Conceptual',
      'Conceptual',
    ];
    const requestedCats = canonicalCategories.slice(startNum - 1, startNum - 1 + targetCount);

    const categoryPlanSpec = requestedCats
      .map((cat, idx) => `Q${startNum + idx}: ${cat}`)
      .join(', ');

    const prompt = `Generate ${targetCount} fresh entry-level interview questions.
Track: ${specialization} | Role: ${targetRole} | Employer: ${cleanCompany !== 'Leading Industry Employer' ? cleanCompany : companyType}
Seed: ${seedNum} | Angle: ${variationAngle}
Order: ${categoryPlanSpec}
${compactIds.length > 0 ? `Recent IDs: ${compactIds.join(', ')}\n` : ''}${compactAvoid.length > 0 ? `Avoid repeating: ${compactAvoid.join(' ; ')}` : ''}
Rules:
- Direct conversational 1-2 sentence question ONLY. NEVER prefix with category labels (no "Technical:", "Behavioral:", "Attitude:", "Scenario:").
- Invent specific metrics/scenarios for ${targetRole}.
- title: 2-4 words (no category prefix).
- expectedKeyPoints: 3 concise bullets (<=10 words each).`;

    const { data: parsed, modelUsed } = await runFastJsonInteraction<any[]>(ai, {
      input: prompt,
      systemInstruction: 'Fast corporate interviewer. Generate crisp, non-repeating questions without category prefixes.',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            questionNumber: { type: 'integer' },
            category: { type: 'string' },
            title: { type: 'string' },
            question: { type: 'string' },
            expectedKeyPoints: { type: 'array', items: { type: 'string' } },
          },
          required: ['questionNumber', 'category', 'title', 'question', 'expectedKeyPoints'],
        },
      },
      timeoutMs: 8500,
    });

    if (!Array.isArray(parsed) || parsed.length < targetCount) {
      throw new Error(`Incomplete ${targetCount}-question plan returned`);
    }

    const excludedNorms = new Set(excludeList.map((q) => normalizeQuestionText(q)));
    const localBackup = buildFreshLocalVirtualInterviewPlan({
      specialization,
      targetRole,
      targetCompany: cleanCompany,
      companyType,
      excludeQuestions: excludeList,
      sessionSeed: seedNum + 17,
    });
    const usedNorms = new Set<string>();

    const plan = parsed.slice(0, targetCount).map((q: any, idx: number) => {
      const cat = requestedCats[idx] || canonicalCategories[idx];
      const qNum = startNum + idx;
      let cleanQuestion = stripCategoryPrefix(q.question || '');
      let cleanTitle = stripCategoryPrefix(q.title || '') || `Prompt ${qNum}`;
      let basePoints = Array.isArray(q.expectedKeyPoints) ? q.expectedKeyPoints : [];

      const norm = normalizeQuestionText(cleanQuestion);
      if (!norm || excludedNorms.has(norm) || usedNorms.has(norm)) {
        const replacement =
          localBackup.plan.find(
            (cand) =>
              cand.category === cat &&
              !excludedNorms.has(normalizeQuestionText(cand.question)) &&
              !usedNorms.has(normalizeQuestionText(cand.question))
          ) ||
          localBackup.plan.find(
            (cand) =>
              !excludedNorms.has(normalizeQuestionText(cand.question)) &&
              !usedNorms.has(normalizeQuestionText(cand.question))
          ) ||
          localBackup.plan[(qNum - 1) % localBackup.plan.length];
        cleanQuestion = stripCategoryPrefix(replacement.question);
        cleanTitle = stripCategoryPrefix(replacement.title);
        basePoints = replacement.expectedKeyPoints;
      }

      usedNorms.add(normalizeQuestionText(cleanQuestion));

      const guide = buildTailoredRecruiterGuide({
        specialization,
        role: targetRole,
        companyType,
        baseKeyPoints: basePoints,
        questionCategory: cat,
        questionText: cleanQuestion,
      });

      return {
        id: `vplan_${Date.now()}_${qNum}`,
        questionNumber: qNum,
        category: cat,
        title: cleanTitle,
        question: cleanQuestion,
        promptContext: `Evaluates ${cat.toLowerCase()} readiness for ${targetRole} (${companyType}).`,
        expectedKeyPoints: guide.keyPointsExpected,
        modelAnswer: guide.sampleStrongAnswer,
        companyContext: `${companyType} panel rubric`,
        recommendedSeconds: 120,
      };
    });

    res.json({
      plan,
      exhaustedFallback: false,
      source: 'gemini',
      model: modelUsed,
    });
  } catch {
    console.info('[Virtual Plan API] Serving curated non-repeating virtual interview plan.');
    const localResult = buildFreshLocalVirtualInterviewPlan({
      specialization,
      targetRole,
      targetCompany: cleanCompany,
      companyType,
      excludeQuestions: excludeList.length > 0 ? excludeList : compactAvoid,
      sessionSeed: seedNum,
    });
    const slice = localResult.plan.slice(startNum - 1, startNum - 1 + targetCount);
    res.json({
      plan: slice,
      exhaustedFallback: localResult.exhaustedFallback,
      unseenRemainingCount: localResult.unseenRemainingCount,
      source: 'curated_virtual_plan_fallback',
    });
  }
});

// 3c. Mock Interview Prompt Batch Generator Endpoint (Supports count=1..4 upfront or prefetch)
app.post('/api/interview/generate-question', async (req, res) => {
  const {
    specialization = 'Software Engineering & Tech',
    role = 'Software Engineer',
    type = 'Technical',
    companyType = 'Corporate / MNC',
    excludeQuestions = [],
    excludeIds = [],
    excludeSummaries = [],
    count = 3,
    sessionNonce,
  } = req.body || {};

  const targetCount = Math.min(Math.max(1, Number(count) || 3), 4);
  const excludeList = sanitizeExcludeList(excludeQuestions);
  const compactAvoid = Array.from(
    new Set([
      ...(Array.isArray(excludeSummaries) ? excludeSummaries : []),
      ...excludeList,
    ])
  )
    .slice(0, 8)
    .map((q: any) => stripCategoryPrefix(String(q || '')).slice(0, 55))
    .filter(Boolean);
  const compactIds = Array.isArray(excludeIds)
    ? excludeIds.filter((id: any) => typeof id === 'string' && id.trim()).slice(0, 8)
    : [];

  const seedNum = Number(sessionNonce) || Date.now();
  const variationAngle =
    INTERVIEW_VARIATION_ANGLES[Math.abs(seedNum) % INTERVIEW_VARIATION_ANGLES.length];

  const localBatch = pickFreshLocalQuestionBatch({
    specialization,
    role,
    type,
    companyType,
    excludeQuestions: excludeList.length > 0 ? excludeList : compactAvoid,
    sessionSeed: seedNum,
    count: targetCount,
  });

  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.json({
        questions: localBatch.questions,
        questionItem: localBatch.questions[0],
        exhaustedFallback: localBatch.exhaustedFallback,
        unseenRemainingCount: localBatch.unseenRemainingCount,
        source: 'curated_domain_bank',
      });
    }

    const prompt = `Generate ${targetCount} distinct, fresh interview question(s).
Track: ${specialization} | Role: ${role} | Company: ${companyType} | Round Focus: ${type}
Seed: ${seedNum} | Angle: ${variationAngle}
${compactIds.length > 0 ? `Recent IDs: ${compactIds.join(', ')}\n` : ''}${compactAvoid.length > 0 ? `Avoid repeating: ${compactAvoid.join(' ; ')}` : ''}
Rules:
- Direct conversational 1-2 sentence question ONLY. NEVER start with category labels ("Technical:", "Behavioral:", "Attitude:", "HR:").
- Each question must test a different scenario/metric for ${role}.
- title: 2-4 words (no category prefix).
- expectedKeyPoints: 3 short bullets (<=10 words each).`;

    const { data: parsed, modelUsed } = await runFastJsonInteraction<any[]>(ai, {
      input: prompt,
      systemInstruction: 'Fast domain interviewer. Output concise JSON array without category prefixes.',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            question: { type: 'string' },
            expectedKeyPoints: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'question', 'expectedKeyPoints'],
        },
      },
      timeoutMs: 7500,
    });

    const excludedNorms = new Set(excludeList.map((q) => normalizeQuestionText(q)));
    const usedNorms = new Set<string>();
    const results: any[] = [];
    const stamp = Date.now();

    for (const rawItem of Array.isArray(parsed) ? parsed : []) {
      if (results.length >= targetCount) break;
      const cleanQuestion = stripCategoryPrefix(rawItem?.question || '');
      const cleanTitle = stripCategoryPrefix(rawItem?.title || '');
      const norm = normalizeQuestionText(cleanQuestion);
      if (!norm || excludedNorms.has(norm) || usedNorms.has(norm)) continue;
      usedNorms.add(norm);

      const guide = buildTailoredRecruiterGuide({
        specialization,
        role,
        companyType,
        baseKeyPoints: Array.isArray(rawItem?.expectedKeyPoints) ? rawItem.expectedKeyPoints : [],
        questionCategory: type,
        questionText: cleanQuestion,
      });

      results.push({
        id: `gen_int_${stamp}_${results.length + 1}`,
        specialization,
        type,
        role,
        title: cleanTitle || `${role} Prompt`,
        question: cleanQuestion,
        promptContext: `Evaluates ${type.toLowerCase()} readiness for ${role} (${companyType}).`,
        expectedKeyPoints: guide.keyPointsExpected,
        modelAnswer: guide.sampleStrongAnswer,
      });
    }

    // Pad from local unseen batch if model returned fewer unique items
    for (const localItem of localBatch.questions) {
      if (results.length >= targetCount) break;
      const norm = normalizeQuestionText(localItem.question);
      if (!norm || usedNorms.has(norm)) continue;
      usedNorms.add(norm);
      results.push(localItem);
    }

    if (results.length === 0) {
      throw new Error('Empty generated questions');
    }

    res.json({
      questions: results,
      questionItem: results[0],
      exhaustedFallback: false,
      source: 'gemini',
      model: modelUsed,
    });
  } catch {
    res.json({
      questions: localBatch.questions,
      questionItem: localBatch.questions[0],
      exhaustedFallback: localBatch.exhaustedFallback,
      unseenRemainingCount: localBatch.unseenRemainingCount,
      source: 'curated_domain_fallback',
    });
  }
});

// 4. Career Roadmap Generator Endpoint
app.post('/api/career/roadmap', async (req, res) => {
  try {
    const { targetRole = 'Full Stack Engineer', currentSkills = [], timeHorizon = '6 Months' } = req.body;
    const ai = getGeminiClient();

    if (!ai) {
      return res.json({
        milestones: [
          {
            phase: 'Phase 1: Foundations & Core Architecture',
            duration: 'Weeks 1-4',
            skills: ['Core Language Mechanics', 'System Architecture Patterns', 'Git & CI/CD'],
            project: 'Build an end-to-end full stack service with persistent database and automated testing.',
          },
          {
            phase: 'Phase 2: Scalability & Performance',
            duration: 'Weeks 5-10',
            skills: ['Caching & Redis', 'Database Indexing & Query Plans', 'Asynchronous Job Queues'],
            project: 'Implement a distributed rate limiter and event bus with load testing benchmarks.',
          },
          {
            phase: 'Phase 3: Real-World Case Studies & Portfolio',
            duration: 'Weeks 11-18',
            skills: ['Cloud Deployment (Docker/K8s)', 'Security & OWASP', 'System Design Trade-offs'],
            project: 'Publish a production-grade open source project with live demo and architecture documentation.',
          },
          {
            phase: 'Phase 4: Interview Sprints & Placement Offers',
            duration: 'Weeks 19-24',
            skills: ['Algorithmic Sprints (Blind 75)', 'Behavioral STAR Storytelling', 'System Design Defense'],
            project: 'Complete 10 live mock interviews and secure 3 high-tier interview rounds.',
          },
        ],
        source: 'local_template',
      });
    }

    const { response, modelUsed } = await generateWithGeminiResilience(ai, {
      primaryModel: 'gemini-3.5-flash-lite',
      contents: `Create a high-impact, professional career transition roadmap for a candidate aiming to become a "${targetRole}".
Current background/skills: ${JSON.stringify(currentSkills)}. Time Horizon: ${timeHorizon}.
Generate 4 sequential phases with realistic timelines, required skills to develop, and a signature portfolio project for each phase.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              phase: { type: Type.STRING },
              duration: { type: Type.STRING },
              skills: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              project: { type: Type.STRING },
            },
            required: ['phase', 'duration', 'skills', 'project'],
          },
        },
      },
    });

    const milestones = JSON.parse(response.text || '[]');
    res.json({ milestones, source: 'gemini', model: modelUsed });
  } catch (err: any) {
    console.warn('[Roadmap API] Gemini unavailable or busy, serving structured roadmap template. Reason:', err?.message || err);
    res.json({
      milestones: [
        {
          phase: 'Phase 1: Foundations & Core Competencies',
          duration: 'Weeks 1-4',
          skills: ['Domain Fundamentals', 'Industry Tools & Workflow', 'Portfolio Kickoff'],
          project: 'Complete an end-to-end practical project showcasing core domain mastery.',
        },
        {
          phase: 'Phase 2: Advanced Mechanics & Real-World Application',
          duration: 'Weeks 5-10',
          skills: ['Architecture & Modeling', 'Case Analysis', 'Performance Benchmarks'],
          project: 'Design and deploy a production-grade solution solving an authentic industry challenge.',
        },
        {
          phase: 'Phase 3: Cross-functional Leadership & Polish',
          duration: 'Weeks 11-18',
          skills: ['Stakeholder Communication', 'System Optimization', 'Interview Frameworks'],
          project: 'Publish case study write-up with architectural trade-offs and business impact.',
        },
        {
          phase: 'Phase 4: Placement Sprints & Industry Offers',
          duration: 'Weeks 19-24',
          skills: ['STAR Storytelling', 'Technical Deep Dives', 'Offer Negotiation'],
          project: 'Complete 10 live mock interviews and secure top placement opportunities.',
        },
      ],
      source: 'local_template_fallback',
    });
  }
});

// Helper for local learning module generation
function generateLocalLearningModule(query: string, specialization: string, targetRole: string) {
  const clean = query.trim();
  const title = `${clean.charAt(0).toUpperCase() + clean.slice(1)} Principles & Masterclass`;
  const isHealth = clean.toLowerCase().includes('drug') || clean.toLowerCase().includes('malaria') || specialization.toLowerCase().includes('health');
  
  return {
    id: `mod_${Date.now()}`,
    specialization,
    title,
    subject: isHealth ? 'Clinical Pharmacology & Healthcare' : 'Core Domain Engineering & Analysis',
    difficulty: 'Applied' as const,
    description: `Comprehensive academic foundations, operational workflows, and interview problem-solving frameworks for ${clean} in the context of ${specialization}.`,
    keyConcepts: [
      {
        title: `Core Foundations & Mechanisms of ${clean}`,
        description: `Primary theoretical basis, underlying mechanical/molecular/systemic workflows, and industry standard protocols.`,
        frameworkOrFormula: `Architecture: Input -> Core Transformation -> Performance & Outcome Validation`,
      },
      {
        title: `Industry Implementation & Guidelines`,
        description: `Operational best practices, clinical or system protocols, and real-world deployment considerations for ${clean}.`,
        frameworkOrFormula: `Operational Matrix: Target Identification -> Regimen/Protocol Design -> Metric Monitoring`,
      },
      {
        title: `Comparative Analysis & Edge Cases`,
        description: `Critical trade-offs, contraindications or system bottlenecks, and mitigation strategies required for high-reliability results.`,
        frameworkOrFormula: `Risk-Benefit Benchmark: Efficiency / Risk Profile >= Regulatory Threshold`,
      },
    ],
    interviewFocusQuestions: [
      {
        question: `How would you explain the core operational mechanics and strategic importance of "${clean}" in a high-stakes interview?`,
        modelKeyPoints: `Define the concept concisely, explain the underlying mechanism or architecture, present a real-world application, and address trade-offs and compliance.`,
      },
      {
        question: `What are common failure modes or challenges associated with "${clean}", and what countermeasures do you implement?`,
        modelKeyPoints: `Identify risk triggers (e.g., resistance, concurrency, latency, or side-effects), establish monitoring metrics, and deploy structured mitigation workflows.`,
      },
    ],
    quizTopicLink: clean,
  };
}

// In-memory cache for learning hub concepts
const learningHubConceptCache = new Map<string, any>();

// 5. Learning Hub Concept Generation Endpoint (Universal for all disciplines & search prompts)
app.post('/api/learning-hub/generate-concept', async (req, res) => {
  try {
    const {
      query,
      specialization = 'Software Engineering & Tech',
      targetRole = 'Specialist',
    } = req.body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const trimmedQuery = query.trim();
    const cacheKey = `${specialization.toLowerCase()}:::${trimmedQuery.toLowerCase()}`;
    if (learningHubConceptCache.has(cacheKey)) {
      return res.json({
        module: learningHubConceptCache.get(cacheKey),
        source: 'gemini-cached',
        model: 'gemini-3.8-flash',
      });
    }

    const ai = getGeminiClient();

    if (!ai) {
      const fallbackModule = generateLocalLearningModule(trimmedQuery, specialization, targetRole);
      return res.json({
        module: fallbackModule,
        source: 'local_mentor',
        model: 'gemini-3.8-flash-fallback',
      });
    }

    const prompt = `You are a distinguished university professor, industry principal engineer, and curriculum architect.
A learner in the "${specialization}" specialization (targeting the role "${targetRole}") has queried: "${trimmedQuery}".

Generate a rich, authoritative, and pedagogically comprehensive learning module for this specific query.
Requirements:
1. title: Precise, informative title (e.g., "Antimalarial Pharmacology & Clinical Protocols" or "Distributed Systems Consensus & Paxos").
2. subject: Appropriate subject or disciplinary area.
3. difficulty: One of "Core", "Applied", or "Advanced".
4. description: 2-3 sentence overview explaining why this concept matters and its real-world application.
5. keyConcepts: Array of 3 distinct concepts. For each:
   - title: Specific sub-concept title.
   - description: 3-4 sentence comprehensive explanation of principles, mechanisms, or workflows.
   - frameworkOrFormula: An exact formula, chemical/reaction pathway, code snippet, or analytical framework.
6. interviewFocusQuestions: Array of 2 realistic placement interview questions testing technical accuracy and strategic trade-offs, with comprehensive model answers (modelKeyPoints).
7. quizTopicLink: A concise topic title suitable for practice quizzes.`;

    const { response, modelUsed } = await generateWithGeminiResilience(ai, {
      primaryModel: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subject: { type: Type.STRING },
            difficulty: { type: Type.STRING, enum: ['Core', 'Applied', 'Advanced'] },
            description: { type: Type.STRING },
            keyConcepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  frameworkOrFormula: { type: Type.STRING },
                },
                required: ['title', 'description'],
              },
            },
            interviewFocusQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  modelKeyPoints: { type: Type.STRING },
                },
                required: ['question', 'modelKeyPoints'],
              },
            },
            quizTopicLink: { type: Type.STRING },
          },
          required: ['title', 'subject', 'difficulty', 'description', 'keyConcepts', 'interviewFocusQuestions'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    const validDifficulty = (['Core', 'Advanced', 'Applied'].includes(parsed.difficulty)
      ? parsed.difficulty
      : 'Applied') as 'Core' | 'Advanced' | 'Applied';

    const module = {
      id: `ai_mod_${Date.now()}`,
      specialization,
      title: parsed.title || trimmedQuery,
      subject: parsed.subject || 'Core Domain Studies',
      difficulty: validDifficulty,
      description: parsed.description || `In-depth analysis and principles of ${trimmedQuery}.`,
      keyConcepts: (parsed.keyConcepts || []).map((c: any) => ({
        title: c.title,
        description: c.description,
        frameworkOrFormula: c.frameworkOrFormula || '',
      })),
      interviewFocusQuestions: (parsed.interviewFocusQuestions || []).map((q: any) => ({
        question: q.question,
        modelKeyPoints: q.modelKeyPoints,
      })),
      quizTopicLink: parsed.quizTopicLink || trimmedQuery,
    };

    learningHubConceptCache.set(cacheKey, module);

    res.json({
      module,
      source: 'gemini',
      model: modelUsed,
    });
  } catch (err: any) {
    console.warn('[Learning Hub Generate] Gemini unavailable or error. Serving resilient structured module. Reason:', err?.message || err);
    const fallbackModule = generateLocalLearningModule(
      req.body.query || 'Core Concepts',
      req.body.specialization || 'Software Engineering & Tech',
      req.body.targetRole || 'Specialist'
    );
    res.json({
      module: fallbackModule,
      source: 'local_fallback',
      model: 'resilient-template',
    });
  }
});

// Helper: Curated Questions fallback (Universal across disciplines)
function getCuratedQuizQuestions(
  subject: string = 'Data Structures & Algorithms',
  topic: string = '',
  specialization: string = 'Software Engineering & Tech',
  count: number = 3,
  targetRole: string = ''
) {
  const isSupplyChain = specialization.includes('Supply Chain') || targetRole.includes('Supply Chain') || targetRole.includes('Logistics') || targetRole.includes('Procurement') || subject.toLowerCase().includes('supply chain') || subject.toLowerCase().includes('logistics') || subject.toLowerCase().includes('procurement') || subject.toLowerCase().includes('inventory');
  const isOperations = specialization.includes('Operations') || targetRole.includes('Operations') || targetRole.includes('Lean') || targetRole.includes('Six Sigma') || subject.toLowerCase().includes('operations') || subject.toLowerCase().includes('six sigma') || subject.toLowerCase().includes('capacity') || subject.toLowerCase().includes('bottleneck');
  const isTech = (!isSupplyChain && !isOperations) && (specialization.includes('Software') || specialization.includes('AI') || subject.toLowerCase().includes('algorithm') || subject.toLowerCase().includes('data structure') || subject.toLowerCase().includes('system'));
  const isProduct = specialization.includes('Product');
  const isMarketing = specialization.includes('Marketing');

  const trackSpecificPool = (() => {
    if (isSupplyChain) {
      return [
        {
          id: `cur_scm_${Date.now()}_1`,
          specialization: 'Supply Chain Management',
          subject: 'Inventory Optimization & EOQ Modeling',
          topic: 'Economic Order Quantity & Safety Stock',
          difficulty: 'Intermediate' as const,
          question: 'Under the classic Economic Order Quantity (EOQ) formula, what happens to optimal order quantity if annual demand quadruples (4x) while holding and ordering costs remain unchanged?',
          options: [
            'Optimal order quantity doubles (2x)',
            'Optimal order quantity quadruples (4x)',
            'Optimal order quantity stays the same',
            'Optimal order quantity increases by 50%',
          ],
          correctAnswerIndex: 0,
          explanation: 'Because EOQ = √((2 × D × S) / H), multiplying annual demand D by 4 results in √4 = 2 times the original order quantity.',
          formula: 'EOQ = √((2DS) / H)',
          keyTakeaway: 'Order quantity scales with the square root of demand, providing economies of scale in ordering and inventory holding.',
        },
        {
          id: `cur_scm_${Date.now()}_2`,
          specialization: 'Supply Chain Management',
          subject: 'Global Logistics & Freight Distribution',
          topic: 'Incoterms 2020 & Risk Allocation',
          difficulty: 'Intermediate' as const,
          question: 'Under Incoterms 2020, which shipping rule places maximum responsibility, risk, import duty, and local transport cost on the SELLER until delivered at buyer premises?',
          options: [
            'DDP (Delivered Duty Paid)',
            'FOB (Free On Board)',
            'CIF (Cost, Insurance and Freight)',
            'EXW (Ex Works)',
          ],
          correctAnswerIndex: 0,
          explanation: 'DDP (Delivered Duty Paid) places the maximum obligation on the seller, who must bear all risks, freight costs, customs clearance, import tariffs, and inland delivery to the agreed buyer destination.',
          formula: 'Risk/Cost Spectrum: EXW (Min Seller) ───► DDP (Max Seller)',
          keyTakeaway: 'DDP transfers all transit risk and customs burden to the seller until arrival at the destination door.',
        },
        {
          id: `cur_scm_${Date.now()}_3`,
          specialization: 'Supply Chain Management',
          subject: 'Strategic Procurement & Vendor Negotiation',
          topic: 'Kraljic Spend Matrix',
          difficulty: 'Intermediate' as const,
          question: 'In the Kraljic Matrix, a purchased item characterized by high supply risk and low financial spend impact is categorized as:',
          options: [
            'Bottleneck item (Requires secure volume contracts and contingency suppliers)',
            'Leverage item (Requires aggressive tendering and dynamic pricing)',
            'Strategic item (Requires deep partnership and executive collaboration)',
            'Non-critical item (Requires automated e-procurement and catalog orders)',
          ],
          correctAnswerIndex: 0,
          explanation: 'Bottleneck items have low profit impact but high supply market risk due to scarce suppliers or proprietary specifications. The procurement strategy focuses on contract security and safety stocks.',
          formula: 'Kraljic Quadrant: High Risk + Low Impact = Bottleneck Item',
          keyTakeaway: 'Secure buffer stocks and alternate vendors for bottleneck items to prevent line-down incidents.',
        },
      ];
    }

    if (isOperations) {
      return [
        {
          id: `cur_ops_${Date.now()}_1`,
          specialization: 'Operations Management',
          subject: 'Process Flow Analysis & Bottleneck Identification',
          topic: 'Little’s Law & Work-in-Progress (WIP)',
          difficulty: 'Intermediate' as const,
          question: 'A manufacturing assembly line maintains an average Work-in-Progress (WIP) of 180 units and completes 15 units per hour. According to Little’s Law, what is the average Flow Time (Cycle Time) for a unit through the system?',
          options: ['12 hours', '27 hours', '9 hours', '15 hours'],
          correctAnswerIndex: 0,
          explanation: 'According to Little’s Law, WIP = Throughput (R) × Flow Time (T). Rearranging for Flow Time: T = WIP / R = 180 units / (15 units/hour) = 12 hours.',
          formula: 'Little’s Law: WIP = Throughput (R) × Flow Time (T)',
          keyTakeaway: 'To reduce lead time without expanding capacity, operations managers must directly reduce excess WIP queues.',
        },
        {
          id: `cur_ops_${Date.now()}_2`,
          specialization: 'Operations Management',
          subject: 'Lean Manufacturing & Six Sigma (DMAIC)',
          topic: 'Process Capability (Cp & Cpk)',
          difficulty: 'Intermediate' as const,
          question: 'A precision machining process has a Cp of 1.67 but a Cpk of 0.85. What does this divergence signify to the Operations Manager?',
          options: [
            'The process has low variability and good potential, but the process mean is off-center relative to specification limits',
            'The measurement system has unacceptable gage repeatability error',
            'The process variance is too wide to fit within the customer specification tolerances',
            'The process is completely out of statistical control due to machine vibration',
          ],
          correctAnswerIndex: 0,
          explanation: 'Cp measures process spread relative to specification width (USL - LSL) / 6σ, while Cpk accounts for centering relative to the specification limits. A high Cp (1.67) indicates low variation, but Cpk < 1.0 proves the process average has drifted toward one specification boundary.',
          formula: 'Cpk = min[(USL - μ) / 3σ, (μ - LSL) / 3σ]',
          keyTakeaway: 'Re-centering the machine mean can instantly lift Cpk to match Cp without purchasing tighter equipment.',
        },
        {
          id: `cur_ops_${Date.now()}_3`,
          specialization: 'Operations Management',
          subject: 'Operational KPIs & Overall Equipment Effectiveness (OEE)',
          topic: 'Overall Equipment Effectiveness (OEE)',
          difficulty: 'Intermediate' as const,
          question: 'An automated packing cell operates with 85% Availability, 90% Performance efficiency, and 98% Quality rate. What is the cell’s Overall Equipment Effectiveness (OEE)?',
          options: ['74.97%', '85.00%', '91.00%', '82.50%'],
          correctAnswerIndex: 0,
          explanation: 'OEE is the product of Availability × Performance × Quality = 0.85 × 0.90 × 0.98 = 0.7497 (74.97%).',
          formula: 'OEE = Availability × Performance × Quality',
          keyTakeaway: 'World-class OEE benchmark is typically 85%+; compounding sub-losses significantly erode total line output.',
        },
      ];
    }

    if (isTech) {
      return [
        {
          id: `cur_tech_${Date.now()}_1`,
          specialization,
          subject: 'Data Structures & Algorithms',
          topic: 'Time Complexity & Hash Tables',
          difficulty: 'Intermediate' as const,
          question: 'What is the average and worst-case time complexity of lookup in a Hash Table, and what causes the worst-case degradation?',
          options: [
            'Average O(1), Worst O(N) when all keys collide into the same bucket',
            'Average O(log N), Worst O(N) due to binary tree rebalancing',
            'Average O(1), Worst O(log N) using separate chaining',
            'Average O(N), Worst O(N^2) during dynamic resizing',
          ],
          correctAnswerIndex: 0,
          explanation: 'Under uniform hashing, Hash Table lookups take O(1) average time. If keys collide into the same bucket, lookup degrades to O(N) traversal.',
          formula: 'Average: O(1) | Worst-Case: O(N)',
          keyTakeaway: 'Always choose high-entropy hash functions and monitor bucket load factor (typically resize at 0.75).',
        },
        {
          id: `cur_tech_${Date.now()}_2`,
          specialization,
          subject: 'System Design & Distributed Systems',
          topic: 'CAP Theorem & Database Consistency',
          difficulty: 'Intermediate' as const,
          question: 'In the CAP theorem for distributed databases across an unreliable network partition (P), what is the fundamental trade-off?',
          options: [
            'You can guarantee both Consistency (C) and Availability (A) by doubling network bandwidth',
            'You must choose between Consistency (returning the latest write or an error) vs Availability (every non-failing node returns a response)',
            'Partition tolerance can be eliminated entirely by co-locating servers in a single data center',
            'ACID transactions automatically solve network partitions without latency overhead',
          ],
          correctAnswerIndex: 1,
          explanation: 'Because network partitions (P) are unavoidable in distributed physical networks, a system must choose between CP (Consistency) or AP (Availability).',
          formula: 'CAP Theorem: Choose CP or AP during a network partition (P)',
          keyTakeaway: 'Financial ledgers prioritize CP; social feeds and chat notifications often adopt AP with eventual consistency.',
        },
        {
          id: `cur_tech_${Date.now()}_3`,
          specialization,
          subject: 'Web Architecture & Concurrency',
          topic: 'Event Loop & Non-Blocking I/O',
          difficulty: 'Intermediate' as const,
          question: 'How does Node.js achieve high concurrency despite executing JavaScript code on a single thread?',
          options: [
            'It spawns a new OS thread for every incoming HTTP request',
            'It delegates asynchronous I/O operations (network, disk) to libuv worker pool or kernel epoll/kqueue and processes callbacks via an event loop',
            'It compiles JavaScript into multi-threaded assembly on the fly',
            'It uses hardware hyper-threading at the browser engine level',
          ],
          correctAnswerIndex: 1,
          explanation: 'Node.js utilizes the libuv event loop to delegate non-blocking I/O to kernel abstractions and worker pools without blocking client connections.',
          formula: 'Architecture: Single JS Thread + libuv Event Loop + Non-blocking I/O',
          keyTakeaway: 'Avoid CPU-heavy operations on the main loop to prevent starving incoming I/O requests.',
        },
      ];
    }

    if (isProduct) {
      return [
        {
          id: `cur_pm_${Date.now()}_1`,
          specialization,
          subject: 'Product Management',
          topic: 'Prioritization Frameworks',
          difficulty: 'Intermediate' as const,
          question: 'In the RICE prioritization framework for product backlogs, how is the composite score calculated?',
          options: [
            '(Reach × Impact × Confidence) / Effort',
            '(Revenue + Impact) / Customer Effort Score',
            '(Retention × Innovation) / Cost of Delay',
            '(Reach × Engagement) / Sprint Velocity',
          ],
          correctAnswerIndex: 0,
          explanation: 'RICE score = (Reach × Impact × Confidence) / Effort, balancing user impact against engineering effort and confidence.',
          formula: 'RICE Score = (R × I × C) / E',
          keyTakeaway: 'High-effort features must demonstrate disproportionate reach and confidence to win backlog prioritization.',
        },
        {
          id: `cur_pm_${Date.now()}_2`,
          specialization,
          subject: 'Product Analytics',
          topic: 'North Star Metric & Cohorts',
          difficulty: 'Intermediate' as const,
          question: 'Which of the following best describes an effective "North Star Metric" (NSM) for a B2B SaaS platform?',
          options: [
            'Total registered users since company founding',
            'Weekly Active Users completing at least one core collaborative workflow',
            'Gross revenue in the last 24 hours regardless of churn',
            'Number of marketing page impressions per week',
          ],
          correctAnswerIndex: 1,
          explanation: 'An effective North Star Metric captures recurring core value delivered to customers rather than cumulative vanity counts.',
          formula: 'NSM = Customer Value Realized × Frequency of Engagement',
          keyTakeaway: 'Focus on metrics that reflect recurring customer value realization rather than one-time acquisition.',
        },
      ];
    }

    if (isMarketing) {
      return [
        {
          id: `cur_mkt_${Date.now()}_1`,
          specialization,
          subject: 'Performance Marketing & Growth',
          topic: 'CAC & LTV Unit Economics',
          difficulty: 'Intermediate' as const,
          question: 'A SaaS product has an ARPU of $100/month, an 80% gross margin, and a 4% monthly churn rate. What is its estimated Customer Lifetime Value (LTV)?',
          options: ['$2,000', '$1,600', '$2,500', '$3,200'],
          correctAnswerIndex: 0,
          explanation: 'LTV = (ARPU × Gross Margin) / Monthly Churn = ($100 × 0.80) / 0.04 = $80 / 0.04 = $2,000.',
          formula: 'LTV = (ARPU × Gross Margin %) / Churn Rate',
          keyTakeaway: 'Maintain an LTV:CAC ratio of at least 3:1 for sustainable paid acquisition.',
        },
        {
          id: `cur_mkt_${Date.now()}_2`,
          specialization,
          subject: 'Paid Media & Funnel Optimization',
          topic: 'ROAS vs Contribution Margin',
          difficulty: 'Intermediate' as const,
          question: 'Why might a paid social campaign showing a 4.0x ROAS still lose money for an e-commerce brand?',
          options: [
            'When product COGS, shipping, payment fees, and returns consume more than 75% of revenue',
            'Because ROAS excludes ad impressions',
            'Because organic clicks are always counted inside paid ROAS',
            'When CTR exceeds 3%',
          ],
          correctAnswerIndex: 0,
          explanation: 'At 4.0x ROAS, ad spend is 25% of revenue. If variable product costs (COGS, shipping, discounts, returns) exceed 75% of revenue, contribution margin turns negative.',
          formula: 'Break-even ROAS = 1 / Gross Margin %',
          keyTakeaway: 'Always optimize paid campaigns toward contribution margin or POAS rather than top-line ROAS alone.',
        },
      ];
    }

    return [];
  })();

  const allDefaults = [
    ...trackSpecificPool,
    {
      id: `cur_${Date.now()}_1`,
      specialization: 'Finance & FinTech',
      subject: 'Corporate Finance',
      topic: 'WACC & Capital Structure',
      difficulty: 'Intermediate' as const,
      question: 'Why is the after-tax cost of debt used when calculating a firm’s Weighted Average Cost of Capital (WACC)?',
      options: [
        'Debt holders demand lower yields than preferred stockholders',
        'Interest expenses are tax-deductible, creating a corporate interest tax shield',
        'Corporate bankruptcy codes guarantee equity returns before senior debt',
        'The Federal Reserve subsidizes corporate debt issuances',
      ],
      correctAnswerIndex: 1,
      explanation: 'Because interest paid on corporate debt reduces taxable income, the effective cash cost of debt to the business is Kd × (1 - Tax Rate).',
      formula: 'After-tax Cost of Debt = Pre-tax Kd × (1 - Tax Rate)',
      keyTakeaway: 'Always tax-adjust debt costs in WACC.',
    },
    {
      id: `cur_${Date.now()}_2`,
      specialization: 'Finance & FinTech',
      subject: 'Financial Accounting',
      topic: '3-Statement Flow Mechanics',
      difficulty: 'Intermediate' as const,
      question: 'How does an increase in Inventory of $20M affect the Cash Flow Statement and Balance Sheet?',
      options: [
        'Operating Cash Flow increases by $20M; Assets increase by $40M',
        'Operating Cash Flow decreases by $20M (use of cash); Inventory asset increases by $20M, balancing cash drop',
        'Net income drops immediately by $20M through Cost of Goods Sold',
        'Retained earnings drop by $20M while liabilities rise by $20M',
      ],
      correctAnswerIndex: 1,
      explanation: 'Purchasing inventory ties up cash (-$20M in Operating Cash Flow) while Inventory asset increases by $20M on the Balance Sheet.',
      formula: 'ΔCash = -ΔInventory (when paid in cash)',
      keyTakeaway: 'Increases in current assets are cash outflows; decreases are cash inflows.',
    },
    {
      id: `cur_${Date.now()}_3`,
      specialization: 'Finance & FinTech',
      subject: 'Valuation & DCF',
      topic: 'Unlevered Free Cash Flow',
      difficulty: 'Intermediate' as const,
      question: 'What is the correct formula to calculate Unlevered Free Cash Flow (Free Cash Flow to Firm) starting from EBIT?',
      options: [
        'EBIT × (1 - Tax Rate) + D&A - CapEx - ΔNet Working Capital',
        'EBIT + Net Income - Dividends + Total Debt',
        'EBITDA - Interest Expense - Taxes + Share Repurchases',
        'Gross Profit - Operating Expenses + Cash from Financing',
      ],
      correctAnswerIndex: 0,
      explanation: 'Unlevered Free Cash Flow = NOPAT (EBIT × (1 - t)) + D&A - CapEx - ΔNet Working Capital.',
      formula: 'UFCF = EBIT(1 - t) + D&A - CapEx - ΔNWC',
      keyTakeaway: 'UFCF is discounted by WACC to arrive at Enterprise Value.',
    },
    {
      id: `cur_${Date.now()}_4`,
      specialization: 'Business Analytics',
      subject: 'KPI & Diagnostic Analytics',
      topic: 'Cohort Retention & Funnel Diagnosis',
      difficulty: 'Intermediate' as const,
      question: 'Weekly active users rose 12% overall, yet 30-day cohort retention fell 6 percentage points. What is the most likely diagnosis?',
      options: [
        'Top-of-funnel acquisition spiked, masking weaker activation or onboarding quality in new cohorts',
        'Database storage latency caused past revenue to double-count',
        'Seasonality always raises both acquisition and retention simultaneously',
        'Customer lifetime value automatically increases when churn rises',
      ],
      correctAnswerIndex: 0,
      explanation: 'Blended top-line WAU can grow from marketing campaigns while newly acquired users churn early if onboarding or product fit drops.',
      formula: 'Cohort Retention(t) = Active Users from Cohort at Day t / Cohort Size at Day 0',
      keyTakeaway: 'Always pair aggregate growth metrics with cohort retention to catch leaky-bucket acquisition.',
    },
    {
      id: `cur_${Date.now()}_5`,
      specialization: 'General Business & Analytics',
      subject: 'Decision Making & Trade-offs',
      topic: 'Hypothesis Testing & A/B Tests',
      difficulty: 'Intermediate' as const,
      question: 'When running an A/B test on a checkout flow, why should you avoid peeking and stopping early as soon as p < 0.05 on Day 2?',
      options: [
        'Early stopping inflates false-positive rate and misses day-of-week user mix bias',
        'Statistical power increases linearly when sample size shrinks',
        'Conversion rates cannot vary between weekdays and weekends',
        'P-values only apply to linear regression models',
      ],
      correctAnswerIndex: 0,
      explanation: 'Repeated peeking inflates Type I error (false positives) and short runs fail to capture full weekly behavioral cycles.',
      formula: 'Run until pre-computed Minimum Detectable Effect sample size + >= 1 full weekly cycle',
      keyTakeaway: 'Lock sample size and test duration upfront before inspecting significance.',
    },
  ];

  const deduped: any[] = [];
  const seenQuestions = new Set<string>();
  for (const item of allDefaults) {
    if (seenQuestions.has(item.question)) continue;
    seenQuestions.add(item.question);
    deduped.push(item);
  }
  return deduped.slice(0, count);
}

// Helper: Local assistant response generator (Universal across disciplines)
function generateLocalAssistantResponse(
  message: string,
  topic: string,
  specialization: string = 'Software Engineering & Tech',
  targetRole: string = 'Software Engineer'
) {
  const query = message.toLowerCase();

  // Tech / Software / System Design
  if (query.includes('system design') || query.includes('url shortener') || query.includes('rate limit') || query.includes('microservice') || query.includes('distributed')) {
    return {
      content: `### System Design Architecture & Scalability Guide

When designing scalable systems (e.g. for a **${targetRole}** interview):

#### 1. Requirements & Scope Clarification
- **Functional**: Core user actions (e.g. shorten URL, redirect in < 50ms, custom aliases, analytics).
- **Non-Functional**: High availability (99.99%), low latency, read-heavy ratio (e.g. 100:1 read to write), horizontal scalability.

#### 2. Capacity Estimation & Back-of-the-envelope
- **Writes**: $1\\text{M new URLs/day} \\approx 12\\text{ writes/sec}$.
- **Reads**: $100\\text{M redirects/day} \\approx 1,200\\text{ reads/sec}$.
- **Storage**: $500\\text{ bytes per mapping} \\times 1\\text{B records} \\approx 500\\text{GB}$ (fits comfortably on distributed storage).

#### 3. Core Architecture
\`\`\`text
[Client] ──> [Cloudflare CDN / DNS] ──> [API Gateway / Rate Limiter]
                                               │
                                       [Service Cluster]
                                         │           │
                               [Redis Cache]   [Postgres / DynamoDB]
\`\`\`

#### 4. Key Trade-offs
- **Hashing**: Use Base62 encoding on an auto-incrementing 64-bit ID (via Snowflake or DB sequence) rather than MD5/SHA256 truncation to prevent collisions.
- **Caching**: 80/20 Pareto rule; cache hot 20% of links in Redis with LRU eviction.`,
      suggestedFollowups: [
        'How would you handle cache stampede during breaking news redirects?',
        'What database schema would you choose (PostgreSQL vs DynamoDB)?',
        'How do you implement distributed rate limiting with Token Bucket?',
      ],
    };
  }

  // DSA / Code / Algorithms
  if (query.includes('algorithm') || query.includes('dynamic programming') || query.includes('dsa') || query.includes('leetcode') || query.includes('binary search') || query.includes('graph')) {
    return {
      content: `### Algorithmic Problem Solving Framework

Mastering technical coding rounds for **${targetRole}**:

#### 1. The 5-Step Interview Protocol:
1. **Clarify Constraints**: Edge cases (empty array, negative values, integer overflow, duplicates).
2. **Brute Force First**: State the naive solution and its Big-O time/space complexity before writing code.
3. **Identify Bottleneck**: Look for repeated subproblems (Dynamic Programming) or sorted properties (Binary Search / Two Pointers).
4. **Clean Implementation**: Write modular, readable code with descriptive variable names.
5. **Dry Run & Test**: Step through an example input by hand before claiming completion.

#### 2. Classic Two-Pointer Example (TypeScript):
\`\`\`typescript
function twoSumSorted(nums: number[], target: number): [number, number] | null {
  let left = 0;
  let right = nums.length - 1;

  while (left < right) {
    const sum = nums[left] + nums[right];
    if (sum === target) return [left, right];
    if (sum < target) {
      left++; // Need larger sum
    } else {
      right--; // Need smaller sum
    }
  }
  return null;
}
// Time Complexity: O(N) | Space Complexity: O(1)
\`\`\``,
      suggestedFollowups: [
        'How do you decide between Memoization (Top-Down) vs Tabulation (Bottom-Up)?',
        'What are the 14 core coding patterns every candidate must know?',
        'Can you show how to detect a cycle in a Directed Graph?',
      ],
    };
  }

  // AI & Data Science / ML / LLMs / RAG
  if (
    specialization.includes('AI') ||
    specialization.includes('Data Science') ||
    query.includes('transformer') ||
    query.includes('attention') ||
    query.includes('rag') ||
    query.includes('llm') ||
    query.includes('xgboost') ||
    query.includes('machine learning') ||
    query.includes('deep learning')
  ) {
    return {
      content: `### AI & Data Science Engineering Guide

Here is the structured technical breakdown for **${targetRole}**:

#### 1. Core Mechanics: Scaled Dot-Product Self-Attention
In modern Transformer architectures, Self-Attention allows every token to attend to every other token:
$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$
- **Why scale by $\\sqrt{d_k}$?**: For large embedding dimensions, dot products grow large in magnitude, pushing the softmax function into regions with tiny gradients (gradient vanishing). Scaling preserves unit variance.
- **Multi-Head Attention**: Projects $Q, K, V$ into $h$ distinct subspaces, enabling the network to simultaneously focus on syntax, semantics, and long-range dependencies.

#### 2. Enterprise Production RAG Stack
\`\`\`text
[User Query] ──> [Query Expansion & HyDE]
                       │
             [Hybrid Search: Dense Vector + BM25 Sparse]
                       │
             [Cross-Encoder Reranker (e.g. bge-reranker)]
                       │
             [Top-K Context Chunks + System Prompt] ──> [Gemini 3.8 Flash] ──> [Grounded Output]
\`\`\`

#### 3. Real-World Model Evaluation & Guardrails
- **Drift Detection**: Use Population Stability Index (PSI) and Kolmogorov-Smirnov (KS) tests for feature drift.
- **RAG Triad**: Evaluate Context Relevance, Groundedness (faithfulness), and Answer Relevance (Ragas framework).`,
      suggestedFollowups: [
        'How does LoRA (Low-Rank Adaptation) fine-tune LLMs with minimal VRAM?',
        'What are the trade-offs between dense vector search and hybrid BM25 search?',
        'How do you handle out-of-distribution (OOD) data in production ML pipelines?',
      ],
    };
  }

  // Product Management
  if (
    specialization.includes('Product') ||
    query.includes('circles') ||
    query.includes('rice') ||
    query.includes('north star') ||
    query.includes('prd') ||
    query.includes('product manager')
  ) {
    return {
      content: `### Product Management Framework & Strategy Guide

Strategic execution blueprint for **${targetRole}**:

#### 1. The CIRCLES Framework™ for Product Design
1. **C**omprehend Situation: Clarify product scope, platform, business goals, and competitive constraints.
2. **I**dentify Customer: Define key user archetypes/personas (e.g. Power Commuter vs Weekend Traveler).
3. **R**eport User Needs: Map specific user journeys and acute pain points.
4. **C**ut Through Prioritization: Select the primary high-friction persona and highest-impact pain point.
5. **L**ist Solutions: Brainstorm 3 bold, differentiated solutions (Evolutionary, Revolutionary, Moonshot).
6. **E**valuate Trade-offs: Score solutions on Impact vs Feasibility vs Operational Risk.
7. **S**ummarize Recommendation: Bottom-line recommendation, launch MVP metrics, and next steps.

#### 2. RICE Prioritization Matrix
$$\\text{RICE Score} = \\frac{\\text{Reach} \\times \\text{Impact} \\times \\text{Confidence}}{\\text{Effort}}$$
- **Reach**: Users impacted per quarter (e.g. 50,000 WAU).
- **Impact**: 3 (Massive), 2 (High), 1 (Medium), 0.5 (Low), 0.25 (Minimal).
- **Confidence**: 100% (High data backing), 80% (Moderate), 50% (Hunch/Low).
- **Effort**: Person-weeks of engineering, design, and QA time.`,
      suggestedFollowups: [
        'How do you diagnose a sudden 20% drop in weekly active users for a SaaS app?',
        'How do you structure a 1-page PRD that developers and stakeholders love?',
        'What are the best frameworks for B2B SaaS pricing and packaging?',
      ],
    };
  }

  // UI/UX & Product Design
  if (
    specialization.includes('Design') ||
    specialization.includes('UI/UX') ||
    query.includes('figma') ||
    query.includes('wcag') ||
    query.includes('design system') ||
    query.includes('heuristic')
  ) {
    return {
      content: `### UI/UX & Product Design Craft Guide

Human-centered design systems and UX architecture for **${targetRole}**:

#### 1. 3-Tier Design Token Hierarchy in Figma & Code
\`\`\`text
[Global Primitives]   -> color.blue.500 = #3B82F6, radius.md = 8px
        │
[Semantic Tokens]     -> color.interactive.primary = {color.blue.500}
        │
[Component Tokens]    -> button.primary.bg.default = {color.interactive.primary}
\`\`\`
- **Light/Dark Mode Switching**: Swap values at the *Semantic* layer; component tokens remain untouched.

#### 2. WCAG 2.1 AA Accessibility Standards Checklist
- **Color Contrast**: Minimum **4.5:1** for standard body text; **3:1** for large text (≥18pt or 14pt bold) and interactive UI components.
- **Focus Indicators**: Never use \`outline: none\` without a visible, high-contrast custom replacement ring.
- **Touch Targets**: Minimum **44x44 CSS pixels** for interactive mobile targets with sufficient spacing.
- **ARIA & Landmarks**: Ensure logical \`tabindex\`, header hierarchy (\`h1\` to \`h6\` without skipping levels), and semantic HTML elements.`,
      suggestedFollowups: [
        'How do you design an accessible data table with sorting, filtering, and pagination?',
        'What are the 10 Nielsen Norman Usability Heuristics with modern examples?',
        'How do you structure an end-to-end UX portfolio case study for hiring managers?',
      ],
    };
  }

  // Management Consulting & Strategy
  if (
    specialization.includes('Consulting') ||
    specialization.includes('Strategy') ||
    query.includes('mece') ||
    query.includes('issue tree') ||
    query.includes('profitability') ||
    query.includes('market sizing') ||
    query.includes('pyramid principle')
  ) {
    return {
      content: `### Management Consulting & Strategy Framework Guide

Problem structuring and MBB case methodology for **${targetRole}**:

#### 1. MECE Issue Tree Structure (Profitability Diagnosis)
\`\`\`text
                                      ┌── Price per Unit (Price elasticity, discounting)
                       ┌── Revenue ───┤
                       │              └── Volume (Market share, capacity, channels)
Profit = Revenue - Cost ┤
                       │           ┌── Fixed Costs (Rent, SG&A, depreciation, leases)
                       └── Cost ───┤
                                   └── Variable Costs (COGS, direct labor, freight)
\`\`\`
- **Rule**: Every branch must be **Mutually Exclusive** (no overlaps) and **Collectively Exhaustive** (no missing drivers).

#### 2. The Minto Pyramid Principle
1. **Lead with Answer/Recommendation**: State the core conclusion (Bottom Line Up Front - BLUF).
2. **Group Supporting Arguments**: Cluster findings into 3 distinct logical buckets (e.g. Market Viability, Financial Feasibility, Operational Readiness).
3. **Underpin with Quantitative Evidence**: Provide empirical data, unit economics, and benchmark comparisons.`,
      suggestedFollowups: [
        'How do you structure a market entry case for a global retail brand?',
        'Walk through estimating the annual revenue of Heathrow Airport from first principles',
        'How do you deliver an executive synthesis slide in under 60 seconds?',
      ],
    };
  }

  // Marketing & Growth
  if (
    specialization.includes('Marketing') ||
    query.includes('marketing') ||
    query.includes('roas') ||
    query.includes('cac') ||
    query.includes('brand') ||
    query.includes('seo')
  ) {
    return {
      content: `### Marketing & Growth Strategy Guide

Performance marketing, branding, and customer acquisition for **${targetRole}**:

#### 1. Unit Economics & Growth Formulas
- **Customer Acquisition Cost (CAC)**: $\\text{CAC} = \\frac{\\text{Total Sales \\& Marketing Spend}}{\\text{New Customers Acquired}}$
- **Customer Lifetime Value (LTV)**: $\\text{LTV} = \\frac{\\text{ARPU} \\times \\text{Gross Margin (\\%)}}{\\text{Churn Rate}}$
- **Healthy SaaS Benchmark**: $\\text{LTV} : \\text{CAC} \\ge 3:1$ with a Payback Period $\\le 12\\text{ months}$.

#### 2. The Keller Brand Resonance Pyramid
1. **Salience** (Who are you?): Deep category awareness and mental availability at purchase moments.
2. **Performance & Imagery** (What are you?): Reliable functional benefits paired with emotional brand associations.
3. **Judgments & Feelings** (What do I think/feel?): Perceived quality, credibility, and brand warmth.
4. **Resonance** (What about you and me?): Active brand advocacy, repeat purchases, and community loyalty.`,
      suggestedFollowups: [
        'How do you design a full-funnel Meta Ads strategy with creative testing loops?',
        'What is the difference between First-Click, Last-Click, and Data-Driven GA4 attribution?',
        'How do you build a topical authority cluster to rank for competitive SEO queries?',
      ],
    };
  }

  // Business Analytics
  if (
    specialization.includes('Business Analytics') ||
    query.includes('sql') ||
    query.includes('power bi') ||
    query.includes('dax') ||
    query.includes('star schema') ||
    query.includes('tableau')
  ) {
    return {
      content: `### Business Analytics & BI Engineering Guide

Data modeling, SQL analytics, and visualization best practices for **${targetRole}**:

#### 1. SQL Window Functions for Business Intelligence
\`\`\`sql
SELECT 
    customer_id,
    order_date,
    revenue,
    SUM(revenue) OVER(PARTITION BY customer_id ORDER BY order_date) AS cumulative_ltv,
    DENSE_RANK() OVER(PARTITION BY product_category ORDER BY revenue DESC) AS rank_in_category,
    LAG(revenue, 1) OVER(PARTITION BY customer_id ORDER BY order_date) AS prev_order_rev
FROM orders;
\`\`\`
- **ROW_NUMBER()**: Unique sequential integer per partition.
- **RANK()**: Gaps when ties occur (1, 2, 2, 4).
- **DENSE_RANK()**: No gaps on ties (1, 2, 2, 3).

#### 2. Power BI & Dimensional Modeling (Star Schema)
- **Fact Tables**: Contain quantitative numeric transactional measures (\`Sales_Amount\`, \`Discount\`, \`Quantity\`).
- **Dimension Tables**: Contain qualitative attributes with surrogate keys (\`Dim_Customer\`, \`Dim_Date\`, \`Dim_Store\`).
- **Best Practice**: Use 1-to-Many single-directional relationships from Dimensions to Facts. Avoid bidirectional cross-filtering to maintain optimal DAX engine speed.`,
      suggestedFollowups: [
        'How does CALCULATE transition row context into filter context in DAX?',
        'How do you detect and handle multicollinearity in regression using VIF?',
        'What are the key KPIs for an executive SaaS financial dashboard?',
      ],
    };
  }

  // Human Resources & People Ops
  if (
    specialization.includes('Human Resources') ||
    specialization.includes('HR') ||
    query.includes('hr') ||
    query.includes('talent') ||
    query.includes('compa-ratio') ||
    query.includes('attrition') ||
    query.includes('recruitment')
  ) {
    return {
      content: `### Human Resources & People Operations Guide

Talent strategy, organizational design, and HR metrics for **${targetRole}**:

#### 1. Total Rewards & Compa-Ratio Analysis
$$\\text{Compa-Ratio} = \\frac{\\text{Actual Employee Salary}}{\\text{Salary Range Midpoint}} \\times 100$$
- **Compa-Ratio < 80%**: Underpaid; high flight risk or new to role. Requires merit market adjustment.
- **80% - 120%**: Normal competitive target band for solid contributors.
- **Compa-Ratio > 120%**: Ceiling risk; consider promotion to higher pay band rather than continuing base salary bumps.

#### 2. Predictive Attrition & Retention Architecture
- **Metrics**: 90-Day Early Attrition Rate, Regrettable Attrition %, Cost-per-Hire, eNPS (Employee Net Promoter Score).
- **Behaviorally Anchored Rating Scales (BARS)**: Standardize interview rubrics to eliminate halo/horns effects and unconscious affinity bias across candidate scorecards.`,
      suggestedFollowups: [
        'How do you manage a high-performing employee who is culturally toxic to peers?',
        'What are the best frameworks for rolling out company-wide OKRs?',
        'How do you structure a severance and transition package for an organizational restructuring?',
      ],
    };
  }

  // Agri-Business Management
  if (
    specialization.includes('Agri') ||
    query.includes('agri') ||
    query.includes('cold chain') ||
    query.includes('commodity') ||
    query.includes('rural') ||
    query.includes('mandi')
  ) {
    return {
      content: `### Agri-Business Management & Rural Strategy Guide

Farm-to-fork supply chain, commodity trading, and rural dynamics for **${targetRole}**:

#### 1. Cold Chain Logistics & Spoilage Reduction
- **Farm-Gate Aggregation**: Establish primary processing centers (PPCs) equipped with pre-cooling chambers within 15 km of harvest clusters.
- **Reefer Fleet Management**: Maintain uninterrupted cold chains (e.g. 2°C - 4°C for temperate fruits; 10°C - 12°C for tropical produce) with IoT real-time temperature telemetry to cut losses from 25% to under 4%.

#### 2. The 4A Rural Marketing Framework
1. **Affordability**: Sachets, small pack sizes, pay-per-use, and seasonal payment plans tied to harvest cash inflows.
2. **Availability**: Van operations, village Haat distribution points, and deep retailer credit lines.
3. **Awareness**: Interactive farm demonstrations, Krishi Melas, local influencer endorsements, and regional vernacular messaging.
4. **Acceptability**: Robust product design suitable for fluctuating voltage, unpaved roads, and harsh agricultural weather conditions.`,
      suggestedFollowups: [
        'How do you hedge agricultural commodity price risk on NCDEX using futures?',
        'Explain the Reserve Bank Priority Sector Lending (PSL) guidelines for agriculture',
        'What are the 7 core principles of HACCP food safety certification?',
      ],
    };
  }

  // Healthcare Management & Life Sciences
  if (
    specialization.includes('Healthcare') ||
    query.includes('hospital') ||
    query.includes('nabh') ||
    query.includes('arpob') ||
    query.includes('rcm') ||
    query.includes('jci')
  ) {
    return {
      content: `### Healthcare Administration & Clinical Operations Guide

Hospital operations, accreditation standards, and revenue cycle management for **${targetRole}**:

#### 1. Hospital Financial & Operational Metrics
- **ARPOB (Average Revenue Per Occupied Bed)**: $\\text{ARPOB} = \\frac{\\text{Total Inpatient Operating Revenue}}{\\text{Occupied Bed Days}}$
- **Key Levers**: Optimize clinical case mix toward high-complexity surgeries, shorten Average Length of Stay (ALOS) to increase bed turnover, and reduce discharge delay from 4 hours to 90 minutes.

#### 2. Quality Accreditations (NABH / JCI) & Patient Safety (IPSG)
1. Identify patients correctly using two distinct identifiers (e.g., Full Name and Hospital MRN).
2. Improve effective communication for verbal and telephonic medical orders (Read-Back protocol).
3. Improve the safety of high-alert medications (double independent nurse verification, LASA protocols).
4. Ensure correct-site, correct-procedure, and correct-person surgery (WHO Surgical Safety Checklist Time-Out).
5. Reduce the risk of healthcare-associated infections (CDC hand hygiene compliance audits).
6. Reduce the risk of patient harm resulting from falls (Morse Fall Risk Scale).`,
      suggestedFollowups: [
        'How do you solve chronic Emergency Department overcrowding in a tertiary hospital?',
        'What are the root causes of insurance claim denials in hospital Revenue Cycle Management (RCM)?',
        'How do you optimize Operation Theatre (OT) utilization and turnaround time?',
      ],
    };
  }


  // Default Universal Career & Technical Mentor Response
  return {
    content: `### PathWay AI Academic & Career Guidance

Regarding your inquiry on **${topic}** for the target role of **${targetRole}** in **${specialization}**:

To stand out in high-caliber placements and technical interviews:
1. **Core First Principles**: Deeply understand underlying data structures, commercial models, or architecture patterns—avoid rote memorization.
2. **Portfolio Proof-of-Work**: Build 2-3 production-grade projects demonstrating end-to-end execution, tests, and quantified metrics (e.g. latency reduction, ROI generated, conversion lift).
3. **Structured Communication**: Lead with your key result first (Bottom Line Up Front), articulate trade-offs, and ground your answers in concrete examples.

To accelerate your progress today:
- Practice domain-specific multiple choice drills in the **Quiz** section.
- Run a live AI-evaluated simulation in the **Mock Interview** tab.
- Review your skill radar benchmarks in the **Skill Assessment** section!`,
    suggestedFollowups: [
      `What are the top interview questions asked for ${targetRole}?`,
      'Can you give me a weekly preparation study plan?',
      'How should I format bullet points on my resume to pass ATS screens?',
    ],
  };
}

// Helper: Local interview evaluation generator (Universal across disciplines)
function generateLocalInterviewEvaluation(
  type: string,
  role: string = 'Software Engineer',
  question: string,
  answer: string,
  expectedKeyPoints: string[] = [],
  specialization: string = 'Software Engineering & Tech',
  companyType: string = 'Corporate / MNC'
) {
  const words = answer.trim().split(/\s+/).length;
  const lower = answer.toLowerCase();
  let score = 72;
  let grade: 'A+' | 'A' | 'B+' | 'B' | 'C' | 'Needs Work' = 'B';

  const hasStructure =
    answer.includes('1.') ||
    lower.includes('first') ||
    lower.includes('for example') ||
    lower.includes('result') ||
    lower.includes('trade-off') ||
    lower.includes('because') ||
    lower.includes('therefore');
  const hasQuantification = /\d+%|\$\d+|\d+x|\d+\s*(ms|sec|hours|days|users|gb|mb|weeks|months)/i.test(answer);
  const keyPointHits = expectedKeyPoints.filter((kp) =>
    kp
      .toLowerCase()
      .split(/\s+/)
      .some((token) => token.length > 4 && lower.includes(token))
  ).length;
  const hasSubstance = words >= 45;

  if (hasStructure && hasSubstance && (hasQuantification || keyPointHits >= 2)) {
    score = 89;
    grade = 'A';
  } else if (hasStructure && hasSubstance) {
    score = 83;
    grade = 'B+';
  } else if (hasSubstance || hasStructure) {
    score = 77;
    grade = 'B';
  } else if (words < 20) {
    score = 60;
    grade = 'Needs Work';
  }

  const guide = buildTailoredRecruiterGuide({
    specialization,
    role,
    companyType,
    baseKeyPoints: expectedKeyPoints,
    questionCategory: type,
    questionText: question,
  });

  return {
    score,
    grade,
    summary: `You delivered a ${score >= 82 ? 'well-structured, persuasive' : 'foundational'} ${type} response calibrated for a ${role} in ${companyType}. ${
      hasQuantification
        ? 'Including concrete measurable context strengthens hiring panel confidence.'
        : 'Adding a brief real-project example or outcome metric will sharpen your spoken delivery.'
    }`,
    strengths: [
      `Directly addresses the ${type} prompt with relevant ${role} framing`,
      hasStructure
        ? 'Logical progression makes your reasoning easy for interviewers to follow'
        : 'Clear core point communicated concisely',
      keyPointHits > 0
        ? `Covered ${keyPointHits} key expectations for ${companyType} panels`
        : 'Maintains a constructive and professional communication tone',
    ],
    areasForImprovement: [
      hasStructure
        ? `Tie your closing sentence back to ${companyType} team or business impact`
        : 'Organize spoken delivery into clear 1-2-3 steps or Situation → Action → Result',
      hasQuantification
        ? 'Call out one quick practical trade-off or check you always run'
        : 'Anchor your example with a concrete outcome metric (%, timeline, or user impact)',
      expectedKeyPoints[0]
        ? `Make sure to highlight: ${expectedKeyPoints[0]}`
        : 'Include a brief everyday project or internship example',
    ],
    recruiterKeyPoints: guide.keyPointsExpected,
    benchmarkModelResponse: guide.sampleStrongAnswer,
    rubricScores: {
      technicalAccuracy: Math.min(10, Math.max(5, Math.round(score / 10))),
      structureAndClarity: Math.min(10, Math.max(5, Math.round((score + (hasStructure ? 4 : -4)) / 10))),
      commercialAwareness: Math.min(10, Math.max(5, hasQuantification ? 9 : 7)),
      depthOfExamples: Math.min(10, Math.max(5, Math.round(Math.min(words, 120) / 13))),
    },
  };
}

// Start server with Vite integration
async function startServer() {
  // Vite middleware in development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PathWay AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
