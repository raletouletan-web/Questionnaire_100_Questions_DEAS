import { useState, useEffect, useCallback } from "react";
import { Question } from "./data/questions";
import { useQuestions } from "./store/useQuestions";
import AdminPanel from "./components/AdminPanel";

// ─── Types ────────────────────────────────────────────────────────────────────
type AppView = "home" | "quiz" | "result" | "login" | "admin";
type AnswerState = "unanswered" | "correct" | "wrong";

interface UserAnswer {
  questionId: number;
  chosen: string;
  correct: boolean;
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getScoreColor(pct: number): string {
  if (pct >= 80) return "text-emerald-600";
  if (pct >= 60) return "text-amber-600";
  return "text-red-600";
}

function getStrokeColor(pct: number): string {
  if (pct >= 80) return "#059669";
  if (pct >= 60) return "#d97706";
  return "#dc2626";
}

function getScoreBadge(pct: number) {
  if (pct >= 90) return { label: "Excellent !", bg: "bg-emerald-100 text-emerald-700 border-emerald-300", emoji: "🏆" };
  if (pct >= 75) return { label: "Très Bien !", bg: "bg-blue-100 text-blue-700 border-blue-300", emoji: "🌟" };
  if (pct >= 60) return { label: "Bien", bg: "bg-amber-100 text-amber-700 border-amber-300", emoji: "👍" };
  if (pct >= 50) return { label: "Passable", bg: "bg-orange-100 text-orange-700 border-orange-300", emoji: "📚" };
  return { label: "À revoir", bg: "bg-red-100 text-red-700 border-red-300", emoji: "💪" };
}

// ─── Home Screen ──────────────────────────────────────────────────────────────
function HomeScreen({
  totalQuestions,
  quizTitle,
  quizSubtitle,
  onStart,
  onAdmin,
}: {
  totalQuestions: number;
  quizTitle: string;
  quizSubtitle: string;
  onStart: (count: number) => void;
  onAdmin: () => void;
}) {
  const options = [10, 20, 30, 50];
  if (totalQuestions >= 100) options.push(100);
  if (!options.includes(totalQuestions) && totalQuestions > 10) {
    options.push(totalQuestions);
    options.sort((a, b) => a - b);
  }
  const uniqueOptions = [...new Set(options.filter((n) => n <= totalQuestions))];
  const [selected, setSelected] = useState(Math.min(20, totalQuestions));

  useEffect(() => {
    if (selected > totalQuestions) setSelected(Math.min(20, totalQuestions));
  }, [totalQuestions, selected]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <div className="w-full max-w-lg">
        <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-200 animate-slideUp">
          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center shadow-lg">
              <span className="text-4xl">🏥</span>
            </div>
          </div>

          {/* Title — dynamic */}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-center text-slate-800 mb-1 tracking-tight leading-tight">
            {quizTitle}
          </h1>
          {quizSubtitle && (
            <p className="text-indigo-500 text-center text-sm mb-8 font-medium">
              {quizSubtitle}
            </p>
          )}
          {!quizSubtitle && <div className="mb-8" />}

          {/* Rules */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5 mb-6 space-y-2">
            <p className="font-bold text-indigo-700 mb-3">📋 Règles du quiz :</p>
            {[
              `${totalQuestions} questions disponibles`,
              "4 propositions par question (A, B, C, D)",
              "Correction immédiate après chaque réponse",
              "La bonne réponse est toujours affichée",
              "Score final détaillé à la fin",
              "Questions mélangées à chaque partie",
            ].map((rule, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-indigo-600">
                <span className="text-indigo-400 mt-0.5">•</span>
                <span>{rule}</span>
              </div>
            ))}
          </div>

          {/* Question count selector */}
          <div className="mb-8">
            <p className="text-sm font-bold text-slate-600 mb-3">Nombre de questions :</p>
            <div className="flex gap-2 flex-wrap">
              {uniqueOptions.map((n) => (
                <button
                  key={n}
                  onClick={() => setSelected(n)}
                  className={`flex-1 min-w-[48px] py-2.5 rounded-xl font-bold text-sm transition-all duration-200 border-2 ${
                    selected === n
                      ? "bg-indigo-500 text-white border-indigo-500 shadow-lg shadow-indigo-200 scale-105"
                      : "bg-white text-slate-500 border-slate-200 hover:border-indigo-300 hover:text-indigo-500"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Start button */}
          <button
            onClick={() => onStart(selected)}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-600 hover:to-blue-600 text-white font-extrabold text-lg shadow-lg shadow-indigo-200 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          >
            🚀 Commencer le Quiz
          </button>
        </div>

        {/* Admin link */}
        <div className="text-center mt-4">
          <button
            onClick={onAdmin}
            className="text-sm text-slate-400 hover:text-indigo-500 transition-colors font-medium"
          >
            ⚙️ Administration
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Login Screen ─────────────────────────────────────────────────────────────
function LoginScreen({
  onLogin,
  onBack,
}: {
  onLogin: () => void;
  onBack: () => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username === "admin" && password === "admin") {
      onLogin();
    } else {
      setError(true);
      setTimeout(() => setError(false), 3000);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <div className="w-full max-w-sm animate-slideUp">
        <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-200">
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center shadow-lg">
              <span className="text-3xl">🔐</span>
            </div>
          </div>

          <h2 className="text-xl font-extrabold text-center text-slate-800 mb-1">
            Espace Administrateur
          </h2>
          <p className="text-sm text-slate-400 text-center mb-6">
            Connectez-vous pour gérer les questions
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wide">
                Identifiant
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Entrez votre identifiant"
                className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 placeholder:text-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wide">
                Mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Entrez votre mot de passe"
                className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 placeholder:text-slate-300"
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 text-sm font-medium rounded-xl p-3 text-center animate-fadeIn">
                ❌ Identifiant ou mot de passe incorrect
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-slate-700 to-slate-900 hover:from-slate-600 hover:to-slate-800 text-white font-bold text-sm shadow-lg transition-all hover:scale-[1.02]"
            >
              🔓 Se connecter
            </button>
          </form>

          <button
            onClick={onBack}
            className="w-full mt-4 py-2.5 text-sm font-semibold text-slate-400 hover:text-indigo-500 transition-colors"
          >
            ← Retour au quiz
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Option Button ────────────────────────────────────────────────────────────
function OptionButton({
  letter,
  text,
  state,
  isCorrectOption,
  disabled,
  onClick,
}: {
  letter: string;
  text: string;
  state: AnswerState;
  isCorrectOption: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  let containerClass =
    "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 text-left transition-all duration-200 font-medium text-sm ";
  let badgeClass = "w-8 h-8 shrink-0 rounded-lg flex items-center justify-center font-bold text-sm ";

  if (state === "unanswered" && !disabled) {
    containerClass += "border-slate-200 bg-white text-slate-700 hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer shadow-sm";
    badgeClass += "bg-slate-100 text-slate-500";
  } else if (state === "unanswered" && disabled) {
    if (isCorrectOption) {
      containerClass += "border-emerald-400 bg-emerald-50 text-emerald-700";
      badgeClass += "bg-emerald-500 text-white";
    } else {
      containerClass += "border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed";
      badgeClass += "bg-slate-100 text-slate-300";
    }
  } else if (state === "correct") {
    containerClass += "border-emerald-400 bg-emerald-50 text-emerald-700";
    badgeClass += "bg-emerald-500 text-white";
  } else {
    containerClass += "border-red-400 bg-red-50 text-red-700";
    badgeClass += "bg-red-500 text-white";
  }

  return (
    <button onClick={onClick} disabled={disabled} className={containerClass}>
      <span className={badgeClass}>{letter}</span>
      <span className="flex-1">{text}</span>
      {isCorrectOption && disabled && <span className="text-emerald-500 text-lg font-bold">✓</span>}
      {state === "wrong" && <span className="text-red-500 text-lg font-bold">✗</span>}
    </button>
  );
}

// ─── Quiz Screen ──────────────────────────────────────────────────────────────
function QuizScreen({
  quizQuestions,
  quizTitle,
  onFinish,
  onQuit,
}: {
  quizQuestions: Question[];
  quizTitle: string;
  onFinish: (answers: UserAnswer[]) => void;
  onQuit: () => void;
}) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);

  const total = quizQuestions.length;
  const question = quizQuestions[currentIdx];
  const letters = (Object.keys(question.options) as ("A" | "B" | "C" | "D")[]).filter(
    (l) => question.options[l]
  );
  const isCorrect = chosen === question.answer;
  const progress = ((currentIdx + (answered ? 1 : 0)) / total) * 100;
  const score = userAnswers.filter((a) => a.correct).length;
  const errors = userAnswers.filter((a) => !a.correct).length;

  const handleAnswer = (letter: string) => {
    if (answered) return;
    setChosen(letter);
    setAnswered(true);
    setUserAnswers((prev) => [
      ...prev,
      { questionId: question.id, chosen: letter, correct: letter === question.answer },
    ]);
  };

  const handleNext = useCallback(() => {
    if (currentIdx + 1 >= total) {
      onFinish(userAnswers);
    } else {
      setCurrentIdx((i) => i + 1);
      setChosen(null);
      setAnswered(false);
    }
  }, [currentIdx, total, userAnswers, onFinish]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!answered) {
        const key = e.key.toUpperCase();
        if (["A", "B", "C", "D"].includes(key) && letters.includes(key as "A" | "B" | "C" | "D"))
          handleAnswer(key);
      } else {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleNext();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [answered, handleNext, letters]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4 py-6">
      <div className="w-full max-w-2xl mx-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4 px-1">
          <button
            onClick={onQuit}
            className="text-sm text-slate-400 hover:text-red-500 transition-colors font-medium"
          >
            ✕ Quitter
          </button>
          <p className="text-xs font-bold text-slate-400 hidden sm:block truncate max-w-48">{quizTitle}</p>
          <div className="flex items-center gap-4">
            <span className="text-sm font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              ✓ {score}
            </span>
            <span className="text-sm font-bold text-red-600 bg-red-50 px-3 py-1 rounded-full border border-red-200">
              ✗ {errors}
            </span>
          </div>
        </div>

        {/* Progress */}
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-sm font-bold text-slate-700">
            Question <span className="text-indigo-600">{currentIdx + 1}</span>
            <span className="text-slate-400">/{total}</span>
          </span>
          <span className="text-xs text-slate-400">{Math.round(progress)}%</span>
        </div>
        <div className="h-2.5 bg-slate-200 rounded-full mb-6 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-blue-400 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Question card */}
        <div className="bg-white rounded-3xl p-6 md:p-8 shadow-xl border border-slate-200 animate-fadeIn" key={currentIdx}>
          <div className="inline-flex items-center gap-2 bg-indigo-100 border border-indigo-200 rounded-full px-3 py-1 mb-4">
            <span className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-wide">
              Question {currentIdx + 1}
            </span>
          </div>

          <h2 className="text-base md:text-lg font-bold text-slate-800 leading-relaxed mb-6">
            {question.question}
          </h2>

          <div className="space-y-3 mb-6">
            {letters.map((letter) => {
              let optionState: AnswerState = "unanswered";
              if (answered && chosen === letter) {
                optionState = isCorrect ? "correct" : "wrong";
              }
              return (
                <OptionButton
                  key={letter}
                  letter={letter}
                  text={question.options[letter] ?? ""}
                  state={optionState}
                  isCorrectOption={answered && letter === question.answer}
                  disabled={answered}
                  onClick={() => handleAnswer(letter)}
                />
              );
            })}
          </div>

          {answered && (
            <div
              className={`rounded-2xl p-4 mb-5 border animate-fadeIn ${
                isCorrect
                  ? "bg-emerald-50 border-emerald-300"
                  : "bg-red-50 border-red-300"
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xl">{isCorrect ? "✅" : "❌"}</span>
                <span className={`font-bold ${isCorrect ? "text-emerald-700" : "text-red-700"}`}>
                  {isCorrect ? "Bonne réponse !" : "Mauvaise réponse !"}
                </span>
              </div>
              {!isCorrect && (
                <p className="text-sm text-slate-600 mt-1">
                  La bonne réponse était :{" "}
                  <span className="font-bold text-emerald-700">
                    {question.answer} — {question.options[question.answer]}
                  </span>
                </p>
              )}
            </div>
          )}

          {answered && (
            <button
              onClick={handleNext}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-600 hover:to-blue-600 text-white font-extrabold text-base shadow-lg shadow-indigo-200 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] animate-fadeIn"
            >
              {currentIdx + 1 >= total ? "🎯 Voir les résultats" : "Suivant →"}
            </button>
          )}

          <p className="text-center text-xs text-slate-300 mt-4">
            {!answered
              ? "Appuyez sur A, B, C ou D pour répondre"
              : "Appuyez sur Entrée pour continuer"}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Result Screen ────────────────────────────────────────────────────────────
function ResultScreen({
  quizQuestions,
  quizTitle,
  userAnswers,
  onRestart,
  onHome,
}: {
  quizQuestions: Question[];
  quizTitle: string;
  userAnswers: UserAnswer[];
  onRestart: () => void;
  onHome: () => void;
}) {
  const [showErrors, setShowErrors] = useState(false);
  const total = quizQuestions.length;
  const score = userAnswers.filter((a) => a.correct).length;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const badge = getScoreBadge(pct);
  const wrongAnswers = userAnswers.filter((a) => !a.correct);

  const circumference = 2 * Math.PI * 52;
  const strokeDash = circumference - (pct / 100) * circumference;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4 py-10">
      <div className="w-full max-w-2xl mx-auto space-y-6 animate-slideUp">
        <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-200 text-center">
          <div className="mb-3 text-5xl">{badge.emoji}</div>
          <h1 className="text-2xl font-extrabold text-slate-800 mb-1">Résultat Final</h1>
          <p className="text-sm text-slate-400 mb-3 font-medium">{quizTitle}</p>
          <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-bold border ${badge.bg} mb-6`}>
            {badge.label}
          </span>

          <div className="flex justify-center mb-6">
            <div className="relative w-40 h-40">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                <circle
                  cx="60" cy="60" r="52" fill="none"
                  stroke={getStrokeColor(pct)}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDash}
                  className="animate-progressFill"
                  style={{ transition: "stroke-dashoffset 1s ease-out" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-4xl font-extrabold ${getScoreColor(pct)}`}>{pct}%</span>
                <span className="text-xs text-slate-400 font-medium">score</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <div className="text-2xl font-extrabold text-slate-700">{total}</div>
              <div className="text-xs text-slate-400 mt-1 font-medium">Questions</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
              <div className="text-2xl font-extrabold text-emerald-600">{score}</div>
              <div className="text-xs text-emerald-500 mt-1 font-medium">Bonnes</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
              <div className="text-2xl font-extrabold text-red-600">{total - score}</div>
              <div className="text-xs text-red-400 mt-1 font-medium">Erreurs</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={onRestart}
              className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-600 hover:to-blue-600 text-white font-bold text-sm shadow-lg shadow-indigo-200 transition-all hover:scale-[1.02]"
            >
              🔄 Recommencer
            </button>
            <button
              onClick={onHome}
              className="flex-1 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-all hover:scale-[1.02] border border-slate-200"
            >
              🏠 Accueil
            </button>
          </div>
        </div>

        {wrongAnswers.length > 0 && (
          <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-200">
            <button onClick={() => setShowErrors((v) => !v)} className="w-full flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg">📖</span>
                <span className="font-bold text-slate-700">
                  Révision des erreurs ({wrongAnswers.length})
                </span>
              </div>
              <span className="text-slate-400 text-xl transition-transform duration-200" style={{ transform: showErrors ? "rotate(180deg)" : "rotate(0)" }}>
                ▼
              </span>
            </button>

            {showErrors && (
              <div className="mt-5 space-y-4 animate-fadeIn">
                {wrongAnswers.map((ans) => {
                  const q = quizQuestions.find((q) => q.id === ans.questionId)!;
                  return (
                    <div key={ans.questionId} className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                      <p className="text-sm font-semibold text-slate-700 mb-3 leading-relaxed">
                        <span className="text-indigo-500 font-bold">Q{q.id}.</span> {q.question}
                      </p>
                      <div className="space-y-1.5">
                        {(Object.keys(q.options) as ("A" | "B" | "C" | "D")[])
                          .filter((l) => q.options[l])
                          .map((letter) => {
                            const isCorrectOpt = letter === q.answer;
                            const isChosen = letter === ans.chosen;
                            return (
                              <div
                                key={letter}
                                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm ${
                                  isCorrectOpt
                                    ? "bg-emerald-100 text-emerald-700 border border-emerald-300"
                                    : isChosen
                                    ? "bg-red-100 text-red-700 border border-red-300"
                                    : "text-slate-400"
                                }`}
                              >
                                <span
                                  className={`w-6 h-6 shrink-0 rounded-md flex items-center justify-center text-xs font-bold ${
                                    isCorrectOpt
                                      ? "bg-emerald-500 text-white"
                                      : isChosen
                                      ? "bg-red-500 text-white"
                                      : "bg-slate-200 text-slate-400"
                                  }`}
                                >
                                  {letter}
                                </span>
                                <span>{q.options[letter]}</span>
                                {isCorrectOpt && (
                                  <span className="ml-auto text-emerald-600 font-bold text-xs">✓ Correct</span>
                                )}
                                {isChosen && !isCorrectOpt && (
                                  <span className="ml-auto text-red-600 font-bold text-xs">✗ Votre réponse</span>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {wrongAnswers.length === 0 && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-3xl p-6 text-center">
            <div className="text-4xl mb-2">🎉</div>
            <p className="font-bold text-emerald-700 text-lg">Score parfait !</p>
            <p className="text-emerald-600/70 text-sm mt-1">
              Félicitations, toutes vos réponses sont correctes !
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Root App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState<AppView>("home");
  const [quizQuestions, setQuizQuestions] = useState<Question[]>([]);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [lastCount, setLastCount] = useState(20);

  const {
    allQuestions,
    quizTitle,
    quizSubtitle,
    setQuizTitle,
    setQuizSubtitle,
    replaceAll,
    addQuestions,
    deleteQuestion,
    resetToDefault,
  } = useQuestions();

  // Dynamic page title
  useEffect(() => {
    document.title = quizTitle + " — Validation des Connaissances";
  }, [quizTitle]);

  const startQuiz = (count: number) => {
    const clamped = Math.min(count, allQuestions.length);
    const shuffled = shuffleArray(allQuestions).slice(0, clamped);
    setQuizQuestions(shuffled);
    setUserAnswers([]);
    setLastCount(clamped);
    setView("quiz");
  };

  const finishQuiz = (answers: UserAnswer[]) => {
    setUserAnswers(answers);
    setView("result");
  };

  const restartQuiz = () => {
    const clamped = Math.min(lastCount, allQuestions.length);
    const shuffled = shuffleArray(allQuestions).slice(0, clamped);
    setQuizQuestions(shuffled);
    setUserAnswers([]);
    setView("quiz");
  };

  const goHome = () => {
    setView("home");
    setQuizQuestions([]);
    setUserAnswers([]);
  };

  if (view === "login") {
    return <LoginScreen onLogin={() => setView("admin")} onBack={() => setView("home")} />;
  }

  if (view === "admin") {
    return (
      <AdminPanel
        allQuestions={allQuestions}
        quizTitle={quizTitle}
        quizSubtitle={quizSubtitle}
        onSetTitle={setQuizTitle}
        onSetSubtitle={setQuizSubtitle}
        onAddQuestions={addQuestions}
        onReplaceAll={replaceAll}
        onDeleteQuestion={deleteQuestion}
        onResetDefault={resetToDefault}
        onLogout={() => setView("home")}
      />
    );
  }

  if (view === "quiz") {
    return (
      <QuizScreen
        quizQuestions={quizQuestions}
        quizTitle={quizTitle}
        onFinish={finishQuiz}
        onQuit={goHome}
      />
    );
  }

  if (view === "result") {
    return (
      <ResultScreen
        quizQuestions={quizQuestions}
        quizTitle={quizTitle}
        userAnswers={userAnswers}
        onRestart={restartQuiz}
        onHome={goHome}
      />
    );
  }

  return (
    <HomeScreen
      totalQuestions={allQuestions.length}
      quizTitle={quizTitle}
      quizSubtitle={quizSubtitle}
      onStart={startQuiz}
      onAdmin={() => setView("login")}
    />
  );
}
