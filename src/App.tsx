import { useState } from 'react';
import { BarChartRaceComponent } from './components/BarChartRaceComponent';
import './index.css';

function App() {
  const [isRunning, setIsRunning] = useState(true);

  return (
    <div className="app-container">
      <header className="header">
        <div className="logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
          </svg>
          <span className="logo-text">CryptoPulse V7</span>
        </div>
        <div className="header-actions">
          <button 
            className={`btn-toggle ${isRunning ? 'active' : ''}`}
            onClick={() => setIsRunning(!isRunning)}
          >
            {isRunning ? 'Pause Stream' : 'Resume Stream'}
          </button>
        </div>
      </header>
      
      <main className="main-content">
        <div className="hero-section">
          <h1 className="main-title">Live Market Cap Race</h1>
          <p className="subtitle">Real-time simulation of top cryptocurrency assets moving through ranks</p>
        </div>
        
        {/* We only mount the component if running is true for simplicity, or we let it run */}
        <div className="chart-section">
          {isRunning ? <BarChartRaceComponent /> : (
            <div className="paused-state">
              <h3>Stream Paused</h3>
              <p>Click "Resume Stream" to continue the race.</p>
            </div>
          )}
        </div>
      </main>
      
      <footer className="footer">
        <p>Built with React & D3.js v7</p>
      </footer>
    </div>
  );
}

export default App;
