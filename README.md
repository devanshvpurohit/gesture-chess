# Gesture Chess ♟️✋

An AI-powered gesture-controlled chess game where you play as White using natural hand movements while the AI plays as Black. Built with React, MediaPipe Hand Tracking, and Stockfish chess engine.

## 🎮 Features

### Hand Gesture Controls
- **👌 Pinch** - Select/grab a chess piece
- **✋ Open Hand** - Release/drop piece to make move
- **👈 Swipe Left** - Undo last move
- Real-time hand tracking with visual feedback

### Chess Features
- Full chess rules implementation with move validation
- Legal move highlighting
- Check/checkmate/stalemate detection
- Captured pieces display
- Move history with PGN export

### AI Opponent
- Powered by Stockfish chess engine
- 5 difficulty levels: Beginner → Expert
- Configurable engine depth (1-15)

### Game Modes
- **Casual** - No time pressure, learn at your own pace
- **Timed** - Multiple time controls (1-15 minutes)
- **Puzzle** - Tactical training (coming soon)

### Audio Feedback
- 🔊 Sound effects for moves, captures, checks
- 🗣️ Voice announcements (optional)
- Auditory illegal move feedback

## 🛠️ Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | React 19, Vite |
| Hand Tracking | MediaPipe Hands |
| Chess Logic | chess.js |
| Chess UI | react-chessboard |
| AI Engine | Stockfish.js (WASM) |
| Styling | Vanilla CSS (Dark Theme) |

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- Modern browser with WebGL support (Chrome/Edge recommended)
- Webcam for hand tracking

### Installation

```bash
# Navigate to project directory
cd gesture-chess

# Install dependencies
npm install

# Start development server
npm run dev
```

### Usage
1. Open `http://localhost:5173` in your browser
2. Grant camera permission when prompted
3. Position your hand in view of the webcam
4. Use pinch gesture to select pieces
5. Move hand to target square and release to make a move

## 🎯 Gesture Guide

| Gesture | Action |
|---------|--------|
| 👌 Pinch (thumb + index) | Select/grab piece |
| ✋ Open palm | Drop piece / confirm move |
| 👈 Swipe left | Undo last move |
| ✌️ Two-finger pinch | Confirm (alternative) |

## ⚙️ Configuration

### Difficulty Levels
| Level | Engine Depth | Description |
|-------|--------------|-------------|
| 🌱 Beginner | 1 | Perfect for learning |
| 🎮 Easy | 3 | Casual play |
| ⚔️ Medium | 6 | Balanced challenge |
| 🔥 Hard | 10 | Serious competition |
| 👑 Expert | 15 | Maximum difficulty |

### Time Controls
- ⚡ 1 minute (Bullet)
- 🚀 2 minutes (Bullet)
- ⏱️ 3 minutes (Blitz)
- 🕐 5 minutes (Blitz)
- 🕰️ 10 minutes (Rapid)
- ⏰ 15 minutes (Rapid)

## 🌟 Future Enhancements

- [ ] Multiplayer (gesture vs gesture)
- [ ] AR mode with WebXR
- [ ] Physical board tracking
- [ ] Voice command support
- [ ] Puzzle/tactics training mode
- [ ] ELO rating system
- [ ] Opening book integration

## 📦 Project Structure

```
gesture-chess/
├── src/
│   ├── components/
│   │   ├── Game.jsx          # Main game logic
│   │   └── HandTracker.jsx   # MediaPipe integration
│   ├── App.jsx               # App entry with welcome screen
│   ├── main.jsx              # React entry point
│   └── index.css             # Styling
├── public/
├── index.html
├── package.json
└── vite.config.js
```

## 🎨 Design

- Premium dark theme with glassmorphism
- Purple/indigo accent gradient
- Smooth animations and transitions
- Responsive layout (mobile-friendly)
- Accessibility considerations

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## 📄 License

MIT License - Feel free to use this project for learning and development.

## 🙏 Acknowledgments

- [MediaPipe](https://mediapipe.dev/) - Hand tracking
- [Stockfish](https://stockfishchess.org/) - Chess engine
- [chess.js](https://github.com/jhlywa/chess.js) - Chess logic
- [react-chessboard](https://github.com/Clariity/react-chessboard) - Chess UI

---

Made with ❤️ for accessible gaming and gesture-based interaction research.
