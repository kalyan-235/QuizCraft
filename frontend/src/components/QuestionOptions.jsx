const colors = ["red", "blue", "yellow", "green"];
export default function QuestionOptions({ options = [], selected, onSelect, disabled = false }) {
  return <div className="answer-grid">
    {options.map((option, i) => <button key={i} disabled={disabled} onClick={() => onSelect?.(i)} className={`answer-option option-${colors[i]} ${selected === i ? "selected" : ""}`}>
      <span className="option-letter">{String.fromCharCode(65 + i)}</span><span>{option}</span>
    </button>)}
  </div>;
}
