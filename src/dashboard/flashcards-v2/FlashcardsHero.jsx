import "./FlashcardsMenu.css";

// Banner at the top of the Flashcards menu. `note` is a quiet line under the subtitle and
// `action` a button on the right (both admin-only today). The mode tabs that follow join its bottom edge.

export default function FlashcardsHero({ note = null, action = null }) {
  return (
    <header className="fcm-hero">
      <div className="fcm-hero__text">
        <h1 className="fcm-hero__title">Flashcards</h1>
        <p className="fcm-hero__sub">
          Review, learn and master key clinical topics with curated flashcards.
        </p>
        {note && <p className="fcm-hero__note">{note}</p>}
      </div>
      {action}
    </header>
  );
}
