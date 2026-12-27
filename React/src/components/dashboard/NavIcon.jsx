

const paths = {
  overview: <><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></>,
  insight: <><path d="M3 19h18M5 15l5-6 4 3 6-8"/><path d="M15 4h5v5"/></>,
  products: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
  reports: <><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/></>,
  tasks: <><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4M16 3v4m-8 7 3 3 5-6"/></>,
  profile: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-8 8-8s8 3 8 8"/></>,
  journals: <><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/></>,
  subledger: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/></>,
  coa_periods: <><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18" cy="18" r="2"/></>,
  cashflow: <><path d="M3 18h18M5 14l5-5 4 4 6-8M15 5h5v5"/></>,
  audit: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10l2 2 4-4"/></>,
  ai_tracer: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/></>,
  executive: <><path d="M4 20V9m5 11V5m6 15v-8m5 8V3"/></>,
  settings: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="white"/><circle cx="15" cy="17" r="3" fill="white"/></>,
  members: <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-5 3-8 6-8s6 3 6 8M16 5c5 0 5 6 0 7m1 2c3 1 4 3 4 6"/></>,
}

export default function NavIcon({ name }) {

  return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {paths[name] || paths.settings}
  </svg>
}

export function ArunaMark() {
  return <svg viewBox="0 0 40 40" aria-hidden="true" className="aruna-mark">
    <path d="M7 31 19 8h5L12 31z" fill="currentColor"/>
    <path d="m22 13 15 18h-7L19 18z" fill="currentColor" opacity=".76"/>
    <path d="M15 25h12l4 5H12z" fill="currentColor"/>
  </svg>
}

