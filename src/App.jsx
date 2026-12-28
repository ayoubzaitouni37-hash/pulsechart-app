import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Globe,
  KeyRound,
  Layers,
  Lock,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';

const DURATION_OPTIONS = [
  { id: 'hours', label: 'Horas', unitSingular: 'hora', unitPlural: 'horas', ms: 3600 * 1000 },
  { id: 'days', label: 'Días', unitSingular: 'día', unitPlural: 'días', ms: 86400 * 1000 },
  { id: 'weeks', label: 'Semanas', unitSingular: 'semana', unitPlural: 'semanas', ms: 7 * 86400 * 1000 },
  { id: 'months', label: 'Meses', unitSingular: 'mes', unitPlural: 'meses', ms: 30 * 86400 * 1000 },
  { id: 'years', label: 'Años', unitSingular: 'año', unitPlural: 'años', ms: 365 * 86400 * 1000 },
  { id: 'permanent', label: 'Permanente', unitSingular: 'permanente', unitPlural: 'permanente', ms: null },
];

const SAMPLE_CHARTS = [
  {
    id: 'btc-4h',
    name: 'BTC/USDT · 4H Breakout',
    asset: 'BTC/USDT',
    timeframe: '4H',
    bias: 'BUY',
    entry: 68420,
    stopLoss: 66950,
    tp1: 70800,
    tp2: 72900,
    confidence: 84,
    summary:
      'Ruptura limpia de resistencia horizontal con aumento de volumen y estructura de mínimos crecientes en 4H.',
    catalysts: ['Flujo neto positivo en ETFs spot', 'Expectativa de recortes de tipos moderados'],
    svgType: 'bull',
  },
  {
    id: 'eur-1h',
    name: 'EUR/USD · 1H Liquidity Sweep',
    asset: 'EUR/USD',
    timeframe: '1H',
    bias: 'SELL',
    entry: 1.0865,
    stopLoss: 1.0912,
    tp1: 1.0795,
    tp2: 1.074,
    confidence: 78,
    summary:
      'Barrido de liquidez por encima de máximos previos seguido de rechazo bajista y cambio de estructura en 1H.',
    catalysts: ['Dato de inflación subyacente por encima de lo esperado', 'Repunte de rendimientos del bono a 2 años'],
    svgType: 'bear',
  },
  {
    id: 'ndx-15m',
    name: 'NAS100 · 15M Pre-CPI Range',
    asset: 'NAS100',
    timeframe: '15M',
    bias: 'WAIT',
    entry: 19840,
    stopLoss: 19710,
    tp1: 20020,
    tp2: 20190,
    confidence: 63,
    summary:
      'Compresión lateral estrecha justo antes de publicación macro de alto impacto; esperar confirmación tras el primer impulso.',
    catalysts: ['Publicación de IPC en menos de 2 horas', 'Alta volatilidad implícita intradía'],
    svgType: 'range',
  },
];

const INITIAL_NEWS = [
  {
    id: 'n1',
    title: 'La Fed señala cautela ante datos de servicios mientras el mercado descuenta próximos movimientos',
    source: 'MacroWire',
    category: 'Tipos & Bancos Centrales',
    impact: 'Alto',
    timestamp: '2026-12-28T18:30',
    assets: ['BTC/USDT', 'EUR/USD', 'NAS100'],
  },
  {
    id: 'n2',
    title: 'Entradas netas en productos spot de activos digitales impulsan demanda institucional en sesión americana',
    source: 'DigitalLedger',
    category: 'Cripto & Flujos',
    impact: 'Medio',
    timestamp: '2026-12-28T15:10',
    assets: ['BTC/USDT', 'NAS100'],
  },
  {
    id: 'n3',
    title: 'Ventas minoristas y encuestas manufactureras muestran desaceleración moderada en Europa',
    source: 'EuroEcon',
    category: 'Macro Global',
    impact: 'Medio',
    timestamp: '2026-12-28T09:45',
    assets: ['EUR/USD'],
  },
  {
    id: 'n4',
    title: 'Calendario económico: atención a inventarios energéticos y discursos de miembros del FOMC esta semana',
    source: 'GlobalFeed',
    category: 'Calendario',
    impact: 'Alto',
    timestamp: '2026-12-27T20:00',
    assets: ['BTC/USDT', 'EUR/USD', 'NAS100'],
  },
];

function generateLicenseKey(prefix = 'PULSE') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = (len) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${prefix}-${block(4)}-${block(4)}-${block(4)}`;
}

function formatDurationLabel(amount, unitId) {
  const opt = DURATION_OPTIONS.find((d) => d.id === unitId) || DURATION_OPTIONS[1];
  if (opt.id === 'permanent') return 'Permanente';
  const n = Math.max(1, Number(amount) || 1);
  return `${n} ${n === 1 ? opt.unitSingular : opt.unitPlural}`;
}

function computeExpiryTimestamp(createdAt, amount, unitId) {
  const opt = DURATION_OPTIONS.find((d) => d.id === unitId) || DURATION_OPTIONS[1];
  if (opt.id === 'permanent' || !opt.ms) return null;
  const n = Math.max(1, Number(amount) || 1);
  return createdAt + n * opt.ms;
}

function formatDateTime(ts) {
  if (!ts) return 'Nunca (Permanente)';
  return new Date(ts).toLocaleString('es-ES', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function ChartPreview({ type, uploadedImage }) {
  if (uploadedImage) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        <img
          src={uploadedImage}
          alt="Captura de gráfica subida"
          className="h-56 w-full object-contain bg-slate-950"
        />
        <span className="absolute top-2.5 left-2.5 rounded-md bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-emerald-300 border border-emerald-500/30">
          Captura cargada
        </span>
      </div>
    );
  }

  const strokeColor = type === 'bull' ? '#10b981' : type === 'bear' ? '#f43f5e' : '#f59e0b';
  const pathD =
    type === 'bull'
      ? 'M 15 145 L 65 128 L 105 135 L 155 96 L 195 104 L 245 64 L 295 72 L 355 32'
      : type === 'bear'
      ? 'M 15 36 L 70 48 L 115 38 L 165 78 L 210 68 L 260 112 L 305 104 L 355 146'
      : 'M 15 92 L 60 76 L 105 106 L 150 78 L 195 104 L 240 80 L 285 102 L 355 90';

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
      <svg viewBox="0 0 370 175" className="h-44 w-full">
        <line x1="10" y1="35" x2="360" y2="35" stroke="#1e293b" strokeDasharray="4 4" />
        <line x1="10" y1="88" x2="360" y2="88" stroke="#1e293b" strokeDasharray="4 4" />
        <line x1="10" y1="140" x2="360" y2="140" stroke="#1e293b" strokeDasharray="4 4" />
        <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="355" cy={type === 'bull' ? 32 : type === 'bear' ? 146 : 90} r="5" fill={strokeColor} />
      </svg>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('analyzer');

  // Estado de licencia activa del usuario
  const [redeemInput, setRedeemInput] = useState('');
  const [redeemFeedback, setRedeemFeedback] = useState(null);
  const [activeLicense, setActiveLicense] = useState(null);

  // Estado del analizador
  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_CHARTS[0].id);
  const [uploadedImage, setUploadedImage] = useState(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [customAsset, setCustomAsset] = useState('BTC/USDT');
  const [customTimeframe, setCustomTimeframe] = useState('4H');
  const [customNotes, setCustomNotes] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);

  // Filtros y carga en tiempo real de noticias
  const [newsSearch, setNewsSearch] = useState('');
  const [impactFilter, setImpactFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [newsList, setNewsList] = useState(INITIAL_NEWS);

  useEffect(() => {
    let active = true;
    fetch('/api/news')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.articles) && data.articles.length > 0) {
          setNewsList(data.articles);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Estado del panel admin de licencias
  const now = Date.now();
  const [licenses, setLicenses] = useState([
    {
      id: 'lic-1',
      key: 'PULSE-PRO7-DAYS-90X2',
      label: 'Plan Semanal Demo',
      durationAmount: 7,
      durationUnit: 'days',
      createdAt: now - 86400 * 1000,
      expiresAt: now + 6 * 86400 * 1000,
      status: 'active',
      redeemedBy: 'demo@trader.io',
    },
    {
      id: 'lic-2',
      key: 'PULSE-VIP1-MNTH-44K8',
      label: 'Suscripción Mensual',
      durationAmount: 1,
      durationUnit: 'months',
      createdAt: now - 2 * 86400 * 1000,
      expiresAt: now + 28 * 86400 * 1000,
      status: 'active',
      redeemedBy: null,
    },
    {
      id: 'lic-3',
      key: 'PULSE-LIFE-TIME-88Z1',
      label: 'Licencia Permanente Fundador',
      durationAmount: 1,
      durationUnit: 'permanent',
      createdAt: now - 10 * 86400 * 1000,
      expiresAt: null,
      status: 'active',
      redeemedBy: null,
    },
  ]);

  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [newKeyPrefix, setNewKeyPrefix] = useState('PULSE');
  const [newDurationAmount, setNewDurationAmount] = useState(30);
  const [newDurationUnit, setNewDurationUnit] = useState('days');
  const [keySearch, setKeySearch] = useState('');
  const [copiedKeyId, setCopiedKeyId] = useState(null);

  const selectedSample = useMemo(
    () => SAMPLE_CHARTS.find((c) => c.id === selectedSampleId) || SAMPLE_CHARTS[0],
    [selectedSampleId]
  );

  const filteredNews = useMemo(() => {
    return newsList.filter((item) => {
      const matchesText =
        !newsSearch.trim() ||
        item.title.toLowerCase().includes(newsSearch.toLowerCase()) ||
        item.category.toLowerCase().includes(newsSearch.toLowerCase()) ||
        item.assets.some((a) => a.toLowerCase().includes(newsSearch.toLowerCase()));

      const matchesImpact = impactFilter === 'ALL' || item.impact === impactFilter;

      const itemDate = item.timestamp.slice(0, 10);
      const matchesFrom = !dateFrom || itemDate >= dateFrom;
      const matchesTo = !dateTo || itemDate <= dateTo;

      return matchesText && matchesImpact && matchesFrom && matchesTo;
    });
  }, [newsList, newsSearch, impactFilter, dateFrom, dateTo]);

  const filteredLicenses = useMemo(() => {
    const q = keySearch.trim().toLowerCase();
    if (!q) return licenses;
    return licenses.filter(
      (l) =>
        l.key.toLowerCase().includes(q) ||
        (l.label && l.label.toLowerCase().includes(q)) ||
        formatDurationLabel(l.durationAmount, l.durationUnit).toLowerCase().includes(q)
    );
  }, [licenses, keySearch]);

  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedImage(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleRunAnalysis() {
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: uploadedImage,
          mimeType: uploadedImage ? uploadedImage.split(';')[0].replace('data:', '') : 'image/png',
          asset: uploadedImage ? customAsset : selectedSample.asset,
          timeframe: uploadedImage ? customTimeframe : selectedSample.timeframe,
          notes: customNotes.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error('La API no respondió (en local aún no está activa /api/analyze).');
      }

      const aiData = await response.json();
      const risk = Math.abs(aiData.entry - aiData.stopLoss);
      const reward1 = Math.abs(aiData.tp1 - aiData.entry);
      const rrRatio = risk > 0 ? (reward1 / risk).toFixed(2) : '1.50';

      setAnalysisResult({
        ...aiData,
        asset: uploadedImage ? customAsset : selectedSample.asset,
        timeframe: uploadedImage ? customTimeframe : selectedSample.timeframe,
        rrRatio,
        notes: customNotes.trim(),
        newsCount: filteredNews.length,
        generatedAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err) {
      alert(`No se pudo conectar con la IA real: ${err.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleCreateLicense(e) {
    e.preventDefault();
    const createdAt = Date.now();
    const amount = Math.max(1, Number(newDurationAmount) || 1);
    const expiresAt = computeExpiryTimestamp(createdAt, amount, newDurationUnit);
    const cleanPrefix =
      (newKeyPrefix || 'PULSE')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8) || 'PULSE';

    const created = {
      id: `lic-${createdAt}`,
      key: generateLicenseKey(cleanPrefix),
      label: newKeyLabel.trim() || `Pase ${formatDurationLabel(amount, newDurationUnit)}`,
      durationAmount: amount,
      durationUnit: newDurationUnit,
      createdAt,
      expiresAt,
      status: 'active',
      redeemedBy: null,
    };

    setLicenses((prev) => [created, ...prev]);
    setNewKeyLabel('');
  }

  function handleToggleRevoke(id) {
    setLicenses((prev) =>
      prev.map((l) =>
        l.id === id ? { ...l, status: l.status === 'active' ? 'revoked' : 'active' } : l
      )
    );
  }

  function handleDeleteLicense(id) {
    setLicenses((prev) => prev.filter((l) => l.id !== id));
  }

  function handleCopyKey(id, keyText) {
    navigator.clipboard?.writeText(keyText);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 1500);
  }

  function handleRedeemKey(e) {
    e.preventDefault();
    const normalized = redeemInput.trim().toUpperCase();
    if (!normalized) return;

    const found = licenses.find((l) => l.key.toUpperCase() === normalized);
    if (!found) {
      setRedeemFeedback({ ok: false, msg: 'No existe ninguna licencia con esa clave.' });
      return;
    }
    if (found.status === 'revoked') {
      setRedeemFeedback({ ok: false, msg: 'Esta clave ha sido revocada por el administrador.' });
      return;
    }
    if (found.expiresAt && Date.now() > found.expiresAt) {
      setRedeemFeedback({ ok: false, msg: 'Esta licencia ya ha caducado.' });
      return;
    }

    setActiveLicense(found);
    setRedeemFeedback({
      ok: true,
      msg: `Licencia activada (${formatDurationLabel(found.durationAmount, found.durationUnit)}).`,
    });
  }

  const biasConfig = {
    BUY: {
      label: 'COMPRAR (LONG)',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      Icon: TrendingUp,
    },
    SELL: {
      label: 'VENDER (SHORT)',
      badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
      Icon: TrendingDown,
    },
    WAIT: {
      label: 'ESPERAR (NO OPERAR)',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
      Icon: PauseCircle,
    },
  };

  const currentBias = analysisResult ? biasConfig[analysisResult.bias] : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Cabecera */}
      <header className="border-b border-slate-800/80 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">PulseChart AI</h1>
              <p className="text-xs text-slate-400">
                Visión de gráficas de trading + contexto macro global + gestión de licencias
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('analyzer')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'analyzer'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Analizador IA
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'admin'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <KeyRound className="h-4 w-4" />
              Panel Admin Keys
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {activeTab === 'analyzer' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Gráfica + Canje rápido */}
            <div className="space-y-6 lg:col-span-7">
              <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Layers className="h-4 w-4 text-emerald-400" />
                    Captura de Gráfica o Ejemplo Preconfigurado
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_CHARTS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          setUploadedImage(null);
                          setUploadedFileName('');
                          setSelectedSampleId(sample.id);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition ${
                          !uploadedImage && selectedSampleId === sample.id
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sample.asset} ({sample.timeframe})
                      </button>
                    ))}
                  </div>
                </div>

                <ChartPreview type={selectedSample.svgType} uploadedImage={uploadedImage} />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/70 px-3 py-2.5 text-xs font-medium text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 transition">
                    <Upload className="h-4 w-4 text-emerald-400" />
                    <span>{uploadedFileName ? uploadedFileName : 'Subir captura (PNG/JPG)'}</span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>

                  <input
                    type="text"
                    value={customAsset}
                    onChange={(e) => setCustomAsset(e.target.value)}
                    placeholder="Activo (ej. BTC/USDT)"
                    className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />

                  <input
                    type="text"
                    value={customTimeframe}
                    onChange={(e) => setCustomTimeframe(e.target.value)}
                    placeholder="Temporalidad (ej. 1H, 4H)"
                    className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <input
                  type="text"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="Contexto adicional opcional (ej. zona de liquidez, sesión NY, gestión de riesgo)..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleRunAnalysis}
                  disabled={isAnalyzing}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition"
                >
                  <RefreshCw className={`h-4 w-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
                  {isAnalyzing
                    ? 'Analizando gráfica y noticias globales...'
                    : 'Generar Señal (Comprar / Vender / Esperar)'}
                </button>
              </section>

              {/* Resultado del análisis */}
              {analysisResult && currentBias && (
                <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold ${currentBias.badgeClass}`}
                      >
                        <currentBias.Icon className="h-4 w-4" />
                        {currentBias.label}
                      </span>
                      <span className="text-sm font-semibold text-white">
                        {analysisResult.asset} · {analysisResult.timeframe}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      Confianza: <strong className="text-slate-200">{analysisResult.confidence}%</strong> ·{' '}
                      {analysisResult.generatedAt}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-300">{analysisResult.summary}</p>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                      <div className="text-[11px] uppercase tracking-wider text-slate-400">Entrada</div>
                      <div className="mt-1 text-sm font-bold text-white">{analysisResult.entry}</div>
                    </div>
                    <div className="rounded-xl border border-rose-500/20 bg-rose-950/20 p-3">
                      <div className="text-[11px] uppercase tracking-wider text-rose-300">Stop Loss</div>
                      <div className="mt-1 text-sm font-bold text-rose-200">{analysisResult.stopLoss}</div>
                    </div>
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-3">
                      <div className="text-[11px] uppercase tracking-wider text-emerald-300">Take Profit 1</div>
                      <div className="mt-1 text-sm font-bold text-emerald-200">{analysisResult.tp1}</div>
                    </div>
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-3">
                      <div className="text-[11px] uppercase tracking-wider text-emerald-300">
                        TP2 · R:R 1:{analysisResult.rrRatio}
                      </div>
                      <div className="mt-1 text-sm font-bold text-emerald-200">{analysisResult.tp2}</div>
                    </div>
                  </div>

                  {analysisResult.notes && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs text-slate-300">
                      <strong className="text-slate-200">Nota del operador:</strong> {analysisResult.notes}
                    </div>
                  )}

                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-950/20 p-3 text-xs text-amber-200/90">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      Herramienta de apoyo analítico y educativo; no constituye asesoría financiera personalizada.
                      Gestiona siempre tu riesgo por operación.
                    </span>
                  </div>
                </section>
              )}

              {/* Canje rápido de clave */}
              <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Lock className="h-4 w-4 text-emerald-400" />
                    Canjear Clave de Acceso / Suscripción
                  </h3>
                  {activeLicense && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-500/30">
                      Activa: {formatDurationLabel(activeLicense.durationAmount, activeLicense.durationUnit)}
                    </span>
                  )}
                </div>

                <form onSubmit={handleRedeemKey} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={redeemInput}
                    onChange={(e) => setRedeemInput(e.target.value)}
                    placeholder="Introduce tu key (ej. PULSE-PRO7-DAYS-90X2)"
                    className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 transition"
                  >
                    Activar Key
                  </button>
                </form>

                {redeemFeedback && (
                  <p
                    className={`text-xs ${
                      redeemFeedback.ok ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {redeemFeedback.msg}
                  </p>
                )}
              </section>
            </div>

            {/* Columna derecha: Noticias globales filtradas */}
            <div className="lg:col-span-5">
              <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Globe className="h-4 w-4 text-emerald-400" />
                    Noticias Globales & Macro
                  </h2>
                  <span className="text-xs text-slate-400">{filteredNews.length} titulares</span>
                </div>

                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      value={newsSearch}
                      onChange={(e) => setNewsSearch(e.target.value)}
                      placeholder="Buscar por activo, tema o titular..."
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={impactFilter}
                      onChange={(e) => setImpactFilter(e.target.value)}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="ALL">Impacto: Todos</option>
                      <option value="Alto">Impacto Alto</option>
                      <option value="Medio">Impacto Medio</option>
                    </select>

                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-2 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                    />

                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-2 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {filteredNews.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-slate-800/90 bg-slate-950/80 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span className="font-medium text-emerald-300">{item.category}</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {item.timestamp.replace('T', ' ')}
                        </span>
                      </div>
                      <h3 className="text-xs font-semibold leading-snug text-slate-100">{item.title}</h3>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap gap-1">
                          {item.assets.map((asset) => (
                            <span
                              key={asset}
                              className="rounded bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300 border border-slate-800"
                            >
                              {asset}
                            </span>
                          ))}
                        </div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            item.impact === 'Alto'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {item.impact}
                        </span>
                      </div>
                    </article>
                  ))}

                  {filteredNews.length === 0 && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
                      No hay noticias que coincidan con los filtros seleccionados.
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        ) : (
          /* Panel Admin Keys */
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-emerald-400" />
                    Generador de Licencias / Keys Personalizadas
                  </h2>
                  <p className="text-xs text-slate-400">
                    Crea claves con duración en horas, días, semanas, meses, años o de forma permanente.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateLicense} className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <input
                  type="text"
                  value={newKeyLabel}
                  onChange={(e) => setNewKeyLabel(e.target.value)}
                  placeholder="Etiqueta o plan (ej. Pase 48h VIP)"
                  className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none md:col-span-4"
                />

                <input
                  type="text"
                  value={newKeyPrefix}
                  onChange={(e) => setNewKeyPrefix(e.target.value)}
                  placeholder="Prefijo (PULSE)"
                  className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none md:col-span-2"
                />

                <input
                  type="number"
                  min={1}
                  disabled={newDurationUnit === 'permanent'}
                  value={newDurationUnit === 'permanent' ? 1 : newDurationAmount}
                  onChange={(e) => setNewDurationAmount(e.target.value)}
                  className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white disabled:opacity-40 focus:border-emerald-500 focus:outline-none md:col-span-2"
                />

                <select
                  value={newDurationUnit}
                  onChange={(e) => setNewDurationUnit(e.target.value)}
                  className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none md:col-span-2"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition md:col-span-2"
                >
                  <Plus className="h-4 w-4" />
                  Generar Key
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-white">
                  Licencias Emitidas ({filteredLicenses.length})
                </h3>
                <div className="relative w-full sm:w-72">
                  <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={keySearch}
                    onChange={(e) => setKeySearch(e.target.value)}
                    placeholder="Buscar key o etiqueta..."
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5 pr-3">Clave</th>
                      <th className="py-2.5 px-3">Etiqueta</th>
                      <th className="py-2.5 px-3">Duración</th>
                      <th className="py-2.5 px-3">Caducidad</th>
                      <th className="py-2.5 px-3">Estado</th>
                      <th className="py-2.5 pl-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredLicenses.map((lic) => {
                      const isExpired = lic.expiresAt && Date.now() > lic.expiresAt;
                      const statusLabel =
                        lic.status === 'revoked'
                          ? 'Revocada'
                          : isExpired
                          ? 'Caducada'
                          : 'Activa';
                      const statusStyle =
                        lic.status === 'revoked' || isExpired
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

                      return (
                        <tr key={lic.id} className="text-slate-200">
                          <td className="py-3 pr-3 font-mono font-semibold text-emerald-300">
                            {lic.key}
                          </td>
                          <td className="py-3 px-3">{lic.label}</td>
                          <td className="py-3 px-3">
                            {formatDurationLabel(lic.durationAmount, lic.durationUnit)}
                          </td>
                          <td className="py-3 px-3 text-slate-400">
                            {formatDateTime(lic.expiresAt)}
                          </td>
                          <td className="py-3 px-3">
                            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle}`}>
                              {statusLabel}
                            </span>
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopyKey(lic.id, lic.key)}
                                className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-300 hover:text-white"
                                title="Copiar clave"
                              >
                                {copiedKeyId === lic.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleRevoke(lic.id)}
                                className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                              >
                                {lic.status === 'revoked' ? 'Reactivar' : 'Revocar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLicense(lic.id)}
                                className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-rose-400 hover:bg-rose-950/40"
                                title="Eliminar"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}