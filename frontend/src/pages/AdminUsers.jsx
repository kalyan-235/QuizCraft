import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../services/api";
import { UsersRound } from "lucide-react";

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api.get("/admin/users").then(({ data }) => setUsers(data.users)).catch(e => setError(e.response?.data?.message || "Could not load users")); }, []);
  async function toggle(user) {
    try { const { data } = await api.patch(`/admin/users/${user._id}/status`, { isActive: !user.isActive }); setUsers(old => old.map(u => u._id === user._id ? data.user : u)); }
    catch (e) { setError(e.response?.data?.message || "Update failed"); }
  }
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow"><i className="pulse-dot"/>ADMIN CONTROL CENTER</span><h1>Users</h1><p>Manage platform access.</p></div><span className="heading-accent" aria-hidden="true"><UsersRound size={26}/></span></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="panel table-panel"><div className="section-heading"><h2>Users</h2><span className="muted">{users.length} shown</span></div>
      {!users.length ? <div className="empty-state"><svg className="empty-art" viewBox="0 0 96 96" aria-hidden="true"><circle cx="36" cy="36" r="13" fill="#fbbf24"/><circle cx="62" cy="40" r="10" fill="#38bdf8"/><path d="M14 74c0-12 10-20 22-20s22 8 22 20z" fill="#8b5cf6"/><path d="M52 74c0-9 6-15 14-15s14 6 14 15z" fill="#1368ce"/></svg><h3>No users yet</h3><p>Share the login page so students and teachers can join your classroom.</p></div>
        : <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>{users.map(u => <tr key={u._id}><td><strong>{u.name}</strong></td><td>{u.email}</td><td><span className="role-tag">{u.role}</span></td><td><span className={`status-pill ${u.isActive ? "status-active" : "status-disabled"}`}>{u.isActive ? "Active" : "Disabled"}</span></td><td>{u.role !== "admin" && <button className="text-button" onClick={() => toggle(u)}>{u.isActive ? "Deactivate" : "Activate"}</button>}</td></tr>)}</tbody></table></div>}
    </div>
  </Layout>;
}
