import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../services/api";
import { UsersRound } from "lucide-react";

export default function AdminGroups() {
  const [groups, setGroups] = useState([]);
  const [students, setStudents] = useState([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [memberIds, setMemberIds] = useState([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => { load(); }, []);
  async function load() {
    try {
      const [groupsResponse, usersResponse] = await Promise.all([api.get("/admin/groups"), api.get("/admin/users")]);
      setGroups(groupsResponse.data.groups || []);
      setStudents((usersResponse.data.users || []).filter(user => user.role === "student"));
    } catch (e) { setError(e.response?.data?.message || "Could not load groups"); }
  }
  function resetForm() { setEditing(null); setName(""); setMemberIds([]); }
  function toggleMember(id) { setMemberIds(old => old.includes(id) ? old.filter(memberId => memberId !== id) : [...old, id]); }
  function toggleSelectAll() { setMemberIds(old => old.length === students.length ? [] : students.map(student => student._id)); }
  function startEdit(group) { setEditing(group); setName(group.name); setMemberIds((group.memberIds || []).map(String)); }
  async function remove(group) {
    try { await api.delete(`/admin/groups/${group._id}`); await load(); if (editing?._id === group._id) resetForm(); }
    catch (e) { setError(e.response?.data?.message || "Delete failed"); }
  }
  async function save() {
    setSaving(true);
    try {
      if (editing) await api.put(`/admin/groups/${editing._id}`, { name, memberIds });
      else await api.post("/admin/groups", { name, memberIds });
      resetForm(); await load();
    } catch (e) { setError(e.response?.data?.message || "Could not save the group"); }
    finally { setSaving(false); }
  }
  const allSelected = students.length > 0 && memberIds.length === students.length;
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow"><i className="pulse-dot"/>ADMIN CONTROL CENTER</span><h1>Student groups</h1><p>Save reusable selections of registered students.</p></div><span className="heading-accent" aria-hidden="true"><UsersRound size={26}/></span></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="panel table-panel"><div className="section-heading"><h2>Groups</h2><span className="muted">{groups.length} saved</span></div>
      {!groups.length ? <div className="empty-state"><svg className="empty-art" viewBox="0 0 96 96" aria-hidden="true"><circle cx="36" cy="36" r="13" fill="#fbbf24"/><circle cx="62" cy="40" r="10" fill="#38bdf8"/><path d="M14 74c0-12 10-20 22-20s22 8 22 20z" fill="#8b5cf6"/><path d="M52 74c0-9 6-15 14-15s14 6 14 15z" fill="#1368ce"/></svg><h3>No groups yet</h3><p>Create your first group below so you can host targeted quizzes faster.</p></div>
        : <div className="table-wrap"><table><thead><tr><th>Name</th><th>Members</th><th>Created</th><th>Action</th></tr></thead><tbody>{groups.map(group => <tr key={group._id}><td><strong>{group.name}</strong></td><td><span className="count-badge">{group.memberCount ?? group.memberIds?.length ?? 0} students</span></td><td>{new Date(group.createdAt).toLocaleDateString()}</td><td><span className="row-actions"><button className="text-button" onClick={() => startEdit(group)}>Edit</button><button className="text-button danger-text" onClick={() => remove(group)}>Delete</button></span></td></tr>)}</tbody></table></div>}
    </div>
    <div className="panel group-form-panel"><div className="section-heading"><h2>{editing ? `Edit "${editing.name}"` : "Create a group"}</h2><span className="muted">{memberIds.length} selected</span></div>
      <div className="form-stack group-form-stack">
        <label>Name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Grade 8 science team" maxLength={80}/></label>
        <div className="student-check-list">
          <label className="student-check-row select-all-row"><input type="checkbox" checked={allSelected} onChange={toggleSelectAll}/><span><strong>Select all students</strong><small>{students.length} registered students</small></span></label>
          {students.map(student => <label className="student-check-row" key={student._id}><input type="checkbox" checked={memberIds.includes(student._id)} onChange={() => toggleMember(student._id)}/><span><strong>{student.name}</strong><small>{student.email}</small></span></label>)}
          {!students.length && <p className="muted group-empty-note">No registered students yet.</p>}
        </div>
        <div className="row-actions group-actions">
          <button className="button button-primary" disabled={saving} onClick={save}>{saving ? "Saving..." : editing ? "Save changes" : "Create group"}</button>
          <button className="button button-outline button-small" onClick={resetForm}>{editing ? "Cancel" : "Reset"}</button>
        </div>
      </div>
    </div>
  </Layout>;
}
