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

// Baris berformat [01:23] teks akan disorot mengikuti lagu
function showLyrics(raw) {
  const box = $("lyrics");
  box.replaceChildren();
  box.scrollTop = 0;
  lines = (raw || "Lirik belum tersedia.").split("\n").map((row) => {
    const m = row.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    const node = el("p", "", (m ? m[3].trim() : row) || " ");
    box.append(node);
    return { time: m ? Number(m[1]) * 60 + Number(m[2]) : null, node };
  });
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

audio.onplay = syncIcons;
audio.onpause = syncIcons;
audio.onended = () => playSong(current + 1);
audio.onloadedmetadata = () => ($("total").textContent = clock(audio.duration));
audio.onerror = () => ($("artist").textContent = "Lagu gagal dimuat. Periksa file atau URL-nya.");

audio.ontimeupdate = () => {
  $("now").textContent = clock(audio.currentTime);
  $("seek").value = (audio.currentTime / audio.duration) * 100 || 0;
  const active = lines.filter((l) => l.time !== null && l.time <= audio.currentTime).pop();
  if (!active || active.node.classList.contains("on")) return;
  lines.forEach((l) => l.node.classList.toggle("on", l === active));
  const box = $("lyrics");
  box.scrollTo({ top: box.scrollTop + active.node.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3, behavior: "smooth" });
};

$("seek").oninput = (e) => {
  if (audio.duration) audio.currentTime = (e.target.value / 100) * audio.duration;
};
