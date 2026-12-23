import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../services/api";
const blank = () => ({ text: "", imageUrl: "", options: ["", "", "", ""], correctIndex: 0, timeLimit: 20, points: 1000 });
export default function QuizBuilder() {
  const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [questions, setQuestions] = useState([blank()]);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const navigate = useNavigate();
  const updateQ = (idx, patch) => setQuestions(qs => qs.map((q, i) => i === idx ? { ...q, ...patch } : q));
  const updateOption = (qi, oi, value) => setQuestions(qs => qs.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? value : o) } : q));
  async function save(e) { e.preventDefault(); setError(""); setBusy(true); try { await api.post("/quizzes", { title, description, questions }); navigate("/teacher"); } catch(e) { setError(e.response?.data?.message || "Could not save quiz"); } finally { setBusy(false); } }
  return <Layout role="teacher"><div className="page-heading"><div><span className="eyebrow">QUIZ BUILDER</span><h1>Create a new quiz</h1><p>Add text questions, image questions, or both.</p></div></div>
    <form onSubmit={save} className="builder-form"><section className="panel"><label>Quiz title<input value={title} onChange={e => setTitle(e.target.value)} required placeholder="e.g. JavaScript Fundamentals"/></label><label>Description<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What will students learn?"/></label></section>
    {questions.map((q, qi) => <section className="panel question-editor" key={qi}><div className="section-heading"><h2>Question {qi + 1}</h2>{questions.length > 1 && <button type="button" className="text-button danger-text" onClick={() => setQuestions(qs => qs.filter((_, i) => i !== qi))}>Remove</button>}</div>
      <label>Question text<textarea value={q.text} onChange={e => updateQ(qi, { text: e.target.value })} required placeholder="Type your question here..."/></label>
      <label>Question image URL <span className="muted">(optional)</span><input value={q.imageUrl} onChange={e => updateQ(qi, { imageUrl: e.target.value })} placeholder="https://example.com/question-image.jpg"/></label>
      {q.imageUrl && <img className="question-preview" src={q.imageUrl} alt="Question preview" onError={e => e.currentTarget.style.display = "none"}/>}
      <div className="option-editor-grid">{q.options.map((o, oi) => <label className={`mini-option mini-${["red","blue","yellow","green"][oi]}`} key={oi}><span>{String.fromCharCode(65 + oi)} · Option</span><input value={o} onChange={e => updateOption(qi, oi, e.target.value)} required placeholder={`Answer ${String.fromCharCode(65 + oi)}`}/></label>)}</div>
      <div className="inline-fields"><label>Correct answer<select value={q.correctIndex} onChange={e => updateQ(qi, { correctIndex: Number(e.target.value) })}>{q.options.map((_, i) => <option value={i} key={i}>Option {String.fromCharCode(65 + i)}</option>)}</select></label><label>Time limit (seconds)<input type="number" min="5" max="120" value={q.timeLimit} onChange={e => updateQ(qi, { timeLimit: Number(e.target.value) })}/></label><label>Points<input type="number" min="100" max="5000" step="100" value={q.points} onChange={e => updateQ(qi, { points: Number(e.target.value) })}/></label></div>
    </section>)}
    <button type="button" className="button button-outline" onClick={() => setQuestions(qs => [...qs, blank()])}>+ Add question</button>
    {error && <div className="alert">{error}</div>}<button disabled={busy} className="button button-primary">{busy ? "Saving..." : "Save quiz"}</button>
    </form>
  </Layout>;
}
