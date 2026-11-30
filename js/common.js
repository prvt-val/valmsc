/* --koneksiDatabase-- */

const db = SUPABASE_URL.startsWith("https://") && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

/* --ambilElemen-- */

const $ = (id) => document.getElementById(id);

/* --buatElemen-- */

// textContent dipakai agar data dari database tidak bisa menyisipkan script
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/* --buatIkon-- */

function icon(name) {
  return el("i", "fa-solid " + name);
}

/* --buatCover-- */

function cover(url) {
  const box = el("span", "cover");
  if (url) {
    const img = el("img");
    img.src = url;
    img.alt = "";
    img.loading = "lazy";
    box.append(img);
  } else {
    box.append(icon("fa-music"));
  }
  return box;
}
