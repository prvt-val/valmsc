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

/* --tombolTambahan-- (acak, ulang, lompat 10 detik, preview HTML) */

let shuffle = false;
let repeat = "off"; // off, all, one

const extra = document.createElement("div");
extra.className = "controls";
extra.style.gap = "8px";
$("sheet").append(extra);

function extraButton(label, name, action) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ghost";
  b.setAttribute("aria-label", name);
  b.textContent = label;
  b.style.cssText = "padding:8px 6px;font-size:15px;background:#111;white-space:nowrap;flex:1";
  b.onclick = () => action(b);
  extra.append(b);
  return b;
}

function nextSong(auto) {
  if (shuffle && queue.length > 1) {
    let i = current;
    while (i === current) i = Math.floor(Math.random() * queue.length);
    return playSong(i);
  }
  if (auto && repeat === "off" && current === queue.length - 1) return;
  playSong(current + 1);
}

extraButton("Acak: off", "Acak lagu", (b) => {
  shuffle = !shuffle;
  b.textContent = "Acak: " + (shuffle ? "on" : "off");
});
extraButton("-10s", "Mundur 10 detik", () => (audio.currentTime = Math.max(0, audio.currentTime - 10)));
extraButton("+10s", "Maju 10 detik", () => (audio.currentTime += 10));
extraButton("Ulang: off", "Ulangi lagu", (b) => {
  repeat = { off: "all", all: "one", one: "off" }[repeat];
  b.textContent = "Ulang: " + { off: "off", all: "semua", one: "1 lagu" }[repeat];
});

$("next").onclick = () => nextSong(false);
if ("mediaSession" in navigator) navigator.mediaSession.setActionHandler("nexttrack", () => nextSong(false));
audio.onended = () => {
  if (repeat === "one") {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } else nextSong(true);
};

/* --ikonSvg-- */

const svg = (d) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  play: svg("M8 5v14l11-7z"),
  pause: svg("M6 5h4v14H6zM14 5h4v14h-4z"),
  prev: svg("M6 5h2v14H6zM20 5v14L9 12z"),
  next: svg("M16 5h2v14h-2zM4 5v14l11-7z")
};

/* --previewHtml-- */

const viewer = document.createElement("div");
viewer.className = "viewer";
viewer.hidden = true;
viewer.innerHTML = `<div class="v-bar"><button type="button" data-v="kode">Kode</button><button type="button" data-v="hasil">${ICON.play} Hasil</button><button type="button" data-v="tutup">Tutup</button></div>
<div class="v-chips"></div>
<div class="v-edit"><pre aria-hidden="true"></pre><textarea aria-label="Kode HTML" placeholder="Tulis kode HTML..." spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off"></textarea></div>
<iframe title="Hasil" sandbox="allow-scripts allow-modals" hidden></iframe>`;
document.body.append(viewer);

const part = (q) => viewer.querySelector(q);
const code = part("textarea");
const paint = part("pre");
const frame = part("iframe");

// semua teks di-escape sebelum diberi warna
const escapeHtml = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function colorize() {
  const src = code.value;
  const pattern = /(<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|(<\/?[\w!-]*|\/?>)|([\w-]+)(?=\s*=|\s*:)|(#[\da-fA-F]{3,8}\b|\b\d+(?:px|%|em|rem|s)?\b)|\b(const|let|var|function|return|if|else|for)\b/g;
  let out = "";
  let last = 0;
  for (const m of src.matchAll(pattern)) {
    const kind = m[1] ? "c" : m[2] ? "s" : m[3] ? "t" : m[4] ? "a" : m[5] ? "n" : "k";
    out += escapeHtml(src.slice(last, m.index)) + `<span class="h-${kind}">${escapeHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  paint.innerHTML = out + escapeHtml(src.slice(last)) + "\n ";
  paint.scrollTop = code.scrollTop;
  paint.scrollLeft = code.scrollLeft;
}
code.oninput = colorize;
code.onscroll = () => {
  paint.scrollTop = code.scrollTop;
  paint.scrollLeft = code.scrollLeft;
};

function showCode() {
  frame.hidden = true;
  frame.removeAttribute("src");
  part(".v-edit").hidden = false;
  part(".v-chips").hidden = false;
}

// preview.html punya aturan keamanan sendiri, jadi CSS dan JS buatanmu bisa jalan
function showResult() {
  part(".v-edit").hidden = true;
  part(".v-chips").hidden = true;
  frame.hidden = false;
  frame.onload = () => frame.contentWindow.postMessage({ html: code.value }, "*");
  frame.src = "preview.html?" + Date.now();
}

part('[data-v="kode"]').onclick = showCode;
part('[data-v="hasil"]').onclick = showResult;
part('[data-v="tutup"]').onclick = () => {
  showCode();
  viewer.hidden = true;
};

// "|" adalah posisi kursor setelah disisipkan
const TEMPLATES = {
  "Halaman": '<!DOCTYPE html>\n<html>\n<head>\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <style>\n    body { background: #111; color: white; }\n  </style>\n</head>\n<body>\n  |\n</body>\n</html>',
  "<h1>": "<h1>|</h1>",
  "<h2>": "<h2>|</h2>",
  "<p>": "<p>|</p>",
  "<a>": '<a href="|">link</a>',
  "<img>": '<img src="|" alt="" width="200">',
  "<div>": "<div>|</div>",
  "<button>": "<button>|</button>",
  "<ul>": "<ul>\n  <li>|</li>\n</ul>",
  "<style>": "<style>\n  |\n</style>",
  "<script>": "<script>\n  |\n</scr" + "ipt>",
  "<video>": '<video src="|" autoplay muted loop playsinline width="100%"></video>',
  "{ }": "{ | }",
  '" "': '"|"'
};
for (const [label, snippet] of Object.entries(TEMPLATES)) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onpointerdown = (e) => e.preventDefault();
  b.onclick = () => {
    const start = code.selectionStart;
    const [before, after] = snippet.split("|");
    code.setRangeText(before + after, start, code.selectionEnd, "end");
    code.focus();
    code.selectionStart = code.selectionEnd = start + before.length;
    colorize();
  };
  part(".v-chips").append(b);
}

const openHtml = document.createElement("button");
openHtml.type = "button";
openHtml.textContent = "</> HTML";
openHtml.onclick = () => {
  viewer.hidden = false;
  colorize();
};
document.querySelector(".nav").append(openHtml);

/* --musikSambilNgoding-- */

const musicBar = document.createElement("div");
musicBar.className = "v-bar";

const picker = document.createElement("select");
picker.setAttribute("aria-label", "Pilih lagu");
picker.style.cssText = "flex:1;min-width:0;padding:8px;background:#111;color:#ffdd00;border:2px solid #fff;font-family:monospace";

function musicButton(label, name, action) {
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = label;
  b.setAttribute("aria-label", name);
  b.style.flex = "none";
  b.onclick = action;
  return b;
}

// songs berasal dari app.js
function fillPicker() {
  const playing = queue[current];
  picker.replaceChildren(new Option("Pilih lagu", ""), ...songs.map((s, i) => new Option(s.title + " - " + s.artist, i)));
  if (playing) picker.value = String(songs.findIndex((s) => s.id === playing.id));
}

function playFirstOr(action) {
  if (current >= 0) return action();
  queue = songs;
  playSong(0);
}

picker.onfocus = () => {
  if (picker.options.length !== songs.length + 1) fillPicker();
};
picker.onchange = () => {
  if (picker.value === "") return;
  queue = songs;
  playSong(Number(picker.value));
};

const musicToggle = musicButton(ICON.play, "Putar atau jeda", () => playFirstOr(toggle));
musicBar.append(
  picker,
  musicButton(ICON.prev, "Sebelumnya", () => playFirstOr(() => playSong(current - 1))),
  musicToggle,
  musicButton(ICON.next, "Berikutnya", () => playFirstOr(() => nextSong(false)))
);
viewer.append(musicBar);

audio.addEventListener("play", () => (musicToggle.innerHTML = ICON.pause));
audio.addEventListener("pause", () => (musicToggle.innerHTML = ICON.play));
document.addEventListener("songchange", fillPicker);
openHtml.addEventListener("click", () => {
  fillPicker();
  musicToggle.innerHTML = audio.paused ? ICON.play : ICON.pause;
});

/* --layarLuas-- */

const fullButton = document.createElement("button");
fullButton.type = "button";
fullButton.textContent = "Penuh";
fullButton.onclick = () => {
  const full = viewer.classList.toggle("full");
  fullButton.textContent = full ? "Kecilkan" : "Penuh";
};
part(".v-bar").insertBefore(fullButton, part('[data-v="tutup"]'));

// tinggi viewer mengikuti ruang yang tersisa saat keyboard HP muncul
if (window.visualViewport) {
  const fit = () => {
    viewer.style.height = visualViewport.height + "px";
    viewer.style.top = visualViewport.offsetTop + "px";
  };
  visualViewport.addEventListener("resize", fit);
  visualViewport.addEventListener("scroll", fit);
  fit();
}

/* --editDiPreview-- */

// Saat mode edit, script buatan pengguna dimatikan sementara supaya tidak ikut tersimpan hasilnya
function switchScripts(html, off) {
  const box = document.createElement("template");
  box.innerHTML = html;
  box.content.querySelectorAll("*").forEach((node) => {
    if (node.tagName === "SCRIPT") {
      if (off) {
        node.setAttribute("data-type", node.getAttribute("type") || "");
        node.setAttribute("type", "text/off");
      } else if (node.hasAttribute("data-type")) {
        const type = node.getAttribute("data-type");
        type ? node.setAttribute("type", type) : node.removeAttribute("type");
        node.removeAttribute("data-type");
      }
    }
    [...node.attributes].forEach(({ name, value }) => {
      const from = off ? /^on/ : /^data-off-on/;
      if (!from.test(name)) return;
      node.setAttribute(off ? "data-off-" + name : name.slice(9), value);
      node.removeAttribute(name);
    });
  });
  return box.innerHTML;
}

// hanya isi <body> yang diubah; bagian lain dari kode dibiarkan persis
function splitCode(src) {
  const open = src.match(/<body\b[^>]*>/i);
  if (!open) return ["", src, ""];
  const start = open.index + open[0].length;
  const end = src.toLowerCase().lastIndexOf("</body>");
  const stop = end < start ? src.length : end;
  return [src.slice(0, start), src.slice(start, stop), src.slice(stop)];
}

let editParts = null;
const editHelper = '<script>addEventListener("DOMContentLoaded",()=>{document.body.contentEditable="true";document.body.addEventListener("input",()=>parent.postMessage({edited:document.body.innerHTML},"*"));addEventListener("click",e=>e.preventDefault(),true)})</scr' + 'ipt>';

const editButton = document.createElement("button");
editButton.type = "button";
editButton.textContent = "Edit";
editButton.onclick = () => {
  const [head, body, tail] = splitCode(code.value);
  editParts = [head, tail];
  const doctype = head.match(/^\s*<!doctype[^>]*>/i)?.[0] || "<!DOCTYPE html>";
  const headOnly = head.replace(/^\s*<!doctype[^>]*>/i, "").replace(/<script\b[\s\S]*?<\/script>/gi, "");
  // teks kosong diberi satu baris agar tetap bisa diketik
  const page = doctype + editHelper + (head ? headOnly : '<meta name="viewport" content="width=device-width, initial-scale=1">') + switchScripts(body.trim() ? body : "<p>Ketik di sini</p>", true);
  part(".v-edit").hidden = true;
  part(".v-chips").hidden = true;
  frame.hidden = false;
  frame.onload = () => frame.contentWindow.postMessage({ html: page }, "*");
  frame.src = "preview.html?" + Date.now();
};
part(".v-bar").insertBefore(editButton, fullButton);

addEventListener("message", (e) => {
  if (!editParts || e.source !== frame.contentWindow || typeof e.data?.edited !== "string") return;
  code.value = editParts[0] + switchScripts(e.data.edited, false) + editParts[1];
  colorize();
});

// keluar dari mode edit saat pindah ke Kode, Hasil, atau Tutup
["kode", "hasil", "tutup"].forEach((name) =>
  part(`[data-v="${name}"]`).addEventListener("click", () => (editParts = null)));

/* --menuTambahDanProyek-- */

const toolBar = document.createElement("div");
toolBar.className = "v-bar v-tools";
part(".v-bar").after(toolBar);

function makeMenu(title, items) {
  const menu = document.createElement("select");
  menu.setAttribute("aria-label", title);
  menu.style.cssText = "flex:1;min-width:0;padding:7px;background:#111;color:#fff;border:2px solid #fff;font-family:monospace";
  menu.append(new Option(title, ""), ...Object.keys(items).map((k) => new Option(k, k)));
  menu.onchange = async () => {
    const action = items[menu.value];
    menu.value = "";
    if (!action) return;
    try {
      await action();
    } catch (err) {
      alert("Gagal: " + err.message);
    }
  };
  toolBar.append(menu);
}

const attr = (t) => escapeHtml(t).replace(/"/g, "&quot;");
const ask = (question, value = "") => (prompt(question, value) || "").trim();
const cssValue = (t) => t.replace(/[<>{};]/g, "");

// perbarui kotak kode, dan tampilan edit kalau sedang dibuka
function setCode(text) {
  code.value = text;
  colorize();
  if (editParts) editButton.click();
}

function addBody(snippet, atStart) {
  const [head, body, tail] = splitCode(code.value);
  setCode(head + (atStart ? "\n" + snippet + body : body.replace(/\s*$/, "") + "\n" + snippet + "\n") + tail);
}

function addCss(rule) {
  const src = code.value;
  const close = src.search(/<\/style>/i);
  if (close >= 0) return setCode(src.slice(0, close) + "  " + rule + "\n" + src.slice(close));
  const block = "<style>\n  " + rule + "\n</style>\n";
  const head = src.search(/<\/head>/i);
  setCode(head >= 0 ? src.slice(0, head) + block + src.slice(head) : block + src);
}

async function needAdmin() {
  if (!db) throw new Error("Supabase belum diatur.");
  const { data } = await db.auth.getSession();
  if (!data.session) throw new Error("Login admin dulu di halaman login.html, lalu balik ke sini.");
}

function pickFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files[0]);
    input.click();
  });
}

async function uploadMedia(accept) {
  await needAdmin();
  const file = await pickFile(accept);
  if (!file) return "";
  if (file.size > 15 * 1024 * 1024) throw new Error("Maksimal 15 MB.");
  const ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = "viewer/" + crypto.randomUUID() + "." + ext;
  const { error } = await db.storage.from("media").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return db.storage.from("media").getPublicUrl(path).data.publicUrl;
}

const imageTag = (url) => `<img src="${attr(url)}" alt="" style="max-width:100%">`;
const videoTag = (url) => `<video src="${attr(url)}" controls playsinline style="max-width:100%"></video>`;

function styleItem(question, example, build) {
  return () => {
    const target = ask("Elemen mana? (body, h1, h2, p, button, img)", "h1");
    if (!target) return;
    const value = question ? ask(question, example) : "";
    if (question && !value) return;
    addCss(cssValue(target) + " { " + build(cssValue(value)) + " }");
  };
}

makeMenu("+ Tambah", {
  "Judul": () => { const t = ask("Teks judul:", "Judul"); if (t) addBody("<h1>" + escapeHtml(t) + "</h1>"); },
  "Paragraf": () => { const t = ask("Teks:", "Halo"); if (t) addBody("<p>" + escapeHtml(t) + "</p>"); },
  "Button": () => { const t = ask("Teks tombol:", "Klik"); if (t) addBody("<button onclick=\"alert('Halo!')\">" + escapeHtml(t) + "</button>"); },
  "Button link": () => { const u = ask("Alamat link:", "https://"); if (u.length > 8) addBody(`<a href="${attr(u)}" target="_blank"><button>Buka</button></a>`); },
  "Gambar (link)": () => { const u = ask("Link gambar:", "https://"); if (u.length > 8) addBody(imageTag(u)); },
  "Gambar (upload)": async () => { const u = await uploadMedia("image/jpeg,image/png,image/webp,image/gif"); if (u) addBody(imageTag(u)); },
  "Video (link)": () => { const u = ask("Link mp4:", "https://"); if (u.length > 8) addBody(videoTag(u)); },
  "Video (upload)": async () => { const u = await uploadMedia("video/mp4,video/webm"); if (u) addBody(videoTag(u)); },
  "Video background": () => {
    const u = ask("Link mp4:", "https://");
    if (u.length <= 8) return;
    addBody(`<video src="${attr(u)}" autoplay muted loop playsinline class="latar"></video>`, true);
    addCss(".latar { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -1; }");
  }
});

const FONTS = ["Bangers", "Oswald", "Poppins", "Pacifico", "Lobster", "Bebas Neue", "Press Start 2P", "Permanent Marker", "Comic Neue", "Space Grotesk", "Archivo Black", "Dancing Script", "Orbitron", "Creepster", "Special Elite", "serif", "sans-serif", "monospace", "cursive"];

function addFont() {
  const target = ask("Elemen mana? (body, h1, h2, p, button)", "h1");
  if (!target) return;
  const pick = ask("Nomor font, atau ketik nama font Google lain:\n" + FONTS.map((f, i) => i + 1 + ". " + f).join("\n"));
  const name = (FONTS[Number(pick) - 1] || pick).replace(/[^a-zA-Z0-9 -]/g, "").trim();
  if (!name) return;
  const builtIn = ["serif", "sans-serif", "monospace", "cursive"].includes(name);
  if (!builtIn) {
    const link = `<link href="https://fonts.googleapis.com/css2?family=${name.replace(/ /g, "+")}&display=swap" rel="stylesheet">`;
    if (!code.value.includes(link)) {
      const head = code.value.search(/<\/head>/i);
      code.value = head >= 0 ? code.value.slice(0, head) + link + "\n" + code.value.slice(head) : link + "\n" + code.value;
    }
  }
  addCss(cssValue(target) + " { font-family: " + (builtIn ? name : "'" + name + "', sans-serif") + "; }");
}

makeMenu("+ CSS", {
  "Warna teks": styleItem("Warna:", "#ff2e2e", (v) => "color: " + v + ";"),
  "Warna background": styleItem("Warna:", "#111111", (v) => "background: " + v + ";"),
  "Gradient": styleItem("Dua warna, pisah koma:", "#ff90e8, #111111", (v) => "background: linear-gradient(" + v + "); min-height: 100vh;"),
  "Ukuran teks": styleItem("Ukuran (px):", "32", (v) => "font-size: " + parseInt(v, 10) + "px;"),
  "Font": addFont,
  "Ke tengah": styleItem("", "", () => "display: block; width: fit-content; margin-left: auto; margin-right: auto;"),
  "Neo brutalism": styleItem("", "", () => "border: 3px solid black; box-shadow: 6px 6px 0 black; padding: 10px 16px; background: #ff90e8; color: black;"),
  "Sudut bulat": styleItem("Bulat (px):", "16", (v) => "border-radius: " + parseInt(v, 10) + "px;"),
  "Cahaya teks": styleItem("Warna cahaya:", "hotpink", (v) => "text-shadow: 0 0 8px " + v + ", 0 0 20px " + v + ";")
});

async function findProjects() {
  await needAdmin();
  const { data, error } = await db.from("projects").select("name").order("updated_at", { ascending: false });
  if (error) throw error;
  return data.map((p) => p.name);
}

async function chooseProject(verb) {
  const names = await findProjects();
  if (!names.length) throw new Error("Belum ada proyek tersimpan.");
  const i = ask("Nomor proyek yang mau " + verb + ":\n" + names.map((n, k) => k + 1 + ". " + n).join("\n"));
  return names[Number(i) - 1];
}

let projectName = "";

makeMenu("Proyek", {
  "Simpan online": async () => {
    const names = await findProjects();
    const name = ask("Nama proyek:", projectName);
    if (!name) return;
    if (names.includes(name) && name !== projectName && !confirm("Timpa " + name + "?")) return;
    const { error } = await db.from("projects").upsert({ name, code: code.value, updated_at: new Date().toISOString() }, { onConflict: "name" });
    if (error) throw error;
    projectName = name;
    alert("Tersimpan.");
  },
  "Buka": async () => {
    const name = await chooseProject("dibuka");
    if (!name || (code.value.trim() && !confirm("Ganti kode sekarang?"))) return;
    const { data, error } = await db.from("projects").select("code").eq("name", name).single();
    if (error) throw error;
    projectName = name;
    setCode(data.code);
  },
  "Hapus": async () => {
    const name = await chooseProject("dihapus");
    if (!name || !confirm("Hapus " + name + "?")) return;
    const { error } = await db.from("projects").delete().eq("name", name);
    if (error) throw error;
    alert("Terhapus.");
  },
  "Download .html": () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([code.value], { type: "text/html" }));
    link.download = (projectName || "proyek") + ".html";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },
  "Kode baru": () => {
    if (code.value.trim() && !confirm("Kosongkan kode?")) return;
    projectName = "";
    setCode(SKELETON);
  }
});

// draf disimpan di HP supaya tidak hilang saat halaman di-refresh
try {
  code.value = localStorage.getItem("viewerDraft") || "";
} catch {}
setInterval(() => {
  try {
    localStorage.setItem("viewerDraft", code.value);
  } catch {}
}, 2000);

/* --undoRedo-- */

const past = [code.value];
let future = [];

// dicatat setelah berhenti mengetik sebentar, jadi undo tidak per huruf
function remember() {
  if (code.value === past[past.length - 1]) return;
  past.push(code.value);
  if (past.length > 100) past.shift();
  future = [];
}
setInterval(remember, 600);

function undo() {
  remember();
  if (past.length < 2) return;
  future.push(past.pop());
  setCode(past[past.length - 1]);
}

function redo() {
  remember();
  if (!future.length) return;
  past.push(future.pop());
  setCode(past[past.length - 1]);
}

[
  ["Sebelumnya (undo)", "M12.5 8c-2.65 0-5.05 1-6.9 2.6L2 7v9h9l-3.62-3.62C8.77 11.22 10.54 10.5 12.5 10.5c3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z", undo],
  ["Ulangi (redo)", "M18.4 10.6C16.55 9 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.97 7.22L3.9 16c1.05-3.19 4.06-5.5 7.6-5.5 1.96 0 3.73.72 5.12 1.88L13 16h9V7z", redo]
].forEach(([name, shape, action], i) => {
  const button = musicButton(svg(shape), name, action);
  toolBar.insertBefore(button, toolBar.children[i]);
});

code.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
  e.preventDefault();
  e.shiftKey ? redo() : undo();
});

/* --kerangkaAwal-- */

const SKELETON = '<!DOCTYPE html>\n<html lang="id">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Web Gua</title>\n  <style>\n    body { font-family: sans-serif; }\n  </style>\n</head>\n<body>\n  \n</body>\n</html>';

// editor yang masih kosong langsung diisi kerangka HTML, kursor ada di dalam <body>
openHtml.addEventListener("click", () => {
  if (code.value.trim()) return;
  setCode(SKELETON);
  past.splice(0, past.length, SKELETON);
  code.selectionStart = code.selectionEnd = SKELETON.indexOf("<body>") + 9;
});
