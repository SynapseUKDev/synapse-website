import React from 'react'

/** The demo's line icons (PSA_Interface_Examples.html), drawn with currentColor. */
const PATHS = {
  menu: 'M3 5h18M3 12h18M3 19h18',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  book: 'M3 4c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2z M12 6v14',
  calc: 'M5 2h14v20H5z M8 6h8 M8 11h1 M12 11h1 M16 11h.1 M8 15h1 M12 15h1 M16 15h.1 M8 19h1 M12 19h1 M16 19h.1',
  flag: 'M5 22V3c5-4 9 4 14 0v10c-5 4-9-4-14 0',
  prev: 'm14 5-7 7 7 7',
  next: 'm10 5 7 7-7 7',
  close: 'm6 6 12 12 M18 6 6 18',
  settings: 'M4 7h7m5 0h4 M4 17h2m5 0h9 M11 4v6h5V4z M6 14v6h5v-6z',
  clock: 'M12 22a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 8v5l3 1 M10 1h4',
  chart: 'M3 3v17h18 M6 14l4-5 4 3 6-7',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 11v6 M12 7h.01',
  file: 'M5 2h10l4 4v16H5z M14 2v5h5 M8 12h8 M8 16h7',
  task: 'M4 5h16v14H4z M7 9h10 M7 13h6',
  form: 'M5 4h14v17H5z M9 2h6v4H9z M8 11h8 M8 15h6',
  check: 'm4 12 5 5L20 6',
  mark: 'M4 5h16v14H4z M8 9h8 M8 13h5',
  minus: 'M5 12h14',
}

export default function Icon({ name, className = 'icon' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name] || PATHS.info} />
    </svg>
  )
}
