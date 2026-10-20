import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '10mb' }));

  // Master toggle for AI / LLM features
  const isAiEnabled = (process.env.AI_ENABLED || '').trim().toLowerCase() === 'true';

  // Initialize Gemini client server-side only when AI is explicitly enabled and API key exists
  const apiKey = isAiEnabled ? process.env.GEMINI_API_KEY : undefined;
  const ai = (isAiEnabled && apiKey)
    ? new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

  // Serve custom mounted /data directory for GeoJSON
  const localDataDir = path.resolve(__dirname, 'data');
  const publicDataDir = path.resolve(__dirname, 'public', 'data');
  const activeDataDir = fs.existsSync(localDataDir) ? localDataDir : publicDataDir;

  // 1. Serve custom mounted localDataDir if present
  if (fs.existsSync(localDataDir)) {
    app.use(
      '/data',
      express.static(localDataDir, {
        setHeaders: (res) => {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          res.setHeader('Access-Control-Allow-Origin', '*');
        },
      })
    );
  }

  // 2. Always fallback to bundled publicDataDir so baseline signals are never 404
  if (fs.existsSync(publicDataDir)) {
    app.use(
      '/data',
      express.static(publicDataDir, {
        setHeaders: (res) => {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          res.setHeader('Access-Control-Allow-Origin', '*');
        },
      })
    );
  }

  // Health / Status endpoint
  app.get('/api/health', (req, res) => {
    const hasLocalFile = fs.existsSync(path.join(localDataDir, 'signals.geojson'));
    const hasPublicFile = fs.existsSync(path.join(publicDataDir, 'signals.geojson'));
    const hasLocalGraph = fs.existsSync(path.join(localDataDir, 'graph.json'));
    const hasPublicGraph = fs.existsSync(path.join(publicDataDir, 'graph.json'));
    const hasLocalWatchlist = fs.existsSync(path.join(localDataDir, 'watchlist.json'));
    const hasPublicWatchlist = fs.existsSync(path.join(publicDataDir, 'watchlist.json'));
    res.json({
      status: 'ok',
      aiEnabled: isAiEnabled,
      hasApiKey: !!process.env.GEMINI_API_KEY,
      aiActive: isAiEnabled && !!apiKey,
      model: 'gemini-3.8-flash',
      localDataDir: activeDataDir,
      signalsAvailable: hasLocalFile || hasPublicFile,
      graphAvailable: hasLocalGraph || hasPublicGraph,
      watchlistAvailable: hasLocalWatchlist || hasPublicWatchlist,
    });
  });

  // Upload & persist custom GeoJSON endpoint
  app.post('/api/feed/upload', (req, res) => {
    try {
      const geojson = req.body;
      if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
        return res.status(400).json({ error: 'Invalid GeoJSON: Must be a FeatureCollection' });
      }

      if (!fs.existsSync(activeDataDir)) {
        fs.mkdirSync(activeDataDir, { recursive: true });
      }

      const targetPath = path.join(activeDataDir, 'signals.geojson');
      fs.writeFileSync(targetPath, JSON.stringify(geojson, null, 2), 'utf-8');

      // Invalidate cache for new signals
      briefingCache = null;
      dossierCache.clear();

      return res.json({
        status: 'ok',
        count: geojson.features.length,
        savedTo: targetPath,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to save uploaded GeoJSON' });
    }
  });

  // In-memory caching & Quota cooldown circuit breaker
  const dossierCache = new Map<string, any>();
  let briefingCache: { hash: string; content: string; model: string } | null = null;
  let quotaCooldownUntil = 0;

  const isQuotaExhausted = () => Date.now() < quotaCooldownUntil;
  const activateQuotaCooldown = (durationMs = 60_000) => {
    quotaCooldownUntil = Date.now() + durationMs;
  };

  // Helper for resilient Gemini API calls across models
  async function callGeminiWithResilience(prompt: string, isJson: boolean = false) {
    if (!ai) return null;
    if (isQuotaExhausted()) return null;

    const models = ['gemini-3.8-flash', 'gemini-3.1-flash-lite'];
    let lastError: any = null;

    for (const model of models) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: isJson ? { responseMimeType: 'application/json' } : undefined,
        });
        if (response && response.text) {
          return { text: response.text, model };
        }
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || err || '');
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
          activateQuotaCooldown(60_000);
          break; // Stop hammering models if project quota is exhausted
        }
      }
    }
    return null;
  }

  // -------------------------------------------------------------
  // CONTACT POINT 1: OSINT Intelligence Briefing Synthesis
  // -------------------------------------------------------------
  app.post('/api/ai/briefing', async (req, res) => {
    try {
      if (!isAiEnabled) {
        return res.status(403).json({
          error: 'AI features are disabled by AI_ENABLED configuration.',
          source: 'disabled',
        });
      }

      const { signals } = req.body;

      if (!signals || !Array.isArray(signals) || signals.length === 0) {
        return res.status(400).json({ error: 'No signals provided for briefing synthesis' });
      }

      // Check cache first
      const signalsHash = signals.map((s: any) => `${s.id || s.properties?.id}_${s.properties?.date}`).join('|');
      if (briefingCache && briefingCache.hash === signalsHash) {
        return res.json({
          source: 'gemini',
          model: briefingCache.model,
          content: briefingCache.content,
        });
      }

      // If no API key configured or in quota cooldown, use deterministic fallback
      if (!ai || isQuotaExhausted()) {
        return res.json({
          source: 'fallback',
          reason: isQuotaExhausted() ? 'quota_cooldown' : 'no_key',
          message: 'Operating with verified rule-based OSINT synthesis engine.',
        });
      }

      // Context-optimized prompt strictly formatting high-relevance signals
      const signalsSummary = signals.map((s: any, idx: number) => ({
        index: idx + 1,
        id: s.properties?.id || s.id,
        title: s.properties?.title,
        date: s.properties?.date,
        module: s.properties?.module,
        domain: s.properties?.domain,
        subtheme: s.properties?.subtheme,
        location: s.properties?.location,
        location_type: s.properties?.location_type,
        geom_kind: s.properties?.geom_kind,
        coordinates: s.properties?.truth_coordinates || s.geometry?.coordinates || null,
        jitter: Boolean(s.properties?.jitter),
        horizon: s.properties?.horizon,
        confidence: s.properties?.confidence,
        details: s.properties?.Details || s.properties?.details || undefined,
        implication: s.properties?.Implication || s.properties?.implication || undefined,
        source: s.properties?.source_url,
      }));

      const prompt = `You are a Senior Strategic OSINT Intelligence Analyst synthesizing critical space infrastructure, low Earth orbit (LEO) telecommunications, spectrum regulatory filings, and geopolitical market access.

You have been provided with ${signals.length} high-stakeholder-relevance intelligence signals:
${JSON.stringify(signalsSummary, null, 2)}

Produce a high-level Strategic OSINT Intelligence Briefing in clean Markdown format with the following four mandatory sections:

### 1. Operational Executive Synthesis
A dense, rigorous 2-3 paragraph synthesis analyzing how these high-priority observations form a coherent strategic picture. Focus on the core macro trends, competitive tension, and sovereign market dynamics.

### 2. Multi-Domain Convergence Vectors
Identify 2 to 3 cross-domain convergence vectors where distinct domains intersect (e.g. Technological deployment velocity intersecting with Political/Regulatory clearance; or Economic commercial wholesale intersecting with Sovereign telecommunications monopolies). For each vector:
- **Vector Title & Category**
- **Detailed Convergence Thesis**
- **Correlated Signal IDs**

### 3. Strategic Sector Impacts
Break down specific implications into three key pillars:
- **Sovereign Telecommunications & Regional Gateways**
- **Orbital Launch Cadence & Heavy-Lift Economics**
- **Spectrum Governance & Frequency Protection**

### 4. Foresight & Decision Directives
Provide 3-4 concrete monitoring indicators and strategic recommendations for executive decision-makers over the next 30-90 days.

Maintain an objective, analytical, authoritative intelligence posture (IC directive / OSINT synthesis tone). Do not include conversational filler. Output pure Markdown.`;

      const result = await callGeminiWithResilience(prompt, false);

      if (!result) {
        return res.json({
          source: 'fallback',
          reason: isQuotaExhausted() ? 'quota_cooldown' : 'unavailable',
          message: 'Operating with verified rule-based OSINT synthesis engine.',
        });
      }

      // Cache successful briefing
      briefingCache = {
        hash: signalsHash,
        content: result.text,
        model: result.model,
      };

      return res.json({
        source: 'gemini',
        model: result.model,
        content: result.text,
      });
    } catch {
      return res.json({
        source: 'fallback',
        message: 'Switched to rule-based OSINT engine.',
      });
    }
  });

  // -------------------------------------------------------------
  // CONTACT POINT 2: Selected Signal Strategic OSINT Assessment Dossier
  // -------------------------------------------------------------
  app.post('/api/ai/dossier', async (req, res) => {
    try {
      if (!isAiEnabled) {
        return res.status(403).json({
          error: 'AI features are disabled by AI_ENABLED configuration.',
          source: 'disabled',
        });
      }

      const { signal } = req.body;

      if (!signal || !signal.properties) {
        return res.status(400).json({ error: 'Valid signal object required' });
      }

      const signalId = signal.properties?.id || signal.id;

      // Check cache first
      if (signalId && dossierCache.has(signalId)) {
        return res.json({
          source: 'gemini',
          model: 'gemini-3.8-flash',
          assessment: dossierCache.get(signalId),
        });
      }

      if (!ai || isQuotaExhausted()) {
        return res.json({
          source: 'fallback',
          reason: isQuotaExhausted() ? 'quota_cooldown' : 'no_key',
          message: 'Operating with verified rule-based OSINT assessment.',
        });
      }

      const p = signal.properties;
      const geom = signal.geometry;
      const details = p.Details || p.details;
      const implication = p.Implication || p.implication;

      const prompt = `You are an elite OSINT Intelligence Officer conducting a deep-dive tactical and strategic dossier assessment for the following validated signal:

- **Signal ID:** ${p.id}
- **Title:** ${p.title}
- **Date:** ${p.date}
- **Module:** ${p.module || 'N/A'}
- **Domain:** ${p.domain} (Subtheme: ${p.subtheme})
- **Location:** ${p.location} (Type: ${p.location_type}, Geom Kind: ${p.geom_kind || 'locality'}, ISO3: ${p.iso3 || 'N/A'}${p.jitter ? ', Marker is offset from country or city centre' : ''})
- **Truth Coordinates:** ${p.truth_coordinates || geom?.coordinates ? `Lon: ${(p.truth_coordinates || geom.coordinates)[0]}, Lat: ${(p.truth_coordinates || geom.coordinates)[1]}` : 'Awaiting Geolocation / No marker'}
- **Stakeholder Relevance:** ${p.stakeholder_relevance}
- **Strategic Horizon:** ${p.horizon}
- **Confidence Rating:** ${p.confidence}
${details ? `- **Operational Details:** ${details}` : ''}
${implication ? `- **Observed Strategic Implication:** ${implication}` : ''}
- **Primary Source:** ${p.source_url}

Provide a structured strategic OSINT assessment in JSON format with exactly the following four fields:
1. "situation_summary": 2-3 concise, fact-grounded sentences detailing the operational reality of this event.
2. "strategic_implications": A penetrating assessment of what this event implies for market dominance, regulatory precedent, or sovereign security.
3. "adversary_dynamics": How competitors, state incumbents, or geopolitical rivals will react or be impacted by this move.
4. "monitoring_indicators": An array of 3 specific leading indicators or regulatory filings to watch next.

Return ONLY a valid JSON object matching this schema:
{
  "situation_summary": "string",
  "strategic_implications": "string",
  "adversary_dynamics": "string",
  "monitoring_indicators": ["string", "string", "string"]
}`;

      const result = await callGeminiWithResilience(prompt, true);

      if (!result) {
        return res.json({
          source: 'fallback',
          reason: isQuotaExhausted() ? 'quota_cooldown' : 'unavailable',
          message: 'Operating with verified rule-based OSINT assessment.',
        });
      }

      let parsed = {};
      try {
        parsed = JSON.parse(result.text);
      } catch {
        parsed = {
          situation_summary: result.text,
        };
      }

      // Cache successful assessment
      if (signalId) {
        dossierCache.set(signalId, parsed);
      }

      return res.json({
        source: 'gemini',
        model: result.model,
        assessment: parsed,
      });
    } catch {
      return res.json({
        source: 'fallback',
        message: 'Switched to rule-based OSINT engine.',
      });
    }
  });

  // Mount Vite middleware in development or static files in production
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT} [mode: ${isProd ? 'production' : 'development'}]`);
  });
}

startServer();
