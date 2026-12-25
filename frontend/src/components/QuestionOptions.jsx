const colors = ["red", "blue", "yellow", "green"];
const shapes = [
  <svg viewBox="0 0 24 24" focusable="false"><path d="M12 3.2 21.4 20.6H2.6Z"/></svg>,
  <svg viewBox="0 0 24 24" focusable="false"><path d="M12 2 22 12 12 22 2 12Z"/></svg>,
  <svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="9.4"/></svg>,
  <svg viewBox="0 0 24 24" focusable="false"><rect x="3.4" y="3.4" width="17.2" height="17.2" rx="2.6"/></svg>
];
export default function QuestionOptions({ options = [], selected, onSelect, disabled = false, readOnly = false }) {
  const Option = readOnly ? "div" : "button";
  return <div className="answer-grid" role={readOnly ? "list" : undefined} aria-label={readOnly ? "Answer options" : undefined}>
    {options.map((option, i) => <Option key={i} type={readOnly ? undefined : "button"} role={readOnly ? "listitem" : undefined} disabled={readOnly ? undefined : disabled} onClick={readOnly ? undefined : () => onSelect?.(i)} className={`answer-option option-${colors[i]} ${readOnly ? "answer-option-static" : ""} ${selected === i ? "selected" : ""}`}>
      <span className="option-letter">{String.fromCharCode(65 + i)}</span><span className="option-shape" aria-hidden="true">{shapes[i % shapes.length]}</span><span className="option-text">{option}</span>
    </Option>)}
  </div>;
}
