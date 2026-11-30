/* --cekAksesAdmin-- */

// Pengaman sebenarnya ada di Row Level Security (supabase/schema.sql)
async function guard() {
  if (!db) return location.replace("login.html");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return location.replace("login.html");

  const { data } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!data) {
    await db.auth.signOut();
    return location.replace("login.html");
  }
  $("panel").hidden = false;
  loadList();
}

/* --unggahFile-- */

async function upload(file, folder) {
  if (file.size > 15 * 1024 * 1024) throw new Error("Ukuran file maksimal 15 MB.");
  const ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = folder + "/" + crypto.randomUUID() + "." + ext;
  const { error } = await db.storage.from("media").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return { path, url: db.storage.from("media").getPublicUrl(path).data.publicUrl };
}

/* --pilihSumber-- */

async function source(fileId, urlId, folder) {
  const file = $(fileId).files[0];
  if (file) return upload(file, folder);
  const url = $(urlId).value.trim();
  if (url && !url.startsWith("https://")) throw new Error("URL harus diawali https://");
  return { path: null, url: url || null };
}

/* --terbitkanLagu-- */

$("form").onsubmit = async (e) => {
  e.preventDefault();
  const status = $("status");
  const button = e.target.querySelector("button");

  if (!$("audioFile").files[0] && !$("audioUrl").value.trim()) {
    return (status.textContent = "Pilih file lagu atau isi URL lagu.");
  }
  if (!confirm("Terbitkan lagu ini untuk semua pengguna?")) return;

  button.disabled = true;
  status.textContent = "Mengunggah...";
  const uploaded = [];

  try {
    const song = await source("audioFile", "audioUrl", "audio");
    uploaded.push(song.path);
    const art = await source("coverFile", "coverUrl", "cover");
    uploaded.push(art.path);

    const { error } = await db.from("songs").insert({
      title: $("title").value.trim(),
      artist: $("artist").value.trim(),
      lyrics: $("lyrics").value.trim() || null,
      audio_url: song.url,
      audio_path: song.path,
      cover_url: art.url,
      cover_path: art.path,
    });
    if (error) throw error;

    e.target.reset();
    status.textContent = "Lagu sudah terbit.";
    loadList();
  } catch (err) {
    const orphan = uploaded.filter(Boolean);
    if (orphan.length) await db.storage.from("media").remove(orphan);
    status.textContent = "Gagal: " + err.message;
  }
  button.disabled = false;
};

/* --hapusLagu-- */

async function removeSong(song) {
  if (!confirm('Hapus "' + song.title + '"?')) return;
  const { error } = await db.from("songs").delete().eq("id", song.id);
  if (error) return ($("status").textContent = "Gagal menghapus: " + error.message);

  const paths = [song.audio_path, song.cover_path].filter(Boolean);
  if (paths.length) await db.storage.from("media").remove(paths);
  loadList();
}

/* --daftarTerbit-- */

async function loadList() {
  const { data, error } = await db.from("songs").select("*").order("created_at", { ascending: false });
  if (error) return ($("status").textContent = "Gagal memuat: " + error.message);

  $("list").replaceChildren(...data.map((song) => {
    const li = el("li");
    const meta = el("span", "meta");
    meta.append(el("b", "", song.title), el("small", "", song.artist));
    const del = el("button", "icon-btn");
    del.ariaLabel = "Hapus";
    del.append(icon("fa-trash"));
    del.onclick = () => removeSong(song);
    li.append(cover(song.cover_url), meta, del);
    return li;
  }));
}

/* --keluarAkun-- */

$("logout").onclick = async () => {
  if (db) await db.auth.signOut();
  goTo("login.html", "Masuk");
};

guard();
