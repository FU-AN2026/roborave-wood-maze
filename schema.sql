-- RoboRAVE Wood Maze - Cloudflare D1 Database Schema
-- Run this once in Cloudflare Dashboard -> D1 -> Console (or via wrangler d1 execute)

CREATE TABLE IF NOT EXISTS shared_presets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  board46 INTEGER NOT NULL,
  board76 INTEGER NOT NULL,
  board134 INTEGER NOT NULL,
  turn45 INTEGER NOT NULL,
  turn90 INTEGER NOT NULL,
  turn135 INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS custom_maps (
  id TEXT PRIMARY KEY,
  boards_json TEXT NOT NULL,
  turns_json TEXT NOT NULL,
  board46 INTEGER NOT NULL,
  board76 INTEGER NOT NULL,
  board134 INTEGER NOT NULL,
  turn45 INTEGER NOT NULL,
  turn90 INTEGER NOT NULL,
  turn135 INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_custom_maps_turns
  ON custom_maps (turn45, turn90, turn135);
