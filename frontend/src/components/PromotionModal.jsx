import React from 'react';
import { ChessPiece } from './ChessPiece.jsx';

const PROMOTION_PIECES = [
  { type: 'q', label: 'Queen' },
  { type: 'r', label: 'Rook' },
  { type: 'b', label: 'Bishop' },
  { type: 'n', label: 'Knight' },
];

export function PromotionModal({ color = 'w', onSelect, onCancel }) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="promotion-modal" onClick={(e) => e.stopPropagation()}>
        <h3>Promote Pawn</h3>
        <div className="promotion-options">
          {PROMOTION_PIECES.map((piece) => (
            <button
              key={piece.type}
              type="button"
              className="promotion-btn"
              onClick={() => onSelect(piece.type)}
              title={piece.label}
            >
              <ChessPiece type={piece.type} color={color} />
              <span>{piece.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
