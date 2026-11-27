// Pill with an on/off switch; children (e.g. a help icon) sit inside the pill, outside the button.
export default function ToggleChip({ checked, onChange, disabled = false, label, children }) {
  return (
    <div className="toggle-chip">
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}>
        {label}
        <span className="switch" aria-hidden="true" />
      </button>
      {children}
    </div>
  );
}
