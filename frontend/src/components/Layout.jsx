import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LogOut, GraduationCap, ShieldCheck, Home, LayoutDashboard, Users, BookOpen, FilePlus2, KeyRound, Radio, UsersRound } from "lucide-react";

export default function Layout({ children, role = "public", mainClassName = "", guestName = "" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = role === "admin" ? "admin" : role === "student" ? "student" : "public";
  const links = role === "admin"
    ? [["/admin", "Overview", LayoutDashboard], ["/admin/host-quiz", "Host quiz", Radio], ["/admin/groups", "Groups", UsersRound], ["/admin/users", "Users", Users], ["/admin/quizzes", "Quizzes", BookOpen], ["/admin/quizzes/create", "Create quiz", FilePlus2]]
    : role === "student" ? [[user ? "/student" : "/", "Home", Home], ["/join", "Join quiz", KeyRound]] : [];
  const Icon = role === "admin" ? ShieldCheck : GraduationCap;
  return <div className={`app-shell theme-${theme}`}>
    <div className="bg-shapes" aria-hidden="true"><span className="blob blob-a"/><span className="blob blob-b"/><span className="blob blob-c"/><span className="squiggle squiggle-a"/><span className="squiggle squiggle-b"/></div>
    <header className="topbar">
      <Link className="brand" to="/"><span className="brand-mark">Q</span> QuizCraft</Link>
      <nav className="top-links">{role !== "admin" && user?.role !== "admin" && <Link className="top-join" to="/join">Join a game</Link>}<span className="user-chip">{user ? <>{user.name}<span className="user-role"> · {user.role}</span></> : guestName ? <>{guestName}<span className="user-role"> · Guest</span></> : "Guest"}</span>{user ? <button className="button button-ghost button-small" onClick={() => { logout(); navigate("/"); }}><LogOut size={15}/> Logout</button> : <><Link to="/login">Login</Link><Link className="button button-primary button-small" to="/register">Get started</Link></>}</nav>
    </header>
    {role !== "public" && <aside className="sidebar" aria-label={`${role} navigation`}>
      <div className="sidebar-role"><Icon size={18}/><span>{role} workspace</span></div>
      {links.map(([to, label, LinkIcon]) => <NavLink end key={to} to={to} aria-label={label} className={({isActive}) => `side-link ${isActive ? "active" : ""}`}><LinkIcon size={16}/><span>{label}</span></NavLink>)}
      <div className="sidebar-bottom"><span className="muted">QuizCraft classroom</span></div>
    </aside>}
    <main className={`main-content ${role === "public" ? "public-main" : "dashboard-main"} ${mainClassName}`.trim()}>{children}</main>
  </div>;
}
