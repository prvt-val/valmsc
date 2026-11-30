/* --dataLagu-- */

let songs = [];
let playingId = null;

/* --pesanStatus-- */

function setStatus(text) {
  $("status").textContent = text;
  $("status").hidden = !text;
}

/* --gambarDaftar-- */

function render() {
  const q = $("search").value.trim().toLowerCase();
  const shown = songs.filter((s) => (s.title + " " + s.artist).toLowerCase().includes(q));

  $("list").replaceChildren(...shown.map((song) => {
    const li = el("li");
    const btn = el("button", song.id === playingId ? "song active" : "song");
    const meta = el("span", "meta");
    meta.append(el("b", "", song.title), el("small", "", song.artist));
    btn.append(cover(song.cover_url), meta);
    btn.onclick = () => {
      queue = shown;
      playSong(shown.indexOf(song));
      $("sheet").classList.add("show");
    };
    li.append(btn);
    return li;
  }));

  setStatus(shown.length ? "" : songs.length ? "Lagu tidak ditemukan." : "Belum ada lagu.");
}

/* --muatLagu-- */

async function loadSongs() {
  if (!db) {
    $("list").replaceChildren();
    return setStatus("Supabase belum diatur. Isi js/config.js.");
  }
  const { data, error } = await db.from("songs").select("*").order("created_at", { ascending: false });
  if (error) {
    $("list").replaceChildren();
    return setStatus("Gagal memuat lagu: " + error.message);
  }
  songs = data;
  render();
}

$("search").oninput = render;

document.addEventListener("songchange", (e) => {
  playingId = e.detail;
  render();
});

loadSongs();
