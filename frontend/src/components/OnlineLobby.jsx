import React, { useState } from 'react';
import { Globe, Copy, Check, Users, Loader2, ArrowLeft, Hash } from 'lucide-react';
import { TIME_CONTROLS } from '../utils/chessUtils.js';

export function OnlineLobby({
  connected,
  serverStats,
  playerName,
  onNameChange,
  timeControlId,
  onTimeControlChange,
  isSearching,
  waitingRoomId,
  error,
  onFindMatch,
  onCancelMatch,
  onCreateRoom,
  onJoinRoom,
  onLeaveWaitingRoom,
  onBack,
}) {
  const [joinCode, setJoinCode] = useState('');
  const [preferredColor, setPreferredColor] = useState('random');
  const [copied, setCopied] = useState(false);

  function handleCopyCode() {
    if (!waitingRoomId) return;
    navigator.clipboard?.writeText(waitingRoomId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function handleJoinSubmit(e) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  }

  return (
    <div className="lobby-card">
      <div className="lobby-header">
        <div className="lobby-title-row">
          <Globe size={20} className="accent-icon" />
          <h3>Online Multiplayer</h3>
        </div>
        <div className={`connection-pill ${connected ? 'online' : 'offline'}`}>
          <span className="status-dot" />
          {connected ? `${serverStats.onlinePlayers || 1} online` : 'Server offline'}
        </div>
      </div>

      {!connected && (
        <div className="server-warning">
          <strong>Backend server not connected.</strong>
          <p>
            Start the multiplayer server in a terminal with:
          </p>
          <code>npm run dev:backend</code>
        </div>
      )}

      {error && <div className="error-banner">{error}</div>}

      {waitingRoomId ? (
        <div className="waiting-box">
          <Loader2 size={28} className="spin accent-icon" />
          <h4>Waiting for Opponent</h4>
          <p>Share this room code with your friend to start the match:</p>
          <div className="room-code-box">
            <span className="room-code">{waitingRoomId}</span>
            <button type="button" className="icon-btn" onClick={handleCopyCode} title="Copy code">
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onLeaveWaitingRoom}>
            Cancel Room
          </button>
        </div>
      ) : isSearching ? (
        <div className="waiting-box">
          <Loader2 size={28} className="spin accent-icon" />
          <h4>Finding an Opponent...</h4>
          <p>
            Matching you in the{' '}
            <strong>{TIME_CONTROLS.find((t) => t.id === timeControlId)?.label}</strong> pool.
          </p>
          <button type="button" className="btn btn-secondary" onClick={onCancelMatch}>
            Cancel Search
          </button>
        </div>
      ) : (
        <div className="lobby-body">
          <div className="form-group">
            <label htmlFor="player-name">Display Name</label>
            <input
              id="player-name"
              type="text"
              maxLength={20}
              value={playerName}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Your name"
              className="text-input"
            />
          </div>

          <div className="form-group">
            <label>Time Control</label>
            <div className="tc-grid">
              {TIME_CONTROLS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  className={`tc-chip ${timeControlId === tc.id ? 'active' : ''}`}
                  onClick={() => onTimeControlChange(tc.id)}
                >
                  <span className="tc-label">{tc.label}</span>
                  <span className="tc-name">{tc.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Preferred Side (Private Room)</label>
            <div className="segmented-control">
              {[
                { id: 'w', label: 'White' },
                { id: 'random', label: 'Random' },
                { id: 'b', label: 'Black' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`seg-btn ${preferredColor === opt.id ? 'active' : ''}`}
                  onClick={() => setPreferredColor(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lobby-actions">
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!connected}
              onClick={onFindMatch}
            >
              <Users size={16} />
              Quick Matchmaking
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-block"
              disabled={!connected}
              onClick={() => onCreateRoom(preferredColor)}
            >
              Create Private Room
            </button>
          </div>

          <div className="divider">
            <span>OR JOIN WITH CODE</span>
          </div>

          <form className="join-form" onSubmit={handleJoinSubmit}>
            <div className="input-with-icon">
              <Hash size={15} />
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="text-input code-input"
              />
            </div>
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={!connected || !joinCode.trim()}
            >
              Join
            </button>
          </form>

          {onBack && (
            <button type="button" className="link-btn" onClick={onBack}>
              <ArrowLeft size={14} /> Back to Board
            </button>
          )}
        </div>
      )}
    </div>
  );
}
