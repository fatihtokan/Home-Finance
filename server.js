require('dotenv').config();
const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcrypt');

const app = express();
const PORT = process.env.PORT || 5500;
const SALT_ROUNDS = 10;

// Middleware'ler
app.use(cors()); // CORS politikası için
app.use(express.json()); // JSON formatındaki istek verilerini okuyabilmek için
app.use(express.static(path.join(__dirname))); // Statik dosyaların servis edilmesi için (örneğin HTML, CSS)

// MSSQL veritabanı bağlantı ayarları - artık .env dosyasından okunuyor
const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_NAME,
    options: {
        encrypt: true,
        trustServerCertificate: true
    }
};

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    cookie: {
      secure: false  // HTTPS yoksa false olmalı, local geliştirme için
    }
  }));

// Giriş yapılmış mı kontrolü - transaction API'lerini korumak için kullanılır
function requireLogin(req, res, next) {
    if (req.session && req.session.userId) {
        return next();
    }
    return res.status(401).json({ success: false, message: 'Bu işlem için giriş yapmalısınız.' });
}

// Giriş işlemi endpoint'i
app.post('/login', async (req, res) => {
    const { usernameOrEmail, password } = req.body;

    try {
        let pool = await sql.connect(dbConfig);
        let result = await pool.request()
            .input('usernameOrEmail', sql.NVarChar, usernameOrEmail)
            .query(`
                SELECT * FROM Users 
                WHERE (username = @usernameOrEmail OR email = @usernameOrEmail)
            `);

        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: "Kullanıcı adı veya şifre yanlış!" });
        }

        const user = result.recordset[0];
        const passwordMatches = await bcrypt.compare(password, user.password);

        if (!passwordMatches) {
            return res.status(401).json({ success: false, message: "Kullanıcı adı veya şifre yanlış!" });
        }

        // Oturum bilgisine kullanıcı id'sini yazıyoruz - requireLogin bunu kontrol edecek
        req.session.userId = user.id;
        res.status(200).json({ success: true, message: "Giriş başarılı!" });
    } catch (err) {
        console.error("Sunucu hatası:", err);
        res.status(500).json({ success: false, message: "Sunucu hatası!" });
    }
});

// Kayıt olma işlemi endpoint'i
app.post('/signup', async (req, res) => {
    const { username, email, password } = req.body;

    try {
        let pool = await sql.connect(dbConfig);

        // E-posta zaten var mı kontrolü
        let checkUser = await pool.request()
            .input('email', sql.NVarChar, email)
            .query('SELECT * FROM Users WHERE email = @email');

        if (checkUser.recordset.length > 0) {
            return res.status(400).json({ success: false, message: 'Bu e-mail ile zaten kayıt olunmuş!' });
        }

        // Şifreyi düz metin yerine hash'leyerek saklıyoruz
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        // Yeni kullanıcı ekleme
        await pool.request()
            .input('username', sql.NVarChar, username)
            .input('email', sql.NVarChar, email)
            .input('password', sql.NVarChar, hashedPassword)
            .query('INSERT INTO Users (username, email, password) VALUES (@username, @email, @password)');

        res.status(200).json({ success: true, message: 'Kayıt başarıyla tamamlandı!' });

    } catch (error) {
        console.error("Kayıt hatası:", error);
        res.status(500).json({ success: false, message: 'Sunucu hatası!' });
    }
});

// Toplam bakiye hesaplayan API
app.get('/api/getBalance', requireLogin, async (req, res) => {
    try {
        await sql.connect(dbConfig);
        const result = await sql.query(`
            SELECT 
                ISNULL(SUM(CASE WHEN type = 'Gelir' THEN amount ELSE 0 END), 0) -
                ISNULL(SUM(CASE WHEN type = 'Gider' THEN amount ELSE 0 END), 0) 
                AS bakiye
            FROM Transactions
        `);
        const balance = result.recordset[0].bakiye;
        res.json({ balance: balance });
    } catch (err) {
        console.error('Bakiye alınırken hata oluştu:', err);
        res.status(500).send('Sunucu hatası');
    }
});

// Toplam gelir hesaplayan API
app.get('/api/getGelir', requireLogin, async (req, res) => {
    try {
        await sql.connect(dbConfig);
        const result = await sql.query(`
            SELECT 
                ISNULL(SUM(CASE WHEN type = 'Gelir' THEN amount ELSE 0 END), 0) 
            AS gelir 
            FROM Transactions 
        `);
        const gelir = result.recordset[0].gelir;
        res.json({ gelir: gelir });
    } catch (err) {
        console.error('Gelir alınırken hata oluştu:', err);
        res.status(500).send('Sunucu hatası');
    }
});

// Toplam gider hesaplayan API
app.get('/api/getGider', requireLogin, async (req, res) => {
    try {
        await sql.connect(dbConfig);
        const result = await sql.query(`
            SELECT 
                ISNULL(SUM(CASE WHEN type = 'Gider' THEN amount ELSE 0 END), 0) 
            AS gider 
            FROM Transactions 
        `);
        const gider = result.recordset[0].gider;
        res.json({ gider: gider });
    } catch (err) {
        console.error('Gider alınırken hata oluştu:', err);
        res.status(500).send('Sunucu hatası');
    }
});

// Gelir detaylarını dönen API
app.get('/api/getGelirDetay', requireLogin, async (req, res) => {
    try {
        await sql.connect(dbConfig);
        const result = await sql.query(`
            SELECT category, amount FROM Transactions
            WHERE type = 'Gelir'
        `);
        res.json(result.recordset);
    } catch (err) {
        console.error('Gelir detay hatası:', err);
        res.status(500).send('Sunucu hatası');
    }
});

// Gider detaylarını dönen API
app.get('/api/getGiderDetay', requireLogin, async (req, res) => {
    try {
        await sql.connect(dbConfig);
        const result = await sql.query(`
            SELECT category, amount FROM Transactions
            WHERE type = 'Gider'
        `);
        res.json(result.recordset);
    } catch (err) {
        console.error('Gider detay hatası:', err);
        res.status(500).send('Sunucu hatası');
    }
});

// Son 10 işlemi dönen API
app.get('/api/getSonHareketler', requireLogin, async (req, res) => {
    try {
        await sql.connect(dbConfig);
        const result = await sql.query(`
            SELECT TOP 10 date, type, category, amount, description
            FROM Transactions
            ORDER BY date DESC
        `);
        res.json(result.recordset);
    } catch (err) {
        console.error('Son hareketler hatası:', err);
        res.status(500).send('Sunucu hatası');
    }
});

// Harcama (gider) kategorileri ve toplamlarını dönen API
app.get('/api/getHarcamaGrafik', requireLogin, async (req, res) => {
    try {
        await sql.connect(dbConfig);
        const result = await sql.query(`
            SELECT category, SUM(amount) AS toplamTutar
            FROM Transactions
            WHERE type = 'Gider'
            GROUP BY category
        `);
        res.json(result.recordset);
    } catch (err) {
        console.error('Harcama grafik hatası:', err);
        res.status(500).send('Sunucu hatası');
    }
});

// Yeni işlem (transaction) ekleme API
app.post('/api/addTransaction', requireLogin, async (req, res) => {
    const { description, amount, category, type, date } = req.body;

    try {
        let pool = await sql.connect(dbConfig);
        await pool.request()
            .input('description', sql.NVarChar, description)
            .input('amount', sql.Decimal(18, 2), amount)
            .input('category', sql.NVarChar, category)
            .input('type', sql.NVarChar, type)
            .input('date', sql.Date, date)
            .query(`
                INSERT INTO Transactions (description, amount, category, type, date)
                VALUES (@description, @amount, @category, @type, @date)
            `);

        res.json({ success: true });
    } catch (error) {
        console.error("Kayıt eklenirken hata:", error);
        res.status(500).json({ success: false, message: 'Sunucu hatası' });
    }
});

// Belirli bir kayıt bilgilerini getiren API
app.get('/api/getTransaction/:id', requireLogin, async (req, res) => {
    const { id } = req.params;
    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('id', sql.Int, id)
            .query('SELECT * FROM Transactions WHERE id = @id');

        if (result.recordset.length === 0) {
            res.status(404).json({ message: "Kayıt bulunamadı" });
        } else {
            res.json(result.recordset[0]);
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Sunucu hatası" });
    }
});


// Filtrelenmiş rapor verilerini dönen API
app.post('/api/getReport', requireLogin, async (req, res) => {
    const { category, type, startDate, endDate } = req.body;

    try {
        const pool = await sql.connect(dbConfig);

        // Filtreleme koşullarını oluştur
        let conditions = [];
        if (category && category !== 'Tümü') {
            conditions.push(`category = @category`);
        }
        if (type && type !== 'Tümü') {
            conditions.push(`type = @type`);
        }
        if (startDate) {
            conditions.push(`date >= @startDate`);
        }
        if (endDate) {
            conditions.push(`date <= @endDate`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        const result = await pool.request()
            .input('category', sql.NVarChar, category)
            .input('type', sql.NVarChar, type)
            .input('startDate', sql.DateTime, startDate)
            .input('endDate', sql.DateTime, endDate)
            .query(`
                SELECT id, date, type, category, description, amount 
                FROM Transactions 
                ${whereClause}
                ORDER BY date DESC
            `);

        res.json(result.recordset);
    } catch (err) {
        console.error("Rapor verisi çekilirken hata:", err);
        res.status(500).json({ message: "Sunucu hatası" });
    }
});


// Kayıt silme işlemi yapan API
app.delete('/api/deleteTransaction/:id', requireLogin, async (req, res) => {
    const { id } = req.params;

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM Transactions WHERE id = @id');

        res.status(200).json({ message: "Kayıt silindi" });
    } catch (err) {
        console.error("Silme hatası:", err);
        res.status(500).json({ message: "Sunucu hatası" });
    }
});

// Kayıt güncelleme işlemi yapan API
app.put('/api/updateTransaction/:id', requireLogin, async (req, res) => {
    const { id } = req.params;
    const { date, type, category, description, amount } = req.body;

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('id', sql.Int, id)
            .input('date', sql.DateTime, date)
            .input('type', sql.NVarChar, type)
            .input('category', sql.NVarChar, category)
            .input('description', sql.NVarChar, description)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
                UPDATE Transactions SET 
                    date = @date,
                    type = @type,
                    category = @category,
                    description = @description,
                    amount = @amount
                WHERE id = @id
            `);

        res.status(200).json({ message: "Kayıt güncellendi" });
    } catch (err) {
        console.error("Güncelleme hatası:", err);
        res.status(500).json({ message: "Sunucu hatası" });
    }
});

app.get('/api/logout', (req, res) => {
    req.session.destroy(err => {
      if (err) {
        return res.status(500).json({ success: false, message: 'Çıkış yapılamadı.' });
      }
      res.clearCookie('connect.sid');
      res.json({ success: true, redirectUrl: '/login.html' });
    });
  });
  
// Sunucuyu başlat
app.listen(PORT, () => {
    console.log(`✅ Sunucu http://localhost:${PORT} adresinde çalışıyor.`);
});
