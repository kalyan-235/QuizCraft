import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { Zap, Users, Trophy, Clock3, ArrowRight } from "lucide-react";
export default function Home() {
  return <Layout><section className="hero">
    <div className="eyebrow"><span className="pulse-dot"/> LIVE LEARNING, MADE FUN</div>
    <h1>Make every classroom<br/><span className="gradient-text">a little more exciting.</span></h1>
    <p className="hero-copy">Create a quiz, share a game PIN, and bring every student into the action with real-time questions and live leaderboards.</p>
    <div className="hero-actions"><Link className="button button-primary" to="/register">Create a teacher account <ArrowRight size={17}/></Link><Link className="button button-outline" to="/join">Join with a PIN</Link></div>
    <div className="feature-strip"><div><Zap/><b>Real-time play</b><span>Instant answers</span></div><div><Users/><b>Multiplayer rooms</b><span>Learn together</span></div><div><Trophy/><b>Live leaderboard</b><span>Celebrate progress</span></div><div><Clock3/><b>Timed questions</b><span>Keep the pace</span></div></div>
  </section><section className="home-bottom"><div><span className="eyebrow">HOW IT WORKS</span><h2>Three steps to get started</h2></div><div className="steps"><article><b>01</b><h3>Build a quiz</h3><p>Teachers add text or image questions and four answer choices.</p></article><article><b>02</b><h3>Share the PIN</h3><p>Start a room and let students join from their own devices.</p></article><article><b>03</b><h3>Play together</h3><p>Answer before time runs out and watch the leaderboard move.</p></article></div></section></Layout>;
}
