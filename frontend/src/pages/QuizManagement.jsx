import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../services/api";
import { Plus, ClipboardList, Play, BookOpen, LibraryBig, Pencil, Rocket } from "lucide-react";

const iconTiles = ["tile-red", "tile-blue", "tile-yellow", "tile-green"];

export default function QuizManagement() {
  const [quizzes, setQuizzes] = useState([]); const [error, setError] = useState("");
  async function load() { try { const { data } = await api.get("/quizzes"); setQuizzes(data.quizzes); } catch(e) { setError(e.response?.data?.message || "Could not load quizzes"); } }
  useEffect(() => { load(); }, []);
  async function host(id) {
    try { const { data } = await api.post("/sessions", { quizId: id }); window.location.href = `/host/${data.session._id}?pin=${data.session.gamePin}`; }
    catch(e) { setError(e.response?.data?.message || "Could not create room"); }
  }
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow"><i className="pulse-dot"/>ADMIN QUIZZES</span><h1>Your classroom, your quizzes.</h1><p>Create a quiz or host a live session for your students.</p></div><Link to="/admin/quizzes/create" className="button button-primary"><Plus size={17}/> Create quiz</Link></div>
    <div className="stats-grid"><div className="stat-card stat-violet"><span className="stat-tile"><ClipboardList size={20}/></span><div className="stat-body"><span>Total quizzes</span><b>{quizzes.length}</b></div></div><div className="stat-card stat-green"><span className="stat-tile"><LibraryBig size={20}/></span><div className="stat-body"><span>Ready to host</span><b>{quizzes.length}</b></div></div><div className="stat-card stat-gold"><span className="stat-tile"><Play size={20}/></span><div className="stat-body"><span>Live sessions</span><b>—</b></div></div></div>
    <div className="section-heading"><h2>Quizzes</h2><span className="muted">{quizzes.length ? `${quizzes.length} in your library` : "Nothing here yet"}</span></div>
    {error && <div className="alert">{error}</div>}
    {quizzes.length ? <div className="quiz-list">{quizzes.map((q, i) => <article className="quiz-card" key={q._id}><div className={`quiz-icon ${iconTiles[i % iconTiles.length]}`}><BookOpen size={20}/></div><div className="quiz-info"><h3>{q.title}</h3><p>{q.category || "General"} · {q.questions.length} questions</p></div><Link className="button button-outline button-small" to={`/admin/quizzes/${q._id}/edit`}><Pencil size={14}/> Edit</Link><button className="button button-primary button-small" onClick={() => host(q._id)}>Host live <Play size={14}/></button></article>)}</div> : <div className="empty-state"><svg className="empty-art" viewBox="0 0 96 96" aria-hidden="true"><rect x="20" y="16" width="56" height="66" rx="10" fill="rgba(255,255,255,.12)"/><rect x="32" y="30" width="32" height="7" rx="3.5" fill="#fbbf24"/><rect x="32" y="46" width="32" height="7" rx="3.5" fill="#8b5cf6"/><rect x="32" y="62" width="20" height="7" rx="3.5" fill="#38bdf8"/><circle cx="76" cy="22" r="12" fill="#e21b3c"/></svg><h3>No quizzes yet</h3><p>Create your first quiz to start a classroom game.</p><Link className="button button-primary" to="/admin/quizzes/create"><Rocket size={15}/> Create your first quiz</Link></div>}
  </Layout>;
}
