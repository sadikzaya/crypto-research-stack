import React, { useState, useEffect } from 'react';
import { Loader2, ChevronRight, CheckCircle, AlertCircle, Download, Sun, Moon, Bell, TrendingUp, TrendingDown, PieChart, BarChart3, Plus, X, Trash2 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

function App() {
  const [theme, setTheme] = useState('dark');
  const [activeTab, setActiveTab] = useState('analysis');
  const [ticker, setTicker] = useState('BTC');
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState({});
  const [watchlist, setWatchlist] = useState(['BTC', 'ETH', 'SOL']);
  const [portfolio, setPortfolio] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [historicalData, setHistoricalData] = useState([]);
  const [showAddAlert, setShowAddAlert] = useState(false);
  const [showAddPortfolio, setShowAddPortfolio] = useState(false);
  const [topGainers, setTopGainers] = useState([]);
  const [topLosers, setTopLosers] = useState([]);
  const [loadingTrending, setLoadingTrending] = useState(false);

  const COINGECKO_API_KEY = 'CG-TuX4dbqWTRVgMGyE5aoteoAt';

  const coinMap = {
    'BTC': 'bitcoin', 'ETH': 'ethereum', 'SOL': 'solana', 'BNB': 'binancecoin',
    'XRP': 'ripple', 'ADA': 'cardano', 'DOGE': 'dogecoin', 'MATIC': 'polygon',
    'DOT': 'polkadot', 'AVAX': 'avalanche-2', 'LINK': 'chainlink', 'UNI': 'uniswap'
  };

  // Load saved data from localStorage
  useEffect(() => {
    const savedPortfolio = localStorage.getItem('portfolio');
    const savedAlerts = localStorage.getItem('alerts');
    const savedTheme = localStorage.getItem('theme');
    
    if (savedPortfolio) setPortfolio(JSON.parse(savedPortfolio));
    if (savedAlerts) setAlerts(JSON.parse(savedAlerts));
    if (savedTheme) setTheme(savedTheme);
  }, []);

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('portfolio', JSON.stringify(portfolio));
    localStorage.setItem('alerts', JSON.stringify(alerts));
    localStorage.setItem('theme', theme);
  }, [portfolio, alerts, theme]);

  // Fetch top gainers and losers
  const fetchTopMovers = async () => {
    setLoadingTrending(true);
    try {
      const response = await fetch(
        `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h&x_cg_demo_api_key=${COINGECKO_API_KEY}`
      );
      const data = await response.json();
      
      // Sort by 24h change
      const sorted = [...data].sort((a, b) => 
        (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0)
      );
      
      setTopGainers(sorted.slice(0, 5));
      setTopLosers(sorted.slice(-5).reverse());
    } catch (error) {
      console.error('Error fetching top movers:', error);
    } finally {
      setLoadingTrending(false);
    }
  };

  // Load top movers when dashboard is active
  useEffect(() => {
    if (activeTab === 'dashboard') {
      fetchTopMovers();
      const interval = setInterval(fetchTopMovers, 60000); // Refresh every minute
      return () => clearInterval(interval);
    }
  }, [activeTab]);

  // Check alerts
  useEffect(() => {
    const checkAlerts = async () => {
      for (const alert of alerts) {
        try {
          const coinId = coinMap[alert.ticker];
          const res = await fetch(
            `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd&x_cg_demo_api_key=${COINGECKO_API_KEY}`
          );
          const data = await res.json();
          const price = data[coinId]?.usd;

          if (price && 
              ((alert.type === 'above' && price >= alert.price) ||
               (alert.type === 'below' && price <= alert.price))) {
            
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('Price Alert!', {
                body: `${alert.ticker} is ${alert.type} $${alert.price}. Current: $${price.toLocaleString()}`,
                icon: '🚨'
              });
            }
            
            setAlerts(prev => prev.filter(a => a.id !== alert.id));
          }
        } catch (err) {
          console.error('Alert check error:', err);
        }
      }
    };

    const interval = setInterval(checkAlerts, 60000);
    return () => clearInterval(interval);
  }, [alerts]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const fetchAnalysis = async (symbol) => {
    const coinId = coinMap[symbol] || 'bitcoin';
    
    try {
      const res1 = await fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&x_cg_demo_api_key=${COINGECKO_API_KEY}`
      );
      const data1 = await res1.json();

      const res2 = await fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=30&x_cg_demo_api_key=${COINGECKO_API_KEY}`
      );
      const data2 = await res2.json();

      const res3 = await fetch(`https://min-api.cryptocompare.com/data/v2/news/?lang=EN`);
      const data3 = await res3.json();

      const prices = data2.prices.map(p => p[1]);
      const sorted = [...prices].sort((a, b) => a - b);

      const closes = prices.slice(-50);
      let gains = 0, losses = 0;
      for (let i = closes.length - 14; i < closes.length; i++) {
        const diff = closes[i] - closes[i - 1];
        if (diff >= 0) gains += diff;
        else losses -= diff;
      }
      const rs = (gains / 14) / ((losses / 14) || 1);
      const rsi = (100 - (100 / (1 + rs))).toFixed(2);

      let signal = 'HOLD', confidence = 50;
      if (rsi < 30) { signal = 'BUY'; confidence = 85; }
      else if (rsi > 70) { signal = 'SELL'; confidence = 85; }
      else if (rsi < 40) { signal = 'BUY'; confidence = 65; }
      else if (rsi > 60) { signal = 'SELL'; confidence = 65; }

      const news = data3.Data.slice(0, 20);
      let bullish = 0, bearish = 0;
      news.forEach(article => {
        const text = (article.title + ' ' + (article.body || '')).toLowerCase();
        if (text.match(/surge|rally|bullish|gain|up/g)) bullish += 3;
        if (text.match(/crash|drop|bearish|down|fall/g)) bearish += 3;
      });
      const sentimentScore = ((bullish / (bullish + bearish || 1)) * 100).toFixed(1);

      return {
        name: data1.name,
        symbol: symbol,
        price: data1.market_data.current_price.usd,
        change24h: data1.market_data.price_change_percentage_24h,
        change7d: data1.market_data.price_change_percentage_7d,
        marketCap: data1.market_data.market_cap.usd,
        volume: data1.market_data.total_volume.usd,
        rank: data1.market_cap_rank,
        support: sorted[Math.floor(sorted.length * 0.25)],
        resistance: sorted[Math.floor(sorted.length * 0.75)],
        high30d: Math.max(...prices),
        low30d: Math.min(...prices),
        rsi,
        signal,
        confidence,
        sentiment: sentimentScore,
        news: news[0]?.title,
        timestamp: new Date().toISOString()
      };
    } catch (err) {
      console.error('Analysis error:', err);
      return { error: err.message };
    }
  };

  const executeAnalysis = async () => {
    setIsRunning(true);
    const analysis = await fetchAnalysis(ticker);
    setResults(analysis);
    setIsRunning(false);
  };

  const fetchHistoricalData = async () => {
    const coinId = coinMap[ticker];
    try {
      const res = await fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=90&x_cg_demo_api_key=${COINGECKO_API_KEY}`
      );
      const data = await res.json();
      
      const formatted = data.prices.map(([timestamp, price]) => ({
        date: new Date(timestamp).toLocaleDateString(),
        price: price
      }));
      
      setHistoricalData(formatted);
    } catch (err) {
      console.error('Historical data error:', err);
    }
  };

  useEffect(() => {
    if (activeTab === 'historical') {
      fetchHistoricalData();
    }
  }, [activeTab, ticker]);

  const exportToJSON = () => {
    const exportData = {
      analysis: results,
      portfolio,
      alerts,
      timestamp: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crypto-analysis-${Date.now()}.json`;
    a.click();
  };

  const exportToCSV = () => {
    if (!results.price) return;
    
    const csv = [
      'Metric,Value',
      `Symbol,${results.symbol}`,
      `Price,$${results.price}`,
      `24h Change,${results.change24h}%`,
      `Market Cap,$${results.marketCap}`,
      `Signal,${results.signal}`,
      `RSI,${results.rsi}`,
      `Sentiment,${results.sentiment}`,
      `Timestamp,${new Date().toLocaleString()}`
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${results.symbol}-analysis-${Date.now()}.csv`;
    a.click();
  };

  const addAlert = (alertData) => {
    setAlerts([...alerts, { ...alertData, id: Date.now() }]);
    setShowAddAlert(false);
  };

  const addToPortfolio = (item) => {
    setPortfolio([...portfolio, { ...item, id: Date.now() }]);
    setShowAddPortfolio(false);
  };

  const calculatePortfolioValue = () => {
    return portfolio.reduce((sum, item) => sum + (item.amount * item.buyPrice), 0);
  };

  const colors = theme === 'dark' ? {
    bg: '#0f172a',
    bg2: '#1e293b',
    bg3: '#334155',
    text: '#ffffff',
    text2: '#cbd5e1',
    text3: '#94a3b8',
    border: '#475569',
    primary: '#2563eb',
    success: '#22c55e',
    danger: '#ef4444'
  } : {
    bg: '#ffffff',
    bg2: '#f8fafc',
    bg3: '#e2e8f0',
    text: '#0f172a',
    text2: '#475569',
    text3: '#64748b',
    border: '#cbd5e1',
    primary: '#2563eb',
    success: '#22c55e',
    danger: '#ef4444'
  };

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, transition: 'all 0.3s' }}>
      {/* Header */}
      <div style={{ background: colors.bg2, borderBottom: `1px solid ${colors.border}`, padding: '1rem 2rem' }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: colors.text }}>
            🚀 Pro Crypto Research Stack
          </h1>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              style={{
                padding: '0.5rem',
                background: colors.bg3,
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
                color: colors.text
              }}
            >
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <div style={{ position: 'relative' }}>
              <Bell size={20} style={{ color: colors.text }} />
              {alerts.length > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-5px',
                  right: '-5px',
                  background: colors.danger,
                  color: 'white',
                  borderRadius: '50%',
                  width: '18px',
                  height: '18px',
                  fontSize: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {alerts.length}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ background: colors.bg2, borderBottom: `1px solid ${colors.border}`, padding: '0 2rem' }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', gap: '2rem' }}>
          {['analysis', 'dashboard', 'portfolio', 'alerts', 'historical'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '1rem 0',
                background: 'none',
                border: 'none',
                borderBottom: `2px solid ${activeTab === tab ? colors.primary : 'transparent'}`,
                color: activeTab === tab ? colors.primary : colors.text3,
                fontWeight: activeTab === tab ? '600' : '400',
                cursor: 'pointer',
                textTransform: 'capitalize',
                transition: 'all 0.3s'
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem' }}>
        {/* ANALYSIS TAB */}
        {activeTab === 'analysis' && (
          <div>
            <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}`, marginBottom: '2rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: colors.text2, marginBottom: '0.5rem' }}>
                    Ticker Symbol
                  </label>
                  <input
                    type="text"
                    value={ticker}
                    onChange={(e) => setTicker(e.target.value.toUpperCase())}
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      background: colors.bg,
                      border: `1px solid ${colors.border}`,
                      borderRadius: '0.5rem',
                      color: colors.text,
                      fontSize: '1.125rem'
                    }}
                    placeholder="BTC, ETH, SOL..."
                  />
                </div>
                <button
                  onClick={executeAnalysis}
                  disabled={isRunning}
                  style={{
                    padding: '0.75rem 2rem',
                    background: isRunning ? colors.bg3 : colors.primary,
                    color: 'white',
                    borderRadius: '0.5rem',
                    fontWeight: '600',
                    border: 'none',
                    cursor: isRunning ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  {isRunning ? <Loader2 size={20} className="spinner" /> : <ChevronRight size={20} />}
                  {isRunning ? 'Analyzing...' : 'Execute'}
                </button>
                {results.price && (
                  <>
                    <button
                      onClick={exportToJSON}
                      style={{
                        padding: '0.75rem 1.5rem',
                        background: colors.success,
                        color: 'white',
                        borderRadius: '0.5rem',
                        fontWeight: '600',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}
                    >
                      <Download size={20} />
                      JSON
                    </button>
                    <button
                      onClick={exportToCSV}
                      style={{
                        padding: '0.75rem 1.5rem',
                        background: colors.success,
                        color: 'white',
                        borderRadius: '0.5rem',
                        fontWeight: '600',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}
                    >
                      <Download size={20} />
                      CSV
                    </button>
                  </>
                )}
              </div>
            </div>

            {results.price && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}` }}>
                  <h3 style={{ color: colors.text2, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Price</h3>
                  <p style={{ fontSize: '2rem', fontWeight: 'bold', color: colors.text }}>${results.price.toLocaleString()}</p>
                  <p style={{ color: results.change24h >= 0 ? colors.success : colors.danger, fontSize: '0.875rem' }}>
                    {results.change24h >= 0 ? '+' : ''}{results.change24h.toFixed(2)}% (24h)
                  </p>
                </div>

                <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}` }}>
                  <h3 style={{ color: colors.text2, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Signal</h3>
                  <p style={{ fontSize: '2rem', fontWeight: 'bold', color: results.signal === 'BUY' ? colors.success : results.signal === 'SELL' ? colors.danger : '#f59e0b' }}>
                    {results.signal}
                  </p>
                  <p style={{ color: colors.text3, fontSize: '0.875rem' }}>{results.confidence}% confidence</p>
                </div>

                <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}` }}>
                  <h3 style={{ color: colors.text2, fontSize: '0.875rem', marginBottom: '0.5rem' }}>RSI</h3>
                  <p style={{ fontSize: '2rem', fontWeight: 'bold', color: colors.text }}>{results.rsi}</p>
                  <p style={{ color: colors.text3, fontSize: '0.875rem' }}>
                    {results.rsi < 30 ? 'Oversold' : results.rsi > 70 ? 'Overbought' : 'Neutral'}
                  </p>
                </div>

                <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}` }}>
                  <h3 style={{ color: colors.text2, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Sentiment</h3>
                  <p style={{ fontSize: '2rem', fontWeight: 'bold', color: colors.text }}>{results.sentiment}/100</p>
                  <p style={{ color: colors.text3, fontSize: '0.875rem' }}>
                    {results.sentiment > 55 ? 'Bullish' : results.sentiment < 45 ? 'Bearish' : 'Neutral'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* DASHBOARD TAB - ENHANCED WITH TOP GAINERS/LOSERS */}
        {activeTab === 'dashboard' && (
          <div>
            <div style={{ marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: colors.text, marginBottom: '1rem' }}>
                Watchlist
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '1rem' }}>
                {watchlist.map(coin => (
                  <WatchlistCard key={coin} coin={coin} colors={colors} onClick={() => { setTicker(coin); setActiveTab('analysis'); }} />
                ))}
              </div>
            </div>

            {/* TOP GAINERS & LOSERS SECTION */}
            <div style={{ marginTop: '3rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: colors.text }}>
                  📈 Market Movers (24h)
                </h2>
                {loadingTrending && (
                  <Loader2 size={20} className="spinner" style={{ color: colors.text3 }} />
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))', gap: '2rem' }}>
                {/* TOP GAINERS */}
                <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `2px solid ${colors.success}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                    <TrendingUp size={24} style={{ color: colors.success }} />
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: colors.text }}>
                      Top 5 Gainers
                    </h3>
                  </div>

                  {loadingTrending ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                      <Loader2 size={32} className="spinner" style={{ color: colors.text3 }} />
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {topGainers.map((coin, index) => (
                        <div
                          key={coin.id}
                          style={{
                            background: colors.bg,
                            borderRadius: '0.75rem',
                            padding: '1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.3s',
                            border: `1px solid ${colors.border}`
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.transform = 'translateX(5px)'}
                          onMouseLeave={(e) => e.currentTarget.style.transform = 'translateX(0)'}
                          onClick={() => {
                            const symbol = coin.symbol.toUpperCase();
                            setTicker(symbol);
                            setActiveTab('analysis');
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <div style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '50%',
                              background: colors.success,
                              color: 'white',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 'bold'
                            }}>
                              {index + 1}
                            </div>
                            <img src={coin.image} alt={coin.name} style={{ width: '32px', height: '32px' }} />
                            <div>
                              <p style={{ fontWeight: '600', color: colors.text, fontSize: '1rem' }}>
                                {coin.name}
                              </p>
                              <p style={{ fontSize: '0.875rem', color: colors.text3 }}>
                                {coin.symbol.toUpperCase()}
                              </p>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontWeight: 'bold', color: colors.text, fontSize: '1rem' }}>
                              ${coin.current_price.toLocaleString()}
                            </p>
                            <p style={{ fontSize: '1.125rem', fontWeight: 'bold', color: colors.success }}>
                              +{coin.price_change_percentage_24h.toFixed(2)}%
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* TOP LOSERS */}
                <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `2px solid ${colors.danger}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                    <TrendingDown size={24} style={{ color: colors.danger }} />
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: colors.text }}>
                      Top 5 Losers
                    </h3>
                  </div>

                  {loadingTrending ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                      <Loader2 size={32} className="spinner" style={{ color: colors.text3 }} />
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {topLosers.map((coin, index) => (
                        <div
                          key={coin.id}
                          style={{
                            background: colors.bg,
                            borderRadius: '0.75rem',
                            padding: '1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.3s',
                            border: `1px solid ${colors.border}`
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.transform = 'translateX(5px)'}
                          onMouseLeave={(e) => e.currentTarget.style.transform = 'translateX(0)'}
                          onClick={() => {
                            const symbol = coin.symbol.toUpperCase();
                            setTicker(symbol);
                            setActiveTab('analysis');
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <div style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '50%',
                              background: colors.danger,
                              color: 'white',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 'bold'
                            }}>
                              {index + 1}
                            </div>
                            <img src={coin.image} alt={coin.name} style={{ width: '32px', height: '32px' }} />
                            <div>
                              <p style={{ fontWeight: '600', color: colors.text, fontSize: '1rem' }}>
                                {coin.name}
                              </p>
                              <p style={{ fontSize: '0.875rem', color: colors.text3 }}>
                                {coin.symbol.toUpperCase()}
                              </p>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontWeight: 'bold', color: colors.text, fontSize: '1rem' }}>
                              ${coin.current_price.toLocaleString()}
                            </p>
                            <p style={{ fontSize: '1.125rem', fontWeight: 'bold', color: colors.danger }}>
                              {coin.price_change_percentage_24h.toFixed(2)}%
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Visual Chart */}
              {!loadingTrending && topGainers.length > 0 && (
                <div style={{ marginTop: '2rem', background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}` }}>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: colors.text, marginBottom: '1.5rem' }}>
                    24h Performance Comparison
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={[...topGainers, ...topLosers].map(coin => ({
                      name: coin.symbol.toUpperCase(),
                      change: coin.price_change_percentage_24h
                    }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke={colors.border} />
                      <XAxis dataKey="name" stroke={colors.text3} />
                      <YAxis stroke={colors.text3} />
                      <Tooltip
                        contentStyle={{ background: colors.bg2, border: `1px solid ${colors.border}`, borderRadius: '0.5rem' }}
                        labelStyle={{ color: colors.text }}
                      />
                      <Bar
                        dataKey="change"
                        fill={colors.primary}
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PORTFOLIO TAB */}
        {activeTab === 'portfolio' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: colors.text }}>Portfolio</h2>
                <p style={{ color: colors.text3, fontSize: '0.875rem' }}>
                  Total Value: ${calculatePortfolioValue().toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setShowAddPortfolio(true)}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: colors.primary,
                  color: 'white',
                  borderRadius: '0.5rem',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <Plus size={20} />
                Add Position
              </button>
            </div>

            {portfolio.length === 0 ? (
              <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '3rem', textAlign: 'center', border: `1px solid ${colors.border}` }}>
                <PieChart size={48} style={{ color: colors.text3, margin: '0 auto 1rem' }} />
                <p style={{ color: colors.text2, fontSize: '1.125rem', marginBottom: '0.5rem' }}>No positions yet</p>
                <p style={{ color: colors.text3, fontSize: '0.875rem' }}>Add your first crypto position to track performance</p>
              </div>
            ) : (
              <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}` }}>
                {portfolio.map(item => (
                  <div key={item.id} style={{ padding: '1rem', borderBottom: `1px solid ${colors.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p style={{ fontWeight: '600', color: colors.text }}>{item.ticker}</p>
                      <p style={{ fontSize: '0.875rem', color: colors.text3 }}>{item.amount} @ ${item.buyPrice}</p>
                    </div>
                    <button
                      onClick={() => setPortfolio(portfolio.filter(p => p.id !== item.id))}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showAddPortfolio && (
              <AddPortfolioModal
                colors={colors}
                onClose={() => setShowAddPortfolio(false)}
                onAdd={addToPortfolio}
              />
            )}
          </div>
        )}

        {/* ALERTS TAB */}
        {activeTab === 'alerts' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: colors.text }}>Price Alerts</h2>
              <button
                onClick={() => setShowAddAlert(true)}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: colors.primary,
                  color: 'white',
                  borderRadius: '0.5rem',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <Plus size={20} />
                Create Alert
              </button>
            </div>

            {alerts.length === 0 ? (
              <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '3rem', textAlign: 'center', border: `1px solid ${colors.border}` }}>
                <Bell size={48} style={{ color: colors.text3, margin: '0 auto 1rem' }} />
                <p style={{ color: colors.text2, fontSize: '1.125rem', marginBottom: '0.5rem' }}>No alerts set</p>
                <p style={{ color: colors.text3, fontSize: '0.875rem' }}>Create price alerts to get notified</p>
              </div>
            ) : (
              <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}` }}>
                {alerts.map(alert => (
                  <div key={alert.id} style={{ padding: '1rem', borderBottom: `1px solid ${colors.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p style={{ fontWeight: '600', color: colors.text }}>
                        {alert.ticker} {alert.type} ${alert.price}
                      </p>
                      <p style={{ fontSize: '0.875rem', color: colors.text3 }}>Browser notification when triggered</p>
                    </div>
                    <button
                      onClick={() => setAlerts(alerts.filter(a => a.id !== alert.id))}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showAddAlert && (
              <AddAlertModal
                colors={colors}
                onClose={() => setShowAddAlert(false)}
                onAdd={addAlert}
              />
            )}
          </div>
        )}

        {/* HISTORICAL TAB */}
        {activeTab === 'historical' && (
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: colors.text, marginBottom: '1rem' }}>
              90-Day Price History: {ticker}
            </h2>
            <div style={{ background: colors.bg2, borderRadius: '1rem', padding: '1.5rem', border: `1px solid ${colors.border}`, height: '400px' }}>
              {historicalData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historicalData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={colors.border} />
                    <XAxis dataKey="date" stroke={colors.text3} />
                    <YAxis stroke={colors.text3} />
                    <Tooltip
                      contentStyle={{ background: colors.bg2, border: `1px solid ${colors.border}`, borderRadius: '0.5rem' }}
                      labelStyle={{ color: colors.text }}
                    />
                    <Line type="monotone" dataKey="price" stroke={colors.primary} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  <Loader2 size={48} className="spinner" style={{ color: colors.text3 }} />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spinner {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}

// Keep all the other components (WatchlistCard, AddAlertModal, AddPortfolioModal) the same...

function WatchlistCard({ coin, colors, onClick }) {
  const [data, setData] = useState(null);
  const COINGECKO_API_KEY = 'CG-TuX4dbqWTRVgMGyE5aoteoAt';
  const coinMap = { 'BTC': 'bitcoin', 'ETH': 'ethereum', 'SOL': 'solana' };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(
          `https://api.coingecko.com/api/v3/simple/price?ids=${coinMap[coin]}&vs_currencies=usd&include_24hr_change=true&x_cg_demo_api_key=${COINGECKO_API_KEY}`
        );
        const result = await res.json();
        setData(result[coinMap[coin]]);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [coin]);

  return (
    <div
      onClick={onClick}
      style={{
        background: colors.bg2,
        borderRadius: '1rem',
        padding: '1.5rem',
        border: `1px solid ${colors.border}`,
        cursor: 'pointer',
        transition: 'all 0.3s'
      }}
      onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-4px)'}
      onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <h3 style={{ fontWeight: '600', color: colors.text }}>{coin}</h3>
        <TrendingUp size={20} style={{ color: data?.usd_24h_change >= 0 ? colors.success : colors.danger }} />
      </div>
      {data ? (
        <>
          <p style={{ fontSize: '1.5rem', fontWeight: 'bold', color: colors.text, marginBottom: '0.25rem' }}>
            ${data.usd.toLocaleString()}
          </p>
          <p style={{ fontSize: '0.875rem', color: data.usd_24h_change >= 0 ? colors.success : colors.danger }}>
            {data.usd_24h_change >= 0 ? '+' : ''}{data.usd_24h_change.toFixed(2)}%
          </p>
        </>
      ) : (
        <Loader2 size={20} className="spinner" style={{ color: colors.text3 }} />
      )}
    </div>
  );
}

function AddAlertModal({ colors, onClose, onAdd }) {
  const [ticker, setTicker] = useState('BTC');
  const [type, setType] = useState('above');
  const [price, setPrice] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (ticker && price) {
      onAdd({ ticker, type, price: parseFloat(price) });
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: colors.bg2,
        borderRadius: '1rem',
        padding: '2rem',
        maxWidth: '400px',
        width: '90%',
        border: `1px solid ${colors.border}`
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', color: colors.text }}>Create Price Alert</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.text3 }}>
            <X size={24} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.875rem', color: colors.text2, marginBottom: '0.5rem' }}>Ticker</label>
            <input
              type="text"
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              style={{
                width: '100%',
                padding: '0.75rem',
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                borderRadius: '0.5rem',
                color: colors.text
              }}
            />
          </div>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.875rem', color: colors.text2, marginBottom: '0.5rem' }}>Condition</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                borderRadius: '0.5rem',
                color: colors.text
              }}
            >
              <option value="above">Price goes above</option>
              <option value="below">Price goes below</option>
            </select>
          </div>
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.875rem', color: colors.text2, marginBottom: '0.5rem' }}>Price (USD)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                borderRadius: '0.5rem',
                color: colors.text
              }}
            />
          </div>
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '0.75rem',
              background: colors.primary,
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Create Alert
          </button>
        </form>
      </div>
    </div>
  );
}

function AddPortfolioModal({ colors, onClose, onAdd }) {
  const [ticker, setTicker] = useState('BTC');
  const [amount, setAmount] = useState('');
  const [buyPrice, setBuyPrice] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (ticker && amount && buyPrice) {
      onAdd({ ticker, amount: parseFloat(amount), buyPrice: parseFloat(buyPrice) });
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: colors.bg2,
        borderRadius: '1rem',
        padding: '2rem',
        maxWidth: '400px',
        width: '90%',
        border: `1px solid ${colors.border}`
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', color: colors.text }}>Add Position</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.text3 }}>
            <X size={24} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.875rem', color: colors.text2, marginBottom: '0.5rem' }}>Ticker</label>
            <input
              type="text"
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              style={{
                width: '100%',
                padding: '0.75rem',
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                borderRadius: '0.5rem',
                color: colors.text
              }}
            />
          </div>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.875rem', color: colors.text2, marginBottom: '0.5rem' }}>Amount</label>
            <input
              type="number"
              step="0.00000001"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                borderRadius: '0.5rem',
                color: colors.text
              }}
            />
          </div>
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.875rem', color: colors.text2, marginBottom: '0.5rem' }}>Buy Price (USD)</label>
            <input
              type="number"
              step="0.01"
              value={buyPrice}
              onChange={(e) => setBuyPrice(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                borderRadius: '0.5rem',
                color: colors.text
              }}
            />
          </div>
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '0.75rem',
              background: colors.primary,
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Add Position
          </button>
        </form>
      </div>
    </div>
  );
}

export default App;