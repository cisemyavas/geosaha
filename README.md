<div align="center">

<img src="assets/icon.png" alt="GeoSaha logosu" width="112" />

# GeoSaha

**Telefonunuzu sahada çalışan bir alan ölçüm aracına dönüştürün.**

Sınırda yürüyün ya da dört köşeyi işaretleyin. GeoSaha alanı çizer, telefonda saklar ve QGIS'e hazır bir GeoJSON dosyası olarak verir.

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)](https://docs.expo.dev/)
[![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/testler-526%20ge%C3%A7iyor-2EA44F?logo=jest&logoColor=white)](#kalite)
[![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-0E7C66)](#kurulum)
[![License: MIT](https://img.shields.io/badge/lisans-MIT-yellow.svg)](LICENSE)

[Neden GeoSaha?](#neden-geosaha) · [Özellikler](#özellikler) · [Nasıl çalışır?](#nasıl-çalışır) · [Kullanım alanları](#kullanım-alanları) · [Kurulum](#kurulum) · [English](#in-english)

</div>

---

## Neden GeoSaha?

Bir arazinin, parkın ya da parselin sınırını çıkarmak için çoğu zaman iki yol vardır: pahalı GNSS ekipmanıyla sahaya ölçüm ekibi göndermek ya da masa başında uydu görüntüsü üzerinde tahmini çizim yapmak. İlki küçük işler için fazla maliyetli, ikincisi ise sahadaki gerçeği göstermiyor.

**GeoSaha bu ikisinin arasındaki boşluğu doldurmak için tasarlandı.** Herkesin cebindeki telefonu kullanır. Sahadaki kişi alanın sınırında yürür ya da köşelerinde durur. Uygulama GPS okumalarını temizler, ortalamasını alır, alanın şeklini çıkarır ve sonucu herhangi bir CBS (Coğrafi Bilgi Sistemi) yazılımının açabileceği standart bir dosyaya dönüştürür.

Tasarımın merkezinde **sahada, güneş altında, tek elle çalışan biri** var:

- **İlk kez kullanan biri bile ne yapacağını bilmeli.** Bütün yönergeler ekranın üstündeki tek bir sarı kartta durur. Düğmeler yalnızca yaptıkları işi söyler: *"İkinci Köşeyi Kaydet"*.
- **Hata pahalıdır.** Büyük bir alanı yeniden yürümek saatler alır. Bu yüzden ölçüm her adımda telefona kaydedilir, uygulama kapansa bile kaldığınız yerden devam edersiniz.
- **İnternet yoksa da çalışmalı.** Ölçüm tamamen cihazda yapılır. Bağlantı yokken yalnızca harita görüntüsü gelmeyebilir.

> GeoSaha hızlı ve tekrarlanabilir **saha tespiti** içindir. Telefon GPS'i birkaç metre hassasiyetindedir. Resmî kadastro ve tapu ölçümlerinin yerine geçmez.

---

## Özellikler

### 📐 İki ölçüm modu

| | **Dörtgen modu** | **Serbest mod** |
|---|---|---|
| **Ne zaman?** | Köşeleri belli, düzgün alanlar | Eğri ya da düzensiz sınırlar |
| **Nasıl?** | Dört köşede durup düğmeye basılır | Sınır boyunca yürünür ve başlangıca dönülür |
| **Köşeler** | Her köşe 10–20 saniyelik GPS örneklemesiyle alınır | 3 saniye durulan yer otomatik köşe olur, telefon titrer |
| **Ek yetenek** | Birden çok alan tek bir **bölge** olarak kaydedilir (MultiPolygon) | Yürünen izin tamamı saklanır ve dışa aktarılır |

### 🎯 Doğruluk için mühendislik

- **Ağırlıklı GPS ortalaması.** Her köşe tek bir anlık okuma değil, bir okuma demetidir. Eski ve aykırı okumalar atılır, kalanlar hassasiyetin karesiyle ters orantılı ağırlıklandırılır. ±2 m'lik bir okuma, ±10 m'lik bir okumadan yaklaşık 25 kat daha fazla sayılır.
- **"Konum oturdu mu?" kontrolü.** Yeni durmuş bir telefonun konumu birkaç saniye kaymaya devam eder. GeoSaha son okumaları tüm demetle karşılaştırır ve konum oturmadan köşeyi kaydetmez.
- **Kalman filtresiyle iz yumuşatma.** Yürüme izi tek boyutlu bir Kalman filtresinden geçer. İnsanın yürüyemeyeceği hızdaki sıçramalar GPS hatası sayılıp atılır.
- **Metre cinsinden sadeleştirme.** Douglas–Peucker algoritması dereceyle değil metreyle çalışır, böylece her enlemde aynı sonucu verir. İşaretlenen köşeler hiçbir zaman silinmez.
- **Düğüm çözme.** GPS titremesinin izde oluşturduğu küçük ilmekler kesilip atılır. Büyük bir kesişme ise sessizce silinmez, kullanıcıya gösterilir.
- **Çapraz işaretlenen köşeler.** Köşeler yanlış sırayla işaretlenirse ortaya papyon şeklinde bir alan çıkar. GeoSaha köşeleri doğru sıraya dizer ve bunu kullanıcıya söyler.
- **Akıllı kapanış.** Alan ancak başlangıçtan en az 10 m uzaklaşıp en az 20 m yürüdükten sonra, başlangıca 5 m yaklaşınca kapanır. GPS zayıfsa bu yarıçap en fazla 8 m'ye kadar genişler. Gerekirse kalan boşluk düz bir çizgiyle kapatılabilir.

### 🛡️ Kaydetmeden önce doğrulama

Hatalı bir şekil kaydedilmez. Uyarı gerektiren durumlarda ise kullanıcının onayı istenir.

| Engelleyen hatalar | Onay isteyen uyarılar |
|---|---|
| 3'ten az nokta | Çok ince, neredeyse tek çizgi olan şekil |
| Kenarları birbirini kesen şekil | Hassasiyeti düşük noktalar |
| 1 m²'den küçük alan | 1 km²'den büyük alan |
| Arası 1 m'den az olan köşeler | |

### 🌤️ Sahada kullanım için tasarlandı

- **Güneş altında okunabilirlik.** Renk kontrastları gözle değil **ölçülerek** seçildi. Her renk çifti WCAG oranlarını testlerle doğrular.
- **Kolay dokunma.** Android için en az 48 dp dokunma alanı var. Ana ölçüm düğmesi 72 dp büyüklüğünde.
- **Durumu yalnızca renkle göstermez.** Renk her zaman bir etiket, çerçeve ya da simgeyle birlikte kullanılır.
- **Nokta kalitesi renk kodlu.** 5 m'ye kadar yeşil, 10 m'ye kadar sarı, daha kötüsü kırmızı.
- **Yarım kalan ölçüm kurtarma.** Uygulama kapansa da, telefon kilitlense de ölçüm kaybolmaz. Kaldığınız yerden devam edersiniz.
- **Noktaları sonradan düzeltme.** Yanlış duran bir nokta haritada sürüklenerek düzeltilir. Orijinal GPS konumu ayrıca saklanır, böylece neyin değiştiği her zaman izlenebilir.
- **Çevrimdışı farkındalık.** İnternet yoksa sarı kart bunu söyler ve ölçümün etkilenmediğini belirtir.

### 📤 Veri ve dışa aktarma

- **GeoJSON (RFC 7946)** formatında çıktı verir. Alanlar, yürünen izler ve noktalar ayrı katmanlar halinde yazılır. Dosya QGIS'te ve geojson.io'da doğrudan açılır.
- Dosya paylaşım menüsüyle (e-posta, WhatsApp, Drive…) gönderilebilir ya da panoya kopyalanabilir.
- Dosya telefondan çıkmadan önce doğrulanır. Bir sorun varsa paylaşmadan önce gösterilir.
- Kayıtlı alanlar listesinde **Türkçe karakter duyarlı arama** (`ı/i`, `ş/s` aynı kabul edilir), sıralama, çoklu seçim, toplu silme ve toplu dışa aktarma bulunur.
- Uydu, hibrit ve standart harita katmanları arasında geçiş yapılabilir. Kayıtlı tüm alanlar harita üzerinde görünür.

---

## Nasıl çalışır?

```mermaid
flowchart LR
    A(["Yeni Ölçüm"]) --> B{"Mod seçimi"}
    B -->|Dörtgen| C["Her köşede dur<br/>10–20 sn GPS örneklemesi"]
    B -->|Serbest| D["Sınır boyunca yürü<br/>köşede 3 sn dur, telefon titrer"]
    C --> E["Köşe sırası düzeltilir<br/>şekil doğrulanır"]
    D --> F["Başlangıca dön<br/>iz temizlenir ve sadeleşir"]
    E --> G[("Telefonda kaydedilir")]
    F --> G
    G --> H["GeoJSON<br/>QGIS · geojson.io · CBS"]
```

**Dörtgen modu:** Başlat'a basın, ilk köşeye gidin ve düğmeye basın. Telefonu sabit tuttuğunuz en az 10 saniyede köşe kaydedilir. Dört köşeden sonra şekli kontrol edip kaydedersiniz. Aynı bölgede başka bir alan da varsa *Alan Ekle* ile devam eder, hepsini tek kayıt olarak saklarsınız.

**Serbest mod:** Sınırda bir noktada durup Başlat'a basın ve sınır boyunca yürüyün. Köşelerde birkaç saniye durduğunuzda telefon titrer ve köşe işaretlenir. Başlangıca döndüğünüzde *Alanı Kapat* düğmesi belirir.

---

## Kullanım alanları

GeoSaha'nın çekirdeği belirli bir sektöre bağlı değildir. "Bir yerin sınırını sahada, hızlı ve tekrarlanabilir biçimde çıkarmak" gereken her işte kullanılabilir:

| Alan | Örnek kullanım |
|---|---|
| 🌾 **Tarım** | Tarla ve parsel sınırı çıkarma, ekim, gübreleme ve ilaçlama için alan planlama, kooperatif üyelerinin parsellerini haritalama |
| 🌳 **Park ve peyzaj yönetimi** | Yeşil alan, çim, çiçeklik ve ağaçlandırma alanlarının envanteri, bakım ihale alanlarının belirlenmesi |
| 🏗️ **İnşaat ve şantiye** | Şantiye sınırının ön keşfi, hafriyat ve döküm alanlarının hızlı tespiti, saha ilerleme kayıtları |
| 🏡 **Emlak ve arsa** | Arsa ön incelemesi, ilan ve ekspertiz öncesi yaklaşık sınırın görselleştirilmesi |
| 🛡️ **Sigorta ve hasar tespiti** | Dolu, sel ya da yangından etkilenen tarım alanının sınırının sahada belgelenmesi |
| 🚨 **Afet ve acil durum** | Sel, heyelan veya yangın bölgelerinin hızlı haritalanması, toplanma alanlarının belirlenmesi. İnternet olmadan da çalışır. |
| 🌲 **Ormancılık ve çevre** | Ağaçlandırma sahaları, erozyon ve habitat izleme, kaçak kesim ya da işgal tespiti |
| ☀️ **Yenilenebilir enerji** | GES (güneş enerjisi santrali) ön fizibilitesi için arazi sınırı ve kullanılabilir alanın tespiti |
| 🏛️ **Belediye hizmetleri** | Pazar yeri, otopark, kaldırım ve kamusal alanların envanteri, işgaliye tespiti |
| 🏺 **Arkeoloji ve saha araştırması** | Kazı ve yüzey araştırması alanlarının sınırlandırılması, örnekleme bölgeleri |
| 🎪 **Etkinlik ve spor** | Festival ve konser alanı planlama, spor sahası ve parkur ölçümü |
| 🎓 **Eğitim** | Coğrafya ve CBS derslerinde arazi çalışması, öğrencilerin kendi verisini üretip QGIS'te analiz etmesi |
| 🤝 **STK ve gönüllü haritacılık** | Topluluk bahçeleri, mera ve ortak kullanım alanlarının belgelenmesi |

---

## GeoJSON çıktısı

Her dışa aktarma, standart bir `FeatureCollection` dosyasıdır. Alan, iz ve nokta ayrı katmanlardır. Alanın yüzölçümü ve çevresi dosyaya bilerek yazılmaz, çünkü CBS yazılımları bunları geometriden daha doğru hesaplar.

```jsonc
{
  "type": "FeatureCollection",
  "geosaha": { "schemaVersion": 4, "exportedAt": "2026-12-07T10:42:00.000Z", "areaCount": 1 },
  "features": [
    {
      "type": "Feature",
      "id": "…",
      "geometry": { "type": "Polygon", "coordinates": [[[32.8541203, 39.9207741], "…"]] },
      "properties": {
        "featureType": "area", "name": "Kuzey Otopark", "mode": "quad",
        "partCount": 1, "pointCount": 4, "avgAccuracyM": 3.2
      }
    },
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [32.8541203, 39.9207741] },
      "properties": {
        "featureType": "point", "role": "corner", "seq": 1,
        "accuracyM": 2.8, "sampleCount": 12, "edited": false
      }
    }
  ]
}
```

---

## Teknoloji

| Katman | Kullanılan |
|---|---|
| Uygulama | [Expo SDK 58](https://docs.expo.dev/), React Native 0.88, React 19, TypeScript (strict) |
| Gezinme | Expo Router (dosya tabanlı, tipli rotalar) |
| Harita ve konum | `react-native-maps`, `expo-location` |
| Durum ve kalıcılık | Zustand `persist` + `expo-sqlite/kv-store` (cihaz içi, sunucusuz) |
| Geometri | Turf.js modülleri ve projeye özel algoritmalar (ortalama, Kalman, Douglas–Peucker, düğüm çözme) |
| Formlar | React Hook Form + Zod |
| Arayüz | Lucide ikonları, Inter yazı tipi, `@shopify/flash-list`, haptik geri bildirim |
| Test | Jest + `jest-expo`, React Native Testing Library |
| Derleme | EAS Build (Android APK) |

### Proje yapısı

```text
app/                    Ekranlar (Expo Router)
├─ index.tsx            Ana harita
├─ measure/             Yeni ölçüm ve canlı ölçüm ekranı
├─ areas/               Kayıtlı alanlar, detay ve düzenleme
└─ export.tsx           GeoJSON önizleme ve paylaşım
src/
├─ components/          Yeniden kullanılabilir arayüz parçaları (ui, map, measure, area)
├─ features/            Özellik mantığı: location, measure, guide, export, network
├─ lib/geo/             Saf geometri: ortalama, sadeleştirme, yumuşatma, doğrulama…
├─ lib/geojson/         RFC 7946 uyumlu dışa aktarma ve doğrulama
├─ store/               Zustand store'ları ve sürüm geçişleri (migrations)
├─ theme/               Renk paleti, tasarım token'ları, WCAG kontrast yardımcıları
└─ i18n/                Tüm arayüz metinleri tek dosyada
```

Geometri ve konum mantığı arayüzden ayrı, saf TypeScript fonksiyonları olarak yazıldı. Bu sayede algoritmaların neredeyse tamamı telefona ihtiyaç duymadan test edilebiliyor.

---

## Kurulum

**Gereksinimler:** Node.js 22.13+ veya 24.3+, npm, telefonda [Expo Go](https://expo.dev/go) uygulaması.

```bash
git clone https://github.com/cisemyavas/geosaha.git
cd geosaha
npm install
npx expo start
```

Terminalde çıkan QR kodu Expo Go ile okutun. Expo Go kendi harita anahtarını getirdiği için geliştirme sırasında ek bir anahtar gerekmez.

### Evde test: sahte konum modu

Serbest modu sahaya çıkmadan denemek için `.env.example` dosyasını `.env.local` adıyla kopyalayıp `EXPO_PUBLIC_MOCK_LOCATION=1` yapın. Uygulama gerçek GPS yerine 60 × 40 m'lik bir dikdörtgenin çevresinde yürür. Bu mod yalnızca geliştirme derlemelerinde çalışır, yayın derlemesi bu ayarı yok sayar.

### Android APK derlemek

Android haritası bir Google Maps API anahtarı ister. **Anahtar koda ya da depoya hiçbir zaman yazılmaz.** Derleme sırasında EAS ortam değişkeninden okunur (bkz. [`app.config.ts`](app.config.ts)).

```bash
# Anahtarı gizli bir EAS değişkeni olarak ekleyin (değer komut satırında değil, istemde sorulur)
npx eas-cli@latest env:set preview --name GOOGLE_MAPS_ANDROID_API_KEY --visibility secret

# APK derleyin
npx eas-cli@latest build --profile preview --platform android
```

Anahtar tanımlı değilse derleme bilerek durur, haritası açılmayan bir APK üretilmez. Google Cloud Console'da anahtarı uygulamanın paket adı ve imza parmak iziyle sınırlamanız önerilir.

---

## Kalite

```bash
npx jest            # 37 test dosyası, 526 test
npx tsc --noEmit    # tip denetimi
npx expo lint       # lint
```

- **526 birim testi** geometri, GPS ortalama, kapanış kuralları, iz kaydı, GeoJSON şeması, store geçişleri, yönerge kartı metinleri ve renk kontrastlarını kapsar.
- Yönerge kartı bir düğmeyi anıyorsa, testler o düğmenin etiketinin birebir aynı olduğunu doğrular.
- Kalıcı veri sürümlenmiştir. Eski sürümle kaydedilmiş alanlar yeni sürüme otomatik ve testli olarak taşınır.

---

## Gizlilik ve güvenlik

- **Hesap, sunucu ve takip yok.** Tüm ölçümler yalnızca telefonda saklanır. Ölçüm verisi, siz paylaşmadıkça cihazdan çıkmaz.
- **Konum yalnızca uygulama açıkken kullanılır.** Arka planda konum izni istenmez. Uygulamadan çıkıldığında ölçüm duraklar.
- **Kullanılmayan Android izinleri** (depolama, üstte gösterme, açılışta başlama) derlemeden açıkça çıkarılmıştır.
- **Gizli anahtarlar depoda yer almaz.** `.env.local`, imza dosyaları (`*.jks`, `*.p12`, `*.key`…) ve yerel ayarlar `.gitignore` ile dışarıda tutulur.

---

## Yol haritası

- [ ] İngilizce arayüz
- [ ] KML ve Shapefile dışa aktarma
- [ ] İsteğe bağlı yüzölçümü gösterimi (m², dönüm, hektar)
- [ ] Harici RTK/GNSS alıcı desteği (santimetre hassasiyeti için)
- [ ] Ekip içi paylaşım ve bulut yedekleme

---

## In English

**GeoSaha** is an offline-first mobile app that turns an ordinary phone into a field area-surveying tool. Walk the boundary (free mode) or stand at four corners (quad mode). GeoSaha cleans and averages the GPS readings, builds a validated polygon, stores it on the device and exports standards-compliant **GeoJSON (RFC 7946)** that opens directly in QGIS.

Under the hood it uses inverse-variance weighted GPS averaging with outlier rejection, a settle detector for corner captures, a 1-D Kalman filter with jump rejection for walked tracks, metre-based Douglas–Peucker simplification, self-intersection repair and pre-save validation. It is built with Expo SDK 58, React Native, TypeScript and Zustand, and covered by 526 unit tests. The UI is designed for outdoor use: measured WCAG contrast for sunlight, 48 dp touch targets and a single guide card that tells first-time users exactly what to do next. The interface is currently in Turkish.

Use cases include agriculture, park and landscape management, construction site surveys, insurance damage assessment, disaster response, forestry, solar-farm feasibility, municipal inventories, archaeology and GIS education.

---

## Lisans

[MIT](LICENSE) © 2026 Çisem Yavaş
