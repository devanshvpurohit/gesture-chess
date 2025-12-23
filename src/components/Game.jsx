import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import HandTracker, { GESTURES } from './HandTracker';

// Sound effects
const playSound = (type) => {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        const sounds = {
            move: { freq: 600, dur: 0.1, type: 'sine' },
            capture: { freq: 300, dur: 0.15, type: 'sawtooth' },
            check: { freq: 800, dur: 0.2, type: 'sine' },
            illegal: { freq: 200, dur: 0.08, type: 'square' },
            select: { freq: 500, dur: 0.04, type: 'sine' },
            hover: { freq: 400, dur: 0.02, type: 'sine' }
        };
        const s = sounds[type] || sounds.move;
        osc.type = s.type;
        osc.frequency.setValueAtTime(s.freq, ctx.currentTime);
        gain.gain.setValueAtTime(type === 'hover' ? 0.05 : 0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + s.dur);
        osc.start();
        osc.stop(ctx.currentTime + s.dur);
    } catch (e) { }
};

// Voice
const speak = (text) => {
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.1;
        window.speechSynthesis.speak(u);
    }
};

// Piece images (use standard piece images)
const PIECE_IMAGES = {
    wP: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/wp.png',
    wN: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/wn.png',
    wB: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/wb.png',
    wR: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/wr.png',
    wQ: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/wq.png',
    wK: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/wk.png',
    bP: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/bp.png',
    bN: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/bn.png',
    bB: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/bb.png',
    bR: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/br.png',
    bQ: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/bq.png',
    bK: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/bk.png'
};

// Difficulty levels
const DIFFICULTIES = [
    { depth: 1, name: 'Beginner', icon: '🌱', color: '#22c55e' },
    { depth: 3, name: 'Easy', icon: '🎮', color: '#3b82f6' },
    { depth: 6, name: 'Medium', icon: '⚔️', color: '#a855f7' },
    { depth: 10, name: 'Hard', icon: '🔥', color: '#f97316' },
    { depth: 15, name: 'Expert', icon: '👑', color: '#eab308' }
];

const Game = () => {
    // Core game state
    const [game, setGame] = useState(new Chess());
    const [boardPosition, setBoardPosition] = useState('start');
    const [moveHistory, setMoveHistory] = useState([]);
    const [lastMove, setLastMove] = useState(null);
    const [capturedPieces, setCapturedPieces] = useState({ white: [], black: [] });

    // Hand tracking & selection
    const [cursor, setCursor] = useState({ x: 0.5, y: 0.5, isPinching: false, isDetected: false });
    const [selectedSquare, setSelectedSquare] = useState(null);
    const [selectedPiece, setSelectedPiece] = useState(null);
    const [hoveredSquare, setHoveredSquare] = useState(null);
    const [legalMoves, setLegalMoves] = useState([]);
    const [isDragging, setIsDragging] = useState(false);
    const [dragPosition, setDragPosition] = useState({ x: 0, y: 0 });
    const [dragTrail, setDragTrail] = useState([]);
    const [lastHoveredLegal, setLastHoveredLegal] = useState(null);

    // Engine
    const engineRef = useRef(null);
    const [engineReady, setEngineReady] = useState(false);
    const [isThinking, setIsThinking] = useState(false);
    const [difficulty, setDifficulty] = useState(DIFFICULTIES[2]);

    // Settings & UI
    const [voiceEnabled, setVoiceEnabled] = useState(true);
    const [toast, setToast] = useState(null);
    const [previewMoves, setPreviewMoves] = useState([]);

    // Refs
    const boardRef = useRef(null);
    const gameRef = useRef(game);
    const trailIntervalRef = useRef(null);

    useEffect(() => { gameRef.current = game; }, [game]);

    // Trail effect while dragging
    useEffect(() => {
        if (isDragging && cursor.isDetected) {
            trailIntervalRef.current = setInterval(() => {
                setDragTrail(prev => {
                    const newTrail = [...prev, { x: cursor.x, y: cursor.y, time: Date.now() }];
                    // Keep only last 8 trail points
                    return newTrail.slice(-8);
                });
            }, 30);
        } else {
            if (trailIntervalRef.current) clearInterval(trailIntervalRef.current);
            setDragTrail([]);
        }
        return () => { if (trailIntervalRef.current) clearInterval(trailIntervalRef.current); };
    }, [isDragging, cursor.x, cursor.y, cursor.isDetected]);

    // Initialize Stockfish
    useEffect(() => {
        const worker = new Worker('/stockfish.js');
        worker.onmessage = (e) => {
            const msg = e.data;
            if (msg === 'uciok') worker.postMessage('isready');
            if (msg === 'readyok') setEngineReady(true);
            if (typeof msg === 'string' && msg.startsWith('bestmove')) {
                const move = msg.split(' ')[1];
                if (move && move !== '(none)') {
                    setTimeout(() => {
                        makeMove(move.slice(0, 2), move.slice(2, 4), move.length > 4 ? move[4] : undefined, true);
                        setIsThinking(false);
                    }, 500);
                } else {
                    setIsThinking(false);
                }
            }
        };
        worker.postMessage('uci');
        engineRef.current = worker;
        return () => worker.terminate();
    }, []);

    // Toast
    const showToast = (msg, type = 'info') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 2500);
    };

    // Make move
    const makeMove = useCallback((from, to, promotion = 'q', isEngine = false) => {
        const currentGame = gameRef.current;
        try {
            const move = currentGame.move({ from, to, promotion });
            if (move) {
                const newGame = new Chess(currentGame.fen());

                if (move.captured) {
                    setCapturedPieces(prev => ({
                        ...prev,
                        [move.color === 'w' ? 'white' : 'black']: [...prev[move.color === 'w' ? 'white' : 'black'], move.captured]
                    }));
                    playSound('capture');
                } else {
                    playSound('move');
                }

                setMoveHistory(prev => [...prev, { san: move.san, from: move.from, to: move.to, color: move.color }]);
                setLastMove({ from: move.from, to: move.to });
                setGame(newGame);
                setBoardPosition(newGame.fen());
                gameRef.current = newGame;

                if (!isEngine && voiceEnabled) {
                    const piece = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }[move.piece];
                    speak(`${piece} to ${move.to}`);
                }

                if (newGame.isCheckmate()) {
                    const winner = newGame.turn() === 'w' ? 'Black' : 'White';
                    showToast(`🏆 Checkmate! ${winner} wins!`, 'success');
                    speak(`Checkmate! ${winner} wins!`);
                } else if (newGame.isCheck()) {
                    playSound('check');
                    showToast('⚠️ Check!', 'warning');
                } else if (newGame.isDraw()) {
                    showToast('🤝 Draw!', 'info');
                } else if (!isEngine && newGame.turn() === 'b' && engineRef.current && engineReady) {
                    setIsThinking(true);
                    engineRef.current.postMessage(`position fen ${newGame.fen()}`);
                    engineRef.current.postMessage(`go depth ${difficulty.depth}`);
                }
                return true;
            }
        } catch (e) {
            playSound('illegal');
            return false;
        }
        return false;
    }, [voiceEnabled, engineReady, difficulty]);

    // Drop handler
    const onPieceDrop = useCallback((src, tgt) => {
        if (game.turn() !== 'w' || isThinking) return false;
        return makeMove(src, tgt);
    }, [game, isThinking, makeMove]);

    // Click on square
    const onSquareClick = useCallback((square) => {
        if (game.turn() !== 'w' || isThinking) return;

        if (selectedSquare) {
            if (legalMoves.includes(square)) {
                makeMove(selectedSquare, square);
            }
            setSelectedSquare(null);
            setSelectedPiece(null);
            setLegalMoves([]);
            return;
        }

        const piece = game.get(square);
        if (piece && piece.color === 'w') {
            setSelectedSquare(square);
            setSelectedPiece({ type: piece.type, color: piece.color });
            const moves = game.moves({ square, verbose: true });
            setLegalMoves(moves.map(m => m.to));
            playSound('select');
        }
    }, [game, selectedSquare, legalMoves, isThinking, makeMove]);

    // Undo
    const undoMove = useCallback(() => {
        if (moveHistory.length < 2 || isThinking) return;
        const newGame = new Chess();
        const newHistory = moveHistory.slice(0, -2);
        newHistory.forEach(m => newGame.move({ from: m.from, to: m.to, promotion: 'q' }));
        setGame(newGame);
        setBoardPosition(newGame.fen());
        setMoveHistory(newHistory);
        setLastMove(newHistory.length > 0 ? { from: newHistory[newHistory.length - 1].from, to: newHistory[newHistory.length - 1].to } : null);
        gameRef.current = newGame;
        showToast('↩️ Move undone', 'info');
    }, [moveHistory, isThinking]);

    // Reset
    const resetGame = useCallback(() => {
        const newGame = new Chess();
        setGame(newGame);
        setBoardPosition('start');
        setMoveHistory([]);
        setCapturedPieces({ white: [], black: [] });
        setLastMove(null);
        setSelectedSquare(null);
        setSelectedPiece(null);
        setLegalMoves([]);
        setIsThinking(false);
        gameRef.current = newGame;
        speak('New game started');
        showToast('🎮 New game!', 'success');
    }, []);

    // Export
    const exportPGN = useCallback(() => {
        const blob = new Blob([game.pgn()], { type: 'text/plain' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `chess_${Date.now()}.pgn`;
        a.click();
        showToast('📥 PGN exported!', 'success');
    }, [game]);

    // Get square from cursor
    const getSquareFromCursor = useCallback((x, y) => {
        if (!boardRef.current) return null;
        const rect = boardRef.current.getBoundingClientRect();
        const px = x * window.innerWidth, py = y * window.innerHeight;
        if (px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom) {
            const size = rect.width / 8;
            const file = Math.floor((px - rect.left) / size);
            const rank = 7 - Math.floor((py - rect.top) / size);
            if (file >= 0 && file < 8 && rank >= 0 && rank < 8) return `${'abcdefgh'[file]}${rank + 1}`;
        }
        return null;
    }, []);

    // Get square center position
    const getSquareCenter = useCallback((square) => {
        if (!boardRef.current || !square) return null;
        const rect = boardRef.current.getBoundingClientRect();
        const file = square.charCodeAt(0) - 97;
        const rank = parseInt(square[1]) - 1;
        const size = rect.width / 8;
        return {
            x: rect.left + (file + 0.5) * size,
            y: rect.top + (7 - rank + 0.5) * size
        };
    }, []);

    // Gestures
    const handleGesture = useCallback((g) => { if (g === GESTURES.SWIPE_LEFT) undoMove(); }, [undoMove]);

    // Hand updates
    const handleHandUpdate = useCallback((data) => {
        setCursor(data);
        setDragPosition({ x: data.x * window.innerWidth, y: data.y * window.innerHeight });

        if (!data.isDetected || game.turn() !== 'w' || isThinking) {
            if (!data.isDetected) setPreviewMoves([]);
            return;
        }

        const square = getSquareFromCursor(data.x, data.y);
        setHoveredSquare(square);

        // Preview moves on hover
        if (square && !isDragging) {
            const piece = game.get(square);
            if (piece && piece.color === 'w') {
                const moves = game.moves({ square, verbose: true });
                setPreviewMoves(moves.map(m => m.to));
            } else {
                setPreviewMoves([]);
            }
        }

        // Check if hovering over a legal move while dragging
        if (isDragging && legalMoves.includes(square) && square !== lastHoveredLegal) {
            setLastHoveredLegal(square);
            playSound('hover');
        } else if (!legalMoves.includes(square)) {
            setLastHoveredLegal(null);
        }

        if (data.isPinching) {
            if (!isDragging && square) {
                const piece = game.get(square);
                if (piece && piece.color === 'w') {
                    setSelectedSquare(square);
                    setSelectedPiece({ type: piece.type, color: piece.color });
                    setIsDragging(true);
                    const moves = game.moves({ square, verbose: true });
                    setLegalMoves(moves.map(m => m.to));
                    setPreviewMoves([]);
                    playSound('select');
                }
            }
        } else {
            if (isDragging && selectedSquare) {
                if (square && square !== selectedSquare && legalMoves.includes(square)) {
                    makeMove(selectedSquare, square);
                } else if (square && square !== selectedSquare) {
                    showToast('❌ Illegal move', 'error');
                }
                setIsDragging(false);
                setSelectedSquare(null);
                setSelectedPiece(null);
                setLegalMoves([]);
                setLastHoveredLegal(null);
            }
        }
    }, [game, isThinking, isDragging, selectedSquare, legalMoves, lastHoveredLegal, getSquareFromCursor, makeMove]);

    // Square styles
    const squareStyles = useMemo(() => {
        const s = {};

        // Source square (where piece came from)
        if (selectedSquare && isDragging) {
            s[selectedSquare] = {
                background: 'linear-gradient(135deg, rgba(99,102,241,0.3), rgba(139,92,246,0.2))',
                opacity: 0.6
            };
        } else if (selectedSquare) {
            s[selectedSquare] = {
                background: 'linear-gradient(135deg, rgba(255,215,0,0.7), rgba(255,180,0,0.5))',
                boxShadow: 'inset 0 0 25px rgba(255,215,0,0.9)'
            };
        }

        // Hovered square
        if (hoveredSquare && !selectedSquare && !isDragging) {
            s[hoveredSquare] = {
                background: 'linear-gradient(135deg, rgba(99,102,241,0.4), rgba(139,92,246,0.3))',
                boxShadow: 'inset 0 0 15px rgba(99,102,241,0.5)'
            };
        }

        // Target square while dragging
        if (isDragging && hoveredSquare && legalMoves.includes(hoveredSquare)) {
            const isCapture = game.get(hoveredSquare);
            s[hoveredSquare] = {
                background: isCapture
                    ? 'linear-gradient(135deg, rgba(239,68,68,0.6), rgba(220,38,38,0.5))'
                    : 'linear-gradient(135deg, rgba(34,197,94,0.6), rgba(22,163,74,0.5))',
                boxShadow: isCapture
                    ? 'inset 0 0 30px rgba(239,68,68,0.8), 0 0 20px rgba(239,68,68,0.4)'
                    : 'inset 0 0 30px rgba(34,197,94,0.8), 0 0 20px rgba(34,197,94,0.4)',
                transform: 'scale(1.02)'
            };
        }

        // Legal moves
        legalMoves.forEach(sq => {
            if (s[sq]) return; // Don't override hover state
            const hasPiece = game.get(sq);
            if (hasPiece) {
                s[sq] = {
                    background: 'radial-gradient(circle, transparent 40%, rgba(239,68,68,0.6) 40%, rgba(239,68,68,0.6) 50%, transparent 50%)'
                };
            } else {
                s[sq] = {
                    background: 'radial-gradient(circle, rgba(34,197,94,0.7) 22%, transparent 22%)'
                };
            }
        });

        // Preview moves
        if (!isDragging && !selectedSquare) {
            previewMoves.forEach(sq => {
                if (!s[sq]) {
                    const hasPiece = game.get(sq);
                    s[sq] = {
                        background: hasPiece
                            ? 'radial-gradient(circle, transparent 45%, rgba(99,102,241,0.35) 45%, rgba(99,102,241,0.35) 52%, transparent 52%)'
                            : 'radial-gradient(circle, rgba(99,102,241,0.35) 18%, transparent 18%)'
                    };
                }
            });
        }

        // Last move
        if (lastMove && !isDragging) {
            const fromStyle = s[lastMove.from]?.background || '';
            const toStyle = s[lastMove.to]?.background || '';
            s[lastMove.from] = { ...s[lastMove.from], background: fromStyle || 'rgba(155,199,0,0.4)' };
            s[lastMove.to] = { ...s[lastMove.to], background: toStyle || 'rgba(155,199,0,0.4)' };
        }

        // Check
        if (game.isCheck()) {
            game.board().forEach((row, r) => row.forEach((p, f) => {
                if (p?.type === 'k' && p.color === game.turn()) {
                    const sq = `${'abcdefgh'[f]}${8 - r}`;
                    s[sq] = {
                        ...s[sq],
                        background: 'radial-gradient(circle, rgba(255,0,0,0.8) 0%, rgba(255,50,50,0.4) 100%)',
                        boxShadow: 'inset 0 0 35px rgba(255,0,0,1), 0 0 25px rgba(255,0,0,0.6)',
                        animation: 'checkPulse 0.5s infinite'
                    };
                }
            }));
        }

        return s;
    }, [selectedSquare, hoveredSquare, legalMoves, previewMoves, lastMove, game, isDragging]);

    const pieceSymbols = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
    const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    const getScore = (pieces) => pieces.reduce((sum, p) => sum + (pieceValues[p] || 0), 0);

    // Get dragging piece image
    const getDragPieceImage = () => {
        if (!selectedPiece) return null;
        const key = `${selectedPiece.color}${selectedPiece.type.toUpperCase()}`;
        return PIECE_IMAGES[key];
    };

    // Determine if hovering over valid target
    const isOverValidTarget = isDragging && hoveredSquare && legalMoves.includes(hoveredSquare);
    const isOverCapture = isOverValidTarget && game.get(hoveredSquare);

    return (
        <div style={{
            minHeight: '100vh',
            background: 'linear-gradient(160deg, #050510 0%, #0c0c18 25%, #12121f 50%, #0a0a15 100%)',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: "'Outfit', 'Inter', system-ui, sans-serif",
            color: 'white',
            position: 'relative',
            overflow: 'hidden'
        }}>
            {/* Background */}
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
                <div style={{ position: 'absolute', top: '-25%', left: '15%', width: '700px', height: '700px', background: 'radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 60%)', animation: 'float 12s ease-in-out infinite' }} />
                <div style={{ position: 'absolute', bottom: '-15%', right: '5%', width: '600px', height: '600px', background: 'radial-gradient(circle, rgba(168,85,247,0.08) 0%, transparent 60%)', animation: 'float 15s ease-in-out infinite reverse' }} />
            </div>

            {/* Header */}
            <header style={{
                padding: '0.75rem 2rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(0,0,0,0.5)',
                backdropFilter: 'blur(30px)',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
                zIndex: 10
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '50px', height: '50px', borderRadius: '16px', background: 'linear-gradient(135deg, #6366f1, #a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', boxShadow: '0 8px 25px rgba(99,102,241,0.4)' }}>♟</div>
                    <div>
                        <div style={{ fontSize: '1.6rem', fontWeight: '800', background: 'linear-gradient(135deg, #fff, #c7d2fe)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Gesture Chess</div>
                        <div style={{ fontSize: '0.65rem', color: '#64748b', letterSpacing: '3px', textTransform: 'uppercase' }}>AI-Powered • Hand Tracking</div>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{
                        padding: '0.5rem 1.25rem', borderRadius: '30px', fontSize: '0.85rem', fontWeight: '700',
                        background: game.isGameOver() ? 'rgba(239,68,68,0.2)' : isThinking ? 'rgba(245,158,11,0.2)' : 'rgba(34,197,94,0.2)',
                        color: game.isGameOver() ? '#fca5a5' : isThinking ? '#fcd34d' : '#86efac',
                        border: `1px solid ${game.isGameOver() ? 'rgba(239,68,68,0.4)' : isThinking ? 'rgba(245,158,11,0.4)' : 'rgba(34,197,94,0.4)'}`,
                        display: 'flex', alignItems: 'center', gap: '0.6rem'
                    }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: game.isGameOver() ? '#fca5a5' : isThinking ? '#fcd34d' : '#86efac', animation: isThinking ? 'pulse 1s infinite' : 'none' }} />
                        {game.isGameOver() ? 'Game Over' : isThinking ? '🤔 AI Thinking...' : '✨ Your Turn'}
                    </div>
                    <div style={{ padding: '0.5rem 1rem', borderRadius: '30px', fontSize: '0.8rem', background: `${difficulty.color}15`, border: `1px solid ${difficulty.color}30`, color: difficulty.color, fontWeight: '700' }}>
                        {difficulty.icon} {difficulty.name}
                    </div>
                    <button onClick={() => setVoiceEnabled(!voiceEnabled)} style={{
                        width: '46px', height: '46px', borderRadius: '14px',
                        background: voiceEnabled ? 'rgba(99,102,241,0.25)' : 'rgba(255,255,255,0.05)',
                        border: `1px solid ${voiceEnabled ? 'rgba(99,102,241,0.5)' : 'rgba(255,255,255,0.1)'}`,
                        color: voiceEnabled ? '#c7d2fe' : '#64748b', cursor: 'pointer', fontSize: '1.3rem'
                    }}>
                        {voiceEnabled ? '🔊' : '🔇'}
                    </button>
                </div>
            </header>

            {/* Main */}
            <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', gap: '1.5rem', zIndex: 1 }}>

                {/* Left Panel */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '300px' }}>
                    {/* Camera */}
                    <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))', backdropFilter: 'blur(30px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '1.25rem' }}>
                        <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2.5px', color: '#64748b', marginBottom: '0.75rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: cursor.isDetected ? '#4ade80' : '#f87171' }} />
                            Hand Tracking
                        </div>
                        <div style={{ borderRadius: '16px', overflow: 'hidden', background: '#000', aspectRatio: '4/3' }}>
                            <HandTracker onHandUpdate={handleHandUpdate} onGesture={handleGesture} />
                        </div>
                        <div style={{ marginTop: '0.75rem', padding: '0.6rem 0.8rem', background: 'rgba(0,0,0,0.5)', borderRadius: '12px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {cursor.isDetected ? (
                                <>
                                    <span style={{ fontSize: '1.3rem' }}>{cursor.isPinching ? '👌' : '✋'}</span>
                                    <span style={{ color: cursor.isPinching ? '#4ade80' : '#c7d2fe', fontWeight: '700' }}>{cursor.isPinching ? 'Grabbing' : 'Hovering'}</span>
                                    {hoveredSquare && <span style={{ marginLeft: 'auto', color: '#fcd34d', fontWeight: '800', fontFamily: 'monospace' }}>{hoveredSquare.toUpperCase()}</span>}
                                </>
                            ) : <span style={{ color: '#64748b' }}>👋 Show your hand...</span>}
                        </div>
                    </div>

                    {/* Difficulty */}
                    <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '1.25rem' }}>
                        <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2.5px', color: '#64748b', marginBottom: '0.75rem', fontWeight: '700' }}>AI Difficulty</div>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                            {DIFFICULTIES.map((d) => (
                                <button key={d.name} onClick={() => setDifficulty(d)} style={{
                                    flex: 1, padding: '0.6rem 0.4rem', borderRadius: '14px',
                                    border: `2px solid ${difficulty.name === d.name ? d.color : 'rgba(255,255,255,0.06)'}`,
                                    background: difficulty.name === d.name ? `${d.color}20` : 'transparent',
                                    cursor: 'pointer', transform: difficulty.name === d.name ? 'scale(1.08)' : 'scale(1)'
                                }}>
                                    <div style={{ fontSize: '1.4rem' }}>{d.icon}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Controls */}
                    <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '1.25rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                            <button onClick={undoMove} disabled={moveHistory.length < 2} style={{ flex: 1, padding: '0.8rem', borderRadius: '14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: moveHistory.length < 2 ? '#3f3f50' : '#a5b4fc', cursor: moveHistory.length < 2 ? 'not-allowed' : 'pointer', fontSize: '0.85rem', fontWeight: '700' }}>↩️ Undo</button>
                            <button onClick={resetGame} style={{ flex: 1, padding: '0.8rem', borderRadius: '14px', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none', color: 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '700' }}>🔄 New</button>
                        </div>
                        <button onClick={exportPGN} style={{ width: '100%', padding: '0.8rem', borderRadius: '14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#a5b4fc', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '700' }}>📥 Export PGN</button>
                    </div>

                    {/* Gestures */}
                    <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '1rem' }}>
                        <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2.5px', color: '#64748b', marginBottom: '0.5rem', fontWeight: '700' }}>Gestures</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', fontSize: '0.75rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#c7d2fe' }}><span>👌</span> Grab</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#86efac' }}><span>✋</span> Drop</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#fcd34d' }}><span>👈</span> Undo</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f9a8d4' }}><span>🖱️</span> Click</div>
                        </div>
                    </div>
                </div>

                {/* Chess Board */}
                <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))', borderRadius: '28px', padding: '1.25rem', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 40px 120px rgba(0,0,0,0.6)' }}>
                    <div ref={boardRef} style={{ width: '560px', height: '560px', borderRadius: '18px', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>
                        <Chessboard
                            position={boardPosition}
                            onPieceDrop={onPieceDrop}
                            onSquareClick={onSquareClick}
                            customBoardStyle={{ borderRadius: '18px' }}
                            customDarkSquareStyle={{ backgroundColor: '#b58863' }}
                            customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
                            customSquareStyles={squareStyles}
                            animationDuration={200}
                            arePiecesDraggable={game.turn() === 'w' && !isThinking}
                        />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem', padding: '0 0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.6rem 1.25rem', background: 'rgba(255,255,255,0.1)', borderRadius: '12px', border: game.turn() === 'w' && !isThinking ? '2px solid #4ade80' : '2px solid transparent' }}>
                            <div style={{ width: '14px', height: '14px', background: '#f0d9b5', borderRadius: '4px', border: '2px solid #333' }} />
                            <span style={{ fontSize: '0.9rem', fontWeight: '700' }}>You (White)</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.6rem 1.25rem', background: 'rgba(0,0,0,0.4)', borderRadius: '12px', border: isThinking ? '2px solid #fcd34d' : '2px solid transparent' }}>
                            <span style={{ fontSize: '0.9rem', fontWeight: '700' }}>AI (Black)</span>
                            <div style={{ width: '14px', height: '14px', background: '#333', borderRadius: '4px', border: '2px solid #666' }} />
                        </div>
                    </div>
                </div>

                {/* Right Panel */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '260px' }}>
                    {/* Score */}
                    <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '1.25rem' }}>
                        <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2.5px', color: '#64748b', marginBottom: '1rem', fontWeight: '700' }}>Material</div>
                        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '2.2rem', fontWeight: '900', color: '#fff' }}>+{getScore(capturedPieces.white)}</div>
                                <div style={{ fontSize: '0.65rem', color: '#86efac', fontWeight: '600' }}>White</div>
                            </div>
                            <div style={{ color: '#3f3f50', fontSize: '1.2rem' }}>⚔️</div>
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '2.2rem', fontWeight: '900', color: '#94a3b8' }}>+{getScore(capturedPieces.black)}</div>
                                <div style={{ fontSize: '0.65rem', color: '#f9a8d4', fontWeight: '600' }}>Black</div>
                            </div>
                        </div>
                    </div>

                    {/* Captured */}
                    <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '1.25rem' }}>
                        <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2.5px', color: '#64748b', marginBottom: '0.75rem', fontWeight: '700' }}>Captured</div>
                        <div style={{ marginBottom: '0.6rem' }}>
                            <div style={{ fontSize: '1.5rem', minHeight: '32px', display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                                {capturedPieces.white.map((p, i) => <span key={i}>{pieceSymbols[p]}</span>)}
                                {capturedPieces.white.length === 0 && <span style={{ color: '#3f3f50', fontSize: '0.75rem' }}>—</span>}
                            </div>
                        </div>
                        <div>
                            <div style={{ fontSize: '1.5rem', minHeight: '32px', display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                                {capturedPieces.black.map((p, i) => <span key={i} style={{ filter: 'invert(1)' }}>{pieceSymbols[p]}</span>)}
                                {capturedPieces.black.length === 0 && <span style={{ color: '#3f3f50', fontSize: '0.75rem' }}>—</span>}
                            </div>
                        </div>
                    </div>

                    {/* Moves */}
                    <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '1.25rem', flex: 1 }}>
                        <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2.5px', color: '#64748b', marginBottom: '0.75rem', fontWeight: '700' }}>Moves ({Math.ceil(moveHistory.length / 2)})</div>
                        <div style={{ maxHeight: '200px', overflowY: 'auto', fontSize: '0.85rem' }}>
                            {moveHistory.length === 0 ? (
                                <div style={{ color: '#3f3f50', textAlign: 'center', padding: '1.5rem 0' }}>♟ Make your first move</div>
                            ) : (
                                moveHistory.reduce((acc, m, i) => {
                                    if (i % 2 === 0) {
                                        acc.push(
                                            <div key={i} style={{ display: 'flex', gap: '0.5rem', padding: '0.5rem 0.7rem', background: i >= moveHistory.length - 2 ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.02)', borderRadius: '10px', marginBottom: '0.3rem' }}>
                                                <span style={{ color: '#64748b', minWidth: '22px', fontWeight: '800' }}>{Math.floor(i / 2) + 1}.</span>
                                                <span style={{ fontFamily: 'monospace', color: '#fff', fontWeight: '700' }}>{m.san}</span>
                                                {moveHistory[i + 1] && <span style={{ fontFamily: 'monospace', color: '#94a3b8' }}>{moveHistory[i + 1].san}</span>}
                                            </div>
                                        );
                                    }
                                    return acc;
                                }, [])
                            )}
                        </div>
                    </div>
                </div>
            </main>

            {/* Drag Trail */}
            {isDragging && dragTrail.map((point, i) => (
                <div key={i} style={{
                    position: 'fixed',
                    left: point.x * window.innerWidth - 8,
                    top: point.y * window.innerHeight - 8,
                    width: 16 - i,
                    height: 16 - i,
                    borderRadius: '50%',
                    background: isOverCapture ? `rgba(239,68,68,${0.1 + i * 0.05})` : `rgba(34,197,94,${0.1 + i * 0.05})`,
                    pointerEvents: 'none',
                    zIndex: 9990
                }} />
            ))}

            {/* Dragging Piece */}
            {isDragging && selectedPiece && cursor.isDetected && (
                <div style={{
                    position: 'fixed',
                    left: dragPosition.x - 45,
                    top: dragPosition.y - 45,
                    pointerEvents: 'none',
                    zIndex: 10001
                }}>
                    {/* Glow effect */}
                    <div style={{
                        position: 'absolute',
                        inset: -20,
                        borderRadius: '50%',
                        background: isOverCapture
                            ? 'radial-gradient(circle, rgba(239,68,68,0.4) 0%, transparent 70%)'
                            : isOverValidTarget
                                ? 'radial-gradient(circle, rgba(34,197,94,0.4) 0%, transparent 70%)'
                                : 'radial-gradient(circle, rgba(99,102,241,0.3) 0%, transparent 70%)',
                        animation: 'pulseGlow 0.5s ease-in-out infinite'
                    }} />
                    {/* Piece image */}
                    <img
                        src={getDragPieceImage()}
                        alt="Dragging piece"
                        style={{
                            width: '90px',
                            height: '90px',
                            filter: `drop-shadow(0 12px 30px rgba(0,0,0,0.6)) ${isOverValidTarget ? 'brightness(1.2)' : ''}`,
                            transform: `rotate(${isOverCapture ? '-8deg' : isOverValidTarget ? '5deg' : '0deg'}) scale(${isOverValidTarget ? 1.15 : 1})`,
                            transition: 'transform 0.15s ease-out, filter 0.15s ease-out'
                        }}
                    />
                    {/* Target indicator */}
                    {isOverValidTarget && (
                        <div style={{
                            position: 'absolute',
                            bottom: -25,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            padding: '4px 12px',
                            borderRadius: '20px',
                            background: isOverCapture ? '#ef4444' : '#22c55e',
                            color: 'white',
                            fontSize: '0.7rem',
                            fontWeight: '700',
                            whiteSpace: 'nowrap',
                            boxShadow: `0 4px 15px ${isOverCapture ? 'rgba(239,68,68,0.5)' : 'rgba(34,197,94,0.5)'}`
                        }}>
                            {isOverCapture ? '⚔️ Capture!' : '✓ Move here'}
                        </div>
                    )}
                </div>
            )}

            {/* Virtual Cursor */}
            {cursor.isDetected && !isDragging && (
                <div style={{
                    position: 'fixed',
                    left: cursor.x * window.innerWidth - 28,
                    top: cursor.y * window.innerHeight - 28,
                    pointerEvents: 'none',
                    zIndex: 9999
                }}>
                    <div style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        border: `3px solid ${cursor.isPinching ? '#4ade80' : '#c7d2fe'}`,
                        background: cursor.isPinching ? 'rgba(74,222,128,0.15)' : 'rgba(199,210,254,0.1)',
                        transform: cursor.isPinching ? 'scale(0.6)' : 'scale(1)',
                        boxShadow: `0 0 40px ${cursor.isPinching ? 'rgba(74,222,128,0.5)' : 'rgba(199,210,254,0.3)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.1s ease-out',
                        backdropFilter: 'blur(6px)'
                    }}>
                        <div style={{ width: '10px', height: '10px', background: '#fff', borderRadius: '50%', boxShadow: '0 0 15px #fff' }} />
                    </div>
                </div>
            )}

            {/* Toast */}
            {toast && (
                <div style={{
                    position: 'fixed', bottom: '2.5rem', left: '50%', transform: 'translateX(-50%)',
                    padding: '1rem 2rem', borderRadius: '18px', fontWeight: '800', fontSize: '1rem', zIndex: 300,
                    animation: 'slideUp 0.3s ease-out',
                    background: toast.type === 'error' ? 'linear-gradient(135deg, #ef4444, #dc2626)' : toast.type === 'success' ? 'linear-gradient(135deg, #22c55e, #16a34a)' : toast.type === 'warning' ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    color: 'white'
                }}>
                    {toast.msg}
                </div>
            )}

            <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(1.15); } }
        @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-40px); } }
        @keyframes slideUp { from { opacity: 0; transform: translateX(-50%) translateY(30px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
        @keyframes checkPulse { 0%, 100% { box-shadow: inset 0 0 30px rgba(255,0,0,1), 0 0 20px rgba(255,0,0,0.6); } 50% { box-shadow: inset 0 0 50px rgba(255,0,0,1), 0 0 40px rgba(255,0,0,0.8); } }
        @keyframes pulseGlow { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.7; transform: scale(1.1); } }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 6px; }
        button:hover { filter: brightness(1.12); }
        button:active { transform: scale(0.97); }
      `}</style>
        </div>
    );
};

export default Game;
