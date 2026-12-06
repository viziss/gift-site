const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'clients.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// === ПРИЗЫ ===
const PRIZES = {
    1: { text: 'Скидка 15% на следующее посещение', icon: '💸', weight: 100, note: '' },
    2: { text: 'Подарок: крем для рук', icon: '🧴', weight: 100, note: '' },
    3: { text: 'Подарок: патчи для глаз', icon: '👁️', weight: 100, note: '' },
    4: { text: 'Скидка 10% на следующее посещение', icon: '💸', weight: 100, note: '' },
    5: { text: 'Скидка 20% на следующее посещение', icon: '💸', weight: 100, note: '' },
    6: { text: '1 бесплатный сложный дизайн (на любом посещении)', icon: '💅', weight: 100, note: '' },
    7: { text: 'Сертификат на скидку 500₽ 🎉', icon: '🎟️', weight: 15, note: 'Действует с 1 января по 31 января' },
    8: { text: 'Подарок: крем для рук', icon: '🧴', weight: 100, note: '' },
    9: { text: 'Подарок: патчи для глаз', icon: '👁️', weight: 100, note: '' },
    10: { text: 'Небольшой подарок', icon: '🎁', weight: 12, note: 'Приятный сюрприз!' }
};

// === БАЗА (простой JSON-файл) ===
function loadDB() {
    try {
        if (fs.existsSync(DB_FILE)) {
            return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        }
    } catch (e) {
        console.error('Ошибка чтения БД:', e);
    }
    return { clients: {} };
}

function saveDB(db) {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// === ГЕНЕРАЦИЯ ТОКЕНА ===
function makeToken() {
    return crypto.randomBytes(12).toString('hex'); // например: a3f9c8e1b2d4...
}

// === ВЗВЕШЕННЫЙ ВЫБОР ===
function pickWeightedPrize() {
    const entries = Object.entries(PRIZES);
    const total = entries.reduce((s, [, p]) => s + p.weight, 0);
    let rand = Math.random() * total;
    for (const [num, prize] of entries) {
        if (rand < prize.weight) return Number(num);
        rand -= prize.weight;
    }
    return 1;
}

// === АДМИН: создать N клиентов ===
// GET /admin/create?count=20
app.get('/admin/create', (req, res) => {
    const count = Math.min(parseInt(req.query.count) || 10, 500);
    const db = loadDB();
    const created = [];
    for (let i = 0; i < count; i++) {
        const token = makeToken();
        db.clients[token] = {
            created: new Date().toISOString(),
            chosenBall: null,
            prizeNumber: null,
            openedAt: null
        };
        created.push({
            token,
            link: `${req.protocol}://${req.get('host')}/gift/${token}`
        });
    }
    saveDB(db);
    res.json({ created: created.length, links: created });
});

// === АДМИН: список всех клиентов и их выборов ===
// GET /admin/list
app.get('/admin/list', (req, res) => {
    const db = loadDB();
    const list = Object.entries(db.clients).map(([token, data]) => ({
        token,
        link: `${req.protocol}://${req.get('host')}/gift/${token}`,
        chosenBall: data.chosenBall,
        prize: data.prizeNumber ? PRIZES[data.prizeNumber].text : null,
        openedAt: data.openedAt,
        created: data.created
    }));
    res.json({ total: list.length, clients: list });
});

// === ПОЛУЧИТЬ СОСТОЯНИЕ КЛИЕНТА ПО ТОКЕНУ ===
// GET /api/state/:token
app.get('/api/state/:token', (req, res) => {
    const db = loadDB();
    const client = db.clients[req.params.token];
    if (!client) {
        return res.status(404).json({ error: 'Ссылка недействительна' });
    }
    if (client.chosenBall) {
        const prize = PRIZES[client.prizeNumber];
        return res.json({
            alreadyChosen: true,
            ball: client.chosenBall,
            prize: { icon: prize.icon, text: prize.text, note: prize.note }
        });
    }
    res.json({ alreadyChosen: false });
});

// === ОТКРЫТЬ ШАР ===
// POST /api/open/:token  body: { ball: 1..10 }
app.post('/api/open/:token', (req, res) => {
    const db = loadDB();
    const client =


db.clients[req.params.token];
    if (!client) {
        return res.status(404).json({ error: 'Ссылка недействительна' });
    }
    if (client.chosenBall) {
        const prize = PRIZES[client.prizeNumber];
        return res.status(409).json({
            error: 'Вы уже выбрали подарок',
            ball: client.chosenBall,
            prize: { icon: prize.icon, text: prize.text, note: prize.note }
        });
    }

    const ball = parseInt(req.body.ball);
    if (!ball || ball < 1 || ball > 10) {
        return res.status(400).json({ error: 'Неверный номер шара' });
    }

    // Определяем приз взвешенно на сервере (клиент не может подделать)
    const prizeNumber = pickWeightedPrize();
    const prize = PRIZES[prizeNumber];

    client.chosenBall = ball;
    client.prizeNumber = prizeNumber;
    client.openedAt = new Date().toISOString();
    saveDB(db);

    res.json({
        ball,
        prize: { icon: prize.icon, text: prize.text, note: prize.note }
    });
});

// === КРАСИВЫЙ URL ДЛЯ КЛИЕНТА ===
// GET /gift/:token -> отдаёт index.html
app.get('/gift/:token', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🎄 Сервер запущен: http://localhost:${PORT}`);
    console.log(`📋 Создать 20 ссылок: http://localhost:${PORT}/admin/create?count=20`);
    console.log(`📋 Список всех:       http://localhost:${PORT}/admin/list`);
});


