import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../services/api";

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api.get("/admin/users").then(({ data }) => setUsers(data.users)).catch(e => setError(e.response?.data?.message || "Could not load users")); }, []);
  async function toggle(user) {
    try { const { data } = await api.patch(`/admin/users/${user._id}/status`, { isActive: !user.isActive }); setUsers(old => old.map(u => u._id === user._id ? data.user : u)); }
    catch (e) { setError(e.response?.data?.message || "Update failed"); }
  }
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow">ADMIN CONTROL CENTER</span><h1>Users</h1><p>Manage platform access.</p></div></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="panel"><div className="section-heading"><h2>Users</h2><span className="muted">{users.length} shown</span></div><div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>{users.map(u => <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td><span className="role-tag">{u.role}</span></td><td>{u.isActive ? "Active" : "Disabled"}</td><td>{u.role !== "admin" && <button className="text-button" onClick={() => toggle(u)}>{u.isActive ? "Deactivate" : "Activate"}</button>}</td></tr>)}</tbody></table></div></div>
  </Layout>;
}
