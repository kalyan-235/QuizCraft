export default function QuestionResults({ results }) {
  if (!results) return null;
  return <div className="panel question-results">
    <h2>Question {results.index + 1} results</h2>
    <p className="muted">Correct answer: {String.fromCharCode(65 + results.correctIndex)}</p>
    {results.answers.map(answer => <div className="leader-row" key={answer.participantId}>
      <b>{answer.displayName}</b>
      <span className={answer.result === "CORRECT" ? "result-correct" : "result-other"}>
        {answer.result === "CORRECT" ? `Correct · ${answer.score} pts` : answer.result === "WRONG" ? "Wrong" : "No answer"}
      </span>
    </div>)}
  </div>;
}
