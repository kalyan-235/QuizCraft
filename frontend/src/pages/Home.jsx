import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Zap, Trophy, LibraryBig, Users } from "lucide-react";
import Layout from "../components/Layout";
import Avatar from "../components/Avatar";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || user || localStorage.getItem("quizcraft_token")) return;
    navigate("/join", { replace: true });
  }, [loading, user, navigate]);
  return <Layout>
    <section className="hero">
      <span className="eyebrow"><span className="pulse-dot"/> Play, laugh, learn</span>
      <h1>Turn any lesson into<br/><span className="gradient-text">a live game show</span></h1>
      <p className="hero-copy">QuizCraft drops the whole class into one buzzing room: an admin runs the quiz while everyone else joins with a PIN and races the clock on four colorful answer tiles.</p>
      <div className="hero-actions">
        <Link className="button button-primary" to="/join">Join a room <ArrowRight size={17}/></Link>
        <Link className="button button-outline" to="/login">Host a quiz <ArrowRight size={17}/></Link>
      </div>
      <div className="hero-avatars" aria-hidden="true">
        {[3, 8, 14, 20, 5, 11].map(id => <Avatar key={id} id={id} className="hero-avatar"/>)}
      </div>
      <div className="feature-strip">
        <div><Zap/><b>Live play</b><span>Answer tiles light up in real time.</span></div>
        <div><Trophy/><b>Leaderboard</b><span>Points, streaks and a shiny podium.</span></div>
        <div><LibraryBig/><b>Quiz library</b><span>Text or image questions, four options each.</span></div>
        <div><Users/><b>Class rooms</b><span>Everyone piles in with one game PIN.</span></div>
      </div>
    </section>
    <section className="home-bottom">
      <div><span className="eyebrow">GET PLAYING</span><h2>From PIN to podium in minutes</h2></div>
      <div className="steps">
        <article><b>01</b><h3>Grab a PIN</h3><p>Your admin starts a room and shares the six-digit PIN on screen.</p></article>
        <article><b>02</b><h3>Pick an avatar</h3><p>Choose a nickname and one of 24 characters, and you are in.</p></article>
        <article><b>03</b><h3>Race the clock</h3><p>Tap an answer tile before time runs out and climb the leaderboard.</p></article>
      </div>
    </section>
    <footer className="home-footer">
      <span className="brand-mark">Q</span>
      <p>Built for classrooms that like a little noise. <Link to="/login">Sign in</Link> to build your first quiz.</p>
    </footer>
  </Layout>;
}
