const express = require('express');
const pg = require('pg'); // PostgreSQL client
const dotenv = require('dotenv');// Environment variable management
const app = express();
const port = 3000;
dotenv.config();


// Middleware to parse JSON bodies
app.use(express.json());

// PostgreSQL client setup
const pool = new pg.Pool({
  user: process.env.DATABASE_USER || 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  database: process.env.DATABASE_NAME || 'todoapp',
  password: process.env.DATABASE_PASSWORD || 'postgres',
  port: process.env.DATABASE_PORT || 5432,
});


// create database tables if they do not exist
const createTables = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      text TEXT NOT NULL
    );
  `);
};

function initialize() {
  createTables()
    .then(() => console.log('Database tables are ready'))
    .catch((err) => console.error('Error creating database tables', err));
}

//cross-origin resource sharing (CORS) middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  next();
});

app.get('/notes', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM notes');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve notes list' });
    console.error(err);
  }
});

app.post('/new-note', async (req, res) => {
  const { text } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO notes (text) VALUES ($1) RETURNING id',
      [ text ]
    );
    res.status(201).json({ noteId: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create note' });
    console.error(err);
  }
});

initialize()

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});