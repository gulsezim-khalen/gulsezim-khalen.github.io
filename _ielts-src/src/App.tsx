import NotFound from "./pages/NotFound";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthProvider, useAuth } from "./auth";
import { LoadWords, ToastProvider } from "./components/ui";
import Winter from "./components/Winter";
import Trail from "./components/Trail";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Welcome from "./pages/Welcome";
import PracticePage from "./pages/PracticePage";
import Dashboard from "./pages/Dashboard";
import Lessons from "./pages/Lessons";
import LessonEditor from "./pages/LessonEditor";
import LessonView from "./pages/LessonView";
import Library from "./pages/Library";
import Students from "./pages/Students";
import StudentDetail from "./pages/StudentDetail";
import Reviews from "./pages/Reviews";
import WritingPage from "./pages/WritingPage";
import Profile from "./pages/Profile";
import Calendar from "./pages/Calendar";
import MyCourse from "./pages/MyCourse";
import Team from "./pages/Team";
import MyVocab from "./pages/MyVocab";
import Program from "./pages/Program";
import MockPage from "./pages/MockPage";
import MyMocks from "./pages/MyMocks";
import Homework from "./pages/Homework";
import { MyWriting, Results } from "./pages/StudentPages";

function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  return isAdmin ? <>{children}</> : <Navigate to="/" replace />;
}

function Gate() {
  const { session, profile, loading, signOut } = useAuth();
  const loc = useLocation();
  if (loc.pathname.startsWith("/welcome/")) return <Routes><Route path="/welcome/:token" element={<Welcome />} /></Routes>;
  if (loading) return <LoadWords />;
  if (!session) return <Login />;
  if (!profile) return <LoadWords />;
  if (profile.role === "none") return (
    <div className="center"><div className="empty"><h3>This account has no access</h3><p>Ask your teacher for a login.</p>
      <button className="btn sm" onClick={signOut}>Sign out</button></div></div>
  );
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="section/:section" element={<Lessons />} />
        <Route path="lessons" element={<AdminOnly><Lessons /></AdminOnly>} />
        <Route path="lessons/:id" element={<LessonView />} />
        <Route path="lessons/:id/edit" element={<AdminOnly><LessonEditor /></AdminOnly>} />
        <Route path="library" element={<Library />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="course" element={<MyCourse />} />
        <Route path="vocabulary" element={<MyVocab />} />
        <Route path="homework" element={<Homework />} />
        <Route path="ge" element={<Navigate to="/ge/students" replace />} />
        <Route path="ge/students" element={<AdminOnly><Students key="ge" space="ge" /></AdminOnly>} />
        <Route path="ge/lessons" element={<AdminOnly><Lessons key="ge" space="ge" /></AdminOnly>} />
        <Route path="ge/program" element={<AdminOnly><Program key="ge" space="ge" /></AdminOnly>} />
        <Route path="ge/library" element={<AdminOnly><Library key="ge" space="ge" /></AdminOnly>} />
        <Route path="mocks" element={<MyMocks />} />
        <Route path="mock/:id" element={<MockPage />} />
        <Route path="students" element={<AdminOnly><Students /></AdminOnly>} />
        <Route path="students/:id" element={<AdminOnly><StudentDetail /></AdminOnly>} />
        <Route path="reviews" element={<AdminOnly><Reviews /></AdminOnly>} />
        <Route path="team" element={<AdminOnly><Team /></AdminOnly>} />
        <Route path="program" element={<AdminOnly><Program /></AdminOnly>} />
        <Route path="writing/:id" element={<WritingPage />} />
        <Route path="practice/:week" element={<PracticePage />} />
        <Route path="my-writing" element={<MyWriting />} />
        <Route path="results" element={<Results />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <AuthProvider><Gate /></AuthProvider>
        <Winter />
        <Trail />
      </ToastProvider>
    </HashRouter>
  );
}
