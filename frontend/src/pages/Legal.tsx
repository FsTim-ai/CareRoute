/** Pemberitahuan bahasa sederhana tentang apa yang sebenarnya dilakukan aplikasi. Bukan nasihat hukum: tinjau sebelum rilis. */

export function Privacy() {
  return (
    <div className="wrap page prose">
      <h1>Privasi</h1>
      <p className="lede">Apa yang dilakukan situs ini dengan informasi Anda, dalam bahasa sederhana.</p>

      <h2>Lokasi</h2>
      <p>
        Saat pertama membuka situs, browser meminta izin lokasi Anda. Lokasi hanya disimpan di tab browser ini dan dikirim ke
        server CareRoute bersama pencarian agar jarak bisa dihitung. Bila menolak, Anda bisa memilih wilayah secara manual.
        Koordinat tidak dikirim ke Gemini.
      </p>

      <h2>Rumah sakit tersimpan</h2>
      <p>Rumah sakit yang Anda simpan hanya disimpan di browser ini. Menghapus data situs akan menghapusnya.</p>

      <h2>Percakapan dengan asisten</h2>
      <p>
        Percakapan disimpan di memori dan hilang saat halaman dimuat ulang. Setiap pesan diproses server CareRoute. Bila Gemini
        terhubung, pesan Anda juga dikirim ke Google, jadi jangan menulis nama atau data pribadi. Halaman asisten menyebutkan
        apakah Gemini sedang terhubung.
      </p>

      <h2>Ulasan</h2>
      <p>Komentar yang Anda kirim disimpan server CareRoute dan dapat dilihat pengunjung lain.</p>

      <h2>Kontak</h2>
      <p>Belum ada alamat kontak yang dipublikasikan. Pemberitahuan ini menjelaskan perangkat lunaknya dan belum ditinjau secara hukum.</p>
    </div>
  );
}

export function Terms() {
  return (
    <div className="wrap page prose">
      <h1>Ketentuan penggunaan</h1>
      <p className="lede">Mohon baca sebelum mengandalkan apa pun yang tampil di sini.</p>

      <h2>Bukan nasihat medis</h2>
      <p>
        CareRoute membantu menemukan rumah sakit. Aplikasi ini tidak mendiagnosis, mengobati, atau meresepkan. Saran AI hanya
        informasi dan tidak menggantikan nasihat tenaga medis. Dalam keadaan darurat, hubungi 112 atau 119 dan jangan
        mengandalkan situs ini.
      </p>

      <h2>Informasi bisa keliru</h2>
      <p>
        Lokasi, layanan, kapasitas tempat tidur, dan rating berasal dari data yang terhubung ke situs ini dan dapat kosong,
        usang, atau berupa angka simulasi. Koordinat bersifat perkiraan. Selalu hubungi rumah sakit sebelum berangkat.
      </p>

      <h2>Tanggung jawab Anda</h2>
      <p>Anda yang menentukan di mana berobat. CareRoute disediakan apa adanya, tanpa jaminan bahwa suatu rumah sakit dapat menangani Anda.</p>

      <p className="muted">Ketentuan ini menjelaskan perangkat lunaknya dan belum ditinjau secara hukum.</p>
    </div>
  );
}
