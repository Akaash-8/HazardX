import { useState } from 'react';
import { X, Sparkles, MessageSquare } from 'lucide-react';

const MASCOT_JOKES = [
  "I'm not a road defect, I'm just an unpaved scenic feature!",
  "YOLOv8 detected me from 45 meters away. Impressive convolutional optics!",
  "Watch your suspension on NH-44! 🛞",
  "A stitch in time saves nine shocks and an axle.",
  "Bangalore's surveyed corridor network spans over 10,200 kilometers!",
  "I hold rainwater so local pigeons have miniature swimming pools. Civic service!",
  "Keep scouting! Every verified report brings the asphalt roller one step closer.",
  "Fun fact: Even sports cars respect a well-placed 70mm asphalt distress anomaly."
];

/**
 * Tiny Pothole Mascot "Patchy" (Checklist Item 7)
 * Unobtrusive, discoverable mascot in the bottom corner with witty civic commentary.
 */
export default function PotholeMascot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [jokeIndex, setJokeIndex] = useState(0);

  if (isDismissed) return null;

  const handleMascotClick = () => {
    setIsOpen(!isOpen);
    setJokeIndex((prev) => (prev + 1) % MASCOT_JOKES.length);
  };

  return (
    <div className="pothole-mascot-wrapper">
      {/* Speech Bubble */}
      {isOpen && (
        <div
          style={{
            marginBottom: '10px',
            maxWidth: '240px',
            padding: '10px 12px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-medium)',
            borderRadius: '8px',
            boxShadow: '0 8px 16px -4px rgba(0,0,0,0.25)',
            fontSize: '11.5px',
            color: 'var(--text-primary)',
            lineHeight: 1.45,
            position: 'relative'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <span style={{ fontWeight: 700, color: 'var(--accent-primary)', fontSize: '10.5px' }}>
              Patchy (Asphalt Inspector)
            </span>
            <button
              onClick={() => setIsOpen(false)}
              style={{
                background: 'none',
                border: 'none',
                padding: '2px',
                cursor: 'pointer',
                color: 'var(--text-muted)'
              }}
              title="Close quote"
            >
              <X size={12} />
            </button>
          </div>

          <p style={{ margin: 0 }}>"{MASCOT_JOKES[jokeIndex]}"</p>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '9.5px', color: 'var(--text-muted)' }}>
            <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setJokeIndex((jokeIndex + 1) % MASCOT_JOKES.length)}>
              Next quote &rarr;
            </span>
            <span style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setIsDismissed(true)}>
              Hide mascot
            </span>
          </div>

          {/* Speech Bubble Pointer Arrow */}
          <div
            style={{
              position: 'absolute',
              bottom: '-6px',
              right: '24px',
              width: '10px',
              height: '10px',
              background: 'var(--bg-surface)',
              borderRight: '1px solid var(--border-medium)',
              borderBottom: '1px solid var(--border-medium)',
              transform: 'rotate(45deg)'
            }}
          />
        </div>
      )}

      {/* Mascot Avatar Button */}
      <div className="mascot-container" style={{ position: 'relative' }}>
        <button
          onClick={handleMascotClick}
          style={{
            width: '46px',
            height: '46px',
            borderRadius: '50%',
            background: '#1e293b',
            border: '2px solid #f59e0b',
            boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: 0,
            transition: 'transform 0.15s ease'
          }}
          title="Click Patchy the Pothole Mascot for surveyor wisdom!"
          aria-label="Pothole Mascot Easter Egg"
        >
          {/* SVG Pothole Mascot Character */}
          <svg width="34" height="34" viewBox="0 0 34 34">
            {/* Asphalt Irregular Body */}
            <path
              d="M 17 6 C 24 5, 29 10, 28 17 C 29 24, 23 29, 16 29 C 8 28, 5 23, 6 16 C 5 9, 10 7, 17 6 Z"
              fill="#334155"
            />
            {/* Safety Helmet / Surveyor Cap */}
            <path
              d="M 9 13 C 9 8, 25 8, 25 13 Z"
              fill="#f59e0b"
            />
            <rect x="7" y="12" width="20" height="2" fill="#d97706" rx="1" />

            {/* Little Surveyor Eyes */}
            <circle cx="13" cy="18" r="2.5" fill="#ffffff" />
            <circle cx="13.8" cy="18" r="1.2" fill="#0f172a" />
            <circle cx="21" cy="18" r="2.5" fill="#ffffff" />
            <circle cx="21.8" cy="18" r="1.2" fill="#0f172a" />

            {/* Cheerful Smile */}
            <path d="M 14 23 Q 17 26 20 23" stroke="#f1f5f9" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          </svg>
        </button>

        {/* Subtle Indicator Badge */}
        {!isOpen && (
          <div
            style={{
              position: 'absolute',
              top: '-2px',
              right: '-2px',
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              background: '#f59e0b',
              border: '2px solid #ffffff'
            }}
          />
        )}
      </div>
    </div>
  );
}
