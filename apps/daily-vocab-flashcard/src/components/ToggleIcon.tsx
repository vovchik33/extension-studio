type ToggleKind =
  | "translation"
  | "transcription"
  | "examples"
  | "learning"
  | "settings"
  | "sidepanel"
  | "popup";

export function ToggleIcon({ kind }: { kind: ToggleKind }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {kind === "translation" && (
        <>
          <path d="M3 5h12M9 3v2M6 5c0 5 4 8 7 9M12 5c0 5-4 8-8 10M13 21l4-10 4 10M14.5 17h5" />
        </>
      )}
      {kind === "transcription" && (
        <>
          <path d="M5 3 2 21M22 3l-3 18M14 9v8M14 13a4 4 0 1 0-4 4c2 0 4-2 4-4Z" />
        </>
      )}
      {kind === "examples" && (
        <>
          <path d="M5 3h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9l-6 3V5a2 2 0 0 1 2-2Z" />
          <path d="M7 8h10M7 12h10M7 16h6" />
        </>
      )}
      {kind === "learning" && (
        <>
          <path d="m2 8 10-5 10 5-10 5-10-5ZM6 10v7c4 3 8 3 12 0v-7M22 8v8" />
        </>
      )}
      {kind === "popup" && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 8h18M10 16l4-4M10 12h4v4" />
        </>
      )}
      {kind === "sidepanel" && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M15 4v16M7 9l3 3-3 3M5 12h5" />
        </>
      )}
      {kind === "settings" && (
        <>
          <path d="m9 3-.6 2.5-2.2 1.3L3.7 6l-2 3.4 1.9 1.7v2.6l-1.9 1.7 2 3.4 2.5-.8 2.2 1.3L9 22h4l.6-2.7 2.2-1.3 2.5.8 2-3.4-1.9-1.7v-2.6l1.9-1.7-2-3.4-2.5.8-2.2-1.3L13 3Z" />
          <circle cx="11" cy="12.5" r="3" />
        </>
      )}
    </svg>
  );
}
