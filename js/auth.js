/* --prosesLogin-- */

$("login").onsubmit = async (e) => {
  e.preventDefault();
  const status = $("status");
  if (!db) return (status.textContent = "Supabase belum diatur. Isi js/config.js.");

  const button = e.target.querySelector("button");
  button.disabled = true;
  status.textContent = "Memeriksa...";

  const { error } = await db.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value,
  });

  if (error) {
    button.disabled = false;
    return (status.textContent = "Email atau password salah.");
  }
  goTo("admin.html", "Panel Admin");
};
