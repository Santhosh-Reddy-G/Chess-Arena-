import React from 'react';
import { Bot, User, Clock } from 'lucide-react';
import { ChessPiece } from './ChessPiece.jsx';
import { formatClock } from '../utils/chessUtils.js';

export function PlayerBar({
  name,
  subtitle,
  color,
  isBot = false,
  isActive = false,
  capturedPieces = [],
  materialAdvantage = 0,
  clockMs = null,
  isLowTime = false,
  isThinking = false,
  connected = true,
}) {
  return (
    <div className={`player-bar ${isActive ? 'active-turn' : ''}`}>
      <div className="player-info">
        <div className={`player-avatar ${color === 'w' ? 'avatar-white' : 'avatar-black'}`}>
          {isBot ? <Bot size={18} /> : <User size={18} />}
        </div>
        <div className="player-meta">
          <div className="player-name-row">
            <span className="player-name">{name}</span>
            {!connected && <span className="badge-offline">Offline</span>}
            {isThinking && (
              <span className="thinking-badge">
                <span className="dot" />
                <span className="dot" />
                <span className="dot" />
              </span>
            )}
          </div>
          <div className="captured-row">
            {capturedPieces.length > 0 ? (
              <div className="captured-pieces">
                {capturedPieces.map((type, idx) => (
                  <span key={`${type}-${idx}`} className="captured-piece-icon">
                    <ChessPiece type={type} color={color === 'w' ? 'b' : 'w'} />
                  </span>
                ))}
              </div>
            ) : (
              subtitle && <span className="player-subtitle">{subtitle}</span>
            )}
            {materialAdvantage > 0 && (
              <span className="material-adv">+{materialAdvantage}</span>
            )}
          </div>
        </div>
      </div>

      {clockMs !== null && (
        <div
          className={`clock-display ${isActive ? 'clock-active' : ''} ${
            isLowTime && isActive ? 'clock-low' : ''
          }`}
        >
          <Clock size={14} className="clock-icon" />
          <span>{formatClock(clockMs)}</span>
        </div>
      )}
    </div>
  );
}
