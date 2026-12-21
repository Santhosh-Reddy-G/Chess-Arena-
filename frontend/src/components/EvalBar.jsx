import React from 'react';

export function EvalBar({ score = 0, orientation = 'w', isCheckmate = false, winner = null }) {
  // score is in centipawns from White's perspective
  let whitePercent = 50;
  let label = '0.0';

  if (isCheckmate && winner) {
    whitePercent = winner === 'w' ? 100 : 0;
    label = winner === 'w' ? 'M' : '-M';
  } else {
    // Sigmoid-like mapping: +400cp ≈ 78%, +800cp ≈ 91%
    const clamped = Math.max(-1500, Math.min(1500, score));
    const ratio = 1 / (1 + Math.exp(-clamped / 320));
    whitePercent = Math.round(Math.max(4, Math.min(96, ratio * 100)));
    const pawns = (score / 100).toFixed(1);
    label = score > 0 ? `+${pawns}` : pawns === '-0.0' ? '0.0' : pawns;
  }

  const displayWhiteOnBottom = orientation === 'w';
  const topPercent = displayWhiteOnBottom ? 100 - whitePercent : whitePercent;
  const topIsBlack = displayWhiteOnBottom;

  return (
    <div className="eval-bar" title={`Position evaluation: ${label}`}>
      <div
        className={`eval-fill ${topIsBlack ? 'eval-black' : 'eval-white'}`}
        style={{ height: `${topPercent}%` }}
      />
      <div
        className={`eval-fill ${topIsBlack ? 'eval-white' : 'eval-black'}`}
        style={{ height: `${100 - topPercent}%` }}
      />
      <span
        className={`eval-label ${
          whitePercent >= 50 ? 'eval-label-white' : 'eval-label-black'
        } ${displayWhiteOnBottom ? 'bottom-orient' : 'top-orient'}`}
      >
        {label}
      </span>
    </div>
  );
}
