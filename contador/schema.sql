-- Total de tracks hechos con la app (una sola fila: k = 'tracks')
CREATE TABLE IF NOT EXISTS totals (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);
-- Tracks sumados por cada instalacion (id anonimo) y dia: limite contra trampas
CREATE TABLE IF NOT EXISTS ids (
  day TEXT NOT NULL,
  uid TEXT NOT NULL,
  n   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, uid)
);
-- Tracks sumados por cada IP (huella con sal diaria) y dia: limite contra trampas
CREATE TABLE IF NOT EXISTS ips (
  day TEXT NOT NULL,
  ip  TEXT NOT NULL,
  n   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ip)
);
