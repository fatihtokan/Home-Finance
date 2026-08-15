# Home Finance

Ev içi gelir-gider takibi yapmayı sağlayan, Node.js ve Express ile geliştirilmiş dinamik bir web uygulaması. Kullanıcılar üye olup giriş yaptıktan sonra gelir/gider kayıtlarını ekleyebilir, düzenleyebilir, silebilir; bakiyelerini, kategori bazlı harcama grafiklerini ve filtrelenebilir raporlarını görüntüleyebilir.

## Özellikler

- Kullanıcı kayıt / giriş / çıkış işlemleri (oturum tabanlı kimlik doğrulama)
- Şifreler `bcrypt` ile hash'lenerek saklanır
- Gelir-gider kayıtlarında tam CRUD desteği (ekleme, listeleme, güncelleme, silme)
- Bakiye, toplam gelir, toplam gider hesaplama
- Kategoriye göre harcama dağılımı (grafik verisi)
- Tarih / kategori / işlem tipine göre filtrelenebilir rapor ekranı
- Son 10 işlemin listelenmesi
- Oturum açmadan API uçlarına erişimi engelleyen yetkilendirme katmanı

## Kullanılan Teknolojiler

- **Backend:** Node.js, Express.js
- **Veritabanı:** Microsoft SQL Server (MSSQL)
- **Kimlik Doğrulama:** express-session, bcrypt
- **Frontend:** HTML, CSS, Vanilla JavaScript (Fetch API)

## Kurulum

1. Depoyu klonla:
   ```bash
   git clone <repo-url>
   cd home-finance
   ```

2. Bağımlılıkları yükle:
   ```bash
   npm install
   ```

3. `.env.example` dosyasını `.env` olarak kopyala ve kendi veritabanı bilgilerinle doldur:
   ```bash
   cp .env.example .env
   ```

4. MSSQL üzerinde `HomeFinance` adında bir veritabanı oluştur. Aşağıdaki temel tablolara ihtiyaç var:

   ```sql
   CREATE TABLE Users (
       id INT IDENTITY PRIMARY KEY,
       username NVARCHAR(50) NOT NULL,
       email NVARCHAR(100) NOT NULL UNIQUE,
       password NVARCHAR(255) NOT NULL
   );

   CREATE TABLE Transactions (
       id INT IDENTITY PRIMARY KEY,
       date DATE NOT NULL,
       type NVARCHAR(10) NOT NULL,       -- 'Gelir' veya 'Gider'
       category NVARCHAR(50) NOT NULL,
       description NVARCHAR(255),
       amount DECIMAL(18,2) NOT NULL
   );
   ```

5. Sunucuyu başlat:
   ```bash
   npm start
   ```

6. Tarayıcıdan `http://localhost:5500/login.html` adresine git.

## Proje Yapısı

```
├── server.js           # Express sunucusu ve API uçları
├── index.html           # Dashboard
├── login.html            # Giriş ekranı
├── signup.html            # Kayıt ekranı
├── rapor.html               # Filtrelenebilir rapor ekranı
├── settings.html              # Kullanıcı ayarları
├── style.css / index-style.css  # Stil dosyaları
└── image/                        # Logo ve görseller
```

## Notlar

Bu proje kişisel öğrenme ve portföy amacıyla geliştirilmiştir. `.env` dosyası ve veritabanı yedekleri güvenlik nedeniyle depoya dahil edilmemiştir.

## Ekran Görünümü

- Açık ve koyu tema desteği (Ayarlar sayfasından değiştirilebilir, tercih tüm sayfalarda hatırlanır)
- Responsive (mobil uyumlu) navigasyon menüsü
- Sayfa başına özel sekme başlıkları ve favicon
