-- Flight Price Tracking & Time-Series Database Schema
-- Designed for time-series price snapshot tracking and hybrid search ranking

CREATE TABLE airlines (
  airline_code VARCHAR(4) PRIMARY KEY,
  airline_name VARCHAR(80) NOT NULL,
  rating DECIMAL(2, 1) DEFAULT 4.0
);

CREATE TABLE routes (
  route_id SERIAL PRIMARY KEY,
  origin_code VARCHAR(4) NOT NULL,
  destination_code VARCHAR(4) NOT NULL,
  distance_km INT NOT NULL,
  UNIQUE (origin_code, destination_code)
);

CREATE TABLE flights (
  flight_id VARCHAR(16) PRIMARY KEY,
  route_id INT NOT NULL REFERENCES routes(route_id) ON DELETE CASCADE,
  airline_code VARCHAR(4) NOT NULL REFERENCES airlines(airline_code),
  stops SMALLINT NOT NULL DEFAULT 0,
  duration_mins INT NOT NULL,
  cabin_class VARCHAR(24) NOT NULL DEFAULT 'Economy',
  seats_left SMALLINT NOT NULL DEFAULT 9
);

-- Time-series table storing price snapshots over time
CREATE TABLE flight_price_snapshots (
  snapshot_id BIGSERIAL PRIMARY KEY,
  flight_id VARCHAR(16) NOT NULL REFERENCES flights(flight_id) ON DELETE CASCADE,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  price_usd DECIMAL(10, 2) NOT NULL
);

CREATE INDEX idx_snapshots_flight_time
  ON flight_price_snapshots (flight_id, recorded_at DESC);

CREATE INDEX idx_routes_origin_dest
  ON routes (origin_code, destination_code);

-- Analytical View: Latest price vs 7-day rolling average
CREATE VIEW v_flight_price_analytics AS
SELECT
  f.flight_id,
  r.origin_code,
  r.destination_code,
  a.airline_name,
  f.stops,
  f.duration_mins,
  latest.price_usd AS current_price,
  ROUND(AVG(s.price_usd), 2) AS avg_price,
  MIN(s.price_usd) AS min_price,
  MAX(s.price_usd) AS max_price
FROM flights f
JOIN routes r ON f.route_id = r.route_id
JOIN airlines a ON f.airline_code = a.airline_code
JOIN flight_price_snapshots s ON f.flight_id = s.flight_id
JOIN LATERAL (
  SELECT price_usd
  FROM flight_price_snapshots s2
  WHERE s2.flight_id = f.flight_id
  ORDER BY s2.recorded_at DESC
  LIMIT 1
) latest ON TRUE
GROUP BY f.flight_id, r.origin_code, r.destination_code, a.airline_name, f.stops, f.duration_mins, latest.price_usd;
