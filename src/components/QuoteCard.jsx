import { useState, useEffect, useCallback } from 'react';

const FALLBACK_QUOTES = [
  {
    quote: 'Success is the sum of small efforts, repeated day in and day out.',
    author: 'Robert Collier',
  },
  {
    quote: 'Education is the passport to the future, for tomorrow belongs to those who prepare for it today.',
    author: 'Malcolm X',
  },
  {
    quote: 'The secret of getting ahead is getting started.',
    author: 'Mark Twain',
  },
  {
    quote: 'Focus on being productive instead of busy.',
    author: 'Tim Ferriss',
  },
  {
    quote: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
  },
];

function pickFallbackQuote(currentQuote) {
  const candidates = FALLBACK_QUOTES.filter((q) => q.quote !== currentQuote);
  const pool = candidates.length > 0 ? candidates : FALLBACK_QUOTES;
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function QuoteCard() {
  const [quoteData, setQuoteData] = useState(FALLBACK_QUOTES[0]);
  const [loading, setLoading] = useState(true);
  const [apiNotice, setApiNotice] = useState('');
  const [isFallback, setIsFallback] = useState(false);

  const fetchQuote = useCallback(async (signal) => {
    setLoading(true);
    setApiNotice('');
    try {
      const res = await fetch('https://dummyjson.com/quotes/random', { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json?.quote) throw new Error('Invalid quote response');
      setQuoteData({
        quote: json.quote,
        author: json.author || 'Unknown',
      });
      setIsFallback(false);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setQuoteData((prev) => pickFallbackQuote(prev.quote));
      setIsFallback(true);
      setApiNotice('Quote API is currently unreachable; displaying a local motivational quote.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchQuote(controller.signal);
    return () => controller.abort();
  }, [fetchQuote]);

  return (
    <section className="panel quote-card" aria-label="Daily motivational quote">
      <div className="quote-card-head">
        <div>
          <span className="eyebrow">DAILY INSPIRATION {isFallback ? '· OFFLINE FALLBACK' : '· LIVE QUOTE'}</span>
          <h3>Motivational quote</h3>
        </div>
        <button
          type="button"
          className="outline quote-refresh-btn"
          onClick={() => fetchQuote()}
          disabled={loading}
        >
          {loading ? 'Loading…' : '↻ New Quote'}
        </button>
      </div>

      {loading ? (
        <div className="quote-loading">Fetching a fresh quote…</div>
      ) : (
        <blockquote className="quote-body">
          <p>“{quoteData.quote}”</p>
          <footer>— {quoteData.author}</footer>
        </blockquote>
      )}

      {apiNotice && (
        <p className="quote-error-note" role="status">
          {apiNotice}
        </p>
      )}
    </section>
  );
}
