const PATHS = {
  map: <><path d="M3 7l7-3 8 3 7-3v17l-7 3-8-3-7 3Z" /><path d="M10 4v17M18 7v17" /></>,
  rankings: <path d="M6 4H16M6 11H23M6 18H19M6 25H13" />,
  changes: <><path d="M4 8c6 0 6 12 12 12h8M4 20c6 0 6-12 12-12h8" /><circle cx="24" cy="8" r="2" /><circle cx="24" cy="20" r="2" /></>,
  analysis: <><path d="M3 18c0-1.7 4.5-3 11-3s11 1.3 11 3-4.5 3-11 3-11-1.3-11-3Z" /><path d="M7 15.5V12a7 7 0 0 1 14 0v3.5" /><path d="M11.5 8h5v3c0 1.4-1.2 2.2-2.5 2.8-1.3-.6-2.5-1.4-2.5-2.8Z" /><path d="M7.5 21.5c.5 2 2 3.5 4 4M20.5 21.5c-.5 2-2 3.5-4 4" /></>,
  docs: <><path d="M14 7c-2.5-2-6-2.5-10-2v17c4-.5 7.5 0 10 2 2.5-2 6-2.5 10-2V5c-4-.5-7.5 0-10 2Z" /><path d="M14 7v17" /></>,
};

export const VIEW_ICON_KEYS = ['map', 'rankings', 'changes', 'analysis'];

export default function ViewIcon({ view, size = 28, className }) {
  return (
    <svg className={className} viewBox="0 0 28 28" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[view]}
    </svg>
  );
}
