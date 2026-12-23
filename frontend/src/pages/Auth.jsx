import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
export default function Auth({ mode = "login" }) {
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "teacher" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const { login, register } = useAuth(); const navigate = useNavigate();
  const change = e => setForm({ ...form, [e.target.name]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try { const user = isRegister ? await register(form) : await login({ email: form.email, password: form.password }); navigate(user.role === "admin" ? "/admin" : user.role === "teacher" ? "/teacher" : "/student"); }
    catch (err) { setError(err.response?.data?.message || "Something went wrong"); } finally { setBusy(false); }
  }
  return <Layout><div className="auth-wrap"><div className="auth-card"><div className="auth-heading"><span className="brand-mark">Q</span><span className="eyebrow">{isRegister ? "JOIN QUIZCRAFT" : "WELCOME BACK"}</span><h1>{isRegister ? "Create your account" : "Sign in to QuizCraft"}</h1><p>{isRegister ? "Create a teacher or student account to get started." : "Continue to your classroom workspace."}</p></div>
    <form onSubmit={submit} className="form-stack">
      {isRegister && <label>Full name<input name="name" value={form.name} onChange={change} minLength="2" required placeholder="Your name"/></label>}
      <label>Email address<input name="email" type="email" value={form.email} onChange={change} required placeholder="you@example.com"/></label>
      <label>Password<input name="password" type="password" value={form.password} onChange={change} minLength="8" required placeholder="At least 8 characters"/></label>
      {isRegister && <label>Register as<select name="role" value={form.role} onChange={change}><option value="teacher">Teacher</option><option value="student">Student</option></select></label>}
      {error && <div className="alert">{error}</div>}
      <button disabled={busy} className="button button-primary button-full">{busy ? "Please wait..." : isRegister ? "Create account" : "Sign in"}</button>
    </form>
    <p className="auth-switch">{isRegister ? "Already have an account?" : "New to QuizCraft?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
    <p className="tiny-note">Admin accounts are provisioned securely by the system administrator.</p>
  </div></div></Layout>;
}
