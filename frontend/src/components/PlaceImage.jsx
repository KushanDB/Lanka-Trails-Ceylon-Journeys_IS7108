// Shows a destination / package photo. If the image file is missing or fails
// to load, it renders a refined illustrated fallback in the brand palette.
import { useState } from 'react';

const GRADIENTS = [
  'from-[#00366f] via-[#2b6294] to-[#7aabc9]',
  'from-[#4c5326] via-[#636c35] to-[#8f9b58]',
  'from-[#1c4b75] via-[#4d85ab] to-[#b6d8f1]',
  'from-[#002247] via-[#00366f] to-[#636c35]',
];

function pickGradient(text = '') {
  let sum = 0;
  for (const ch of text) sum += ch.charCodeAt(0);
  return GRADIENTS[sum % GRADIENTS.length];
}

export default function PlaceImage({ src, alt, label, className = 'h-48' }) {
  const [failed, setFailed] = useState(!src);

  if (failed) {
    return (
      <div
        className={`relative flex items-end overflow-hidden bg-gradient-to-br ${pickGradient(label || alt)} ${className}`}
        role="img"
        aria-label={`${alt} (placeholder image)`}
      >
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">
          <circle cx="320" cy="52" r="26" fill="#ede4db" />
          <path d="M0 200 L0 142 Q65 92 130 132 T250 120 T400 108 L400 200 Z" fill="#b6d8f1" />
          <path d="M0 200 L0 166 Q90 132 180 162 T400 150 L400 200 Z" fill="#002247" opacity=".4" />
        </svg>
        <span className="relative m-3 rounded-full border border-white/30 bg-[#002247]/40 px-3 py-1 text-xs font-medium tracking-wide text-white backdrop-blur-md">
          {label || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`w-full bg-[#ede4db] object-cover ${className}`}
    />
  );
}
