import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import Avatar from "../components/Avatar";
import api from "../services/api";
import { createSocket } from "../socket/socket";
import { Radio, Search, X, Copy, Check, Rocket, UserPlus } from "lucide-react";

const MODES = [["open", "Open (anyone)"], ["approval", "Approval required"], ["targeted", "Targeted (invite only)"]];

export async function createHostedSession(client, body) {
  if (body.questionAdvanceMode === "manual") {
    const { data } = await client.get("/health");
    if (data.features?.manualQuestionAdvance !== true) throw new Error("Manual mode needs the latest backend. Update and deploy the backend before hosting.");
  }
  return client.post("/sessions/host-targeted", body);
}

export default function HostQuiz() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [students, setStudents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [quizId, setQuizId] = useState("");
  const [joinMode, setJoinMode] = useState("open");
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [limitEnabled, setLimitEnabled] = useState(false);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectionSource, setSelectionSource] = useState(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [session, setSession] = useState(null);
  const [room, setRoom] = useState(null);
  const [socket, setSocket] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => { loadSetup(); }, []);
  useEffect(() => {
    if (!session?._id) return;
    loadRoom(session._id);
    const socket = createSocket();
    setSocket(socket);
    const refresh = () => loadRoom(session._id);
    socket.on("connect", () => { socket.timeout(10000).emit("teacher:host", { sessionId: session._id }, () => {}); refresh(); });
    socket.on("join-request", refresh);
    socket.on("request-decided", refresh);
    socket.on("player-approved", refresh);
    socket.on("player-removed", refresh);
    const poll = setInterval(refresh, 5000);
    return () => { clearInterval(poll); socket.disconnect(); };
  }, [session?._id]);

  async function loadSetup() {
    try {
      const [quizzesResponse, usersResponse, groupsResponse] = await Promise.all([api.get("/quizzes"), api.get("/admin/users"), api.get("/admin/groups")]);
      const list = quizzesResponse.data.quizzes || [];
      setQuizzes(list);
      setStudents((usersResponse.data.users || []).filter(user => user.role === "student"));
      setGroups(groupsResponse.data.groups || []);
      if (list.length) setQuizId(current => current || list[0]._id);
    } catch (e) { setError(e.response?.data?.message || "Could not load the hosting setup"); }
  }
  async function loadRoom(id) {
    try { const { data } = await api.get(`/sessions/${id}/waiting-room`); setRoom(data); setError(""); }
    catch (e) { setError(e.response?.data?.message || "Could not refresh the waiting room"); }
  }
  function sameSelection(ids, memberIds) {
    const left = [...new Set(ids.map(String))].sort();
    const right = [...new Set((memberIds || []).map(String))].sort();
    return left.length === right.length && left.every((id, index) => id === right[index]);
  }
  function deriveSource(ids) {
    const match = groups.find(group => sameSelection(ids, group.memberIds));
    return match ? { groupId: match._id } : null;
  }
  function commitSelection(ids) {
    const next = [...new Set(ids.map(String))];
    setSelectedIds(next);
    setSelectionSource(deriveSource(next));
  }
  function toggleStudent(id) { commitSelection(selectedIds.includes(String(id)) ? selectedIds.filter(item => item !== String(id)) : [...selectedIds, String(id)]); }
  function toggleSelectAll() {
    const ids = filtered.map(student => String(student._id));
    commitSelection(ids.every(id => selectedIds.includes(id)) ? selectedIds.filter(id => !ids.includes(id)) : [...new Set([...selectedIds, ...ids])]);
  }
  function toggleGroup(group) {
    const members = (group.memberIds || []).map(String);
    const active = members.length && members.every(id => selectedIds.includes(id));
    commitSelection(active ? selectedIds.filter(id => !members.includes(id)) : [...new Set([...selectedIds, ...members])]);
  }
  async function startHosting() {
    setCreating(true); setError("");
    try {
      const body = { quizId, joinMode, questionAdvanceMode: autoAdvance ? "automatic" : "manual", joinLimit: limitEnabled ? Number(limit) : null, targetedStudentIds: selectedIds, groupIds: selectionSource?.groupId ? [selectionSource.groupId] : [] };
      const { data } = await createHostedSession(api, body);
      setSession(data.session);
    } catch (e) { setError(e.response?.data?.message || e.message || "Could not create the room"); }
    finally { setCreating(false); }
  }
  async function decide(participantId, approve) {
    try { await api.post(`/sessions/${session._id}/waiting-room/${approve ? "approve" : "reject"}/${participantId}`); await loadRoom(session._id); }
    catch (e) { setError(e.response?.data?.message || "Could not update the request"); }
  }
  async function kick(participantId) {
    try { await api.delete(`/sessions/${session._id}/waiting-room/kick/${participantId}`); await loadRoom(session._id); }
    catch (e) { setError(e.response?.data?.message || "Could not remove the participant"); }
  }
  function copyPin() {
    try { navigator.clipboard?.writeText(session.gamePin); } catch { /* clipboard unavailable */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }
  function startQuiz() {
    socket?.timeout(10000).emit("teacher:start", { sessionId: session._id }, (err, r) => {
      if (err || !r?.ok) { setError(err ? "Could not start quiz. Please retry." : r.message); return; }
      navigate(`/host/${session._id}?pin=${session.gamePin}`);
    });
  }
  async function cancelRoom() {
    try { await api.delete(`/sessions/${session._id}`); navigate("/admin"); }
    catch (e) { setError(e.response?.data?.message || "Could not cancel the room"); }
  }
  const avatarFor = id => {
    try { return Number.parseInt(String(id).slice(-6), 16) % 24; }
    catch { return 0; }
  }

  const term = search.trim().toLowerCase();
  const filtered = students.filter(student => !term || `${student.name} ${student.email}`.toLowerCase().includes(term));
  const studentsById = new Map(students.map(student => [String(student._id), student]));
  const picksStudents = joinMode === "approval" || joinMode === "targeted";
  const participants = room?.participants || [];
  const pending = room?.pendingRequests || [];
  const roomJoinMode = room?.session?.joinMode || joinMode;
  const roomJoinLimit = room?.session?.joinLimit ?? (limitEnabled ? Number(limit) : null);
  const allFilteredSelected = filtered.length > 0 && filtered.every(student => selectedIds.includes(String(student._id)));

  return <Layout role="admin">
    <div className="page-heading host-quiz-page"><div><span className="eyebrow"><i className="pulse-dot"/>LIVE HOST CONTROL</span><h1>Host a quiz</h1><p>Choose a quiz, pick who can join, then run the room live.</p></div><span className="heading-accent" aria-hidden="true"><Radio size={26}/></span></div>
    {error && <div className="alert" role="alert">{error}</div>}
    {!session ? <div className="host-setup-grid host-quiz-setup">
      <div className="panel setup-panel"><div className="section-heading"><h2>Game setup</h2><span className="count-badge">{quizzes.length} quizzes</span></div>
        <div className="form-stack">
          <label>Quiz<select value={quizId} onChange={e => setQuizId(e.target.value)}>{quizzes.map(quiz => <option key={quiz._id} value={quiz._id}>{quiz.title} · {quiz.questions?.length ?? 0} questions</option>)}</select></label>
          <div className="mode-options join-mode-pills">{MODES.map(([value, label]) => <label key={value} className={`mode-option join-mode-pill ${joinMode === value ? "is-active" : ""}`}><input type="radio" name="join-mode" checked={joinMode === value} onChange={() => setJoinMode(value)}/><span>{label}</span><small>{value === "open" ? "Anyone with the PIN can join instantly." : value === "approval" ? "You accept each join request." : "Only the students you pick can join."}</small></label>)}</div>
          <div className="limit-row"><label className="student-check-row"><input type="checkbox" checked={limitEnabled} onChange={e => setLimitEnabled(e.target.checked)}/><span><strong>Limit students</strong><small>Stop joins once the room is full</small></span></label>{limitEnabled ? <input type="number" min={1} max={500} value={limit} onChange={e => setLimit(Math.min(500, Math.max(1, Number(e.target.value) || 1)))}/> : <span className="muted">No limit</span>}</div>
          <label className="student-check-row auto-advance-control"><input type="checkbox" checked={autoAdvance} onChange={e => setAutoAdvance(e.target.checked)}/><span><strong>Automatically advance questions</strong><small>{autoAdvance ? "Next question starts after results" : "Host starts each next question"}</small></span></label>
        </div>
      </div>
      {picksStudents ? <div className="panel setup-panel"><div className="section-heading"><h2>Choose students</h2><span className="count-badge">{selectedIds.length} selected</span></div>
        <label className="search-field"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or email"/></label>
        {groups.length > 0 && <div className="group-pills">{groups.map(group => { const members = (group.memberIds || []).map(String); const active = members.length > 0 && members.every(id => selectedIds.includes(id)); return <button type="button" key={group._id} className={`group-pill ${active ? "is-active" : ""}`} onClick={() => toggleGroup(group)}>{group.name} · {members.length}</button>; })}</div>}
        <div className="student-picker student-selector">
          <label className="student-check-row select-all-row"><input type="checkbox" checked={allFilteredSelected} onChange={toggleSelectAll}/><span><strong>Select all students</strong><small>{filtered.length} shown</small></span></label>
          {filtered.map(student => <label className="student-row" key={student._id}><input className="student-check" type="checkbox" checked={selectedIds.includes(String(student._id))} onChange={() => toggleStudent(student._id)}/><span><strong>{student.name}</strong><small>{student.email}</small></span></label>)}
          {!students.length && <p className="muted">No registered students yet.</p>}
        </div>
        {selectedIds.length > 0 && <div className="selected-chips">{selectedIds.map(id => <span className="chip selected-chip" key={id}><Avatar id={avatarFor(id)}/>{studentsById.get(String(id))?.name || "Student"}<button type="button" className="chip-x" aria-label="Remove student" onClick={() => toggleStudent(id)}><X size={13}/></button></span>)}</div>}
        {joinMode === "targeted" && !selectedIds.length && <p className="muted">Targeted rooms need at least one selected student.</p>}
      </div> : <div className="panel setup-panel"><div className="section-heading"><h2>Open room</h2><span className="count-badge">Instant joins</span></div><p className="muted">Anyone with the game PIN can join this room. Create student groups first if you want targeted hosting with saved selections.</p><div className="empty-state"><h3>Ready when you are</h3><p>Hit “Start hosting” to generate a PIN for this quiz.</p></div></div>}
      <div className="panel setup-panel"><div className="section-heading"><h2>Launch</h2><span className="muted">{joinMode === "targeted" ? "Invite only" : joinMode === "approval" ? "Approvals on" : "Open room"}</span></div>
        <div className="launch-summary"><p className="muted">Mode</p><strong>{joinMode === "open" ? "Open (anyone)" : joinMode === "approval" ? "Approval required" : "Targeted (invite only)"}</strong><p className="muted">Join limit</p><strong>{limitEnabled ? `${limit} students` : "No limit"}</strong><p className="muted">Selected students</p><strong>{selectedIds.length}</strong><p className="muted">Question advance</p><strong>{autoAdvance ? "Automatic" : "Host controlled"}</strong></div>
        <button className="button button-primary" disabled={!quizId || creating || (joinMode === "targeted" && !selectedIds.length)} onClick={startHosting}>{creating ? "Creating room..." : "Start hosting"} <Rocket size={15}/></button>
      </div>
    </div> : <div className="panel host-panel host-quiz-waiting">
      <div className="section-heading"><h2>Waiting room</h2><span className="status-pill">WAITING</span></div>
      <div className="waiting-room-pin">
        <div className="pin-display gamepin-display"><span>GAME PIN</span><b>{session.gamePin}</b></div>
        <button className="button button-outline copy-pin copy-btn" onClick={copyPin}>{copied ? <><Check size={15}/> Copied</> : <><Copy size={15}/> Copy PIN</>}</button>
        <span className="count-badge">{roomJoinLimit ? `${participants.length} / ${roomJoinLimit} joined` : `${participants.length} joined`}</span>
      </div>
      <div className="waiting-room">
        <div>
          {(roomJoinMode === "approval" || roomJoinMode === "targeted") && <div className="join-requests waiting-list"><h3>Pending requests ({pending.length})</h3>{pending.length ? pending.map(request => <div className="join-request waiting-row" key={request.participantId}><div className="player-name"><Avatar id={request.avatarId}/><b>{request.displayName}</b></div><div><button className="button button-small button-outline reject-btn" onClick={() => decide(request.participantId, false)}>Reject</button> <button className="button button-small button-primary approve-btn" onClick={() => decide(request.participantId, true)}>Accept</button></div></div>) : <p className="muted">No pending requests right now.</p>}</div>}
        </div>
        <div>
          <h3>Joined players ({participants.length})</h3>
          <div className="waiting-room-list joined-list">{participants.length ? participants.map(participant => <div className="wait-row joined-row" key={participant._id}><div className="player-name"><Avatar id={participant.avatarId}/><b>{participant.displayName}</b><small className="muted">Joined {new Date(participant.joinedAt || Date.now()).toLocaleTimeString()}</small></div><button className="button button-small button-outline kick-btn" onClick={() => kick(participant._id)}>Remove</button></div>) : <p className="muted">Waiting for players to join with the PIN.</p>}</div>
        </div>
      </div>
      <div className="host-actions"><button className="button button-primary" disabled={!socket || participants.length < 1} onClick={startQuiz}><UserPlus size={15}/> Start quiz</button> <button className="button button-outline cancel-btn" onClick={cancelRoom}>Cancel room</button></div>
    </div>}
  </Layout>;
}
