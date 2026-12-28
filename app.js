'use strict';

const PROFILE_SCHEMA = 1;
const EMPTY_PROFILE = Object.freeze({
  name: '',
  blood: '',
  allergy: '',
  conditions: '',
  hospital: '',
  contact1Name: '',
  contact1Phone: '',
  contact2Name: '',
  contact2Phone: '',
  address: '',
  memo: ''
});

// A tab can confirm only fields it has actually seen. Preserve unrelated
// changes and keep other tabs' unfinished edits out of the output.
function mergeCard(base, next, remote, pending, save) {
  const result = { ...remote };
  const draft = new Set(pending);
  for (const key of Object.keys(EMPTY_PROFILE)) {
    if (next[key] !== base[key]) {
      if (remote[key] !== base[key] && remote[key] !== next[key]) return null;
      result[key] = next[key];
      draft.add(key);
    }
    if (save && result[key] === next[key]) draft.delete(key);
  }
  return { result, pending: [...draft] };
}

function sanitizeProfile(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.schemaVersion !== undefined && raw.schemaVersion !== PROFILE_SCHEMA) return null;
  const clean = {};
  let hasAny = false;
  for (const key of Object.keys(EMPTY_PROFILE)) {
    const val = typeof raw[key] === 'string' ? raw[key].trim().slice(0, 260) : '';
    clean[key] = val;
    if (val) hasAny = true;
  }
  return hasAny ? clean : null;
}

const ID_PATTERN = /(?<![A-Za-z0-9])[A-Za-z][1289]\d{8}(?![0-9])/;
const ID_CHECK_FIELDS = ['name', 'allergy', 'conditions', 'hospital', 'contact1Name', 'contact2Name', 'address', 'memo'];

function findIdPatternFields(profile) {
  if (!profile || typeof profile !== 'object') return [];
  return ID_CHECK_FIELDS.filter(key => ID_PATTERN.test(String(profile[key] || '')));
}

function hasIdPattern(profile) {
  return findIdPatternFields(profile).length > 0;
}

function utf8ByteLength(str) {
  let bytes = 0;
  for (const ch of String(str || '')) {
    const cp = ch.codePointAt(0);
    bytes += cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4;
  }
  return bytes;
}

function trimByChars(str, maxChars) {
  const s = String(str || '').trim();
  if (!s) return '';
  const chars = [...s];
  return chars.length > maxChars ? chars.slice(0, Math.max(1, maxChars - 1)).join('') + '…' : s;
}

function buildQrPayload(profile, t) {
  // Keep QR compact (<= ~260 UTF-8 bytes) so 132px screen & 17mm print scan reliably; omit non-emergency memo.
  const lines = ['SOS CARD'];
  if (profile.name) lines.push(`N: ${trimByChars(profile.name, 24)}`);
  if (profile.blood) lines.push(`B: ${trimByChars(profile.blood, 8)}`);
  if (profile.allergy) lines.push(`A: ${trimByChars(profile.allergy, 36)}`);
  if (profile.conditions) lines.push(`C: ${trimByChars(profile.conditions, 42)}`);
  if (profile.hospital) lines.push(`H: ${trimByChars(profile.hospital, 28)}`);
  const c1 = [trimByChars(profile.contact1Name, 14), trimByChars(profile.contact1Phone, 18)].filter(Boolean).join(' ');
  const c2 = [trimByChars(profile.contact2Name, 14), trimByChars(profile.contact2Phone, 18)].filter(Boolean).join(' ');
  if (c1) lines.push(`ICE1: ${c1}`);
  if (c2) lines.push(`ICE2: ${c2}`);
  if (profile.address) lines.push(`LOC: ${trimByChars(profile.address, 42)}`);
  if (lines.length === 1) lines.push(t?.noneRecorded || '-');

  const maxBytes = 260;
  let full = lines.join('\n');
  if (utf8ByteLength(full) <= maxBytes) return full;
  let out = '';
  for (const ch of full) {
    if (utf8ByteLength(out + ch + '…') > maxBytes) return out + '…';
    out += ch;
  }
  return out;
}

function cleanDialNumber(phone) {
  const raw = String(phone || '').trim().replace(/\s+ext\.?$/i, '');
  if (!/^\+?(?:\d|\(\d+\))(?:[ .-]?(?:\d|\(\d+\)))*$/.test(raw)) return '';
  const digits = raw.replace(/[^0-9+]/g, '');
  return /^\+?\d{3,15}$/.test(digits) ? digits : '';
}

function truncateCanvasText(ctx, text, maxWidth) {
  const str = String(text || '').trim();
  if (!str) return '';
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ellipsis = '…';
  let out = '';
  for (const ch of str) {
    if (ctx.measureText(out + ch + ellipsis).width > maxWidth) {
      return (out || ch) + ellipsis;
    }
    out += ch;
  }
  return str;
}

function wrapCanvasLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    // Tokenize keeping ASCII word runs intact so English medication names are not split mid-word.
    const tokens = trimmed.match(/[A-Za-z0-9][A-Za-z0-9'’._+-]*|\s+|./gu) || [];
    let line = '';
    for (const tok of tokens) {
      if (/^\s+$/.test(tok)) {
        if (line && ctx.measureText(line + ' ').width <= maxWidth) line += ' ';
        continue;
      }
      const candidate = line + tok;
      if (!line || ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
      } else if (ctx.measureText(tok).width <= maxWidth) {
        lines.push(line.trimEnd());
        line = tok;
      } else {
        // Single token wider than maxWidth: break by character.
        for (const ch of tok) {
          if (line && ctx.measureText(line + ch).width > maxWidth) {
            lines.push(line.trimEnd());
            line = ch;
          } else {
            line += ch;
          }
        }
      }
    }
    if (line.trim()) lines.push(line.trimEnd());
  }
  return lines;
}

if (typeof module !== 'undefined') {
  module.exports = {
    PROFILE_SCHEMA, EMPTY_PROFILE, sanitizeProfile, hasIdPattern, findIdPatternFields,
    buildQrPayload, cleanDialNumber, truncateCanvasText, wrapCanvasLines, mergeCard
  };
}

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const langKey = 'sos-card.language';
  const profileKey = 'sos-card.profile.v1' + (location.protocol === 'file:' ? ':' + location.pathname : '');
  const language = el('language');
  const helpDialog = el('helpDialog');
  const qrDialog = el('qrDialog');
  const toastEl = el('toast');

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(langKey)); } catch {}

  let activeMode = 'view';
  let activeSub = 'taxi';
  let lockTheme = 'light';
  let showClockOverlay = true;
  let wakeLock = null;
  let wakeActive = false;
  let wakeRequesting = false;
  let wakeBeforeDriver = false;
  let driverRotated = false;
  // The example is a read-only view. Only real input ever enters profile.
  let isSample = true;
  let confirmed = false;
  let legacy = false;
  const canOutput = () => !isSample && confirmed && !legacy;
  const needsReview = () => !isSample && !confirmed && Object.values(profile).some(Boolean);
  const invalidPhone = () => [profile.contact1Phone, profile.contact2Phone]
    .some(phone => phone && !cleanDialNumber(phone));
  let toastTimer = null;
  let undoTimer = null;
  let pendingEditAction = null;
  let lastClearedSnapshot = null;
  let profile = { ...EMPTY_PROFILE };
  let baseline = { ...EMPTY_PROFILE };
  let baselineRaw = null;
  let generation = '';
  let conflict = false;
  let queued = 0;

  el('version').textContent = RELEASE;
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function currentMessages() {
    return messages[currentLang()] || messages.en;
  }

  function sampleFor(t) {
    return {
      name: t.sampleName,
      blood: t.sampleBlood,
      allergy: t.sampleAllergy,
      conditions: t.sampleConditions,
      hospital: t.sampleHospital,
      contact1Name: t.sampleC1Name,
      contact1Phone: t.sampleC1Phone,
      contact2Name: t.sampleC2Name,
      contact2Phone: t.sampleC2Phone,
      address: t.sampleAddress,
      memo: t.sampleMemo
    };
  }

  function loadStoredProfile() {
    let raw = null;
    try { raw = localStorage.getItem(profileKey); } catch {}
    baselineRaw = raw;
    baseline = { ...EMPTY_PROFILE };
    profile = { ...EMPTY_PROFILE };
    isSample = !raw;
    confirmed = legacy = false;
    generation = '';
    if (raw) {
      try {
        const obj = JSON.parse(raw);
        generation = obj?.generation || '';
        if (obj && typeof obj === 'object' && obj.schemaVersion === PROFILE_SCHEMA && obj.cleared === true) {
          profile = { ...EMPTY_PROFILE };
          isSample = false;
          return;
        }
        const parsed = sanitizeProfile(obj);
        if (parsed) {
          profile = parsed;
          baseline = { ...parsed };
          legacy = obj.legacy === true || typeof obj.confirmed !== 'boolean';
          confirmed = !legacy && obj.confirmed === true;
          isSample = false;
          return;
        }
      } catch {}
    }
  }

  function writeCard(next, action, restore) {
    const raw = localStorage.getItem(profileKey);
    let stored;
    try { stored = JSON.parse(raw); } catch { stored = null; }
    const remote = sanitizeProfile(stored) || { ...EMPTY_PROFILE };
    const replace = action === 'clear' || action === 'undo';
    if ((stored?.generation || '') !== generation || (baselineRaw && !raw) ||
        (replace && raw !== baselineRaw) || (legacy && raw !== baselineRaw)) return null;
    const save = action === 'save';
    const pending = Array.isArray(stored?.pending) ? stored.pending :
      stored && !stored.confirmed ? Object.keys(remote).filter(k => remote[k]) : [];
    const merged = replace ? { result: next, pending: restore?.pending || [] } :
      mergeCard(baseline, next, remote, pending, save);
    if (!merged) return null;
    const any = Object.values(merged.result).some(Boolean);
    const approved = any && (restore ? restore.confirmed : save && !merged.pending.length);
    const old = any && !approved && (restore ? restore.legacy : legacy);
    const epoch = replace || !any ? (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random()) : generation;
    const revision = (Number.isSafeInteger(stored?.revision) ? stored.revision : 0) + 1;
    const payload = { schemaVersion: PROFILE_SCHEMA, ...merged.result, confirmed: approved, revision,
      legacy: old, generation: epoch, pending: merged.pending };
    if (!any) payload.cleared = true;
    const text = JSON.stringify(payload);
    try {
      localStorage.setItem(profileKey, text);
    } catch (error) {
      throw new Error('Card storage unavailable', { cause: error });
    }
    // A stale form must not gain permission to clear unseen fields.
    baseline = { ...next };
    if (Object.keys(EMPTY_PROFILE).every(k => next[k] === merged.result[k])) baselineRaw = text;
    generation = epoch;
    return payload;
  }

  async function persistProfile(next, action, restore) {
    queued++;
    const run = async () => {
      if (conflict) return null;
      // A renderer may still have an older storage snapshot when the previous
      // writer releases the lock. Check its short-lived revision marker first.
      if (!await storageCaughtUp()) return null;
      const payload = writeCard(next, action, restore);
      if (payload) await announceRevision(payload.revision);
      return payload;
    };
    try {
      const payload = navigator.locks?.request ? await navigator.locks.request(profileKey, run)
        : conflict ? null : writeCard(next, action, restore);
      if (!payload) {
        conflict = true;
        confirmed = false;
        el('cardConflict').hidden = false;
        el('saveStatusText').textContent = currentMessages().conflict;
        showToast(currentMessages().conflict);
        renderViews();
        return false;
      }
      if (action !== 'draft') {
        loadStoredProfile();
        isSample = false;
      }
      return true;
    } catch {
      el('saveStatusText').textContent = currentMessages().storeError;
      showToast(currentMessages().storeError);
      return false;
    } finally { queued--; }
  }

  const marker = profileKey + ':revision:';
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  function announceRevision(revision) {
    return new Promise((resolve, reject) => {
      navigator.locks.request(marker + revision, { mode:'shared' }, async () => {
        resolve();
        await delay(1000);
      }).catch(reject);
    });
  }
  async function storageCaughtUp() {
    const { held } = await navigator.locks.query();
    const latest = Math.max(0, ...held.filter(x => x.name.startsWith(marker))
      .map(x => Number(x.name.slice(marker.length))));
    if (!latest) return true;
    for (let i = 0; i < 8; i++) {
      const raw = localStorage.getItem(profileKey);
      try {
        if (raw && JSON.parse(raw)?.revision >= latest) return true;
      } catch {
        return false;
      }
      await delay(8);
    }
    return false;
  }

  function showToast(text) {
    clearTimeout(toastTimer);
    toastEl.textContent = text;
    toastEl.hidden = false;
    try { toastEl.showPopover?.(); } catch {}
    toastTimer = setTimeout(() => {
      try { toastEl.hidePopover?.(); } catch {}
      toastEl.hidden = true;
    }, 2200);
  }

  function dialPhone(phone) {
    const clean = cleanDialNumber(phone);
    if (!clean) return;
    location.assign('tel:' + clean);
  }

  function buildContactButtons(container, items) {
    container.replaceChildren();
    for (const item of items) {
      if (!item.phone && !item.name) continue;
      const callable = canOutput() && cleanDialNumber(item.phone);
      const btn = document.createElement(callable ? 'button' : 'div');
      if (callable) btn.type = 'button';
      btn.className = callable ? 'call-btn' : 'contact-text';
      const num = document.createElement('strong');
      num.dir = 'ltr';
      num.textContent = item.phone || '-';
      const cap = document.createElement('span');
      cap.textContent = item.name || currentMessages().lblContacts;
      btn.append(num, cap);
      if (callable) btn.onclick = () => { if (canOutput()) dialPhone(item.phone); };
      container.append(btn);
    }
  }

  function drawQrOnCanvas(canvas, text, targetSize) {
    if (typeof QrEncode !== 'function' || !canvas) return;
    const mat = QrEncode(text, { ecc: 'medium', border: 2 });
    const modules = mat.length;
    const scale = Math.max(2, Math.floor((targetSize || 240) / modules));
    const side = modules * scale;
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, side, side);
    ctx.fillStyle = '#141c18';
    for (let y = 0; y < modules; y++) {
      for (let x = 0; x < modules; x++) {
        if (mat[y][x]) ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function renderLockCanvas() {
    const canvas = el('lockCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 1170, H = 2535;
    const dark = lockTheme === 'dark';
    const bg = dark ? '#161b18' : '#f5f3ec';
    const cardBg = dark ? '#202823' : '#fffef9';
    const border = dark ? '#3a4740' : '#cfcbb9';
    const ink = dark ? '#f4f5f0' : '#1e2923';
    const soft = dark ? '#b2beb7' : '#526158';
    const accent = dark ? '#84c9a8' : '#244b3c';
    const alertInk = dark ? '#fca5a5' : '#991b1b';
    const alertBg = dark ? '#3a1d1d' : '#fdf2f2';
    const t = currentMessages();

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Top 28% (y=0..710) intentionally kept clean for system lock-screen clock & date.
    const marginX = 64;
    const cardW = W - marginX * 2;
    let y = 720;

    // Header band
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, marginX, y, cardW, 74, 16);
    ctx.fill();
    ctx.fillStyle = dark ? '#101613' : '#ffffff';
    ctx.font = '700 32px system-ui, "Noto Sans TC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.lockSub, marginX + 28, y + 38);
    y += 96;

    // Identity & blood type card
    ctx.fillStyle = cardBg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, marginX, y, cardW, 186, 24);
    ctx.fill();
    ctx.stroke();

    // Blood badge on right
    const badgeW = 210, badgeH = 126;
    const bx = marginX + cardW - badgeW - 28, by = y + 30;
    ctx.fillStyle = soft;
    ctx.font = '600 28px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.lblTitle, marginX + 32, y + 46);
    ctx.fillStyle = ink;
    ctx.font = '800 54px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, profile.name || t.noneRecorded, cardW - badgeW - 84), marginX + 32, y + 116);

    ctx.fillStyle = bg;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, bx, by, badgeW, badgeH, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = soft;
    ctx.font = '600 24px system-ui, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.lblBlood, bx + badgeW / 2, by + 36);
    ctx.fillStyle = ink;
    ctx.font = '800 52px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(profile.blood || '-', bx + badgeW / 2, by + 90);
    ctx.textAlign = 'left';
    y += 210;

    // Helper for info blocks
    function drawInfoBlock(label, value, isAlert) {
      ctx.font = '700 36px system-ui, "Noto Sans TC", sans-serif';
      const lines = wrapCanvasLines(ctx, value || t.noneRecorded, cardW - 76).slice(0, 3);
      const boxH = 74 + Math.max(1, lines.length) * 48;
      ctx.fillStyle = isAlert && value ? alertBg : cardBg;
      ctx.strokeStyle = isAlert && value ? alertInk : border;
      ctx.lineWidth = isAlert && value ? 5 : 3;
      drawRoundedRect(ctx, marginX, y, cardW, boxH, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isAlert && value ? alertInk : soft;
      ctx.font = '700 26px system-ui, "Noto Sans TC", sans-serif';
      ctx.fillText(label, marginX + 32, y + 36);

      ctx.fillStyle = isAlert && value ? alertInk : ink;
      ctx.font = '700 36px system-ui, "Noto Sans TC", sans-serif';
      let ly = y + 84;
      for (const ln of (lines.length ? lines : [t.noneRecorded])) {
        ctx.fillText(ln, marginX + 32, ly);
        ly += 48;
      }
      y += boxH + 20;
    }

    drawInfoBlock(t.lblAllergy, profile.allergy, true);
    drawInfoBlock(t.lblConditions, profile.conditions, false);
    drawInfoBlock(t.lblHospital, profile.hospital, false);

    // Contacts block
    const c1 = [profile.contact1Name, profile.contact1Phone].filter(Boolean).join(' · ');
    const c2 = [profile.contact2Name, profile.contact2Phone].filter(Boolean).join(' · ');
    const contactText = [c1, c2].filter(Boolean).join('\n') || t.noneRecorded;
    drawInfoBlock(t.lblContacts, contactText, false);

    // Landmark block (emphasized)
    ctx.font = '800 38px system-ui, "Noto Sans TC", sans-serif';
    const addrLines = wrapCanvasLines(ctx, profile.address || t.noneRecorded, cardW - 76).slice(0, 3);
    const addrH = 82 + Math.max(1, addrLines.length) * 50;
    ctx.fillStyle = cardBg;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    drawRoundedRect(ctx, marginX, y, cardW, addrH, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = '700 26px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.lblLandmark, marginX + 32, y + 38);
    ctx.fillStyle = ink;
    ctx.font = '800 38px system-ui, "Noto Sans TC", sans-serif';
    let ay = y + 88;
    for (const ln of (addrLines.length ? addrLines : [t.noneRecorded])) {
      ctx.fillText(ln, marginX + 32, ay);
      ay += 50;
    }
    y += addrH + 24;

    // Footer safe above bottom lock-screen controls (y <= 2280)
    ctx.fillStyle = soft;
    ctx.font = '600 26px system-ui, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.lockFooter, W / 2, Math.min(y + 18, 2260));
    ctx.textAlign = 'left';

    el('lockClockOverlay').classList.toggle('dark-tone', dark);
    el('lockClockOverlay').hidden = !showClockOverlay;
  }

  function renderWalletCanvas() {
    const canvas = el('walletCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 2140, H = 760;
    const padX = 59, padY = 61;
    const faceW = 1011, faceH = 638;
    const t = currentMessages();

    // Paper sheet
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Outer card border & center dashed fold line
    ctx.strokeStyle = '#1e2923';
    ctx.lineWidth = 3;
    ctx.strokeRect(padX, padY, faceW * 2, faceH);

    const midX = padX + faceW;
    ctx.save();
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = '#526158';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midX, padY - 18);
    ctx.lineTo(midX, padY + faceH + 18);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#526158';
    ctx.font = '600 22px system-ui, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.walletFold, midX, padY - 26);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Front face (left)
    const fx = padX + 36, fw = faceW - 72;
    let fy = padY + 30;
    ctx.fillStyle = '#244b3c';
    ctx.fillRect(fx, fy, fw, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.walletFront, fx + 18, fy + 11);
    fy += 68;

    // Front face identity row with reserved blood badge box so long names never overlap
    const bloodBoxW = 196;
    const bloodBoxH = 52;
    const bloodBoxX = fx + fw - bloodBoxW;
    ctx.fillStyle = '#f5f3ec';
    ctx.strokeStyle = '#1e2923';
    ctx.lineWidth = 2.5;
    ctx.fillRect(bloodBoxX, fy - 4, bloodBoxW, bloodBoxH);
    ctx.strokeRect(bloodBoxX, fy - 4, bloodBoxW, bloodBoxH);
    ctx.fillStyle = '#1e2923';
    ctx.font = '800 30px system-ui, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(truncateCanvasText(ctx, `${t.lblBlood}: ${profile.blood || '-'}`, bloodBoxW - 14), bloodBoxX + bloodBoxW / 2, fy + 6);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#1e2923';
    ctx.font = '800 38px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, profile.name || t.noneRecorded, fw - bloodBoxW - 20), fx, fy);
    fy += 62;

    // Allergy strip
    ctx.fillStyle = profile.allergy ? '#fdf2f2' : '#f5f3ec';
    ctx.fillRect(fx, fy, fw, 108);
    ctx.fillStyle = profile.allergy ? '#991b1b' : '#526158';
    ctx.fillRect(fx, fy, 10, 108);
    ctx.font = '700 22px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.lblAllergy, fx + 22, fy + 10);
    ctx.fillStyle = profile.allergy ? '#7f1d1d' : '#1e2923';
    ctx.font = '700 26px system-ui, "Noto Sans TC", sans-serif';
    const aLines = wrapCanvasLines(ctx, profile.allergy || t.noneRecorded, fw - 36).slice(0, 2);
    aLines.forEach((ln, idx) => ctx.fillText(ln, fx + 22, fy + 40 + idx * 32));
    fy += 124;

    ctx.fillStyle = '#526158';
    ctx.font = '700 22px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.lblConditions, fx, fy);
    fy += 28;
    ctx.fillStyle = '#1e2923';
    ctx.font = '600 25px system-ui, "Noto Sans TC", sans-serif';
    for (const ln of wrapCanvasLines(ctx, profile.conditions || t.noneRecorded, fw).slice(0, 2)) {
      ctx.fillText(ln, fx, fy);
      fy += 32;
    }
    fy += 14;
    ctx.fillStyle = '#526158';
    ctx.font = '700 22px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.lblHospital, fx, fy);
    fy += 28;
    ctx.fillStyle = '#1e2923';
    ctx.font = '600 25px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, profile.hospital || t.noneRecorded, fw), fx, fy);

    // Back face (right) — focused on emergency contacts, home landmark, and scannable QR
    const bx = midX + 36, bw = faceW - 72;
    let by = padY + 30;
    ctx.fillStyle = '#244b3c';
    ctx.fillRect(bx, by, bw, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.walletBack, bx + 18, by + 11);
    by += 68;

    const qrSide = 224;
    const textW = bw - qrSide - 26;
    ctx.fillStyle = '#526158';
    ctx.font = '700 22px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.lblContacts, bx, by);
    by += 30;
    ctx.fillStyle = '#1e2923';
    ctx.font = '700 26px system-ui, "Noto Sans TC", sans-serif';
    const c1 = [profile.contact1Name, profile.contact1Phone].filter(Boolean).join(' · ');
    const c2 = [profile.contact2Name, profile.contact2Phone].filter(Boolean).join(' · ');
    ctx.fillText(truncateCanvasText(ctx, c1 || t.noneRecorded, textW), bx, by);
    by += 38;
    if (c2) {
      ctx.fillText(truncateCanvasText(ctx, c2, textW), bx, by);
      by += 44;
    } else {
      by += 18;
    }

    ctx.fillStyle = '#244b3c';
    ctx.font = '700 22px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.lblLandmark, bx, by);
    by += 32;
    ctx.fillStyle = '#1e2923';
    ctx.font = '800 29px system-ui, "Noto Sans TC", sans-serif';
    for (const ln of wrapCanvasLines(ctx, profile.address || t.noneRecorded, textW).slice(0, 5)) {
      ctx.fillText(ln, bx, by);
      by += 38;
    }

    // Draw offline QR on back right, strictly clamped inside qrSide x qrSide
    if (typeof QrEncode === 'function') {
      const mat = QrEncode(buildQrPayload(profile, t), { ecc: 'medium', border: 2 });
      const modules = mat.length;
      const cell = qrSide / modules;
      const qx = bx + bw - qrSide;
      const qy = padY + 98;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(qx, qy, qrSide, qrSide);
      ctx.fillStyle = '#141c18';
      for (let y = 0; y < modules; y++) {
        for (let x = 0; x < modules; x++) {
          if (mat[y][x]) {
            ctx.fillRect(
              qx + Math.floor(x * cell),
              qy + Math.floor(y * cell),
              Math.ceil((x + 1) * cell) - Math.floor(x * cell),
              Math.ceil((y + 1) * cell) - Math.floor(y * cell)
            );
          }
        }
      }
    }
  }

  function renderPrintSheet() {
    const sheet = el('printSheet');
    if (!sheet) return;
    const t = currentMessages();
    sheet.replaceChildren();
    if (!canOutput()) return;

    const wrap = document.createElement('div');
    wrap.className = 'print-fold-wrap';

    const front = document.createElement('div');
    front.className = 'print-face print-face-front';
    const fBand = document.createElement('div');
    fBand.className = 'print-band';
    const fTitle = document.createElement('span');
    fTitle.textContent = t.walletFront;
    const fBlood = document.createElement('span');
    fBlood.textContent = `${t.lblBlood}: ${profile.blood || '-'}`;
    fBand.append(fTitle, fBlood);

    const fName = document.createElement('div');
    fName.className = 'print-row';
    const fNameB = document.createElement('strong');
    fNameB.textContent = `${t.lblTitle}: `;
    fName.append(fNameB, document.createTextNode(profile.name || t.noneRecorded));

    const fAllergy = document.createElement('div');
    fAllergy.className = 'print-row print-allergy';
    fAllergy.textContent = `${t.lblAllergy}: ${profile.allergy || t.noneRecorded}`;

    const fCond = document.createElement('div');
    fCond.className = 'print-row';
    const fCondB = document.createElement('strong');
    fCondB.textContent = `${t.lblConditions}: `;
    fCond.append(fCondB, document.createTextNode(profile.conditions || t.noneRecorded));

    const fHosp = document.createElement('div');
    fHosp.className = 'print-row';
    const fHospB = document.createElement('strong');
    fHospB.textContent = `${t.lblHospital}: `;
    fHosp.append(fHospB, document.createTextNode(profile.hospital || t.noneRecorded));

    front.append(fBand, fName, fAllergy, fCond, fHosp);

    const back = document.createElement('div');
    back.className = 'print-face';
    const bBand = document.createElement('div');
    bBand.className = 'print-band';
    const bTitle = document.createElement('span');
    bTitle.textContent = t.walletBack;
    bBand.append(bTitle);

    const bBody = document.createElement('div');
    bBody.className = 'print-back-body';
    const bText = document.createElement('div');

    const c1 = [profile.contact1Name, profile.contact1Phone].filter(Boolean).join(' · ');
    const c2 = [profile.contact2Name, profile.contact2Phone].filter(Boolean).join(' · ');
    const bContacts = document.createElement('div');
    bContacts.className = 'print-row';
    const bContactsB = document.createElement('strong');
    bContactsB.textContent = `${t.lblContacts}: `;
    bContacts.append(bContactsB, document.createTextNode([c1, c2].filter(Boolean).join(' / ') || t.noneRecorded));

    const bAddr = document.createElement('div');
    bAddr.className = 'print-row';
    const bAddrB = document.createElement('strong');
    bAddrB.textContent = `${t.lblLandmark}: `;
    bAddr.append(bAddrB, document.createTextNode(profile.address || t.noneRecorded));

    bText.append(bContacts, bAddr);
    const qrBox = document.createElement('div');
    qrBox.className = 'print-qr-box';
    const qrC = document.createElement('canvas');
    drawQrOnCanvas(qrC, buildQrPayload(profile, t), 160);
    qrBox.append(qrC);
    bBody.append(bText, qrBox);
    back.append(bBand, bBody);

    wrap.append(front, back);
    const note = document.createElement('p');
    note.className = 'print-note';
    note.textContent = t.walletHint;
    sheet.append(wrap, note);
  }

  function renderViews() {
    const t = currentMessages();
    const allowed = canOutput();
    const card = isSample ? sampleFor(t) : allowed ? profile : EMPTY_PROFILE;
    el('sampleNotice').hidden = !isSample;
    el('reviewNotice').hidden = !legacy;
    el('reviewCheck').hidden = !legacy;
    el('phoneWarning').hidden = !invalidPhone();
    el('tabView').disabled = needsReview();
    for (const id of ['tabLock', 'tabWallet', 'taxiFullscreenBtn', 'qrZoomBtn',
      'downloadLockBtn', 'shareLockBtn', 'downloadWalletBtn', 'printWalletBtn']) {
      el(id).disabled = !allowed;
    }
    el('medicalQR').hidden = !allowed;
    for (const id of ['medicalQrCanvas', 'qrDialogCanvas', 'lockCanvas', 'walletCanvas']) {
      const canvas = el(id);
      canvas.width = canvas.width;
    }

    // Taxi Card
    el('taxiAddress').textContent = card.address || t.noneRecorded;
    const contacts = [
      { name: card.contact1Name, phone: card.contact1Phone },
      { name: card.contact2Name, phone: card.contact2Phone }
    ];
    buildContactButtons(el('taxiContactRow'), contacts);
    document.querySelector('.taxi-driver-note').hidden = !allowed || !contacts.some(item => cleanDialNumber(item.phone));
    el('taxiFullscreenBtn').disabled = !allowed || !card.address;

    // Medical Card
    el('medName').textContent = card.name || t.noneRecorded;
    el('medBlood').textContent = card.blood || '-';
    el('medAllergy').textContent = card.allergy || t.noneRecorded;
    el('medAllergyBlock').classList.toggle('has-alert', Boolean(card.allergy));
    el('medConditions').textContent = card.conditions || t.noneRecorded;
    el('medHospital').textContent = card.hospital || t.noneRecorded;
    el('medLandmark').textContent = card.address || t.noneRecorded;
    el('medMemo').textContent = card.memo || t.noneRecorded;
    buildContactButtons(el('medContacts'), contacts);
    if (!el('medContacts').childElementCount) el('medContacts').textContent = t.noneRecorded;

    const payload = allowed ? buildQrPayload(card, t) : '';
    if (allowed) {
      drawQrOnCanvas(el('medicalQrCanvas'), payload, 180);
      drawQrOnCanvas(el('qrDialogCanvas'), payload, 320);
    }
    el('qrDialogText').textContent = payload;

    // Driver overlay
    el('driverAddress').textContent = allowed && card.address || t.noneRecorded;
    buildContactButtons(el('driverContacts'), allowed ? contacts : []);

    if (activeMode === 'lock') renderLockCanvas();
    if (activeMode === 'wallet') renderWalletCanvas();
    renderPrintSheet();
  }

  const fieldIdByKey = {
    name: 'fieldName',
    allergy: 'fieldAllergy',
    conditions: 'fieldConditions',
    hospital: 'fieldHospital',
    contact1Name: 'fieldContact1Name',
    contact2Name: 'fieldContact2Name',
    address: 'fieldAddress',
    memo: 'fieldMemo'
  };

  function syncIdGuardUI(data) {
    const flagged = new Set(findIdPatternFields(data));
    const hasWarn = flagged.size > 0;
    el('idGuardWarn').hidden = !hasWarn;
    el('idGuardWarnBottom').hidden = !hasWarn;
    for (const [key, domId] of Object.entries(fieldIdByKey)) {
      el(domId)?.classList.toggle('field-id-warn', flagged.has(key));
    }
  }

  function populateForm() {
    const t = currentMessages();
    el('fieldName').value = profile.name;
    el('fieldBlood').value = profile.blood;
    el('fieldAllergy').value = profile.allergy;
    el('fieldConditions').value = profile.conditions;
    el('fieldHospital').value = profile.hospital;
    el('fieldContact1Name').value = profile.contact1Name;
    el('fieldContact1Phone').value = profile.contact1Phone;
    el('fieldContact2Name').value = profile.contact2Name;
    el('fieldContact2Phone').value = profile.contact2Phone;
    el('fieldAddress').value = profile.address;
    el('fieldMemo').value = profile.memo;

    el('fieldName').placeholder = t.phName;
    el('fieldAllergy').placeholder = t.phAllergy;
    el('fieldConditions').placeholder = t.phConditions;
    el('fieldHospital').placeholder = t.phHospital;
    el('fieldContact1Name').placeholder = t.phContact1Name;
    el('fieldContact1Phone').placeholder = t.phContact1Phone;
    el('fieldContact2Name').placeholder = t.phContact2Name;
    el('fieldContact2Phone').placeholder = t.phContact2Phone;
    el('fieldAddress').placeholder = t.phAddress;
    el('fieldMemo').placeholder = t.phMemo;
    syncIdGuardUI(profile);
  }

  function readFormValues() {
    return {
      name: el('fieldName').value.trim(),
      blood: el('fieldBlood').value.trim(),
      allergy: el('fieldAllergy').value.trim(),
      conditions: el('fieldConditions').value.trim(),
      hospital: el('fieldHospital').value.trim(),
      contact1Name: el('fieldContact1Name').value.trim(),
      contact1Phone: el('fieldContact1Phone').value.trim(),
      contact2Name: el('fieldContact2Name').value.trim(),
      contact2Phone: el('fieldContact2Phone').value.trim(),
      address: el('fieldAddress').value.trim(),
      memo: el('fieldMemo').value.trim()
    };
  }

  function setMode(mode) {
    activeMode = mode;
    if (mode === 'edit') {
      isSample = false;
      el('reviewed').checked = false;
      renderViews();
    }
    const map = { view: 'tabView', edit: 'tabEdit', lock: 'tabLock', wallet: 'tabWallet' };
    const panels = { view: 'panelView', edit: 'panelEdit', lock: 'panelLock', wallet: 'panelWallet' };
    for (const [k, tid] of Object.entries(map)) {
      const active = k === mode;
      el(tid).classList.toggle('active', active);
      el(tid).setAttribute('aria-selected', String(active));
      el(panels[k]).hidden = !active;
    }
    if (mode === 'edit') populateForm();
    if (mode === 'lock') renderLockCanvas();
    if (mode === 'wallet') {
      renderWalletCanvas();
      renderPrintSheet();
    }
  }

  function setSubView(sub) {
    activeSub = sub;
    const isTaxi = sub === 'taxi';
    el('subTaxiBtn').classList.toggle('active', isTaxi);
    el('subTaxiBtn').setAttribute('aria-selected', String(isTaxi));
    el('subMedicalBtn').classList.toggle('active', !isTaxi);
    el('subMedicalBtn').setAttribute('aria-selected', String(!isTaxi));
    el('viewTaxi').hidden = !isTaxi;
    el('viewMedical').hidden = isTaxi;
  }

  function updateWakeButtons() {
    const t = currentMessages();
    for (const id of ['wakeLockViewBtn', 'wakeLockMedBtn']) {
      const btn = el(id);
      if (!btn) continue;
      btn.setAttribute('aria-pressed', String(wakeActive));
      const span = btn.querySelector('span');
      if (span) span.textContent = wakeActive ? t.wakeOn : t.wakeOff;
    }
  }

  async function syncWakeLock(desired) {
    wakeActive = desired;
    updateWakeButtons();
    if (!navigator.wakeLock) {
      if (desired) {
        wakeActive = false;
        updateWakeButtons();
        showToast(currentMessages().wakeUnsupported);
      }
      return;
    }
    if (!desired || document.hidden) {
      const current = wakeLock;
      wakeLock = null;
      await current?.release().catch(() => {});
      return;
    }
    if (wakeRequesting || (wakeLock && !wakeLock.released)) return;
    wakeRequesting = true;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      if (!wakeActive || document.hidden) {
        await syncWakeLock(false);
        return;
      }
      wakeLock.addEventListener('release', () => {
        if (!document.hidden && wakeLock && wakeLock.released) {
          wakeActive = false;
          updateWakeButtons();
        }
      });
    } catch {
      wakeActive = false;
      updateWakeButtons();
      showToast(currentMessages().wakeUnsupported);
    } finally {
      wakeRequesting = false;
    }
  }

  function downloadCanvasPng(canvas, filename) {
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
  }

  function translate() {
    clearTimeout(toastTimer);
    try { toastEl.hidePopover?.(); } catch {}
    toastEl.hidden = true;
    el('saveStatusText').textContent = '';
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appName;
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      el(id)?.setAttribute('aria-label', t[id]);
    }
    el('qrDialogClose')?.setAttribute('aria-label', t.close);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key]) node.textContent = t[key];
    }
    if (needsReview()) el('saveStatusText').textContent = t.draft;
    updateWakeButtons();
    renderViews();
    if (activeMode === 'edit') populateForm();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(langKey, choice);
      else localStorage.removeItem(langKey);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  // Navigation & mode bindings
  el('tabView').onclick = () => setMode('view');
  el('tabEdit').onclick = () => setMode('edit');
  el('tabLock').onclick = () => setMode('lock');
  el('tabWallet').onclick = () => setMode('wallet');
  el('subTaxiBtn').onclick = () => setSubView('taxi');
  el('subMedicalBtn').onclick = () => setSubView('medical');
  el('jumpEditBtn').onclick = () => setMode('edit');

  function exitDriverOverlay() {
    el('driverOverlay').hidden = true;
    if (!wakeBeforeDriver && wakeActive) syncWakeLock(false);
  }

  // Wake lock & fullscreen driver mode
  el('wakeLockViewBtn').onclick = () => syncWakeLock(!wakeActive);
  el('wakeLockMedBtn').onclick = () => syncWakeLock(!wakeActive);
  el('taxiFullscreenBtn').onclick = () => {
    wakeBeforeDriver = wakeActive;
    driverRotated = false;
    el('driverStage').classList.remove('rotated');
    el('driverOverlay').hidden = false;
    if (navigator.wakeLock) syncWakeLock(true);
  };
  el('driverRotateBtn').onclick = () => {
    driverRotated = !driverRotated;
    el('driverStage').classList.toggle('rotated', driverRotated);
  };
  el('driverExitBtn').onclick = exitDriverOverlay;

  // Edit form bindings & destructive-action guard (R099)
  const formIds = [
    'fieldName', 'fieldBlood', 'fieldAllergy', 'fieldConditions', 'fieldHospital',
    'fieldContact1Name', 'fieldContact1Phone', 'fieldContact2Name', 'fieldContact2Phone',
    'fieldAddress', 'fieldMemo'
  ];
  function hideEditConfirm() {
    pendingEditAction = null;
    el('editConfirmBar').hidden = true;
  }
  function hideEditUndo() {
    clearTimeout(undoTimer);
    undoTimer = null;
    lastClearedSnapshot = null;
    el('editUndoBar').hidden = true;
  }
  function refreshCard() {
    hideEditConfirm();
    hideEditUndo();
    conflict = false;
    el('cardConflict').hidden = true;
    el('saveStatusText').textContent = '';
    loadStoredProfile();
    if (qrDialog.open) qrDialog.close();
    if (!el('driverOverlay').hidden) exitDriverOverlay();
    setMode(activeMode === 'edit' || needsReview() ? 'edit' : 'view');
    renderViews();
  }
  el('reloadCard').onclick = refreshCard;
  window.addEventListener('storage', event => {
    if (event.key !== profileKey && event.key !== null) return;
    if (activeMode !== 'edit' && !queued && !conflict && localStorage.getItem(profileKey) !== baselineRaw) refreshCard();
  });
  for (const id of formIds) {
    el(id).addEventListener('input', () => {
      hideEditConfirm();
      hideEditUndo();
      const next = readFormValues();
      syncIdGuardUI(next);
      el('reviewed').checked = false;
      profile = next;
      isSample = confirmed = false;
      el('saveStatusText').textContent = currentMessages().draft;
      renderViews();
      persistProfile(next, 'draft');
    });
  }
  el('saveProfileBtn').onclick = async () => {
    hideEditConfirm();
    hideEditUndo();
    const t = currentMessages();
    if (legacy && !el('reviewed').checked) {
      el('reviewed').focus();
      showToast(t.reviewText);
      return;
    }
    const next = readFormValues();
    syncIdGuardUI(next);
    if (!await persistProfile(next, 'save')) return;
    el('reviewed').checked = false;
    renderViews();
    if (needsReview()) {
      populateForm();
      el('saveStatusText').textContent = t.draft;
      showToast(t.draft);
      return;
    }
    el('saveStatusText').textContent = t.savedNotice;
    setMode('view');
    showToast(invalidPhone() ? t.invalidPhone : t.savedNotice);
  };
  el('fillSampleBtn').onclick = () => {
    hideEditConfirm();
    hideEditUndo();
    isSample = true;
    renderViews();
    setMode('view');
    window.scrollTo(0, 0);
  };
  el('resetFormBtn').onclick = () => {
    hideEditUndo();
    const t = currentMessages();
    pendingEditAction = 'reset';
    el('editConfirmText').textContent = t.resetConfirmText;
    el('editConfirmYes').textContent = t.resetConfirmYes;
    el('editConfirmBar').hidden = false;
  };
  el('editConfirmNo').onclick = hideEditConfirm;
  el('editConfirmYes').onclick = async () => {
    const action = pendingEditAction;
    hideEditConfirm();
    const t = currentMessages();
    if (action === 'reset') {
      lastClearedSnapshot = { profile: { ...profile }, confirmed, legacy,
        pending: confirmed ? [] : Object.keys(profile).filter(k => profile[k]) };
      if (!await persistProfile(EMPTY_PROFILE, 'clear')) {
        lastClearedSnapshot = null;
        return;
      }
      populateForm();
      renderViews();
      el('saveStatusText').textContent = t.cacheCleared;
      el('editUndoText').textContent = t.cacheCleared;
      el('editUndoBar').hidden = false;
      clearTimeout(undoTimer);
      undoTimer = setTimeout(hideEditUndo, 5000);
    }
  };
  el('editUndoBtn').onclick = async () => {
    if (!lastClearedSnapshot) return;
    const snap = lastClearedSnapshot;
    hideEditUndo();
    if (!await persistProfile(snap.profile, 'undo', snap)) return;
    populateForm();
    renderViews();
    const t = currentMessages();
    el('saveStatusText').textContent = t.undoRestored;
    showToast(el('saveStatusText').textContent);
  };

  // Lock screen & wallet output bindings
  el('lockThemeLight').onclick = () => {
    lockTheme = 'light';
    el('lockThemeLight').classList.add('active');
    el('lockThemeDark').classList.remove('active');
    renderLockCanvas();
  };
  el('lockThemeDark').onclick = () => {
    lockTheme = 'dark';
    el('lockThemeDark').classList.add('active');
    el('lockThemeLight').classList.remove('active');
    renderLockCanvas();
  };
  el('lockOverlayToggle').onchange = () => {
    showClockOverlay = el('lockOverlayToggle').checked;
    renderLockCanvas();
  };
  el('downloadLockBtn').onclick = () => {
    renderLockCanvas();
    downloadCanvasPng(el('lockCanvas'), 'sos-card-lockscreen.png');
  };
  el('shareLockBtn').onclick = async () => {
    renderLockCanvas();
    const canvas = el('lockCanvas');
    const t = currentMessages();
    if (!canvas) return;
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (blob && typeof File !== 'undefined' && navigator.share && navigator.canShare) {
      const file = new File([blob], 'sos-card-lockscreen.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: t.appName });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
    }
    downloadCanvasPng(canvas, 'sos-card-lockscreen.png');
    showToast(t.shareLockFallback);
  };
  el('downloadWalletBtn').onclick = () => {
    renderWalletCanvas();
    downloadCanvasPng(el('walletCanvas'), 'sos-card-wallet-300dpi.png');
  };
  el('printWalletBtn').onclick = () => {
    renderPrintSheet();
    window.print();
  };

  // QR dialog & Help dialog
  el('qrZoomBtn').onclick = () => qrDialog.showModal();
  el('help').onclick = () => {
    el('shareStatus').textContent = '';
    helpDialog.showModal();
  };
  el('shareBtn').onclick = async () => {
    const t = currentMessages();
    const status = el('shareStatus');
    const url = 'https://peterkuo.github.io/sos-card/' + (choice ? '?lang=' + encodeURIComponent(choice) : '');
    if (navigator.share) {
      try {
        await navigator.share({ title: t.appName, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = t.shareCopied;
        return;
      } catch {}
    }
    const input = document.createElement('textarea');
    input.value = url;
    input.readOnly = true;
    helpDialog.append(input);
    input.select();
    try {
      if (document.execCommand('copy')) {
        status.textContent = t.shareCopied;
        return;
      }
    } catch {} finally { input.remove(); }
    status.textContent = t.shareManual + ' ' + url;
  };

  document.addEventListener('visibilitychange', () => {
    if (wakeActive) syncWakeLock(!document.hidden);
  });
  window.addEventListener('beforeprint', () => {
    renderPrintSheet();
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !el('driverOverlay').hidden) {
      exitDriverOverlay();
    }
  });

  window.addEventListener('pagehide', () => syncWakeLock(false));
  loadStoredProfile();
  translate();
  setMode(needsReview() ? 'edit' : 'view');
  setSubView('taxi');
}
