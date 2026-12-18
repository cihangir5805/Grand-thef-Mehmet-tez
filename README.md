# Şehir Hayatı RP — Alfa 0.2
Mobil öncelikli, üçüncü şahıs kamera açısına sahip düşük poligonlu 3D kasaba RP prototipi. Supabase Auth + Realtime ile oda tabanlı çevrim içi eşleşme.
## Çalıştırma
- npm install
- npm run dev
## Prototipte bulunanlar
- 3D kasaba ve üçüncü şahıs karakter kontrolü
- Klavye ve mobil joystick
- 10 karakterlik seçim ekranı; meslekler ve görev tanımları
- Yerel görev/ödül sistemi
- Supabase misafir oturumu, çevrim içi oda oluşturma/listeleme/katılma/ayrılma
- 10 kişilik oda kapasitesi ve oda başına benzersiz karakter seçimi
- Supabase Realtime Broadcast ile oyuncu konumu ve Presence ile çevrim içi oyuncu listesi
- Harita, meslek ve oda panelleri
- Basit gündüz/gece döngüsü
## Sonraki aşamalar
Güvenilir sunucu tarafı hareket doğrulaması/anti-hile, görev ve ekonomi RPC'leri, araç kullanımı, sesli sohbet ve Android APK. Supabase Dashboard > Authentication > Sign In / Providers bölümünde Anonymous Sign-Ins etkin olmalıdır.

## Android APK
The GitHub Actions workflow builds a landscape Android debug APK. Open Actions → Build Android APK and download the `sehir-hayati-rp-debug-apk` artifact after a successful run.
