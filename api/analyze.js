function getClientIp(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
        return forwarded.split(',')[0].trim();
    }
    return req.socket?.remoteAddress || 'unknown';
}

async function sbFetch(path, options = {}) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
        throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor');
    }
    const resp = await fetch(`${url}/rest/v1/${path}`, {
        ...options,
        headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            Prefer: options.prefer || 'return=representation',
            ...(options.headers || {}),
        },
    });
    const text = await resp.text();
    return { ok: resp.ok, status: resp.status, data: text ? JSON.parse(text) : null };
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido' });
    }

    const ipAddress = getClientIp(req);
    const { licenseKey, deviceId, imageBase64, mimeType, asset, timeframe, notes } = req.body || {};
    const normalizedKey = String(licenseKey || '').trim().toUpperCase();
    const cleanDeviceId = String(deviceId || '').trim();

    if (!normalizedKey || !cleanDeviceId) {
        return res.status(401).json({ error: 'Se requiere una licencia válida y un dispositivo autorizado.' });
    }

    try {
        const found = await sbFetch(`licenses?key=eq.${encodeURIComponent(normalizedKey)}&limit=1`);
        const license = Array.isArray(found.data) ? found.data[0] : null;

        if (!license || license.status !== 'active') {
            return res.status(403).json({ error: 'Licencia inválida o revocada.' });
        }
        if (license.expires_at && Date.now() > new Date(license.expires_at).getTime()) {
            return res.status(403).json({ error: 'La licencia ha caducado.' });
        }

        const devRes = await sbFetch(
            `sessions_devices?license_id=eq.${encodeURIComponent(license.id)}&device_id=eq.${encodeURIComponent(cleanDeviceId)}&limit=1`
        );
        const dev = Array.isArray(devRes.data) ? devRes.data[0] : null;
        if (!dev || dev.is_blocked) {
            return res.status(403).json({ error: 'Dispositivo no autorizado o bloqueado.' });
        }

        await sbFetch(`sessions_devices?id=eq.${encodeURIComponent(dev.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ ip_address: ipAddress, last_seen_at: new Date().toISOString() }),
        });

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(500).json({ error: 'Falta GEMINI_API_KEY en el servidor' });
        }

        const prompt = `Eres un analista técnico institucional. Analiza esta gráfica de ${asset || 'activo'} en temporalidad ${timeframe || '4H'}.
Notas del operador: ${notes || 'Ninguna'}.
Responde SOLO en JSON válido con esta estructura exacta (sin markdown):
{
  "bias": "BUY" | "SELL" | "WAIT",
  "entry": number,
  "stopLoss": number,
  "tp1": number,
  "tp2": number,
  "confidence": number,
  "summary": "Explicación concisa en español de la estructura, liquidez y riesgo"
}`;

        const parts = [{ text: prompt }];
        if (imageBase64) {
            parts.push({
                inlineData: {
                    mimeType: mimeType || 'image/png',
                    data: imageBase64.replace(/^data:image\/\w+;base64,/, ''),
                },
            });
        }

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts }],
                    generationConfig: { responseMimeType: 'application/json' },
                }),
            }
        );

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(rawText);

        await sbFetch('activity_logs', {
            method: 'POST',
            body: JSON.stringify({
                license_id: license.id,
                license_key: normalizedKey,
                device_id: cleanDeviceId,
                ip_address: ipAddress,
                action: 'analyze_chart',
                detail: `${asset || 'Activo'} (${timeframe || '4H'}) -> ${parsed.bias || 'WAIT'}`,
            }),
        });

        return res.status(200).json(parsed);
    } catch (err) {
        return res.status(500).json({ error: 'Error analizando la gráfica', detail: err.message });
    }
}