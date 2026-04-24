import { useState, useEffect, useCallback } from "react";
import { questions as defaultQuestions, Question } from "../data/questions";

const STORAGE_KEY = "quiz_as_questions";
const TITLE_KEY = "quiz_as_title";
const SUBTITLE_KEY = "quiz_as_subtitle";
const DEFAULT_TITLE = "Quiz Aide-Soignant";
const DEFAULT_SUBTITLE = "Validez vos connaissances professionnelles";

function loadQuestions(): Question[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  return defaultQuestions;
}

function saveQuestions(qs: Question[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(qs));
}

function loadTitle(): string {
  return localStorage.getItem(TITLE_KEY) || DEFAULT_TITLE;
}

function loadSubtitle(): string {
  return localStorage.getItem(SUBTITLE_KEY) || DEFAULT_SUBTITLE;
}

export function useQuestions() {
  const [allQuestions, setAllQuestions] = useState<Question[]>(loadQuestions);
  const [quizTitle, setQuizTitleState] = useState<string>(loadTitle);
  const [quizSubtitle, setQuizSubtitleState] = useState<string>(loadSubtitle);

  useEffect(() => {
    saveQuestions(allQuestions);
  }, [allQuestions]);

  useEffect(() => {
    localStorage.setItem(TITLE_KEY, quizTitle);
  }, [quizTitle]);

  useEffect(() => {
    localStorage.setItem(SUBTITLE_KEY, quizSubtitle);
  }, [quizSubtitle]);

  const setQuizTitle = useCallback((title: string) => {
    setQuizTitleState(title);
  }, []);

  const setQuizSubtitle = useCallback((subtitle: string) => {
    setQuizSubtitleState(subtitle);
  }, []);

  const replaceAll = useCallback((qs: Question[]) => {
    setAllQuestions(qs);
  }, []);

  const addQuestions = useCallback((newQs: Question[]) => {
    setAllQuestions((prev) => {
      const maxId = prev.reduce((m, q) => Math.max(m, q.id), 0);
      const withIds = newQs.map((q, i) => ({ ...q, id: maxId + i + 1 }));
      return [...prev, ...withIds];
    });
  }, []);

  const deleteQuestion = useCallback((id: number) => {
    setAllQuestions((prev) => prev.filter((q) => q.id !== id));
  }, []);

  const updateQuestion = useCallback((id: number, updated: Question) => {
    setAllQuestions((prev) => prev.map((q) => (q.id === id ? { ...updated, id } : q)));
  }, []);

  const resetToDefault = useCallback(() => {
    setAllQuestions(defaultQuestions);
    setQuizTitleState(DEFAULT_TITLE);
    setQuizSubtitleState(DEFAULT_SUBTITLE);
  }, []);

  return {
    allQuestions,
    quizTitle,
    quizSubtitle,
    setQuizTitle,
    setQuizSubtitle,
    replaceAll,
    addQuestions,
    deleteQuestion,
    updateQuestion,
    resetToDefault,
  };
}

// ─── CSV Helpers ──────────────────────────────────────────────────────────────

export function questionsToCSV(qs: Question[], title: string, subtitle: string): string {
  const metaLines = [
    `#TITRE,${escapeCSV(title)}`,
    `#SOUS-TITRE,${escapeCSV(subtitle)}`,
  ];
  const header = "ID,Question,Proposition A,Proposition B,Proposition C,Proposition D,Bonne réponse";
  const rows = qs.map((q) => {
    return [
      q.id,
      escapeCSV(q.question),
      escapeCSV(q.options.A),
      escapeCSV(q.options.B),
      escapeCSV(q.options.C),
      escapeCSV(q.options.D || ""),
      q.answer,
    ].join(",");
  });
  return [...metaLines, header, ...rows].join("\n");
}

function escapeCSV(s: string): string {
  return `"${(s || "").replace(/"/g, '""')}"`;
}

export interface CSVParseResult {
  questions: Question[];
  title?: string;
  subtitle?: string;
}

export function parseCSV(text: string): CSVParseResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { questions: [] };

  let title: string | undefined;
  let subtitle: string | undefined;

  // Extract metadata lines (lines starting with #)
  let dataStartIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith("#TITRE")) {
      const cols = parseCSVLine(trimmed);
      title = cols[1]?.trim() || undefined;
      dataStartIdx = i + 1;
    } else if (trimmed.startsWith("#SOUS-TITRE") || trimmed.startsWith("#SUBTITLE")) {
      const cols = parseCSVLine(trimmed);
      subtitle = cols[1]?.trim() || undefined;
      dataStartIdx = i + 1;
    } else {
      break;
    }
  }

  // Skip header row
  const remaining = lines.slice(dataStartIdx);
  if (remaining.length < 2) return { questions: [], title, subtitle };

  const dataLines = remaining.slice(1); // skip header
  const results: Question[] = [];

  for (const line of dataLines) {
    const cols = parseCSVLine(line);
    if (cols.length < 6) continue;

    // Detect format: if first column is numeric ID, shift
    let offset = 0;
    if (/^\d+$/.test(cols[0].trim())) {
      offset = 1;
    }

    const question = cols[offset]?.trim() || "";
    const optA = cols[offset + 1]?.trim() || "";
    const optB = cols[offset + 2]?.trim() || "";
    const optC = cols[offset + 3]?.trim() || "";
    const optD = cols[offset + 4]?.trim() || "";
    const answer = (cols[offset + 5]?.trim().toUpperCase() || "A") as "A" | "B" | "C" | "D";

    if (!question) continue;

    results.push({
      id: 0,
      question,
      options: { A: optA, B: optB, C: optC, D: optD || undefined } as { A: string; B: string; C: string; D?: string },
      answer: ["A", "B", "C", "D"].includes(answer) ? answer : "A",
    });
  }
  return { questions: results, title, subtitle };
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === "," || ch === ";") {
        result.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

export interface DuplicateInfo {
  newQuestion: Question;
  existingQuestion: Question;
  action: "replace" | "add" | "skip" | null;
}

export function findDuplicates(existing: Question[], incoming: Question[]): { duplicates: DuplicateInfo[]; unique: Question[] } {
  const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");
  const existingTexts = new Map<string, Question>();
  existing.forEach((q) => existingTexts.set(normalize(q.question), q));

  const duplicates: DuplicateInfo[] = [];
  const unique: Question[] = [];

  for (const q of incoming) {
    const key = normalize(q.question);
    const match = existingTexts.get(key);
    if (match) {
      duplicates.push({ newQuestion: q, existingQuestion: match, action: null });
    } else {
      unique.push(q);
    }
  }

  return { duplicates, unique };
}
