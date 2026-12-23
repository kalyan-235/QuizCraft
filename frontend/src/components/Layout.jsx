import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LogOut, GraduationCap, ShieldCheck, Presentation, Home } from "lucide-react";

export default function Layout({ children, role = "public" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = role === "admin" ? "admin" : role === "teacher" ? "teacher" : role === "student" ? "student" : "public";
  const links = role === "admin"
    ? [["/admin", "Overview"], ["/admin/users", "Users"]]
    : role === "teacher"
      ? [["/teacher", "Dashboard"], ["/teacher/quizzes", "My quizzes"], ["/teacher/create", "Create quiz"]]
      : role === "student" ? [["/student", "Home"], ["/join", "Join quiz"]] : [];
  const Icon = role === "admin" ? ShieldCheck : role === "teacher" ? Presentation : GraduationCap;
  return <div className={`app-shell theme-${theme}`}>
    <header className="topbar">
      <Link className="brand" to="/"><span className="brand-mark">Q</span> QuizCraft</Link>
      <nav className="top-links"><Link to="/join">Join a game</Link>{user ? <><span className="user-chip">{user.name} · {user.role}</span><button className="button button-ghost button-small" onClick={() => { logout(); navigate("/"); }}><LogOut size={15}/> Logout</button></> : <><Link to="/login">Login</Link><Link className="button button-primary button-small" to="/register">Get started</Link></>}</nav>
    </header>
    {role !== "public" && <aside className="sidebar">
      <div className="sidebar-role"><Icon size={18}/><span>{role} workspace</span></div>
      {links.map(([to, label]) => <NavLink end key={to} to={to} className={({isActive}) => `side-link ${isActive ? "active" : ""}`}><Home size={16}/>{label}</NavLink>)}
      <div className="sidebar-bottom"><span className="muted">QuizCraft classroom</span></div>
    </aside>}
    <main className={role === "public" ? "main-content public-main" : "main-content dashboard-main"}>{children}</main>
  </div>;
}
