import { useState, useRef, useMemo } from "react";
import { Question } from "../data/questions";
import {
  questionsToCSV,
  parseCSV,
  findDuplicates,
  DuplicateInfo,
} from "../store/useQuestions";

interface Props {
  allQuestions: Question[];
  quizTitle: string;
  quizSubtitle: string;
  onSetTitle: (t: string) => void;
  onSetSubtitle: (s: string) => void;
  onAddQuestions: (qs: Question[]) => void;
  onReplaceAll: (qs: Question[]) => void;
  onDeleteQuestion: (id: number) => void;
  onResetDefault: () => void;
  onLogout: () => void;
}

type AdminTab = "overview" | "import" | "export" | "manage";

export default function AdminPanel({
  allQuestions,
  quizTitle,
  quizSubtitle,
  onSetTitle,
  onSetSubtitle,
  onAddQuestions,
  onReplaceAll,
  onDeleteQuestion,
  onResetDefault,
  onLogout,
}: Props) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [parsedQuestions, setParsedQuestions] = useState<Question[]>([]);
  const [parsedTitle, setParsedTitle] = useState<string | undefined>();
  const [parsedSubtitle, setParsedSubtitle] = useState<string | undefined>();
  const [duplicates, setDuplicates] = useState<DuplicateInfo[]>([]);
  const [uniqueQuestions, setUniqueQuestions] = useState<Question[]>([]);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [managePage, setManagePage] = useState(0);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(quizTitle);
  const [subtitleDraft, setSubtitleDraft] = useState(quizSubtitle);
  const fileRef = useRef<HTMLInputElement>(null);

  const ITEMS_PER_PAGE = 10;

  const filteredQuestions = useMemo(() => {
    if (!searchTerm.trim()) return allQuestions;
    const s = searchTerm.toLowerCase();
    return allQuestions.filter(
      (q) =>
        q.question.toLowerCase().includes(s) ||
        q.options.A.toLowerCase().includes(s) ||
        q.options.B.toLowerCase().includes(s) ||
        q.options.C.toLowerCase().includes(s) ||
        (q.options.D || "").toLowerCase().includes(s)
    );
  }, [allQuestions, searchTerm]);

  const totalPages = Math.ceil(filteredQuestions.length / ITEMS_PER_PAGE);
  const pagedQuestions = filteredQuestions.slice(
    managePage * ITEMS_PER_PAGE,
    (managePage + 1) * ITEMS_PER_PAGE
  );

  const applyImportedTitle = (csvTitle?: string, csvSubtitle?: string) => {
    if (csvTitle) onSetTitle(csvTitle);
    if (csvSubtitle) onSetSubtitle(csvSubtitle);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportSuccess(null);
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const result = parseCSV(text);
        const parsed = result.questions;

        if (parsed.length === 0) {
          setImportError("Aucune question valide trouvée dans le fichier.");
          return;
        }

        setParsedQuestions(parsed);
        setParsedTitle(result.title);
        setParsedSubtitle(result.subtitle);

        if (importMode === "merge") {
          const { duplicates: dupes, unique } = findDuplicates(allQuestions, parsed);
          if (dupes.length > 0) {
            setDuplicates(dupes.map((d) => ({ ...d, action: null })));
            setUniqueQuestions(unique);
            setShowDuplicateModal(true);
          } else {
            onAddQuestions(parsed);
            applyImportedTitle(result.title, result.subtitle);
            setImportSuccess(`${parsed.length} questions ajoutées avec succès !${result.title ? ` Titre mis à jour : "${result.title}"` : ""}`);
            setParsedQuestions([]);
          }
        } else {
          setConfirmReplace(true);
        }
      } catch {
        setImportError("Erreur lors de la lecture du fichier CSV.");
      }
    };
    reader.readAsText(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleDuplicateAction = (idx: number, action: "replace" | "add" | "skip") => {
    setDuplicates((prev) => prev.map((d, i) => (i === idx ? { ...d, action } : d)));
  };

  const handleApplyAllDuplicates = (action: "replace" | "add" | "skip") => {
    setDuplicates((prev) => prev.map((d) => ({ ...d, action })));
  };

  const handleConfirmDuplicates = () => {
    const unresolved = duplicates.filter((d) => d.action === null);
    if (unresolved.length > 0) return;

    let updatedQuestions = [...allQuestions];

    for (const d of duplicates) {
      if (d.action === "replace") {
        updatedQuestions = updatedQuestions.filter((q) => q.id !== d.existingQuestion.id);
      }
    }

    const toAdd = [
      ...uniqueQuestions,
      ...duplicates.filter((d) => d.action === "replace" || d.action === "add").map((d) => d.newQuestion),
    ];

    const maxId = updatedQuestions.reduce((m, q) => Math.max(m, q.id), 0);
    const withIds = toAdd.map((q, i) => ({ ...q, id: maxId + i + 1 }));

    onReplaceAll([...updatedQuestions, ...withIds]);
    applyImportedTitle(parsedTitle, parsedSubtitle);

    const replaced = duplicates.filter((d) => d.action === "replace").length;
    const added = uniqueQuestions.length + duplicates.filter((d) => d.action === "add").length + replaced;
    const skipped = duplicates.filter((d) => d.action === "skip").length;

    setImportSuccess(
      `Import terminé ! ${added} question(s) ajoutée(s), ${replaced} remplacée(s), ${skipped} ignorée(s).${parsedTitle ? ` Titre : "${parsedTitle}"` : ""}`
    );
    setShowDuplicateModal(false);
    setDuplicates([]);
    setUniqueQuestions([]);
    setParsedQuestions([]);
    setParsedTitle(undefined);
    setParsedSubtitle(undefined);
  };

  const handleConfirmReplace = () => {
    const withIds = parsedQuestions.map((q, i) => ({ ...q, id: i + 1 }));
    onReplaceAll(withIds);
    applyImportedTitle(parsedTitle, parsedSubtitle);
    setImportSuccess(`Base remplacée ! ${withIds.length} questions importées.${parsedTitle ? ` Titre : "${parsedTitle}"` : ""}`);
    setConfirmReplace(false);
    setParsedQuestions([]);
    setParsedTitle(undefined);
    setParsedSubtitle(undefined);
  };

  const handleExport = () => {
    const csv = questionsToCSV(allQuestions, quizTitle, quizSubtitle);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeTitle = quizTitle.replace(/[^a-zA-Z0-9àâäéèêëïîôùûüÿçÀÂÄÉÈÊËÏÎÔÙÛÜŸÇ\s-]/g, "").replace(/\s+/g, "_").substring(0, 40);
    a.download = `${safeTitle}_${allQuestions.length}q.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDefault = () => {
    onResetDefault();
    setConfirmReset(false);
    setImportSuccess("Base réinitialisée avec les 100 questions par défaut.");
  };

  const handleSaveTitle = () => {
    if (titleDraft.trim()) onSetTitle(titleDraft.trim());
    if (subtitleDraft.trim()) onSetSubtitle(subtitleDraft.trim());
    else onSetSubtitle("");
    setEditingTitle(false);
  };

  const tabs: { id: AdminTab; label: string; icon: string }[] = [
    { id: "overview", label: "Aperçu", icon: "📊" },
    { id: "import", label: "Importer", icon: "📥" },
    { id: "export", label: "Exporter", icon: "📤" },
    { id: "manage", label: "Gérer", icon: "📝" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center">
              <span className="text-white text-sm">⚙️</span>
            </div>
            <div>
              <h1 className="font-bold text-slate-800 text-sm">Administration</h1>
              <p className="text-xs text-slate-400">Gestion des questions — {quizTitle}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="px-4 py-2 rounded-xl bg-red-50 text-red-600 text-sm font-semibold hover:bg-red-100 transition-colors"
          >
            🚪 Déconnexion
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="max-w-5xl mx-auto px-4 mt-6">
        <div className="flex gap-2 bg-white rounded-2xl p-1.5 shadow-sm border border-slate-200 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setImportSuccess(null); setImportError(null); }}
              className={`flex-1 min-w-fit px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                tab === t.id
                  ? "bg-indigo-500 text-white shadow-md"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6 animate-fadeIn">
        {/* ── Overview ── */}
        {tab === "overview" && (
          <div className="space-y-4">
            {/* Title editor card */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
                <span>🏷️</span> Titre & Sous-titre du Quiz
              </h3>
              {!editingTitle ? (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-lg font-extrabold text-slate-800 truncate">{quizTitle}</p>
                    <p className="text-sm text-slate-400 truncate">{quizSubtitle || "Aucun sous-titre"}</p>
                  </div>
                  <button
                    onClick={() => { setEditingTitle(true); setTitleDraft(quizTitle); setSubtitleDraft(quizSubtitle); }}
                    className="shrink-0 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-600 text-sm font-semibold hover:bg-indigo-100 transition-colors border border-indigo-200"
                  >
                    ✏️ Modifier
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wide">
                      Titre du Quiz
                    </label>
                    <input
                      type="text"
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      placeholder="Ex : Quiz Aide-Soignant, Quiz Infirmier..."
                      className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wide">
                      Sous-titre
                    </label>
                    <input
                      type="text"
                      value={subtitleDraft}
                      onChange={(e) => setSubtitleDraft(e.target.value)}
                      placeholder="Ex : Validez vos connaissances professionnelles"
                      className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={handleSaveTitle}
                      disabled={!titleDraft.trim()}
                      className="px-5 py-2.5 rounded-xl bg-indigo-500 text-white text-sm font-bold shadow-md hover:bg-indigo-600 disabled:opacity-40 transition-all"
                    >
                      ✅ Enregistrer
                    </button>
                    <button
                      onClick={() => setEditingTitle(false)}
                      className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-xs text-amber-700">
                  💡 <strong>Astuce :</strong> Le titre et le sous-titre sont aussi inclus dans l'export CSV (lignes <code>#TITRE</code> et <code>#SOUS-TITRE</code>).
                  Lors d'un import CSV, si ces lignes sont présentes, le titre sera automatiquement mis à jour.
                </p>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard icon="📚" label="Total questions" value={allQuestions.length} color="indigo" />
              <StatCard
                icon="✅"
                label="Avec 4 propositions"
                value={allQuestions.filter((q) => q.options.D).length}
                color="emerald"
              />
              <StatCard
                icon="📋"
                label="Avec 3 propositions"
                value={allQuestions.filter((q) => !q.options.D).length}
                color="amber"
              />
              <div className="md:col-span-3 bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
                  <span>📊</span> Répartition des bonnes réponses
                </h3>
                <div className="grid grid-cols-4 gap-3">
                  {(["A", "B", "C", "D"] as const).map((letter) => {
                    const count = allQuestions.filter((q) => q.answer === letter).length;
                    const pct = allQuestions.length > 0 ? Math.round((count / allQuestions.length) * 100) : 0;
                    return (
                      <div key={letter} className="text-center">
                        <div className="text-2xl font-extrabold text-slate-700">{count}</div>
                        <div className="text-xs text-slate-400 mt-0.5">Réponse {letter}</div>
                        <div className="h-2 bg-slate-100 rounded-full mt-2 overflow-hidden">
                          <div
                            className="h-full bg-indigo-400 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="text-xs text-slate-400 mt-1">{pct}%</div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="md:col-span-3">
                <button
                  onClick={() => setConfirmReset(true)}
                  className="px-5 py-2.5 rounded-xl bg-orange-50 text-orange-600 text-sm font-semibold hover:bg-orange-100 transition-colors border border-orange-200"
                >
                  🔄 Réinitialiser la base par défaut (questions + titre)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Import ── */}
        {tab === "import" && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
                <span>📥</span> Importer un fichier CSV
              </h3>

              {/* Format info */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-5">
                <p className="text-sm font-semibold text-blue-700 mb-2">📋 Format CSV attendu :</p>
                <code className="text-xs text-blue-600 block bg-blue-100 rounded-lg p-3 leading-relaxed overflow-x-auto whitespace-pre">
{`#TITRE,"Quiz Infirmier"
#SOUS-TITRE,"Testez vos connaissances en soins infirmiers"
ID,Question,Proposition A,Proposition B,Proposition C,Proposition D,Bonne réponse
1,"Quelle est la durée...","5 min","10 min","20 min","30 min",B`}
                </code>
                <ul className="text-xs text-blue-500 mt-3 space-y-1">
                  <li>• Les lignes <code className="bg-blue-200/50 px-1 rounded">#TITRE</code> et <code className="bg-blue-200/50 px-1 rounded">#SOUS-TITRE</code> sont <strong>facultatives</strong>. Si présentes, elles mettent à jour le titre du quiz.</li>
                  <li>• Séparateur : virgule ou point-virgule. L'ID est facultatif. La colonne D est facultative.</li>
                  <li>• Pour adapter le quiz à un autre métier, modifiez simplement le titre !</li>
                </ul>
              </div>

              {/* Import mode */}
              <div className="mb-5">
                <p className="text-sm font-semibold text-slate-600 mb-3">Mode d'import :</p>
                <div className="flex gap-3 flex-col sm:flex-row">
                  <label
                    className={`flex-1 flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      importMode === "merge"
                        ? "border-indigo-400 bg-indigo-50"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === "merge"}
                      onChange={() => setImportMode("merge")}
                      className="accent-indigo-500"
                    />
                    <div>
                      <p className="font-semibold text-slate-700 text-sm">➕ Fusionner</p>
                      <p className="text-xs text-slate-400">Ajouter aux questions existantes</p>
                    </div>
                  </label>
                  <label
                    className={`flex-1 flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      importMode === "replace"
                        ? "border-red-400 bg-red-50"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === "replace"}
                      onChange={() => setImportMode("replace")}
                      className="accent-red-500"
                    />
                    <div>
                      <p className="font-semibold text-slate-700 text-sm">🔄 Remplacer</p>
                      <p className="text-xs text-slate-400">Remplacer toute la base</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* File input */}
              <div>
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 rounded-2xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/50 transition-all">
                  <span className="text-3xl mb-2">📁</span>
                  <span className="text-sm font-semibold text-slate-500">
                    Cliquez pour sélectionner un fichier CSV
                  </span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {importSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3 animate-fadeIn">
                <span className="text-xl shrink-0">✅</span>
                <p className="text-sm font-semibold text-emerald-700">{importSuccess}</p>
              </div>
            )}
            {importError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3 animate-fadeIn">
                <span className="text-xl">❌</span>
                <p className="text-sm font-semibold text-red-700">{importError}</p>
              </div>
            )}
          </div>
        )}

        {/* ── Export ── */}
        {tab === "export" && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
              <span>📤</span> Exporter les questions
            </h3>
            <p className="text-sm text-slate-500 mb-2">
              Téléchargez la base complète de <strong>{allQuestions.length}</strong> questions au format CSV.
            </p>
            <p className="text-sm text-slate-500 mb-6">
              Le fichier inclura le titre <strong>« {quizTitle} »</strong> et le sous-titre. Il pourra être ré-importé ultérieurement ou adapté à un autre métier en modifiant la ligne <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">#TITRE</code>.
            </p>
            <button
              onClick={handleExport}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all hover:scale-[1.02]"
            >
              💾 Télécharger le CSV ({allQuestions.length} questions)
            </button>
          </div>
        )}

        {/* ── Manage ── */}
        {tab === "manage" && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                <input
                  type="text"
                  placeholder="Rechercher une question..."
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setManagePage(0); }}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap">
                {filteredQuestions.length} résultat(s)
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {pagedQuestions.map((q) => (
                <div key={q.id} className="p-4 hover:bg-slate-50 transition-colors group">
                  <div className="flex items-start gap-3">
                    <span className="shrink-0 w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-bold">
                      {q.id}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 leading-relaxed">
                        {q.question}
                      </p>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {(["A", "B", "C", "D"] as const).map((l) => {
                          if (!q.options[l]) return null;
                          return (
                            <span
                              key={l}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs ${
                                l === q.answer
                                  ? "bg-emerald-100 text-emerald-700 font-bold"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              <span className="font-bold">{l}.</span> {q.options[l]}
                              {l === q.answer && <span>✓</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <button
                      onClick={() => onDeleteQuestion(q.id)}
                      className="shrink-0 opacity-0 group-hover:opacity-100 px-3 py-1.5 rounded-lg bg-red-50 text-red-500 text-xs font-semibold hover:bg-red-100 transition-all"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
              {pagedQuestions.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-sm">
                  Aucune question trouvée.
                </div>
              )}
            </div>

            {totalPages > 1 && (
              <div className="p-4 border-t border-slate-200 flex items-center justify-center gap-2">
                <button
                  disabled={managePage === 0}
                  onClick={() => setManagePage((p) => p - 1)}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold disabled:opacity-30 text-slate-600 hover:bg-slate-100"
                >
                  ← Préc.
                </button>
                <span className="text-sm text-slate-500">
                  Page {managePage + 1} / {totalPages}
                </span>
                <button
                  disabled={managePage >= totalPages - 1}
                  onClick={() => setManagePage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold disabled:opacity-30 text-slate-600 hover:bg-slate-100"
                >
                  Suiv. →
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Duplicate Modal ── */}
      {showDuplicateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col animate-scaleIn">
            <div className="p-6 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                <span>⚠️</span> Doublons détectés ({duplicates.length})
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {uniqueQuestions.length} question(s) unique(s) seront ajoutées automatiquement.
                Choisissez une action pour chaque doublon ci-dessous.
              </p>
              {parsedTitle && (
                <p className="text-sm text-indigo-600 mt-2 font-medium">
                  🏷️ Le titre sera mis à jour : « {parsedTitle} »
                </p>
              )}
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => handleApplyAllDuplicates("replace")}
                  className="px-3 py-1.5 rounded-lg bg-orange-50 text-orange-600 text-xs font-semibold hover:bg-orange-100 border border-orange-200"
                >
                  Tout remplacer
                </button>
                <button
                  onClick={() => handleApplyAllDuplicates("add")}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 text-xs font-semibold hover:bg-blue-100 border border-blue-200"
                >
                  Tout ajouter
                </button>
                <button
                  onClick={() => handleApplyAllDuplicates("skip")}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 text-slate-600 text-xs font-semibold hover:bg-slate-100 border border-slate-200"
                >
                  Tout ignorer
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {duplicates.map((d, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border-2 p-4 transition-all ${
                    d.action === "replace"
                      ? "border-orange-300 bg-orange-50"
                      : d.action === "add"
                      ? "border-blue-300 bg-blue-50"
                      : d.action === "skip"
                      ? "border-slate-200 bg-slate-50 opacity-60"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <p className="text-sm font-medium text-slate-700 mb-3 leading-relaxed">
                    « {d.newQuestion.question} »
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <ActionBtn label="🔄 Remplacer" active={d.action === "replace"} color="orange" onClick={() => handleDuplicateAction(idx, "replace")} />
                    <ActionBtn label="➕ Ajouter" active={d.action === "add"} color="blue" onClick={() => handleDuplicateAction(idx, "add")} />
                    <ActionBtn label="⏭ Ignorer" active={d.action === "skip"} color="slate" onClick={() => handleDuplicateAction(idx, "skip")} />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-slate-200 flex gap-3 justify-end">
              <button
                onClick={() => { setShowDuplicateModal(false); setDuplicates([]); }}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100"
              >
                Annuler
              </button>
              <button
                onClick={handleConfirmDuplicates}
                disabled={duplicates.some((d) => d.action === null)}
                className="px-5 py-2.5 rounded-xl bg-indigo-500 text-white text-sm font-bold shadow-md hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                ✅ Confirmer l'import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm Replace Modal ── */}
      {confirmReplace && (
        <ConfirmModal
          title="🔄 Remplacer toute la base ?"
          message={`Vous êtes sur le point de remplacer les ${allQuestions.length} questions actuelles par ${parsedQuestions.length} nouvelles questions.${parsedTitle ? ` Le titre deviendra "${parsedTitle}".` : ""}`}
          confirmLabel="Remplacer"
          confirmColor="red"
          onConfirm={handleConfirmReplace}
          onCancel={() => { setConfirmReplace(false); setParsedQuestions([]); }}
        />
      )}

      {/* ── Confirm Reset Modal ── */}
      {confirmReset && (
        <ConfirmModal
          title="🔄 Réinitialiser la base ?"
          message='Toutes les modifications seront perdues. La base reviendra aux 100 questions par défaut et le titre redeviendra "Quiz Aide-Soignant".'
          confirmLabel="Réinitialiser"
          confirmColor="orange"
          onConfirm={handleResetDefault}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: string; label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    indigo: "bg-indigo-50 border-indigo-200 text-indigo-600",
    emerald: "bg-emerald-50 border-emerald-200 text-emerald-600",
    amber: "bg-amber-50 border-amber-200 text-amber-600",
  };
  return (
    <div className={`rounded-2xl p-5 border ${colors[color] || colors.indigo}`}>
      <div className="flex items-center gap-3">
        <span className="text-2xl">{icon}</span>
        <div>
          <div className="text-3xl font-extrabold">{value}</div>
          <div className="text-xs font-medium opacity-70 mt-0.5">{label}</div>
        </div>
      </div>
    </div>
  );
}

function ActionBtn({ label, active, color, onClick }: { label: string; active: boolean; color: string; onClick: () => void }) {
  const colors: Record<string, string> = {
    orange: active ? "bg-orange-500 text-white border-orange-500" : "bg-white text-orange-600 border-orange-300 hover:bg-orange-50",
    blue: active ? "bg-blue-500 text-white border-blue-500" : "bg-white text-blue-600 border-blue-300 hover:bg-blue-50",
    slate: active ? "bg-slate-500 text-white border-slate-500" : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50",
  };
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${colors[color] || colors.slate}`}
    >
      {label}
    </button>
  );
}

function ConfirmModal({
  title,
  message,
  confirmLabel,
  confirmColor,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  confirmColor: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const btnColors: Record<string, string> = {
    red: "bg-red-500 hover:bg-red-600",
    orange: "bg-orange-500 hover:bg-orange-600",
  };
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-scaleIn">
        <h3 className="font-bold text-slate-800 text-lg mb-2">{title}</h3>
        <p className="text-sm text-slate-500 mb-6">{message}</p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            className={`px-5 py-2.5 rounded-xl text-white text-sm font-bold shadow-md transition-all ${btnColors[confirmColor] || btnColors.red}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
