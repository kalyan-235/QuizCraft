import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../services/api";
import { Users, GraduationCap, ClipboardList, Radio } from "lucide-react";
export default function Admin() {
  const [stats, setStats] = useState(null); const [users, setUsers] = useState([]); const [error, setError] = useState("");
  useEffect(() => { Promise.all([api.get("/admin/overview"), api.get("/admin/users")]).then(([a,b]) => { setStats(a.data.stats); setUsers(b.data.users); }).catch(e => setError(e.response?.data?.message || "Could not load admin data")); }, []);
  async function toggle(user) { try { const { data } = await api.patch(`/admin/users/${user._id}/status`, { isActive: !user.isActive }); setUsers(old => old.map(u => u._id === user._id ? data.user : u)); } catch(e) { setError(e.response?.data?.message || "Update failed"); } }
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow">ADMIN CONTROL CENTER</span><h1>Platform overview</h1><p>Monitor QuizCraft users, quizzes and live activity.</p></div></div>{error && <div className="alert">{error}</div>}
    <div className="stats-grid">{[[Users,"Teachers",stats?.teachers],[GraduationCap,"Students",stats?.students],[ClipboardList,"Quizzes",stats?.quizzes],[Radio,"Active sessions",stats?.activeSessions]].map(([I,label,value]) => <div className="stat-card" key={label}><I/><span>{label}</span><b>{value ?? "—"}</b></div>)}</div>
    <div className="panel"><div className="section-heading"><h2>Recent users</h2><span className="muted">{users.length} shown</span></div><div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>{users.map(u => <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td><span className="role-tag">{u.role}</span></td><td>{u.isActive ? "Active" : "Disabled"}</td><td>{u.role !== "admin" && <button className="text-button" onClick={() => toggle(u)}>{u.isActive ? "Deactivate" : "Activate"}</button>}</td></tr>)}</tbody></table></div></div>
  </Layout>;
}
