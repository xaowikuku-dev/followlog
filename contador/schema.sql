-- Una fila por persona (id anonimo) y dia
CREATE TABLE IF NOT EXISTS opens (
  day TEXT NOT NULL,
  uid TEXT NOT NULL,
  PRIMARY KEY (day, uid)
);
-- Cuantas personas nuevas ha sumado cada IP (huella con sal diaria) ese dia: limite contra trampas
CREATE TABLE IF NOT EXISTS ips (
  day TEXT NOT NULL,
  ip  TEXT NOT NULL,
  n   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ip)
);
