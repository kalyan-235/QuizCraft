import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../services/api";
import { Plus, ClipboardList, Play, BookOpen } from "lucide-react";
export default function QuizManagement() {
  const [quizzes, setQuizzes] = useState([]); const [error, setError] = useState("");
  async function load() { try { const { data } = await api.get("/quizzes"); setQuizzes(data.quizzes); } catch(e) { setError(e.response?.data?.message || "Could not load quizzes"); } }
  useEffect(() => { load(); }, []);
  async function host(id) {
    try { const { data } = await api.post("/sessions", { quizId: id }); window.location.href = `/host/${data.session._id}?pin=${data.session.gamePin}`; }
    catch(e) { setError(e.response?.data?.message || "Could not create room"); }
  }
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow">ADMIN QUIZZES</span><h1>Your classroom, your quizzes.</h1><p>Create a quiz or host a live session for your students.</p></div><Link to="/admin/quizzes/create" className="button button-primary"><Plus size={17}/> Create quiz</Link></div>
    <div className="stats-grid"><div className="stat-card"><ClipboardList/><span>Total quizzes</span><b>{quizzes.length}</b></div><div className="stat-card"><BookOpen/><span>Ready to host</span><b>{quizzes.length}</b></div><div className="stat-card"><Play/><span>Live sessions</span><b>—</b></div></div>
    <div className="section-heading"><h2>Quizzes</h2></div>
    {error && <div className="alert">{error}</div>}
    {quizzes.length ? <div className="quiz-list">{quizzes.map(q => <article className="quiz-card" key={q._id}><div className="quiz-icon"><BookOpen/></div><div className="quiz-info"><h3>{q.title}</h3><p>{q.category || "General"} · {q.questions.length} questions</p></div><Link className="button button-outline button-small" to={`/admin/quizzes/${q._id}/edit`}>Edit</Link><button className="button button-primary button-small" onClick={() => host(q._id)}>Host live <Play size={14}/></button></article>)}</div> : <div className="empty-state"><BookOpen size={30}/><h3>No quizzes yet</h3><p>Create your first quiz to start a classroom game.</p><Link className="button button-primary" to="/admin/quizzes/create">Create your first quiz</Link></div>}
  </Layout>;
}
