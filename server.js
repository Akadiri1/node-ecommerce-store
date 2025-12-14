const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// --- DATABASE SETUP ---
const db = new sqlite3.Database('./shop.db', (err) => {
    if (err) console.error("Database error:", err.message);
    else console.log("Connected to the SQLite database.");
});

db.serialize(() => {
    // 1. Products Table
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        price REAL
    )`);

    // 2. Orders Table
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        total REAL,
        items TEXT,
        date TEXT
    )`);

    // 3. NEW: Users Table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT
    )`);

    // Seed Dummy Products if empty
    db.get("SELECT count(*) as count FROM products", (err, row) => {
        if (row.count === 0) {
            const stmt = db.prepare("INSERT INTO products (name, price) VALUES (?, ?)");
            stmt.run("Cool T-Shirt", 19.99);
            stmt.run("Running Shoes", 89.99);
            stmt.run("Fancy Watch", 150.00);
            stmt.finalize();
        }
    });
});

// --- API ROUTES ---

// 1. Register User
app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    db.run(`INSERT INTO users (username, password) VALUES (?, ?)`, [username, password], function(err) {
        if (err) return res.status(400).json({ error: "User already exists or error occurred" });
        res.json({ message: "User registered successfully!" });
    });
});

// 2. Login User
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get(`SELECT * FROM users WHERE username = ? AND password = ?`, [username, password], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(401).json({ error: "Invalid credentials" });
        
        // Send back the user info (in a real app, use a Token)
        res.json({ message: "Login successful", user: { id: row.id, username: row.username } });
    });
});

// 3. Get Products
app.get('/api/products', (req, res) => {
    db.all("SELECT * FROM products", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// 4. Get Single Product
app.get('/api/products/:id', (req, res) => {
    db.get("SELECT * FROM products WHERE id = ?", [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(row || {});
    });
});

// 5. Create Order (Now linked to a User)
app.post('/api/orders', (req, res) => {
    const { userId, total, items } = req.body; // Expect userId now
    const itemsString = JSON.stringify(items);
    const date = new Date().toISOString();

    db.run(`INSERT INTO orders (user_id, total, items, date) VALUES (?, ?, ?, ?)`, 
        [userId, total, itemsString, date], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Order processed!", orderId: this.lastID });
    });
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});