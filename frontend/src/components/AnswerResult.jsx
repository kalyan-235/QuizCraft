export default function AnswerResult({ selectedIndex, correctIndex, pointsEarned }) {
  const pending = selectedIndex === undefined;
  const unanswered = selectedIndex === null;
  const correct = !pending && !unanswered && selectedIndex === correctIndex;
  const state = pending || unanswered ? "neutral" : correct ? "correct" : "wrong";
  const message = pending ? "Checking your answer..." : unanswered ? "No answer" : correct ? "Correct!" : "Incorrect";
  return <div className={`answer-result answer-${state}`} role="status">
    <span className="answer-icon" aria-hidden="true">{state === "correct" ? <svg viewBox="0 0 24 24" focusable="false"><path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/></svg> : state === "wrong" ? <svg viewBox="0 0 24 24" focusable="false"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/></svg> : state === "neutral" ? <svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" strokeWidth="3"/><path d="M12 7.5v5.4" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg> : null}</span>
    <strong>{message}</strong>
    {!pending && <span className={state === "correct" ? "points-pop" : ""}>{pointsEarned !== undefined ? `+${pointsEarned} points` : "Loading points..."}</span>}
  </div>;
}
