/* Photo et vocal pour « J'ai envie de te partager… » */

/** Réduit une photo (max 1600 px, JPEG) pour un envoi rapide et léger. */
export async function shrinkPhoto(file, max = 1600) {
  const bmp = await (window.createImageBitmap
    ? createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
    : null);
  const src = bmp || await new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
  const w = src.width, h = src.height;
  const k = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
  return blob || file;
}

export const MAX_VOICE_SECONDS = 180;
export const voiceSupported = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

/** Enregistreur simple : start() → stop() renvoie { blob, seconds }. S'arrête seul à 3 minutes. */
export function createRecorder({ onTick, onAutoStop } = {}) {
  let rec, stream, chunks = [], started = 0, timer, resolveStop;
  const pickType = () => ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm']
    .find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  return {
    async start() {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = pickType();
      rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined);
      chunks = [];
      rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
      rec.onstop = () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        const seconds = Math.min(MAX_VOICE_SECONDS, Math.round((Date.now() - started) / 1000));
        resolveStop?.({ blob: new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), seconds });
      };
      rec.start(1000);
      started = Date.now();
      timer = setInterval(() => {
        const s = Math.floor((Date.now() - started) / 1000);
        onTick?.(s);
        if (s >= MAX_VOICE_SECONDS) { this.stop().then((r) => onAutoStop?.(r)); }
      }, 250);
    },
    stop() {
      return new Promise((res) => {
        if (!rec || rec.state === 'inactive') return res(null);
        resolveStop = res;
        rec.stop();
      });
    },
    cancel() {
      clearInterval(timer);
      resolveStop = null;
      try { rec?.state !== 'inactive' && rec.stop(); } catch {}
      stream?.getTracks().forEach((t) => t.stop());
    }
  };
}

export const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Affichage d'une photo et/ou d'un vocal joints à un partage. */
export function mediaHTML(item, esc) {
  let h = '';
  if (item.photoUrl) h += `<img src="${esc(item.photoUrl)}" alt="Photo partagée" class="share-photo" loading="lazy" />`;
  if (item.audioUrl) h += `<div class="share-audio"><span aria-hidden="true">🎙️</span><audio controls preload="none" src="${esc(item.audioUrl)}"></audio>${item.audioDur ? `<span class="helper-note">${fmtDur(item.audioDur)}</span>` : ''}</div>`;
  return h;
}

/* ---------- Dictée vocale (reconnaissance de la parole du navigateur, sans IA ajoutée) ---------- */
const SpeechRec = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const dictationSupported = () => !!SpeechRec();

/**
 * Dicte dans un champ texte : ce qui est dit s'ajoute à la suite de ce qui est déjà écrit.
 * Renvoie { stop() }. onEnd est appelé quand la dictée s'arrête (fin, silence ou erreur).
 */
export function startDictation(field, { onEnd, onError, singleLine = false } = {}) {
  const R = SpeechRec();
  const rec = new R();
  rec.lang = 'fr-CA';
  rec.interimResults = true;
  rec.continuous = true;
  const base = field.value.trim() ? field.value.replace(/\s*$/, ' ') : '';
  rec.onresult = (e) => {
    let said = '';
    for (const r of e.results) said += r[0].transcript;
    said = said.trim();
    if (singleLine) said = said.replace(/\s*\n\s*/g, ' ');
    // Majuscule au début, comme on l'écrirait.
    if (!base && said) said = said.charAt(0).toUpperCase() + said.slice(1);
    field.value = base + said;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  rec.onerror = (e) => onError?.(e.error);
  rec.onend = () => onEnd?.();
  rec.start();
  return { stop: () => { try { rec.stop(); } catch {} } };
}
