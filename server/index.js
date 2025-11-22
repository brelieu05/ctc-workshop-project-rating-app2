const express = require('express');
const http = require('http');
const net = require('net');
const socketIo = require('socket.io');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CLIENT_URL || "*",
    methods: ["GET", "POST"],
    credentials: true
  }
});

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '../client/build')));

// Initialize database
const db = new sqlite3.Database('./ratings.db', (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.serialize(() => {
    // Projects table
    db.run(`CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Favorites table - tracks which users favorited which projects
    db.run(`CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(project_id, user_id),
      FOREIGN KEY(project_id) REFERENCES projects(id)
    )`);

    // Comments table
    db.run(`CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      comment TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(project_id) REFERENCES projects(id)
    )`);
  });
}

// API Routes

// Get all projects (favorites are private per user)
app.get('/api/projects', (req, res) => {
  const userId = req.query.userId || null;
  
  db.all(`
    SELECT 
      p.id,
      p.name,
      p.created_at,
      CASE WHEN ? IS NOT NULL THEN 
        EXISTS(SELECT 1 FROM favorites WHERE project_id = p.id AND user_id = ?)
      ELSE 0 END as is_favorited
    FROM projects p
    ORDER BY p.name ASC
  `, [userId, userId], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows.map(row => ({
        id: row.id,
        name: row.name,
        created_at: row.created_at,
        is_favorited: row.is_favorited === 1
      })));
    }
  });
});

// Add a new project
app.post('/api/projects', (req, res) => {
  const { name } = req.body;
  
  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Project name is required' });
  }

  db.run('INSERT INTO projects (name) VALUES (?)', [name.trim()], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE constraint')) {
        return res.status(400).json({ error: 'Project name already exists' });
      }
      return res.status(500).json({ error: err.message });
    }
    
    res.json({ id: this.lastID, name: name.trim() });
    io.emit('projectAdded', { id: this.lastID, name: name.trim() });
  });
});

// Get favorite count for a project (for presenter view)
app.get('/api/projects/:id/favorites', (req, res) => {
  const projectId = req.params.id;

  db.get('SELECT COUNT(*) as favorite_count FROM favorites WHERE project_id = ?', 
    [projectId], 
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ projectId: parseInt(projectId), favorite_count: row.favorite_count });
    }
  );
});

// Delete a project
app.delete('/api/projects/:id', (req, res) => {
  const projectId = req.params.id;

  // First check if project exists
  db.get('SELECT id FROM projects WHERE id = ?', [projectId], (err, project) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Delete project (cascade will handle favorites and comments due to FOREIGN KEY)
    // But SQLite doesn't support CASCADE DELETE by default, so we delete manually
    db.serialize(() => {
      db.run('DELETE FROM favorites WHERE project_id = ?', [projectId], (err) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
      });

      db.run('DELETE FROM comments WHERE project_id = ?', [projectId], (err) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
      });

      db.run('DELETE FROM projects WHERE id = ?', [projectId], function(err) {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        io.emit('projectDeleted', { projectId: parseInt(projectId) });
        res.json({ success: true, message: 'Project deleted successfully' });
      });
    });
  });
});

// Set favorite (user can only have one favorite total)
app.post('/api/favorites', (req, res) => {
  const { projectId, userId } = req.body;

  if (!projectId || !userId) {
    return res.status(400).json({ error: 'Project ID and User ID are required' });
  }

  // First, check if user already has a favorite for this project
  db.get('SELECT project_id FROM favorites WHERE user_id = ?', 
    [userId], 
    (err, existingFavorite) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      const oldProjectId = existingFavorite ? existingFavorite.project_id : null;
      const isTogglingSameProject = oldProjectId === projectId;

      if (isTogglingSameProject) {
        // User is unfavoriting their current favorite
        db.run('DELETE FROM favorites WHERE project_id = ? AND user_id = ?', 
          [projectId, userId], 
          function(deleteErr) {
            if (deleteErr) {
              return res.status(500).json({ error: deleteErr.message });
            }
            
            // Emit favorite count update for presenter view (count only, not user info)
            db.get('SELECT COUNT(*) as favorite_count FROM favorites WHERE project_id = ?', 
              [projectId], 
              (countErr, countRow) => {
                if (!countErr && countRow) {
                  io.emit('favoriteCountUpdated', {
                    projectId: projectId,
                    favoriteCount: countRow.favorite_count
                  });
                }
              });
            
            res.json({ success: true, isFavorited: false, oldProjectId: null });
          });
      } else {
        // User is favoriting a new project (or switching favorites)
        // First, remove any existing favorite
        const removeOldFavorite = (callback) => {
          if (oldProjectId) {
            db.run('DELETE FROM favorites WHERE user_id = ?', 
              [userId], 
              function(deleteErr) {
                if (deleteErr) {
                  return res.status(500).json({ error: deleteErr.message });
                }
                // Don't emit to other users - favorites are private
                callback();
              });
          } else {
            callback();
          }
        };

        // Then add the new favorite
        removeOldFavorite(() => {
          db.run('INSERT INTO favorites (project_id, user_id) VALUES (?, ?)', 
            [projectId, userId], 
            function(insertErr) {
              if (insertErr) {
                return res.status(500).json({ error: insertErr.message });
              }
              
              // Emit favorite count update for presenter view (count only, not user info)
              db.get('SELECT COUNT(*) as favorite_count FROM favorites WHERE project_id = ?', 
                [projectId], 
                (countErr, countRow) => {
                  if (!countErr && countRow) {
                    io.emit('favoriteCountUpdated', {
                      projectId: projectId,
                      favoriteCount: countRow.favorite_count
                    });
                  }
                });
              
              // Also update old project count if it exists
              if (oldProjectId) {
                db.get('SELECT COUNT(*) as favorite_count FROM favorites WHERE project_id = ?', 
                  [oldProjectId], 
                  (countErr, countRow) => {
                    if (!countErr && countRow) {
                      io.emit('favoriteCountUpdated', {
                        projectId: oldProjectId,
                        favoriteCount: countRow.favorite_count
                      });
                    }
                  });
              }
              
              res.json({ success: true, isFavorited: true, oldProjectId: oldProjectId });
            });
        });
      }
    }
  );
});

// Get comments for a project
app.get('/api/comments/:projectId', (req, res) => {
  const projectId = req.params.projectId;
  
  db.all(
    'SELECT * FROM comments WHERE project_id = ? ORDER BY created_at DESC',
    [projectId],
    (err, rows) => {
      if (err) {
        res.status(500).json({ error: err.message });
      } else {
        res.json(rows);
      }
    }
  );
});

// Socket.io for real-time comments
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('addComment', (data) => {
    const { projectId, username, comment } = data;

    if (!projectId || !username || !comment) {
      socket.emit('error', { message: 'Missing required fields' });
      return;
    }

    db.run(
      'INSERT INTO comments (project_id, username, comment) VALUES (?, ?, ?)',
      [projectId, username.trim(), comment.trim()],
      function(err) {
        if (err) {
          socket.emit('error', { message: err.message });
        } else {
          const newComment = {
            id: this.lastID,
            project_id: projectId,
            username: username.trim(),
            comment: comment.trim(),
            created_at: new Date().toISOString()
          };
          io.emit('newComment', newComment);
        }
      }
    );
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Serve React app in production
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/build', 'index.html'));
  });
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
      } else {
        console.log('Database connection closed');
      }
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
      } else {
        console.log('Database connection closed');
      }
      process.exit(0);
    });
  });
});

const PORT = process.env.PORT || 5000;

// Check if port is available before starting
const checkPort = (port) => {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.once('close', () => resolve(true));
      server.close();
    });
    server.on('error', () => resolve(false));
  });
};

const startServer = async () => {
  const portAvailable = await checkPort(PORT);
  
  if (!portAvailable) {
    console.error(`\n❌ Port ${PORT} is already in use!`);
    console.error(`Please kill the existing process first:`);
    console.error(`  lsof -ti:${PORT} | xargs kill -9\n`);
    console.error(`Or wait a moment for nodemon to restart...\n`);
    // Don't exit - let nodemon handle the restart
    return;
  }
  
  server.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n❌ Port ${PORT} is already in use!`);
      console.error(`Please kill the process: lsof -ti:${PORT} | xargs kill -9\n`);
      // Don't exit immediately - give nodemon a chance
      setTimeout(() => process.exit(1), 2000);
    } else {
      console.error('Server error:', err);
      process.exit(1);
    }
  });
};

startServer();

