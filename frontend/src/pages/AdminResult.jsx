import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import Leaderboard from "../components/Leaderboard";
import api from "../services/api";
import { Trophy, ArrowLeft } from "lucide-react";

export default function AdminResult() {
  const { sessionId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.get(`/sessions/${sessionId}/results`).then(response => setData(response.data)).catch(e => setError(e.response?.data?.message || "Could not load results")); }, [sessionId]);
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow"><i className="pulse-dot"/>COMPLETED TEST</span><h1>Quiz results</h1><p>Celebrate the podium and review every player's score.</p></div><Link className="button button-outline button-small" to="/admin"><ArrowLeft size={14}/> Back to overview</Link></div>
    {error && <div className="alert" role="alert">{error}</div>}
    {data && <div className="panel results-panel"><div className="results-crown" aria-hidden="true"><Trophy size={30}/></div><Leaderboard rows={data.leaderboard} final/></div>}
  </Layout>;
}
