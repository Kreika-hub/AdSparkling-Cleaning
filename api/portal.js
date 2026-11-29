import { createClient } from '@supabase/supabase-js';

function normalizePhone(rawPhone) {
  if (!rawPhone) return null;
  let digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    digits = digits.slice(1);
  }
  if (digits.length !== 10) {
    return null;
  }
  return digits;
}

export default async function handler(req, res) {
  // CORS restringido por variable de entorno
  const origin = req.headers.origin;
  const allowedOriginsEnv = process.env.ALLOWED_ORIGINS;
  if (allowedOriginsEnv && origin) {
    const allowedList = allowedOriginsEnv.split(',').map(o => o.trim()).filter(Boolean);
    if (allowedList.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
  }

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'server misconfigured' });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // REGLA DE SEGURIDAD ESTRICTA:
  // Ninguna consulta o modificación de datos privados (GET o POST) se autoriza
  // basándose únicamente en el número de teléfono o parámetros controlados por el cliente.
  // Hasta que se establezca la sesión segura (Etapa C), el acceso a datos privados
  // queda bloqueado con una respuesta uniforme sin revelar existencia de cuentas.
  return res.status(401).json({ error: 'Autenticación requerida' });
}
