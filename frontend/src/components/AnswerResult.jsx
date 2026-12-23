export default function AnswerResult({ selectedIndex, correctIndex, pointsEarned }) {
  const pending = selectedIndex === undefined;
  const unanswered = selectedIndex === null;
  const correct = !pending && !unanswered && selectedIndex === correctIndex;
  const message = pending ? "Checking your answer..." : unanswered ? "No answer" : correct ? "Correct!" : "Incorrect";
  return <div className={`answer-result ${pending || unanswered ? "answer-neutral" : correct ? "answer-correct" : "answer-wrong"}`} role="status">
    <strong>{message}</strong>
    {!pending && <span>{pointsEarned !== undefined ? `+${pointsEarned} points` : "Loading points..."}</span>}
  </div>;
}
