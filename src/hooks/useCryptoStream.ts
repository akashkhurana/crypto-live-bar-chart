export interface CryptoAsset {
  symbol: string;
  value: number;
  color: string;
}

export function startSimulatedCryptoStream(onDataCallback: (data: CryptoAsset[]) => void) {
  // Initial top 12 assets to demonstrate entering/exiting items
  let assets: CryptoAsset[] = [
    { symbol: 'BTC', value: 65000, color: '#f7931a' },
    { symbol: 'ETH', value: 3500, color: '#627eea' },
    { symbol: 'USDT', value: 1000, color: '#26a17b' },
    { symbol: 'BNB', value: 500, color: '#f3ba2f' },
    { symbol: 'SOL', value: 140, color: '#14f195' },
    { symbol: 'USDC', value: 800, color: '#2775ca' },
    { symbol: 'XRP', value: 60, color: '#23292f' },
    { symbol: 'ADA', value: 45, color: '#0033ad' },
    { symbol: 'AVAX', value: 35, color: '#e84142' },
    { symbol: 'DOGE', value: 20, color: '#c2a633' },
    { symbol: 'DOT', value: 15, color: '#e6007a' },
    { symbol: 'SHIB', value: 10, color: '#ffa33a' }
  ];

  // Initial state push
  onDataCallback([...assets]);

  // Update loop
  return setInterval(() => {
    assets = assets.map(asset => {
      // Simulate large random spikes & dips to allow ranks to shift often
      const multiplier = 1 + (Math.random() * 0.40 - 0.15); // -15% to +25% per tick
      return { ...asset, value: Math.max(0, asset.value * multiplier) };
    });
    
    onDataCallback([...assets]);
  }, 2000);
}
