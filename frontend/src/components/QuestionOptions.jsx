const colors = ["red", "blue", "yellow", "green"];
const shapes = [
  <svg viewBox="0 0 24 24" focusable="false"><path d="M12 3.2 21.4 20.6H2.6Z"/></svg>,
  <svg viewBox="0 0 24 24" focusable="false"><path d="M12 2 22 12 12 22 2 12Z"/></svg>,
  <svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="9.4"/></svg>,
  <svg viewBox="0 0 24 24" focusable="false"><rect x="3.4" y="3.4" width="17.2" height="17.2" rx="2.6"/></svg>
];
export default function QuestionOptions({ options = [], selected, onSelect, disabled = false }) {
  return <div className="answer-grid">
    {options.map((option, i) => <button key={i} disabled={disabled} onClick={() => onSelect?.(i)} className={`answer-option option-${colors[i]} ${selected === i ? "selected" : ""}`}>
      <span className="option-letter">{String.fromCharCode(65 + i)}</span><span className="option-shape" aria-hidden="true">{shapes[i % shapes.length]}</span><span className="option-text">{option}</span>
    </button>)}
  </div>;
}
