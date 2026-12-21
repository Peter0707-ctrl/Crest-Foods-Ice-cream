import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 3000;

// Ephemeral per-boot HMAC key (or persistent secret via Railway env var CHALLENGE_SECRET)
const HMAC_SECRET = process.env.CHALLENGE_SECRET || crypto.randomBytes(32).toString('hex');
// Server-side WhatsApp destination (override in Railway Variables with WHATSAPP_NUMBER)
const WHATSAPP_NUMBER = (process.env.WHATSAPP_NUMBER || '255700000000').replace(/\D/g, '');

// Allowed catalog IDs (server-side source of truth to prevent tampered orders)
const ALLOWED_PRODUCT_IDS = new Set([
  'ic-crest-swirl',
  'ic-vanilla-bean',
  'ic-dark-cocoa',
  'ic-mango-passion',
  'ic-salted-caramel',
  'ic-berry-cream',
  'pc-cookies-cream',
  'pc-strawberry-shortcake',
  'pc-birthday-cake',
  'pc-salted-caramel',
  'pc-zebra-chocolate',
  'pc-savory-duo',
]);

const ALLOWED_INQUIRY_TYPES = new Set([
  'Wedding / Private Event Cart',
  'Corporate Pop-Up & Gift Tins',
  'Hotel, Cinema or Retail Wholesale',
  'Home Delivery / Custom Flavor Tubs',
]);

// Known automated bot / scraper User-Agents blocked from order & inquiry endpoints
const BOT_UA_REGEX =
  /\b(curl|wget|python-requests|python-urllib|httpx|aiohttp|scrapy|httpclient|go-http-client|java\/|libwww-perl|headlesschrome|puppeteer|playwright|selenium|phantomjs|bot|spider|crawler|postmanruntime)\b/i;

// Replay-protection store for consumed single-use challenge nonces (nonce -> expiresAt)
const usedNonces = new Map();
// Server-side IP rate-limit buckets (key -> timestamps[])
const ipRateBuckets = new Map();

// Periodic cleanup to prevent memory exhaustion (DoS protection)
setInterval(() => {
  const now = Date.now();
  for (const [nonce, exp] of usedNonces.entries()) {
    if (exp <= now) usedNonces.delete(nonce);
  }
  for (const [key, timestamps] of ipRateBuckets.entries()) {
    const fresh = timestamps.filter((t) => now - t < 15 * 60_000);
    if (fresh.length === 0) ipRateBuckets.delete(key);
    else ipRateBuckets.set(key, fresh);
  }
}, 60_000).unref();

const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '0',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Origin-Agent-Cluster': '?1',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.xml']);

function applySecurityHeaders(req, res) {
  for (const [key, value] of Object.entries(BASE_SECURITY_HEADERS)) {
    res.setHeader(key, value);
  }
  const host = (req.headers.host || '').toLowerCase();
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  if (isLocal) {
    res.setHeader('Strict-Transport-Security', 'max-age=0');
    res.setHeader('Content-Security-Policy', PROD_CSP.replace('; upgrade-insecure-requests', ''));
  } else {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    res.setHeader('Content-Security-Policy', PROD_CSP);
  }
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function checkIpRateLimit(bucketKey, maxHits, windowMs) {
  const now = Date.now();
  const prev = ipRateBuckets.get(bucketKey) || [];
  const recent = prev.filter((ts) => now - ts < windowMs);
  if (recent.length >= maxHits) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
    return { allowed: false, retryAfter };
  }
  recent.push(now);
  ipRateBuckets.set(bucketKey, recent);
  return { allowed: true, retryAfter: 0 };
}

function sanitizeText(val, maxLen = 160) {
  if (typeof val !== 'string') return '';
  let clean = '';
  for (let i = 0; i < val.length; i++) {
    const c = val.charCodeAt(i);
    if ((c >= 32 && c <= 126) || c >= 160) clean += val[i];
  }
  return clean
    .replace(/<[^>]*>/g, '')
    .replace(/\b(?:javascript|vbscript|data)\s*:/gi, '')
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizePhone(val) {
  if (typeof val !== 'string') return '';
  return val.replace(/[^\d+\-\s()]/g, '').trim().slice(0, 24);
}

function isValidPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function isSameOriginRequest(req) {
  const host = (req.headers.host || '').toLowerCase();
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === host;
    } catch {
      return false;
    }
  }
  if (referer) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      return refHost === host;
    } catch {
      return false;
    }
  }
  // Reject POST requests with neither Origin nor Referer (blocks raw scripted POST bots)
  return false;
}

function isSuspiciousBot(req) {
  const ua = req.headers['user-agent'];
  if (!ua || typeof ua !== 'string' || ua.trim().length < 12) return true;
  return BOT_UA_REGEX.test(ua);
}

function signChallengePayload(payloadB64) {
  return crypto.createHmac('sha256', HMAC_SECRET).update(payloadB64).digest('base64url');
}

function issueHumanChallenge(clientIp) {
  const a = crypto.randomInt(2, 10);
  const b = crypto.randomInt(2, 10);
  const nonce = crypto.randomBytes(12).toString('base64url');
  const issuedAt = Date.now();
  const expiresAt = issuedAt + 5 * 60_000; // 5 minutes
  const ipHash = crypto.createHash('sha256').update(clientIp + HMAC_SECRET).digest('base64url').slice(0, 16);

  const payload = { n: nonce, ans: a + b, iat: issuedAt, exp: expiresAt, iph: ipHash };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = signChallengePayload(payloadB64);

  return {
    question: `${a} + ${b}`,
    token: `${payloadB64}.${sig}`,
    expiresAt,
  };
}

function verifyHumanChallenge(token, userAnswer, clientIp) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, reason: 'Missing verification token. Please refresh and try again.' };
  }
  const [payloadB64, providedSig] = token.split('.');
  if (!payloadB64 || !providedSig) {
    return { ok: false, reason: 'Invalid verification token.' };
  }

  const expectedSig = signChallengePayload(payloadB64);
  const aBuf = Buffer.from(providedSig);
  const bBuf = Buffer.from(expectedSig);
  if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
    return { ok: false, reason: 'Verification signature failed.' };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'Corrupted verification token.' };
  }

  const now = Date.now();
  if (typeof payload.exp !== 'number' || now > payload.exp) {
    return { ok: false, reason: 'Verification expired. Please solve the new check.' };
  }

  // Minimum human dwell time (2 seconds) blocks instant automated bot submissions
  if (typeof payload.iat !== 'number' || now - payload.iat < 2000) {
    return { ok: false, reason: 'Submission was too fast. Please take a moment and retry.' };
  }

  // Bind token to client IP hash
  const expectedIpHash = crypto
    .createHash('sha256')
    .update(clientIp + HMAC_SECRET)
    .digest('base64url')
    .slice(0, 16);
  if (payload.iph !== expectedIpHash) {
    return { ok: false, reason: 'Session mismatch. Please refresh verification.' };
  }

  // Replay protection: each challenge token can only be used ONCE
  if (usedNonces.has(payload.n)) {
    return { ok: false, reason: 'Verification already used. Please solve the new check.' };
  }

  const parsedAns = Number.parseInt(String(userAnswer ?? '').trim(), 10);
  if (!Number.isFinite(parsedAns) || parsedAns !== payload.ans) {
    return { ok: false, reason: 'Incorrect verification answer. Please try again.' };
  }

  usedNonces.set(payload.n, payload.exp);
  return { ok: true };
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', () => reject(new Error('READ_ERROR')));
  });
}

function pipeStreamSafely(stream, res) {
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy();
  });
  stream.on('error', () => {
    if (!res.writableEnded) res.end();
  });
  stream.pipe(res);
}

function serveFile(req, res, filePath, stat) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.setHeader('Content-Type', contentType);

  if (filePath.includes(`${path.sep}assets${path.sep}`)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (ext === '.html') {
    res.setHeader('Cache-Control', 'no-cache');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=86400');
  }

  const range = req.headers.range;
  if (range && ext === '.mp4') {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = Number.parseInt(parts[0], 10);
    const end = parts[1] ? Number.parseInt(parts[1], 10) : stat.size - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    pipeStreamSafely(fs.createReadStream(filePath, { start, end }), res);
    return;
  }

  const acceptEncoding = req.headers['accept-encoding'] || '';
  if (COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('gzip') && req.method === 'GET') {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.writeHead(200);
    const raw = fs.createReadStream(filePath);
    const gzip = zlib.createGzip({ level: 6 });
    res.on('close', () => {
      if (!raw.destroyed) raw.destroy();
      if (!gzip.destroyed) gzip.destroy();
    });
    raw.pipe(gzip).pipe(res);
    return;
  }

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Length', stat.size);
  res.writeHead(200);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  pipeStreamSafely(fs.createReadStream(filePath), res);
}

async function handleApiRequest(req, res, rawUrl) {
  const clientIp = getClientIp(req);

  // 1. Issue signed human-verification challenge
  if (rawUrl === '/api/challenge' && req.method === 'GET') {
    const rate = checkIpRateLimit(`chal:${clientIp}`, 30, 10 * 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfter));
      return sendJson(res, 429, { error: 'Too many requests. Please wait a moment.' });
    }
    return sendJson(res, 200, issueHumanChallenge(clientIp));
  }

  // 2. Verified Anti-Bot Order Gateway
  if (rawUrl === '/api/order' && req.method === 'POST') {
    if (!isSameOriginRequest(req)) {
      return sendJson(res, 403, { error: 'Cross-origin request blocked.' });
    }
    if (isSuspiciousBot(req)) {
      return sendJson(res, 403, { error: 'Automated requests are not permitted.' });
    }
    const rate = checkIpRateLimit(`order:${clientIp}`, 5, 10 * 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfter));
      return sendJson(res, 429, {
        error: `Order limit reached. Please wait ${rate.retryAfter} seconds before placing another order.`,
      });
    }

    let body;
    try {
      body = await readJsonBody(req, 8192);
    } catch (err) {
      return sendJson(res, err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, {
        error: 'Invalid order payload.',
      });
    }

    // Honeypot trap
    if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
      return sendJson(res, 403, { error: 'Bot submission blocked.' });
    }

    // Server-side HMAC challenge + dwell time + replay check
    const check = verifyHumanChallenge(body.challengeToken, body.challengeAnswer, clientIp);
    if (!check.ok) {
      return sendJson(res, 400, { error: check.reason, refreshChallenge: true });
    }

    // Validate customer details
    const name = sanitizeText(body.name, 80);
    const phone = sanitizePhone(body.phone);
    const fulfillment = body.fulfillment === 'pickup' ? 'pickup' : 'delivery';
    const location = sanitizeText(body.location, 140);
    const notes = sanitizeText(body.notes, 220);

    if (name.length < 2) {
      return sendJson(res, 400, { error: 'Please enter your full name.' });
    }
    if (!isValidPhone(phone)) {
      return sendJson(res, 400, { error: 'Please enter a valid phone / WhatsApp number.' });
    }
    if (fulfillment === 'delivery' && location.length < 3) {
      return sendJson(res, 400, { error: 'Please enter your delivery area or landmark.' });
    }

    // Validate items against server-side catalog allowlist
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 20) {
      return sendJson(res, 400, { error: 'Your basket is empty or exceeds maximum items.' });
    }

    const verifiedItems = [];
    for (const item of body.items) {
      if (!item || !ALLOWED_PRODUCT_IDS.has(item.productId)) {
        return sendJson(res, 400, { error: 'Invalid product detected in basket.' });
      }
      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
        return sendJson(res, 400, { error: 'Invalid item quantity.' });
      }
      verifiedItems.push({
        name: sanitizeText(item.productName, 80),
        variant: sanitizeText(item.variantLabel, 80),
        quantity: qty,
      });
    }

    const orderRef = `CREST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const lines = [
      `Hello *Crest Food & Beverage*! Verified Order *#${orderRef}*:`,
      '',
      ...verifiedItems.map((it, idx) => `${idx + 1}. *${it.name}* (${it.variant}) x${it.quantity}`),
      '',
      `*Mode:* ${fulfillment === 'delivery' ? 'Chilled Delivery' : 'Parlour Pickup'}`,
      `*Name:* ${name}`,
      `*Phone:* ${phone}`,
      location ? `*Address / Area:* ${location}` : '',
      notes ? `*Notes:* ${notes}` : '',
    ].filter(Boolean);

    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      lines.join('\n').slice(0, 1800)
    )}`;

    return sendJson(res, 200, { ok: true, orderRef, whatsappUrl });
  }

  // 3. Verified Anti-Bot Inquiry Gateway
  if (rawUrl === '/api/inquiry' && req.method === 'POST') {
    if (!isSameOriginRequest(req)) {
      return sendJson(res, 403, { error: 'Cross-origin request blocked.' });
    }
    if (isSuspiciousBot(req)) {
      return sendJson(res, 403, { error: 'Automated requests are not permitted.' });
    }
    const rate = checkIpRateLimit(`inq:${clientIp}`, 5, 10 * 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfter));
      return sendJson(res, 429, {
        error: `Too many inquiries. Please wait ${rate.retryAfter} seconds.`,
      });
    }

    let body;
    try {
      body = await readJsonBody(req, 8192);
    } catch (err) {
      return sendJson(res, err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, {
        error: 'Invalid inquiry payload.',
      });
    }

    if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
      return sendJson(res, 403, { error: 'Bot submission blocked.' });
    }

    const check = verifyHumanChallenge(body.challengeToken, body.challengeAnswer, clientIp);
    if (!check.ok) {
      return sendJson(res, 400, { error: check.reason, refreshChallenge: true });
    }

    const name = sanitizeText(body.name, 80);
    const phone = sanitizePhone(body.phone);
    const email = sanitizeText(body.email, 120);
    const inquiryType = ALLOWED_INQUIRY_TYPES.has(body.inquiryType)
      ? body.inquiryType
      : 'Wedding / Private Event Cart';
    const date = sanitizeText(body.date, 20);
    const guests = sanitizeText(body.guests, 60);
    const message = sanitizeText(body.message, 450);

    if (name.length < 2 || !isValidPhone(phone) || message.length < 3) {
      return sendJson(res, 400, { error: 'Please complete all required fields validly.' });
    }

    const inquiryRef = `INQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const lines = [
      `Hello *Crest Food & Beverage* Concierge! Verified Inquiry *#${inquiryRef}*:`,
      `*Inquiry Type:* ${inquiryType}`,
      `*Name:* ${name}`,
      `*Phone:* ${phone}`,
      email ? `*Email:* ${email}` : '',
      date ? `*Preferred Date:* ${date}` : '',
      guests ? `*Guests / Volume:* ${guests}` : '',
      `*Details:* ${message}`,
    ].filter(Boolean);

    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      lines.join('\n').slice(0, 1800)
    )}`;

    return sendJson(res, 200, { ok: true, inquiryRef, whatsappUrl });
  }

  return sendJson(res, 404, { error: 'API endpoint not found.' });
}

const server = http.createServer((req, res) => {
  applySecurityHeaders(req, res);

  const rawUrl = (req.url || '/').split('?')[0];

  if (rawUrl === '/healthz') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  if (rawUrl.startsWith('/api/')) {
    handleApiRequest(req, res, rawUrl).catch(() => {
      if (!res.writableEnded) {
        sendJson(res, 500, { error: 'Internal server error.' });
      }
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let decodedPath = '/';
  try {
    decodedPath = decodeURIComponent(rawUrl);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (decodedPath.split('/').some((segment) => segment.startsWith('.') && segment.length > 1)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const cleanRel = decodedPath.replace(/^[/\\]+/, '');
  const candidatePath = path.resolve(DIST_DIR, cleanRel);

  if (!candidatePath.startsWith(DIST_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(candidatePath)) {
    const stat = fs.statSync(candidatePath);
    if (stat.isFile()) {
      serveFile(req, res, candidatePath, stat);
      return;
    }
  }

  const indexPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    const indexStat = fs.statSync(indexPath);
    serveFile(req, res, indexPath, indexStat);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

// Slowloris & connection-exhaustion hardening
server.headersTimeout = 10_000;
server.requestTimeout = 15_000;
server.keepAliveTimeout = 5_000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Crest Foods & Ice Cream hardened server listening on http://0.0.0.0:${PORT}`);
});
