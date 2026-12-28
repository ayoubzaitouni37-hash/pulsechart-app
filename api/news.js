export default async function handler(req, res) {
  try {
    const rssUrls = [
      'https://cointelegraph.com/rss',
      'https://www.coindesk.com/arc/outboundfeeds/rss/',
      'https://es.investing.com/rss/news_25.rss',
    ];

    const items = [];

    for (const url of rssUrls) {
      try {
        const resp = await fetch(url, { headers: { 'User-Agent': 'PulseChartAI/1.0' } });
        if (!resp.ok) continue;
        const xml = await resp.text();

        const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);
        for (const m of matches) {
          const block = m[1];
          const rawTitle =
            (block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) ||
              block.match(/<title>([\s\S]*?)<\/title>/))?.[1] || '';
          const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';

          const title = rawTitle.replace(/<[^>]*>/g, '').trim();
          if (!title) continue;

          const parsedDate = pubDate ? new Date(pubDate) : new Date();
          const isoLocal = isNaN(parsedDate.getTime())
            ? new Date().toISOString().slice(0, 16)
            : new Date(parsedDate.getTime() - parsedDate.getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16);

          const upper = title.toUpperCase();
          const assets = [];
          if (upper.includes('BTC') || upper.includes('BITCOIN') || upper.includes('CRYPTO')) {
            assets.push('BTC/USDT');
          }
          if (upper.includes('EUR') || upper.includes('FED') || upper.includes('ECB') || upper.includes('RATE')) {
            assets.push('EUR/USD');
          }
          if (upper.includes('NASDAQ') || upper.includes('STOCK') || upper.includes('MARKET') || upper.includes('INFLATION')) {
            assets.push('NAS100');
          }
          if (assets.length === 0) assets.push('BTC/USDT', 'NAS100');

          const impact =
            upper.includes('FED') ||
            upper.includes('RATE') ||
            upper.includes('CPI') ||
            upper.includes('SEC') ||
            upper.includes('ETF') ||
            upper.includes('CRASH')
              ? 'Alto'
              : 'Medio';

          items.push({
            id: `${Buffer.from(title).toString('base64').slice(0, 10)}-${items.length}`,
            title,
            source: new URL(url).hostname.replace('www.', ''),
            category: 'Mercado Global (En Vivo)',
            impact,
            timestamp: isoLocal,
            assets,
          });
        }
      } catch {
        // Si un feed falla, continuamos con los demás
      }
    }

    return res.status(200).json({ articles: items.slice(0, 15) });
  } catch (err) {
    return res.status(500).json({ error: 'Error cargando noticias', detail: err.message });
  }
}