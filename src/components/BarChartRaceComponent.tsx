import React, { useEffect, useRef } from 'react';
import { BarChartRace } from './BarChartRace';
import { startSimulatedCryptoStream } from '../hooks/useCryptoStream';

export const BarChartRaceComponent: React.FC = () => {
  const chartContainer = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<BarChartRace | null>(null);
  const [isLogScale, setIsLogScale] = React.useState(false);

  useEffect(() => {
    if (chartContainer.current && !chartInstance.current) {
      chartInstance.current = new BarChartRace(chartContainer.current, {
        width: chartContainer.current.clientWidth || 900,
        height: 600,
        updateInterval: 2000,
        rankDuration: 600,
        maxItems: 10,
        margin: { top: 40, right: 80, bottom: 20, left: 60 } // adjusted right margin for labels
      });

      const intervalId = startSimulatedCryptoStream((data) => {
        chartInstance.current?.update(data);
      });

      return () => {
        clearInterval(intervalId);
        // Basic cleanup logic (would remove DOM elements ideally)
        if (chartContainer.current) {
          chartContainer.current.innerHTML = '';
        }
        chartInstance.current = null;
      };
    }
  }, []);

  const handleToggleScale = () => {
    if (chartInstance.current) {
      chartInstance.current.toggleScale();
      setIsLogScale(chartInstance.current.isLogScale);
    }
  };

  return (
    <div className="chart-wrapper">
      <div className="glass-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <h2 className="chart-title" style={{ marginBottom: 0 }}>Real-time Crypto Assets Ranking</h2>
            <button 
                className={`btn-toggle ${isLogScale ? 'active' : ''}`}
                onClick={handleToggleScale}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
                {isLogScale ? 'Logarithmic Scale' : 'Linear Scale'}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 12H3"></path>
                    <path d="M18 9l3 3-3 3"></path>
                    <path d="M6 9l-3 3 3 3"></path>
                </svg>
            </button>
        </div>
        <div ref={chartContainer} className="d3-container"></div>
      </div>
    </div>
  );
};
