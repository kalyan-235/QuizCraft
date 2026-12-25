import { useEffect, useState } from "react";

const colors = ["red", "blue", "yellow", "green"];
const remaining = endsAt => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));

export default function QuestionResults({ results }) {
  const [seconds, setSeconds] = useState(() => results?.revealEndsAt != null ? remaining(results.revealEndsAt) : 0);
  useEffect(() => {
    if (results?.revealEndsAt == null) return;
    const update = () => setSeconds(remaining(results.revealEndsAt));
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [results]);
  if (!results) return null;
  const totalAnswers = results.counts.reduce((sum, count) => sum + count, 0);
  return <div className="panel question-results">
    <div className="section-heading"><h2>Question {results.index + 1} results</h2>{results.revealEndsAt != null && <span className="timer">{seconds}s</span>}</div>
    <p className="muted">{results.revealEndsAt == null ? "Waiting for the host to continue." : <>{results.index + 1 === results.total ? "Final results" : "Next question"} in {seconds} seconds</>}</p>
    <div className="results-chart" aria-label="Answers by option">
      {results.options.map((option, i) => {
        const percentage = totalAnswers ? results.counts[i] / totalAnswers * 100 : 0;
        return <div className={`result-bar-column ${i === results.correctIndex ? "result-correct-col" : ""}`} key={i} role="group" aria-label={`Option ${String.fromCharCode(65 + i)}, ${results.counts[i]} ${results.counts[i] === 1 ? "answer" : "answers"}, ${Math.round(percentage * 10) / 10}% of answers${i === results.correctIndex ? ", correct answer" : ""}`}>
        <strong>{results.counts[i]}</strong>
        <div className="result-bar-track"><div className={`result-bar option-${colors[i]}`} style={{ height: `${percentage}%` }}/></div>
        <b>{String.fromCharCode(65 + i)}</b><span>{option}</span>
        <span className="correct-label">{i === results.correctIndex ? "Correct answer" : ""}</span>
      </div>;})}
    </div>
  </div>;
}
