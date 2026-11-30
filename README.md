# valmsc

Semua langkah bisa dikerjakan dari HP.

## 1. Supabase (database + penyimpanan)
1. Daftar di supabase.com, buat project baru.
2. Buka SQL Editor, tempel seluruh isi `supabase/schema.sql`, tekan Run (cukup sekali).
3. Authentication > Sign In / Providers: matikan "Allow new users to sign up".
4. Authentication > Users > Add user: buat email + password admin (centang auto confirm).
5. Salin UID user itu, lalu jalankan di SQL Editor:
   `insert into public.admins (user_id) values ('TEMPEL_UID');`
6. Project Settings > API: salin Project URL dan anon / publishable key ke `js/config.js`.

## 2. GitHub (lewat Termux)
Buat repository kosong bernama `valmsc` di github.com, lalu:

    termux-setup-storage
    pkg install git unzip nano
    cd ~
    unzip /sdcard/Download/valmsc.zip
    cd valmsc
    nano js/config.js
    git init -b main
    git config user.name "NAMA"
    git config user.email "EMAIL"
    git add .
    git commit -m "valmsc"
    git remote add origin https://github.com/USERNAME/valmsc.git
    git push -u origin main

Saat diminta password, tempel Personal Access Token GitHub (bukan password akun).

## 3. Vercel
Daftar vercel.com dengan GitHub > Add New Project > pilih `valmsc` > Preset: Other > Deploy.

## 4. Pakai
- Web publik: `https://NAMA-PROJECT.vercel.app`
- Admin: `https://NAMA-PROJECT.vercel.app/login.html`

## Catatan
- Paket gratis: 1 GB penyimpanan file, 5 GB transfer per bulan, project dijeda jika 1 minggu tidak aktif.
- Hanya unggah lagu milik sendiri atau yang ada izinnya.
