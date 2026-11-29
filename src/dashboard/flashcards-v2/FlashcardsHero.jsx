import './FlashcardsMenu.css'

// Banner at the top of the Flashcards menu. `note` is a quiet line under the subtitle and
// `action` a button on the right (both admin-only today).

function HeroArt() {
  return (
    <svg className="fcm-hero__art" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
      <g transform="translate(120 82) rotate(-16) skewX(-14)">
        <rect x="-72" y="-22" width="144" height="84" rx="16" fill="#3a2ea8" opacity=".55" />
        <rect x="-72" y="-34" width="144" height="84" rx="16" fill="#9f90f5" />
        <rect x="-72" y="-44" width="144" height="84" rx="16" fill="#c9bffb" />
        <rect x="-72" y="-54" width="144" height="84" rx="16" fill="#efeaff" />
        <rect x="-8" y="-36" width="16" height="48" rx="6" fill="#5b3fe4" />
        <rect x="-24" y="-20" width="48" height="16" rx="6" fill="#5b3fe4" />
      </g>
      <g stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M196 30 l5 -14" />
        <path d="M208 42 l14 -8" />
        <path d="M212 60 l15 2" />
      </g>
    </svg>
  )
}

export default function FlashcardsHero({ note = null, action = null }) {
  return (
    <header className="fcm-hero">
      <div className="fcm-hero__text">
        <h1 className="fcm-hero__title">Flashcards</h1>
        <p className="fcm-hero__sub">Review, learn and master key clinical topics with curated flashcards.</p>
        {note && <p className="fcm-hero__note">{note}</p>}
      </div>
      <HeroArt />
      {action}
    </header>
  )
}
