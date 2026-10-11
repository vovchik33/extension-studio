export function SpeechButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      style={{ padding: "3px 6px", fontSize: 13, flexShrink: 0 }}
    >
      ▶
    </button>
  );
}
