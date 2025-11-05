const express = require('express');
const pg = require('pg');
const dotenv = require('dotenv');
const auth = require('./auth/auth'); // Import authentication module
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

// Create database tables if they do not exist
const createTables = async () => {
  // Create users table
  await auth.createUsersTable(pool);
  
  // Create notes table with user_id foreign key
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      text TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
};

function initialize() {
  createTables()
    .then(() => console.log('Database tables are ready'))
    .catch((err) => console.error('Error creating database tables', err));
}

// Cross-origin resource sharing (CORS) middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  next();
});

// ============= Authentication Routes =============

// Register new user
app.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Username, email, and password are required' });
  }
  
  try {
    const result = await auth.register(pool, username, email, password);
    if (result.success) {
      res.status(201).json({ message: 'User registered successfully', user: result.user });
    } else {
      res.status(400).json({ error: result.error });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to register user' });
    console.error(err);
  }
});

// Login user
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  
  try {
    const result = await auth.login(pool, username, password);
    if (result.success) {
      res.json({ token: result.token, user: result.user });
    } else {
      res.status(401).json({ error: result.error });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to login' });
    console.error(err);
  }
});

// ============= Notes Routes (Protected) =============

// Get all notes for the authenticated user
app.get('/notes', auth.authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM notes WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.userId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve notes list' });
    console.error(err);
  }
});

// Create a new note for the authenticated user
app.post('/new-note', auth.authenticateToken, async (req, res) => {
  const { text } = req.body;
  
  if (!text) {
    return res.status(400).json({ error: 'Note text is required' });
  }
  
  try {
    const result = await pool.query(
      'INSERT INTO notes (text, user_id) VALUES ($1, $2) RETURNING id',
      [text, req.user.userId]
    );
    res.status(201).json({ noteId: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create note' });
    console.error(err);
  }
});

// Delete a note (only if it belongs to the authenticated user)
app.delete('/notes/:id', auth.authenticateToken, async (req, res) => {
  const noteId = req.params.id;
  
  try {
    const result = await pool.query(
      'DELETE FROM notes WHERE id = $1 AND user_id = $2 RETURNING id',
      [noteId, req.user.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or unauthorized' });
    }
    
    res.json({ message: 'Note deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete note' });
    console.error(err);
  }
});

initialize();

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});