// db.js
const Database = require("better-sqlite3");
const db = new Database("app.db");

// Create table if not exists
db.exec(`
CREATE TABLE IF NOT EXISTS service_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service TEXT NOT NULL,             -- "Video Editing" | "Channel Management" | "Digital Consultation" | etc
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  company TEXT,                      -- Company name (optional)
  budget TEXT,                       -- Budget range (optional)
  timeline TEXT,                     -- Project timeline (optional)
  message TEXT,
  source_page TEXT,
  status TEXT NOT NULL DEFAULT 'new', -- 'new' | 'in_progress' | 'resolved'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_service ON service_requests(service);
CREATE INDEX IF NOT EXISTS idx_status ON service_requests(status);
`);

module.exports = db;
