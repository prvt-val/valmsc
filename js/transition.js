/* --buatLayarTransisi-- */

const warp = document.createElement("div");
warp.className = "warp";
warp.innerHTML = '<div class="stars"></div><div class="ship"><i class="fa-solid fa-rocket"></i></div><p></p>';
document.body.append(warp);

for (let i = 0; i < 28; i++) {
  const star = document.createElement("span");
  star.style.top = Math.random() * 100 + "%";
  star.style.animationDelay = -Math.random() * 1.2 + "s";
  star.style.animationDuration = 0.7 + Math.random() + "s";
  warp.firstChild.append(star);
}

/* --pindahHalaman-- */

function goTo(url, name) {
  sessionStorage.setItem("warp", name);
  warp.querySelector("p").textContent = "Memuat " + name;
  warp.className = "warp enter";
  setTimeout(() => (location.href = url), 800);
}

/* --tutupTransisi-- */

const arriving = sessionStorage.getItem("warp");

if (arriving) {
  sessionStorage.removeItem("warp");
  warp.querySelector("p").textContent = "Memuat " + arriving;
  warp.className = "warp cover-screen";
  window.addEventListener("load", () => setTimeout(() => (warp.className = "warp leave"), 300));
}

// Reset saat pengguna menekan tombol kembali
window.addEventListener("pageshow", (e) => e.persisted && (warp.className = "warp"));

/* --tautanTransisi-- */

document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-page]");
  if (!link) return;
  e.preventDefault();
  goTo(link.getAttribute("href"), link.dataset.page);
});
