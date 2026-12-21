# ♟ Chess Arena

A full-featured Chess web application with **Player vs Bot (4 AI levels)**, **Local Pass & Play**, and **Real-time Online Multiplayer** (matchmaking + private room codes + live clocks + chat).

## Features

- **3 Game Modes**
  - **vs Bot**: Play against a built-in chess engine running in a Web Worker (zero UI lag) with 4 difficulty levels:
    - *Beginner* (~400): Random legal moves
    - *Casual* (~900): Captures & checks with 1-ply evaluation
    - *Club* (~1400): Alpha-beta minimax (depth 2) + piece-square tables
    - *Master* (~1850): Alpha-beta minimax (depth 3) + quiescence capture search
  - **Local PvP**: Two players on the same device with optional auto-flip board on each turn.
  - **Online Multiplayer**: Real-time Socket.IO server with:
    - Authoritative move validation (`chess.js` on the server)
    - Quick random matchmaking queue
    - Private rooms with shareable 6-character codes
    - Synchronized chess clocks (Bullet `1+0`, Blitz `3+2` / `5+0`, Rapid `10+0`, Unlimited)
    - Resign, Draw offers, Rematch (with color swap), and in-game chat
- **Rich Board & UX**
  - Crisp inline Staunton SVG pieces (works offline, retina-sharp)
  - Both **drag-and-drop** and **click-to-move** (mouse & touch)
  - Legal move dots/rings, last-move highlight, check glow, right-click square marking
  - Pawn promotion picker modal (Queen, Rook, Bishop, Knight)
  - Live **evaluation bar** & captured pieces with material advantage
  - Interactive **move history** (click any move or use `←` / `→` arrow keys to review)
  - Synthesized Web Audio sound effects (mute toggleable)
  - 4 switchable board themes (*Emerald*, *Walnut*, *Midnight*, *Rosewood*)
  - Hint button (in Bot/Local modes), Undo, Flip Board, Copy PGN / Copy FEN

## Project Structure

```
Chess_Game/
├── backend/
│   ├── src/
│   │   ├── game/
│   │   │   └── gameManager.js   # Rooms, matchmaking, clocks, authoritative chess.js state
│   │   ├── socket/
│   │   │   └── gameSocket.js    # Socket.IO event handlers
│   │   └── server.js            # Express + Socket.IO server
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Chessboard.jsx
│   │   │   ├── ChessPiece.jsx
│   │   │   ├── EvalBar.jsx
│   │   │   ├── OnlineLobby.jsx
│   │   │   ├── PlayerBar.jsx
│   │   │   └── PromotionModal.jsx
│   │   ├── utils/
│   │   │   ├── botEngine.js     # 4-level AI engine + board evaluator
│   │   │   ├── botWorker.js     # Web Worker wrapper
│   │   │   ├── chessUtils.js    # Themes, time controls, material & clock helpers
│   │   │   └── sounds.js        # Web Audio API sound effects
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   └── package.json
└── package.json
```

## Getting Started

1. **Install dependencies** (if not already installed):
   ```bash
   npm run install:all
   ```

2. **Start the frontend** (Local PvP and Bot modes work immediately):
   ```bash
   npm run dev:frontend
   ```
   Open [http://localhost:5173](http://localhost:5173).

3. **Start the backend** (needed for Online Multiplayer):
   ```bash
   npm run dev:backend
   ```
   Runs on [http://localhost:3001](http://localhost:3001).

4. **Production build**:
   ```bash
   npm run build
   ```
