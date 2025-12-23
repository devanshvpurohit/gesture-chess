import React, { useState, Suspense } from 'react';

// Lazy load the Game component
const Game = React.lazy(() => import('./components/Game'));

// Loading Fallback
const LoadingScreen = () => (
  <div style={{
    position: 'fixed',
    inset: 0,
    background: '#0a0a15',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '1rem',
    color: 'white',
    fontFamily: 'system-ui, sans-serif'
  }}>
    <div style={{
      width: '48px',
      height: '48px',
      border: '4px solid rgba(99, 102, 241, 0.2)',
      borderTopColor: '#6366f1',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    }} />
    <span style={{ color: '#94a3b8' }}>Loading Game...</span>
    <style>{`
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    `}</style>
  </div>
);

// Welcome/Tutorial Screen Component
const WelcomeScreen = ({ onStart }) => {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'linear-gradient(135deg, #0a0a15 0%, #1a1a2e 50%, #0f0f20 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
      fontFamily: "'Outfit', system-ui, sans-serif"
    }}>
      <div style={{
        maxWidth: '600px',
        width: '100%',
        textAlign: 'center',
        color: 'white'
      }}>
        {/* Logo & Title */}
        <div style={{ marginBottom: '2rem' }}>
          <div style={{
            fontSize: '5rem',
            marginBottom: '1rem',
            animation: 'float 3s ease-in-out infinite'
          }}>♟️</div>
          <h1 style={{
            fontSize: '3rem',
            fontWeight: 'bold',
            marginBottom: '0.5rem',
            background: 'linear-gradient(135deg, #6366f1, #a855f7)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>
            Gesture Chess
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '1.1rem' }}>
            Play chess using hand gestures powered by AI
          </p>
        </div>

        {/* Features Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '1rem',
          marginBottom: '2rem'
        }}>
          {[
            { icon: '✋', label: 'Hand Tracking' },
            { icon: '🤖', label: 'AI Opponent' },
            { icon: '🔊', label: 'Voice Feedback' },
            { icon: '⏱️', label: 'Game Modes' }
          ].map((item, idx) => (
            <div key={idx} style={{
              background: 'rgba(255,255,255,0.05)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '12px',
              padding: '1rem'
            }}>
              <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{item.icon}</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{item.label}</div>
            </div>
          ))}
        </div>

        {/* Quick Tutorial */}
        <div style={{
          background: 'rgba(255,255,255,0.03)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '16px',
          padding: '1.5rem',
          marginBottom: '2rem',
          textAlign: 'left'
        }}>
          <h3 style={{
            fontSize: '1.1rem',
            fontWeight: '600',
            marginBottom: '1rem',
            textAlign: 'center'
          }}>How to Play</h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '1rem'
          }}>
            {[
              { icon: '👌', name: 'Pinch', action: 'Select a piece' },
              { icon: '🤚', name: 'Move Hand', action: 'Drag to target' },
              { icon: '✋', name: 'Release', action: 'Drop piece' },
              { icon: '👈', name: 'Swipe Left', action: 'Undo move' }
            ].map((gesture, idx) => (
              <div key={idx} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem',
                background: 'rgba(255,255,255,0.03)',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.05)'
              }}>
                <span style={{ fontSize: '1.5rem', width: '40px', textAlign: 'center' }}>{gesture.icon}</span>
                <div>
                  <div style={{ fontWeight: '600', fontSize: '0.85rem' }}>{gesture.name}</div>
                  <div style={{ color: '#64748b', fontSize: '0.75rem' }}>{gesture.action}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Start Button */}
        <button
          onClick={onStart}
          style={{
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            color: 'white',
            border: 'none',
            padding: '1rem 3rem',
            fontSize: '1.1rem',
            fontWeight: '600',
            borderRadius: '12px',
            cursor: 'pointer',
            boxShadow: '0 4px 20px rgba(99, 102, 241, 0.4)',
            transition: 'all 0.2s ease'
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 8px 30px rgba(99, 102, 241, 0.5)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 4px 20px rgba(99, 102, 241, 0.4)';
          }}
        >
          🎮 Start Playing
        </button>

        {/* Requirements Note */}
        <p style={{
          fontSize: '0.75rem',
          color: '#64748b',
          marginTop: '1.5rem'
        }}>
          Requires webcam access for hand tracking. Works best in Chrome or Edge.
        </p>
      </div>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
};

// Camera Error Screen
const CameraErrorScreen = () => (
  <div style={{
    position: 'fixed',
    inset: 0,
    background: '#0a0a15',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1rem',
    fontFamily: "'Outfit', system-ui, sans-serif",
    color: 'white'
  }}>
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      backdropFilter: 'blur(20px)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '20px',
      padding: '2rem',
      maxWidth: '400px',
      textAlign: 'center'
    }}>
      <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📷❌</div>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
        Camera Access Required
      </h2>
      <p style={{ color: '#94a3b8', marginBottom: '1.5rem' }}>
        Gesture Chess needs camera access to track your hand movements.
        Please enable camera permissions and refresh the page.
      </p>
      <button
        onClick={() => window.location.reload()}
        style={{
          background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
          color: 'white',
          border: 'none',
          padding: '0.75rem 2rem',
          fontSize: '1rem',
          fontWeight: '600',
          borderRadius: '10px',
          cursor: 'pointer'
        }}
      >
        Retry
      </button>
    </div>
  </div>
);

// Error Boundary Component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Game Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: '#0a0a15',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem',
          color: 'white',
          fontFamily: 'system-ui, sans-serif'
        }}>
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '20px',
            padding: '2rem',
            maxWidth: '500px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>⚠️</div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Something went wrong</h2>
            <p style={{ color: '#94a3b8', marginBottom: '1rem', fontSize: '0.9rem' }}>
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: 'white',
                border: 'none',
                padding: '0.75rem 2rem',
                fontSize: '1rem',
                fontWeight: '600',
                borderRadius: '10px',
                cursor: 'pointer'
              }}
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Main App Component
function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [cameraPermission, setCameraPermission] = useState(null);

  const handleStart = async () => {
    try {
      // Request camera permission
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      // Stop the stream immediately, we just needed to check permission
      stream.getTracks().forEach(track => track.stop());
      setCameraPermission(true);
      setShowWelcome(false);
    } catch (err) {
      console.error('Camera permission denied:', err);
      setCameraPermission(false);
      setShowWelcome(false);
    }
  };

  if (showWelcome) {
    return <WelcomeScreen onStart={handleStart} />;
  }

  if (cameraPermission === false) {
    return <CameraErrorScreen />;
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingScreen />}>
        <Game />
      </Suspense>
    </ErrorBoundary>
  );
}

export default App;
