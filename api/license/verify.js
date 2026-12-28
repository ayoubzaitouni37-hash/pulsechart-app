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

async function logActivity({ licenseId = null, licenseKey = '', deviceId = '', ipAddress = '', action, detail = '' }) {
    try {
        await sbFetch('activity_logs', {
            method: 'POST',
            body: JSON.stringify({
                license_id: licenseId,
                license_key: licenseKey,
                device_id: deviceId,
                ip_address: ipAddress,
                action,
                detail,
            }),
        });
    } catch {
        // No bloquear por fallo de log
    }
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido' });
    }

    const ipAddress = getClientIp(req);
    const userAgent = String(req.headers['user-agent'] || 'unknown').slice(0, 240);
    const { key, deviceId } = req.body || {};
    const normalizedKey = String(key || '').trim().toUpperCase();
    const cleanDeviceId = String(deviceId || '').trim();

    if (!normalizedKey || !cleanDeviceId) {
        return res.status(400).json({ valid: false, error: 'Introduce una clave y un identificador de dispositivo.' });
    }

    try {
        const found = await sbFetch(`licenses?key=eq.${encodeURIComponent(normalizedKey)}&limit=1`);
        const license = Array.isArray(found.data) ? found.data[0] : null;

        if (!license) {
            await logActivity({ licenseKey: normalizedKey, deviceId: cleanDeviceId, ipAddress, action: 'redeem_fail', detail: 'Clave inexistente' });
            return res.status(401).json({ valid: false, error: 'No existe ninguna licencia con esa clave.' });
        }

        if (license.status !== 'active') {
            await logActivity({ licenseId: license.id, licenseKey: normalizedKey, deviceId: cleanDeviceId, ipAddress, action: 'redeem_fail', detail: 'Clave revocada' });
            return res.status(403).json({ valid: false, error: 'Esta clave está revocada o inactiva.' });
        }

        if (license.expires_at && Date.now() > new Date(license.expires_at).getTime()) {
            await logActivity({ licenseId: license.id, licenseKey: normalizedKey, deviceId: cleanDeviceId, ipAddress, action: 'redeem_fail', detail: 'Clave caducada' });
            return res.status(403).json({ valid: false, error: 'Esta licencia ya ha caducado.' });
        }

        const devicesRes = await sbFetch(`sessions_devices?license_id=eq.${encodeURIComponent(license.id)}`);
        const devices = Array.isArray(devicesRes.data) ? devicesRes.data : [];
        const existingDevice = devices.find((d) => d.device_id === cleanDeviceId);

        if (existingDevice?.is_blocked) {
            await logActivity({ licenseId: license.id, licenseKey: normalizedKey, deviceId: cleanDeviceId, ipAddress, action: 'device_limit', detail: 'Dispositivo bloqueado por admin' });
            return res.status(403).json({ valid: false, error: 'Este dispositivo ha sido bloqueado para esta clave.' });
        }

        if (!existingDevice && devices.length >= Number(license.max_devices || 1)) {
            await logActivity({ licenseId: license.id, licenseKey: normalizedKey, deviceId: cleanDeviceId, ipAddress, action: 'device_limit', detail: `Límite de ${license.max_devices} dispositivo(s) alcanzado` });
            return res.status(403).json({
                valid: false,
                error: `Esta clave ya alcanzó su límite de ${license.max_devices} dispositivo(s).`,
            });
        }

        if (existingDevice) {
            await sbFetch(`sessions_devices?id=eq.${encodeURIComponent(existingDevice.id)}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    ip_address: ipAddress,
                    user_agent: userAgent,
                    last_seen_at: new Date().toISOString(),
                }),
            });
        } else {
            await sbFetch('sessions_devices', {
                method: 'POST',
                body: JSON.stringify({
                    license_id: license.id,
                    device_id: cleanDeviceId,
                    ip_address: ipAddress,
                    user_agent: userAgent,
                    is_blocked: false,
                    last_seen_at: new Date().toISOString(),
                }),
            });
        }

        await logActivity({
            licenseId: license.id,
            licenseKey: normalizedKey,
            deviceId: cleanDeviceId,
            ipAddress,
            action: 'redeem_ok',
            detail: `Acceso concedido (${userAgent.slice(0, 70)})`,
        });

        return res.status(200).json({
            valid: true,
            license: {
                id: license.id,
                key: license.key,
                label: license.label,
                durationAmount: license.duration_amount,
                durationUnit: license.duration_unit,
                expiresAt: license.expires_at ? new Date(license.expires_at).getTime() : null,
                maxDevices: license.max_devices,
            },
        });
    } catch (err) {
        return res.status(500).json({ valid: false, error: err.message });
    }
}