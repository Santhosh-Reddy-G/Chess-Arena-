import React, { useMemo, useRef, useState } from 'react';
import { ChessPiece } from './ChessPiece.jsx';
import { BOARD_THEMES, FILES, RANKS, getKingSquare } from '../utils/chessUtils.js';

export function Chessboard({
  chess,
  orientation = 'w',
  themeId = 'emerald',
  interactive = true,
  allowedColors = ['w', 'b'],
  lastMove = null,
  hintMove = null,
  onMove,
}) {
  const theme = BOARD_THEMES[themeId] || BOARD_THEMES.emerald;
  const boardRef = useRef(null);

  const [selectedSquare, setSelectedSquare] = useState(null);
  const [dragging, setDragging] = useState(null); // { square, piece, x, y }
  const [markedSquares, setMarkedSquares] = useState(() => new Set());

  const board = chess.board();
  const inCheck = chess.isCheck();
  const checkedKingSquare = inCheck ? getKingSquare(chess, chess.turn()) : null;

  const legalMovesMap = useMemo(() => {
    if (!selectedSquare) return new Map();
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    const map = new Map();
    for (const m of moves) {
      map.set(m.to, m);
    }
    return map;
  }, [chess, selectedSquare]);

  const orderedRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const orderedFiles = orientation === 'w' ? FILES : [...FILES].reverse();

  function getPieceAt(square) {
    return chess.get(square);
  }

  function canSelectPiece(piece) {
    if (!interactive || !piece) return false;
    if (chess.isGameOver()) return false;
    if (piece.color !== chess.turn()) return false;
    return allowedColors.includes(piece.color);
  }

  function squareFromPoint(clientX, clientY) {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return null;

    const col = Math.floor((relX / rect.width) * 8);
    const row = Math.floor((relY / rect.height) * 8);
    const file = orderedFiles[Math.min(7, Math.max(0, col))];
    const rank = orderedRanks[Math.min(7, Math.max(0, row))];
    return `${file}${rank}`;
  }

  function handleSquareClick(square) {
    if (markedSquares.size > 0) {
      setMarkedSquares(new Set());
    }

    if (!interactive || chess.isGameOver()) return;

    if (selectedSquare && selectedSquare !== square) {
      if (legalMovesMap.has(square)) {
        const moveObj = legalMovesMap.get(square);
        setSelectedSquare(null);
        onMove(selectedSquare, square, moveObj);
        return;
      }
    }

    const piece = getPieceAt(square);
    if (canSelectPiece(piece)) {
      setSelectedSquare((prev) => (prev === square ? null : square));
    } else {
      setSelectedSquare(null);
    }
  }

  function handlePointerDown(e, square, piece) {
    if (e.button === 2) {
      // Right-click marks a square
      e.preventDefault();
      setMarkedSquares((prev) => {
        const next = new Set(prev);
        if (next.has(square)) next.delete(square);
        else next.add(square);
        return next;
      });
      return;
    }

    if (e.button !== 0) return;

    // If clicking a legal target while another piece is selected, let click handler fire
    if (selectedSquare && legalMovesMap.has(square)) {
      return;
    }

    if (!canSelectPiece(piece)) {
      return;
    }

    e.preventDefault();
    setMarkedSquares(new Set());
    setSelectedSquare(square);

    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;

    const onPointerMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
      }
      if (moved) {
        setDragging({
          square,
          piece,
          x: moveEvent.clientX,
          y: moveEvent.clientY,
        });
      }
    };

    const onPointerUp = (upEvent) => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      if (moved) {
        const targetSquare = squareFromPoint(upEvent.clientX, upEvent.clientY);
        setDragging(null);
        if (targetSquare && targetSquare !== square) {
          const moves = chess.moves({ square, verbose: true });
          const match = moves.find((m) => m.to === targetSquare);
          if (match) {
            setSelectedSquare(null);
            onMove(square, targetSquare, match);
          }
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }

  return (
    <div
      className="board-wrapper"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="chessboard" ref={boardRef}>
        {orderedRanks.map((rank, rIdx) =>
          orderedFiles.map((file, fIdx) => {
            const square = `${file}${rank}`;
            const boardRow = 8 - Number(rank);
            const boardCol = FILES.indexOf(file);
            const piece = board[boardRow]?.[boardCol] || null;
            const isLight = (boardRow + boardCol) % 2 === 0;
            const isSelected = selectedSquare === square;
            const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);
            const isHint = hintMove && (hintMove.from === square || hintMove.to === square);
            const isChecked = checkedKingSquare === square;
            const isMarked = markedSquares.has(square);
            const legalMove = legalMovesMap.get(square);
            const isDraggingSource = dragging?.square === square;

            let bg = isLight ? theme.light : theme.dark;
            if (isSelected) bg = theme.selected;
            else if (isLastMove) bg = theme.highlight;

            return (
              <div
                key={square}
                data-square={square}
                className={`square ${isLight ? 'light' : 'dark'} ${isChecked ? 'in-check' : ''} ${
                  isHint ? 'hint-square' : ''
                } ${isMarked ? 'marked-square' : ''} ${canSelectPiece(piece) ? 'draggable' : ''}`}
                style={{
                  backgroundColor: bg,
                  // Show underlying board color tint cleanly on highlight
                  backgroundImage: isLastMove && !isSelected
                    ? `linear-gradient(${theme.highlight}, ${theme.highlight})`
                    : undefined,
                }}
                onClick={() => handleSquareClick(square)}
                onPointerDown={(e) => handlePointerDown(e, square, piece)}
              >
                {/* Rank coordinate on leftmost column */}
                {fIdx === 0 && (
                  <span
                    className="coord coord-rank"
                    style={{ color: isLight ? theme.dark : theme.light }}
                  >
                    {rank}
                  </span>
                )}
                {/* File coordinate on bottom row */}
                {rIdx === 7 && (
                  <span
                    className="coord coord-file"
                    style={{ color: isLight ? theme.dark : theme.light }}
                  >
                    {file}
                  </span>
                )}

                {/* Legal move indicator */}
                {legalMove && !piece && !legalMove.flags?.includes('e') && (
                  <span className="legal-dot" />
                )}
                {legalMove && (piece || legalMove.flags?.includes('e')) && (
                  <span className="legal-ring" />
                )}

                {/* Chess piece */}
                {piece && (
                  <div className={`piece-container ${isDraggingSource ? 'dragging-source' : ''}`}>
                    <ChessPiece type={piece.type} color={piece.color} />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Floating dragged piece */}
      {dragging && (
        <div
          className="drag-ghost"
          style={{
            left: `${dragging.x}px`,
            top: `${dragging.y}px`,
          }}
        >
          <ChessPiece type={dragging.piece.type} color={dragging.piece.color} />
        </div>
      )}
    </div>
  );
}
