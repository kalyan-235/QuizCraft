import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import QuizManagement from "./pages/QuizManagement";
import QuizBuilder from "./pages/QuizBuilder";
import Join from "./pages/Join";
import Host from "./pages/Host";
import Play from "./pages/Play";
import Admin from "./pages/Admin";
import AdminUsers from "./pages/AdminUsers";
import AdminGroups from "./pages/AdminGroups";
import HostQuiz from "./pages/HostQuiz";
import AdminResult from "./pages/AdminResult";
import StudentHome from "./pages/StudentHome";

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
    <Route path="/login" element={user ? <Navigate to={user.role === "admin" ? "/admin" : "/student"}/> : <Auth/>}/>
    <Route path="/register" element={<Auth mode="register"/>}/>
    <Route path="/join" element={<Join/>}/>
    <Route path="/play/:sessionId" element={<Play/>}/>
    <Route path="/admin" element={<Protected roles={["admin"]}><Admin/></Protected>}/>
    <Route path="/admin/users" element={<Protected roles={["admin"]}><AdminUsers/></Protected>}/>
    <Route path="/admin/groups" element={<Protected roles={["admin"]}><AdminGroups/></Protected>}/>
    <Route path="/admin/host-quiz" element={<Protected roles={["admin"]}><HostQuiz/></Protected>}/>
    <Route path="/admin/results/:sessionId" element={<Protected roles={["admin"]}><AdminResult/></Protected>}/>
    <Route path="/admin/quizzes" element={<Protected roles={["admin"]}><QuizManagement/></Protected>}/>
    <Route path="/admin/quizzes/create" element={<Protected roles={["admin"]}><QuizBuilder/></Protected>}/>
    <Route path="/admin/quizzes/:id/edit" element={<Protected roles={["admin"]}><QuizBuilder/></Protected>}/>
    <Route path="/host/:sessionId" element={<Protected roles={["admin"]}><Host/></Protected>}/>
    <Route path="/student" element={<StudentHome/>}/>
    <Route path="*" element={<div className="loading-screen">Page not found · <a href="/">Go home</a></div>}/>
  </Routes>;
}
