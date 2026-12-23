import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import Leaderboard from "../components/Leaderboard";
import api from "../services/api";

export default function AdminResult() {
  const { sessionId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.get(`/sessions/${sessionId}/results`).then(response => setData(response.data)).catch(e => setError(e.response?.data?.message || "Could not load results")); }, [sessionId]);
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow">COMPLETED TEST</span><h1>Quiz results</h1><Link to="/admin">Back to overview</Link></div></div>
    {error && <div className="alert" role="alert">{error}</div>}
    {data && <div className="panel"><Leaderboard rows={data.leaderboard} final/></div>}
  </Layout>;
}
