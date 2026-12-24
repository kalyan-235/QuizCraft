import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../services/api";
import { importQuestionFiles } from "../services/questionImport";
import { FilePlus2, Download, Sheet, FolderOpen, Plus, Save } from "lucide-react";
const blank = () => ({ text: "", imageUrl: "", options: ["", "", "", ""], correctIndex: 0, points: 1000 });
const isBlank = q => !q.text && !q.imageUrl && q.options.every(option => !option) && q.correctIndex === 0 && q.points === 1000;
export default function QuizBuilder() {
  const { id } = useParams();
  const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [questions, setQuestions] = useState([blank()]);
  const [timeLimit, setTimeLimit] = useState(20); const [loading, setLoading] = useState(Boolean(id)); const [legacyTimes, setLegacyTimes] = useState(false);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [importing, setImporting] = useState(false); const [importMessage, setImportMessage] = useState(""); const navigate = useNavigate();
  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    api.get(`/quizzes/${id}`).then(({ data }) => {
      if (!active) return;
      const quiz = data.quiz;
      setTitle(quiz.title); setDescription(quiz.description || ""); setQuestions(quiz.questions);
      setTimeLimit(quiz.questions[0].timeLimit);
      setLegacyTimes(quiz.questions.some(q => q.timeLimit !== quiz.questions[0].timeLimit));
    }).catch(e => { if (active) setError(e.response?.data?.message || "Could not load quiz"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  const updateQ = (idx, patch) => setQuestions(qs => qs.map((q, i) => i === idx ? { ...q, ...patch } : q));
  const updateOption = (qi, oi, value) => setQuestions(qs => qs.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? value : o) } : q));
  async function importFiles(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (!files.length) return;
    setError(""); setImportMessage(""); setImporting(true);
    try {
      const imported = await importQuestionFiles(files);
      setQuestions(current => [...(current.length === 1 && isBlank(current[0]) ? [] : current), ...imported]);
      setImportMessage(`Added ${imported.length} question${imported.length === 1 ? "" : "s"}. Review them before saving.`);
    } catch (e) { setError(e.message); }
    finally { setImporting(false); }
  }
  async function save(e) { e.preventDefault(); setError(""); setBusy(true); try { const payload = { title, description, questions, timeLimit }; if (id) await api.put(`/quizzes/${id}`, payload); else await api.post("/quizzes", payload); navigate("/admin/quizzes"); } catch(e) { setError(e.response?.data?.message || "Could not save quiz"); } finally { setBusy(false); } }
  if (loading) return <Layout role="admin"><div className="loading-screen">Loading quiz...</div></Layout>;
  if (id && error && !title) return <Layout role="admin"><div className="alert">{error}</div></Layout>;
  return <Layout role="admin" mainClassName="builder-main">
    <form onSubmit={save} className="builder-form">
    <div className="page-heading"><div><span className="eyebrow"><i className="pulse-dot"/>QUIZ BUILDER</span><h1>{id ? "Edit quiz" : "Create a new quiz"}</h1><p>Add text questions, image questions, or both.</p></div><span className="heading-accent" aria-hidden="true"><FilePlus2 size={26}/></span></div>
    <div className="builder-details-grid">
    <section className="panel details-panel"><label>Quiz title<input value={title} onChange={e => setTitle(e.target.value)} required placeholder="e.g. JavaScript Fundamentals"/></label><label>Description<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What will students learn?"/></label><label>Time per question (seconds)<input type="number" min="5" max="120" step="1" value={timeLimit} onChange={e => setTimeLimit(Number(e.target.value))} required/></label><p className="muted">This time applies to every question in the quiz.</p>{legacyTimes && <p className="muted">This quiz previously had different question times. Saving applies the time above to all questions.</p>}</section>
    <section className="panel import-panel"><h2>Import questions</h2><p className="muted">Upload .xlsx or .csv files (up to 5 MB each), or choose a folder of those files. Every sheet needs the template columns. Existing questions are kept.</p>
      <a className="button button-outline" href="data:text/csv;charset=utf-8,Question%2COption%20A%2COption%20B%2COption%20C%2COption%20D%2CCorrect%20Answer%2CImage%20URL%2CPoints%0AWhat%20is%202%20%2B%202%3F%2C3%2C4%2C5%2C6%2CB%2C%2C1000" download="quiz-questions-template.csv"><Download size={15}/> Download template</a>
      <label><span className="file-label"><Sheet size={15}/> Choose spreadsheets</span><input type="file" accept=".xlsx,.csv" multiple onChange={importFiles} disabled={importing}/></label>
      <label><span className="file-label"><FolderOpen size={15}/> Choose folder</span> <span className="muted">(supported browsers)</span><input type="file" webkitdirectory="" multiple onChange={importFiles} disabled={importing}/></label>
      {importing && <p className="muted">Reading spreadsheets...</p>}{importMessage && <p role="status">{importMessage}</p>}
    </section></div>
    {questions.map((q, qi) => <section className="panel question-editor" key={qi}><div className="section-heading"><h2>Question {qi + 1}</h2>{questions.length > 1 && <button type="button" className="text-button danger-text" onClick={() => setQuestions(qs => qs.filter((_, i) => i !== qi))}>Remove</button>}</div>
      <label>Question text<textarea value={q.text} onChange={e => updateQ(qi, { text: e.target.value })} required placeholder="Type your question here..."/></label>
      <label>Question image URL <span className="muted">(optional)</span><input value={q.imageUrl} onChange={e => updateQ(qi, { imageUrl: e.target.value })} placeholder="https://example.com/question-image.jpg"/></label>
      {q.imageUrl && <img className="question-preview" src={q.imageUrl} alt="Question preview" onError={e => e.currentTarget.style.display = "none"}/>}
      <div className="option-editor-grid">{q.options.map((o, oi) => <label className={`mini-option mini-${["red","blue","yellow","green"][oi]}`} key={oi}><span>{String.fromCharCode(65 + oi)} · Option</span><input value={o} onChange={e => updateOption(qi, oi, e.target.value)} required placeholder={`Answer ${String.fromCharCode(65 + oi)}`}/></label>)}</div>
      <div className="inline-fields"><label>Correct answer<select value={q.correctIndex} onChange={e => updateQ(qi, { correctIndex: Number(e.target.value) })}>{q.options.map((_, i) => <option value={i} key={i}>Option {String.fromCharCode(65 + i)}</option>)}</select></label><label>Points<input type="number" min="100" max="5000" step="100" value={q.points} onChange={e => updateQ(qi, { points: Number(e.target.value) })}/></label></div>
    </section>)}
    <button type="button" className="button button-outline" onClick={() => setQuestions(qs => [...qs, blank()])}><Plus size={15}/> Add question</button>
    {error && <div className="alert" role="alert">{error}</div>}<button disabled={busy || importing} className="button button-primary button-full"><Save size={16}/> {busy ? "Saving..." : "Save quiz"}</button>
    </form>
  </Layout>;
}
