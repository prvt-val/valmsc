/* --dataPemutar-- */

const audio = $("audio");
let queue = [];
let current = -1;
let lines = [];

/* --formatWaktu-- */

function clock(sec) {
  if (!Number.isFinite(sec)) return "0:00";
  return Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
}

/* --tampilkanLirik-- */

// Baris berformat [01:23] teks akan terisi dari kiri ke kanan mengikuti lagu
const OFFSET = 0.3; // detik; naikkan jika lirik terasa telat
let activeLine = -1;
let scrollFrame = 0;
let fillFrame = 0;
let holdUntil = 0;

function showLyrics(raw) {
  const box = $("lyrics");
  box.replaceChildren();
  cancelAnimationFrame(scrollFrame);
  box.scrollTop = 0;
  activeLine = -1;
  holdUntil = 0;
  const rows = (raw || "Lirik belum tersedia.").split("\n").map((row) => {
    const m = row.trim().match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    return m ? { time: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() || "…" } : { time: null, text: row.trim() };
  });
  const synced = rows.some((r) => r.time !== null);
  box.classList.toggle("synced", synced);
  lines = rows.filter((r) => !synced || r.time !== null).sort((a, b) => a.time - b.time).map((r) => {
    const node = el("p", "", synced ? "" : r.text || " ");
    const words = synced ? r.text.split(/\s+/).map((w) => el("span", "word", w)) : [];
    words.forEach((w, i) => node.append(i ? " " : "", w));
    box.append(node);
    return { time: r.time, node, words };
  });
}

/* --gulirHalus-- */

function glideTo(node) {
  const box = $("lyrics");
  cancelAnimationFrame(scrollFrame);
  const from = box.scrollTop;
  const gap = node.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
  const to = Math.max(0, Math.min(from + gap, box.scrollHeight - box.clientHeight));
  const start = performance.now();
  const step = (now) => {
    if (Date.now() < holdUntil) return;
    const k = Math.min(1, Math.max(0, (now - start) / 650));
    box.scrollTop = from + (to - from) * (1 - Math.pow(1 - k, 4));
    if (k < 1) scrollFrame = requestAnimationFrame(step);
  };
  scrollFrame = requestAnimationFrame(step);
}

// Saat pengguna menggulir sendiri, gulir otomatis berhenti sebentar
["wheel", "touchstart", "touchmove"].forEach((type) =>
  $("lyrics").addEventListener(type, () => (holdUntil = Date.now() + 3000), { passive: true }));

/* --isiWarnaKata-- */

function syncLyrics() {
  if (!lines.length || lines[0].time === null) return;
  const t = audio.currentTime + OFFSET;
  let i = -1;
  while (i + 1 < lines.length && lines[i + 1].time <= t) i++;

  if (i !== activeLine) {
    activeLine = i;
    lines.forEach((l, k) => {
      l.node.classList.toggle("on", k === i);
      l.node.classList.toggle("past", k < i);
      if (k !== i) l.words.forEach((w) => w.style.setProperty("--fill", k < i ? "100%" : "0%"));
    });
    if (i >= 0) glideTo(lines[i].node);
  }
  if (i < 0) return;

  const line = lines[i];
  const next = lines[i + 1];
  const length = Math.min(next ? next.time - line.time : 3, 5) || 1;
  const progress = Math.max(0, Math.min(1, (t - line.time) / length));
  const total = line.words.reduce((n, w) => n + w.textContent.length, 0) || 1;
  let done = 0;
  line.words.forEach((w) => {
    const share = w.textContent.length / total;
    const fill = Math.max(0, Math.min(1, (progress - done) / share));
    w.style.setProperty("--fill", (fill * 100).toFixed(1) + "%");
    done += share;
  });
}

function fillLoop() {
  syncLyrics();
  if (!audio.paused) fillFrame = requestAnimationFrame(fillLoop);
}

/* --putarLagu-- */

function playSong(index) {
  if (!queue.length) return;
  current = (index + queue.length) % queue.length;
  const song = queue[current];
  audio.src = song.audio_url;
  audio.play().catch(() => {});
  $("title").textContent = song.title;
  $("artist").textContent = song.artist;
  $("art").replaceChildren(cover(song.cover_url));
  const meta = el("span", "meta");
  meta.append(el("b", "", song.title), el("small", "", song.artist));
  $("open").replaceChildren(cover(song.cover_url), meta);
  $("mini").hidden = false;
  showLyrics(song.lyrics);
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: song.artist });
  }
  document.dispatchEvent(new CustomEvent("songchange", { detail: song.id }));
}

/* --tombolPutar-- */

const toggle = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());

function syncIcons() {
  const name = audio.paused ? "fa-play" : "fa-pause";
  $("play").replaceChildren(icon(name));
  $("miniPlay").replaceChildren(icon(name));
}

$("play").onclick = toggle;
$("miniPlay").onclick = toggle;
$("prev").onclick = () => playSong(current - 1);
$("next").onclick = () => playSong(current + 1);
$("open").onclick = () => $("sheet").classList.add("show");
$("close").onclick = () => $("sheet").classList.remove("show");

if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("previoustrack", () => playSong(current - 1));
  navigator.mediaSession.setActionHandler("nexttrack", () => playSong(current + 1));
}

/* --sinkronWaktu-- */

audio.onplay = () => {
  syncIcons();
  cancelAnimationFrame(fillFrame);
  fillLoop();
};
audio.onpause = syncIcons;
audio.onseeked = () => {
  holdUntil = 0;
  syncLyrics();
};
audio.onended = () => playSong(current + 1);
audio.onloadedmetadata = () => ($("total").textContent = clock(audio.duration));
audio.onerror = () => ($("artist").textContent = "Lagu gagal dimuat. Periksa file atau URL-nya.");

audio.ontimeupdate = () => {
  $("now").textContent = clock(audio.currentTime);
  $("seek").value = (audio.currentTime / audio.duration) * 100 || 0;
  syncLyrics();
};

$("seek").oninput = (e) => {
  if (audio.duration) audio.currentTime = (e.target.value / 100) * audio.duration;
};
