import { normalizeQuestionText, stripCategoryPrefix } from '../data/virtualPlanBank';

export const SEEN_QUESTIONS_STORAGE_KEY = 'pathway_seen_questions';
const MAX_SEEN_RECORDS = 250;

export interface SeenQuestionRecord {
  id: string;
  question: string;
  normText: string;
  specialization: string;
  role: string;
  askedAt: number;
}

const SPEC_ALIASES: Record<string, string> = {
  'Finance & FinTech': 'Finance',
  'Marketing & Growth': 'Marketing',
  'Human Resources & People Ops': 'Human Resources (HR)',
  'Healthcare & Life Sciences': 'Healthcare Management',
  'Supply Chain': 'Supply Chain Management',
  Operations: 'Operations Management',
};

function canonicalSpecKey(spec: string): string {
  const trimmed = (spec || '').trim();
  return (SPEC_ALIASES[trimmed] || trimmed).toLowerCase();
}

export function loadSeenQuestions(): SeenQuestionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEEN_QUESTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.question === 'string')
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id : `q_${item.askedAt || Date.now()}`,
        question: stripCategoryPrefix(item.question),
        normText:
          typeof item.normText === 'string' && item.normText
            ? item.normText
            : normalizeQuestionText(item.question),
        specialization: typeof item.specialization === 'string' ? item.specialization : '',
        role: typeof item.role === 'string' ? item.role : '',
        askedAt: typeof item.askedAt === 'number' ? item.askedAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveSeenQuestions(records: SeenQuestionRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = records.slice(0, MAX_SEEN_RECORDS);
    window.localStorage.setItem(SEEN_QUESTIONS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota issues
  }
}

export function getSeenQuestionTexts(specialization?: string, role?: string): string[] {
  const all = loadSeenQuestions();
  if (!specialization) {
    return all.map((r) => r.question).slice(0, 60);
  }
  const specKey = canonicalSpecKey(specialization);
  const roleKey = (role || '').trim().toLowerCase();

  const exactTrack = all.filter((r) => canonicalSpecKey(r.specialization) === specKey);
  const exactRole = roleKey
    ? exactTrack.filter((r) => r.role.trim().toLowerCase() === roleKey)
    : exactTrack;
  const otherInSpec = roleKey
    ? exactTrack.filter((r) => r.role.trim().toLowerCase() !== roleKey)
    : [];
  const crossTrack = all.filter((r) => canonicalSpecKey(r.specialization) !== specKey);

  // Prioritize same specialization & role first, then other roles in track, then recent cross-track prompts
  const ordered = [...exactRole, ...otherInSpec, ...crossTrack];
  const seenSet = new Set<string>();
  const result: string[] = [];
  for (const rec of ordered) {
    if (!rec.normText || seenSet.has(rec.normText)) continue;
    seenSet.add(rec.normText);
    result.push(rec.question);
    if (result.length >= 60) break;
  }
  return result;
}

/**
 * Returns a lean list of short question summaries (max 8 items, <= 55 chars each)
 * so LLM prompts stay compact and avoid repeating recent topics/scenarios.
 */
export function getCompactSeenSummaries(
  specialization?: string,
  role?: string,
  maxItems = 8
): string[] {
  const texts = getSeenQuestionTexts(specialization, role);
  return texts.slice(0, maxItems).map((q) => {
    const clean = stripCategoryPrefix(q).replace(/\s+/g, ' ').trim();
    return clean.length > 55 ? `${clean.slice(0, 52).trimEnd()}...` : clean;
  });
}

export function getCompactSeenRefs(
  specialization?: string,
  role?: string,
  maxItems = 8
): { excludeIds: string[]; excludeSummaries: string[] } {
  const all = loadSeenQuestions();
  const specKey = canonicalSpecKey(specialization || '');
  const roleKey = (role || '').trim().toLowerCase();

  const ordered = specialization
    ? [
        ...all.filter(
          (r) =>
            canonicalSpecKey(r.specialization) === specKey &&
            (!roleKey || r.role.trim().toLowerCase() === roleKey)
        ),
        ...all.filter(
          (r) =>
            canonicalSpecKey(r.specialization) === specKey &&
            roleKey &&
            r.role.trim().toLowerCase() !== roleKey
        ),
        ...all.filter((r) => canonicalSpecKey(r.specialization) !== specKey),
      ]
    : all;

  const seenNorm = new Set<string>();
  const excludeIds: string[] = [];
  const excludeSummaries: string[] = [];

  for (const rec of ordered) {
    if (!rec.normText || seenNorm.has(rec.normText)) continue;
    seenNorm.add(rec.normText);
    if (rec.id) excludeIds.push(rec.id.slice(0, 36));
    const clean = stripCategoryPrefix(rec.question).replace(/\s+/g, ' ').trim();
    excludeSummaries.push(clean.length > 55 ? `${clean.slice(0, 52).trimEnd()}...` : clean);
    if (excludeSummaries.length >= maxItems) break;
  }

  return { excludeIds, excludeSummaries };
}

export function getSeenCountForTrack(specialization?: string): number {
  const all = loadSeenQuestions();
  if (!specialization) return all.length;
  const specKey = canonicalSpecKey(specialization);
  return all.filter((r) => canonicalSpecKey(r.specialization) === specKey).length;
}

export function isQuestionAlreadySeen(
  questionText: string,
  questionId?: string,
  existingRecords?: SeenQuestionRecord[]
): boolean {
  const records = existingRecords ?? loadSeenQuestions();
  const norm = normalizeQuestionText(questionText);
  return records.some(
    (rec) =>
      (norm && rec.normText === norm) ||
      (questionId &&
        !questionId.startsWith('vplan_') &&
        !questionId.startsWith('gen_') &&
        rec.id === questionId)
  );
}

export function recordSeenQuestions(
  items: Array<{ id?: string; question: string }>,
  specialization: string,
  role: string
): SeenQuestionRecord[] {
  const existing = loadSeenQuestions();
  const byNorm = new Map<string, SeenQuestionRecord>();

  for (const rec of existing) {
    if (rec.normText && !byNorm.has(rec.normText)) {
      byNorm.set(rec.normText, rec);
    }
  }

  const now = Date.now();
  const newlyAdded: SeenQuestionRecord[] = [];
  items.forEach((item, idx) => {
    const cleanQ = stripCategoryPrefix(item.question || '');
    const normText = normalizeQuestionText(cleanQ);
    if (!normText) return;
    const record: SeenQuestionRecord = {
      id: item.id || `seen_${now}_${idx}`,
      question: cleanQ,
      normText,
      specialization,
      role,
      askedAt: now + idx,
    };
    byNorm.set(normText, record);
    newlyAdded.push(record);
  });

  // Sort most recent first so oldest entries fall off cleanly after MAX_SEEN_RECORDS
  const merged = Array.from(byNorm.values())
    .sort((a, b) => b.askedAt - a.askedAt)
    .slice(0, MAX_SEEN_RECORDS);

  saveSeenQuestions(merged);
  return merged;
}

export function resetSeenQuestions(specialization?: string): void {
  if (typeof window === 'undefined') return;
  if (!specialization) {
    try {
      window.localStorage.removeItem(SEEN_QUESTIONS_STORAGE_KEY);
    } catch {
      // ignore
    }
    return;
  }
  const specKey = canonicalSpecKey(specialization);
  const remaining = loadSeenQuestions().filter(
    (rec) => canonicalSpecKey(rec.specialization) !== specKey
  );
  if (remaining.length === 0) {
    try {
      window.localStorage.removeItem(SEEN_QUESTIONS_STORAGE_KEY);
    } catch {
      // ignore
    }
  } else {
    saveSeenQuestions(remaining);
  }
}
