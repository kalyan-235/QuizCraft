import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import Teacher from "./pages/Teacher";
import QuizBuilder from "./pages/QuizBuilder";
import Join from "./pages/Join";
import Host from "./pages/Host";
import Play from "./pages/Play";
import Admin from "./pages/Admin";

function Protected({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading QuizCraft...</div>;
  if (!user) return <Navigate to="/login" replace/>;
  if (!roles.includes(user.role)) return <Navigate to="/" replace/>;
  return children;
}
export default function App() {
  const { user } = useAuth();
  return <Routes>
    <Route path="/" element={<Home/>}/>
    <Route path="/login" element={user ? <Navigate to={user.role === "admin" ? "/admin" : user.role === "teacher" ? "/teacher" : "/student"}/> : <Auth/>}/>
    <Route path="/register" element={<Auth mode="register"/>}/>
    <Route path="/join" element={<Join/>}/>
    <Route path="/play/:sessionId" element={<Play/>}/>
    <Route path="/admin" element={<Protected roles={["admin"]}><Admin/></Protected>}/>
    <Route path="/admin/users" element={<Protected roles={["admin"]}><Admin/></Protected>}/>
    <Route path="/teacher" element={<Protected roles={["teacher"]}><Teacher/></Protected>}/>
    <Route path="/teacher/quizzes" element={<Protected roles={["teacher"]}><Teacher/></Protected>}/>
    <Route path="/teacher/create" element={<Protected roles={["teacher"]}><QuizBuilder/></Protected>}/>
    <Route path="/host/:sessionId" element={<Protected roles={["teacher"]}><Host/></Protected>}/>
    <Route path="/student" element={<Join/>}/>
    <Route path="*" element={<div className="loading-screen">Page not found · <a href="/">Go home</a></div>}/>
  </Routes>;
}
