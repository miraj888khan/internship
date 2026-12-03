import React, { useMemo, useState } from "react";
import { Container, Row, Col, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import { AiOutlineArrowLeft, AiOutlineDatabase } from "react-icons/ai";
import { INITIAL_FLIGHTS, PRESET_QUERIES } from "./flightData";
import {
  loadFlights,
  saveFlights,
  resetFlightsStorage,
  enrichFlight,
  searchFlights,
  executeSqlQuery,
} from "./queryEngine";
import "./FlightDb.css";

const SCHEMA_SQL_TEXT = `-- Flight Price Tracking & Time-Series Database Schema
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

CREATE TABLE flight_price_snapshots (
  snapshot_id BIGSERIAL PRIMARY KEY,
  flight_id VARCHAR(16) NOT NULL REFERENCES flights(flight_id) ON DELETE CASCADE,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  price_usd DECIMAL(10, 2) NOT NULL
);

CREATE INDEX idx_snapshots_flight_time
  ON flight_price_snapshots (flight_id, recorded_at DESC);`;

function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function PriceHistoryChart({ flight }) {
  if (!flight || !flight.snapshots.length) return null;

  const w = 640;
  const h = 170;
  const padX = 42;
  const padY = 24;
  const prices = flight.snapshots.map((s) => s.price);
  const minP = Math.min(...prices) - 15;
  const maxP = Math.max(...prices) + 15;
  const range = Math.max(1, maxP - minP);

  const points = flight.snapshots.map((snap, idx) => {
    const x =
      padX +
      (idx / Math.max(1, flight.snapshots.length - 1)) * (w - padX * 2);
    const y = h - padY - ((snap.price - minP) / range) * (h - padY * 2);
    return { ...snap, x, y };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="fdb-chart-box">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-2">
        <div>
          <strong style={{ fontSize: "1.05rem" }}>
            {flight.id}: {flight.originCity} ({flight.origin}) →{" "}
            {flight.destinationCity} ({flight.destination})
          </strong>
          <div style={{ fontSize: "0.85rem", color: "#555555" }}>
            {flight.airline} • {flight.snapshots.length} Time-Series Snapshots •
            Min ${flight.minPrice} / Avg ${flight.avgPrice} / Max ${flight.maxPrice}
          </div>
        </div>
        <span className="fdb-score-pill">Hybrid Score: {flight.hybridScore}/100</span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: "100%", height: "auto", maxHeight: "200px" }}
      >
        <line
          x1={padX}
          y1={h - padY}
          x2={w - padX}
          y2={h - padY}
          stroke="#cccccc"
          strokeWidth="1"
        />
        <polyline
          fill="none"
          stroke="#000000"
          strokeWidth="2.5"
          points={polylinePoints}
        />
        {points.map((p) => (
          <g key={p.date}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#000000" />
            <text
              x={p.x}
              y={p.y - 9}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#111111"
            >
              ${p.price}
            </text>
            <text
              x={p.x}
              y={h - 6}
              textAnchor="middle"
              fontSize="9"
              fill="#555555"
            >
              {p.date.slice(5)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function FlightDbApp() {
  const [flights, setFlights] = useState(() => loadFlights(INITIAL_FLIGHTS));
  const [activeTab, setActiveTab] = useState("explorer");

  // Explorer filters
  const [search, setSearch] = useState("");
  const [origin, setOrigin] = useState("ALL");
  const [destination, setDestination] = useState("ALL");
  const [maxStops, setMaxStops] = useState("ALL");
  const [sortBy, setSortBy] = useState("hybridScore");
  const [selectedId, setSelectedId] = useState("PK-203");
  const [newSnapPrice, setNewSnapPrice] = useState("");

  // SQL Console state
  const [sqlText, setSqlText] = useState(PRESET_QUERIES[0].sql);
  const [sqlResult, setSqlResult] = useState(() =>
    executeSqlQuery(loadFlights(INITIAL_FLIGHTS), PRESET_QUERIES[0].sql)
  );
  const [sqlError, setSqlError] = useState("");

  // Insert Flight form state
  const [formState, setFormState] = useState({
    id: "",
    origin: "LHE",
    originCity: "Lahore",
    destination: "DXB",
    destinationCity: "Dubai",
    airline: "",
    stops: 0,
    durationMins: 210,
    price: 320,
    seatsLeft: 6,
  });

  const enrichedAll = useMemo(() => flights.map(enrichFlight), [flights]);

  const filteredFlights = useMemo(
    () => searchFlights(flights, { search, origin, destination, maxStops, sortBy }),
    [flights, search, origin, destination, maxStops, sortBy]
  );

  const selectedFlight = useMemo(
    () =>
      enrichedAll.find((f) => f.id === selectedId) ||
      filteredFlights[0] ||
      enrichedAll[0],
    [enrichedAll, filteredFlights, selectedId]
  );

  const origins = useMemo(
    () => ["ALL", ...Array.from(new Set(flights.map((f) => f.origin)))],
    [flights]
  );
  const destinations = useMemo(
    () => ["ALL", ...Array.from(new Set(flights.map((f) => f.destination)))],
    [flights]
  );

  const totalSnapshots = useMemo(
    () => flights.reduce((sum, f) => sum + f.snapshots.length, 0),
    [flights]
  );
  const avgLatestPrice = useMemo(() => {
    if (!enrichedAll.length) return 0;
    const total = enrichedAll.reduce((s, f) => s + f.price, 0);
    return Math.round(total / enrichedAll.length);
  }, [enrichedAll]);
  const bestDrop = useMemo(() => {
    if (!enrichedAll.length) return 0;
    return Math.min(...enrichedAll.map((f) => f.deltaPct));
  }, [enrichedAll]);

  function runSql(queryToRun) {
    try {
      const res = executeSqlQuery(flights, queryToRun);
      setSqlResult(res);
      setSqlError("");
    } catch (err) {
      setSqlError(err.message);
    }
  }

  function handleAddSnapshot(e) {
    e.preventDefault();
    const numeric = Number(newSnapPrice);
    if (!selectedFlight || Number.isNaN(numeric) || numeric <= 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const updated = flights.map((f) =>
      f.id === selectedFlight.id
        ? { ...f, snapshots: [...f.snapshots, { date: today, price: numeric }] }
        : f
    );
    setFlights(updated);
    saveFlights(updated);
    setNewSnapPrice("");
  }

  function handleInsertFlight(e) {
    e.preventDefault();
    const code = formState.id.trim().toUpperCase();
    if (!code || !formState.airline.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const priceNum = Number(formState.price) || 300;
    const newRecord = {
      id: code,
      origin: formState.origin.trim().toUpperCase(),
      originCity: formState.originCity.trim() || formState.origin,
      destination: formState.destination.trim().toUpperCase(),
      destinationCity: formState.destinationCity.trim() || formState.destination,
      airline: formState.airline.trim(),
      stops: Number(formState.stops) || 0,
      durationMins: Number(formState.durationMins) || 180,
      cabin: "Economy",
      seatsLeft: Number(formState.seatsLeft) || 5,
      snapshots: [
        { date: "2026-11-30", price: Math.round(priceNum * 1.08) },
        { date: "2026-12-01", price: Math.round(priceNum * 1.03) },
        { date: today, price: priceNum },
      ],
    };
    const updated = [newRecord, ...flights.filter((f) => f.id !== code)];
    setFlights(updated);
    saveFlights(updated);
    setSelectedId(code);
    setFormState((prev) => ({ ...prev, id: "", airline: "" }));
    setActiveTab("explorer");
  }

  function handleDeleteFlight(id) {
    const updated = flights.filter((f) => f.id !== id);
    setFlights(updated);
    saveFlights(updated);
  }

  function handleResetDb() {
    const seeded = resetFlightsStorage(INITIAL_FLIGHTS);
    setFlights(seeded);
    setSelectedId("PK-203");
    setSqlResult(executeSqlQuery(seeded, sqlText));
  }

  return (
    <Container fluid className="fdb-page">
      <Container>
        <Link to="/project" className="fdb-back-link">
          <AiOutlineArrowLeft /> Back to Projects
        </Link>

        <div className="fdb-header-card d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h1 className="fdb-title">
              <AiOutlineDatabase style={{ marginRight: "10px", marginBottom: "4px" }} />
              Flight Price Tracking &amp; Time-Series Database
            </h1>
            <p className="fdb-subtitle">
              Live in-browser relational &amp; time-series database engine with hybrid ranking search, SQL query console, and CRUD snapshots.
            </p>
          </div>
          <Button variant="light" size="sm" onClick={handleResetDb}>
            Reset Sample DB
          </Button>
        </div>

        <div className="fdb-kpi-grid">
          <div className="fdb-kpi">
            <div className="fdb-kpi-label">Active Flights</div>
            <div className="fdb-kpi-val">{flights.length}</div>
          </div>
          <div className="fdb-kpi">
            <div className="fdb-kpi-label">Price Snapshots</div>
            <div className="fdb-kpi-val">{totalSnapshots}</div>
          </div>
          <div className="fdb-kpi">
            <div className="fdb-kpi-label">Avg Current Fare</div>
            <div className="fdb-kpi-val">${avgLatestPrice}</div>
          </div>
          <div className="fdb-kpi">
            <div className="fdb-kpi-label">Best Price Drop</div>
            <div className="fdb-kpi-val">{bestDrop}%</div>
          </div>
        </div>

        <div className="fdb-tabs">
          <button
            className={`fdb-tab-btn ${activeTab === "explorer" ? "active" : ""}`}
            onClick={() => setActiveTab("explorer")}
          >
            Hybrid Search &amp; Time-Series
          </button>
          <button
            className={`fdb-tab-btn ${activeTab === "sql" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("sql");
              runSql(sqlText);
            }}
          >
            SQL Query Console
          </button>
          <button
            className={`fdb-tab-btn ${activeTab === "manage" ? "active" : ""}`}
            onClick={() => setActiveTab("manage")}
          >
            Insert / Manage Records
          </button>
          <button
            className={`fdb-tab-btn ${activeTab === "schema" ? "active" : ""}`}
            onClick={() => setActiveTab("schema")}
          >
            Database Schema (SQL)
          </button>
        </div>

        {activeTab === "explorer" && (
          <div className="fdb-panel">
            <div className="fdb-filters">
              <input
                className="fdb-input"
                placeholder="Search flight ID, city, or airline..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="fdb-select"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
              >
                {origins.map((o) => (
                  <option key={o} value={o}>
                    {o === "ALL" ? "All Origins" : `From: ${o}`}
                  </option>
                ))}
              </select>
              <select
                className="fdb-select"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              >
                {destinations.map((d) => (
                  <option key={d} value={d}>
                    {d === "ALL" ? "All Destinations" : `To: ${d}`}
                  </option>
                ))}
              </select>
              <select
                className="fdb-select"
                value={maxStops}
                onChange={(e) => setMaxStops(e.target.value)}
              >
                <option value="ALL">Any Stops</option>
                <option value="0">Non-Stop Only</option>
                <option value="1">Max 1 Stop</option>
              </select>
              <select
                className="fdb-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="hybridScore">Sort: Hybrid Rank</option>
                <option value="priceAsc">Sort: Price Low → High</option>
                <option value="priceDesc">Sort: Price High → Low</option>
                <option value="deltaAsc">Sort: Biggest Drop</option>
              </select>
            </div>

            <div className="fdb-table-wrap">
              <table className="fdb-table">
                <thead>
                  <tr>
                    <th>Flight</th>
                    <th>Route</th>
                    <th>Airline</th>
                    <th>Stops / Duration</th>
                    <th>Current Fare</th>
                    <th>7d Trend</th>
                    <th>Hybrid Rank</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFlights.map((f) => {
                    const badgeClass =
                      f.deltaPct < 0
                        ? "fdb-badge fdb-badge-drop"
                        : f.deltaPct > 0
                          ? "fdb-badge fdb-badge-rise"
                          : "fdb-badge fdb-badge-flat";
                    return (
                      <tr
                        key={f.id}
                        className={selectedFlight?.id === f.id ? "selected" : ""}
                        onClick={() => setSelectedId(f.id)}
                      >
                        <td>
                          <strong>{f.id}</strong>
                        </td>
                        <td>
                          {f.origin} → {f.destination}{" "}
                          <span style={{ color: "#666666", fontSize: "0.82rem" }}>
                            ({f.originCity} to {f.destinationCity})
                          </span>
                        </td>
                        <td>{f.airline}</td>
                        <td>
                          {f.stops === 0 ? "Non-stop" : `${f.stops} stop`} •{" "}
                          {formatDuration(f.durationMins)}
                        </td>
                        <td>
                          <strong>${f.price}</strong>
                        </td>
                        <td>
                          <span className={badgeClass}>
                            {f.deltaPct > 0 ? `+${f.deltaPct}%` : `${f.deltaPct}%`} vs avg
                          </span>
                        </td>
                        <td>
                          <span className="fdb-score-pill">{f.hybridScore}</span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredFlights.length === 0 && (
                    <tr>
                      <td colSpan="7" style={{ textAlign: "center", padding: "24px" }}>
                        No flights match your filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <PriceHistoryChart flight={selectedFlight} />

            {selectedFlight && (
              <form
                onSubmit={handleAddSnapshot}
                className="d-flex flex-wrap align-items-center gap-2 mt-3"
              >
                <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>
                  Record New Price Snapshot for {selectedFlight.id}:
                </span>
                <input
                  type="number"
                  min="1"
                  className="fdb-input"
                  style={{ maxWidth: "170px" }}
                  placeholder="New price (USD)"
                  value={newSnapPrice}
                  onChange={(e) => setNewSnapPrice(e.target.value)}
                />
                <Button type="submit" variant="primary" size="sm">
                  Append Snapshot
                </Button>
              </form>
            )}
          </div>
        )}

        {activeTab === "sql" && (
          <div className="fdb-panel">
            <div style={{ fontWeight: 700, marginBottom: "8px" }}>
              Preset Queries:
            </div>
            <div className="fdb-preset-row">
              {PRESET_QUERIES.map((q) => (
                <button
                  key={q.label}
                  className="fdb-preset-btn"
                  onClick={() => {
                    setSqlText(q.sql);
                    runSql(q.sql);
                  }}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <textarea
              className="fdb-textarea mb-2"
              value={sqlText}
              onChange={(e) => setSqlText(e.target.value)}
            />
            <div className="d-flex align-items-center gap-3 mb-3">
              <Button variant="primary" onClick={() => runSql(sqlText)}>
                Execute Query
              </Button>
              {!sqlError && sqlResult && (
                <span style={{ fontSize: "0.86rem", color: "#555555", fontWeight: 600 }}>
                  {sqlResult.rows.length} rows returned in {sqlResult.elapsedMs} ms
                </span>
              )}
            </div>

            {sqlError ? (
              <div className="alert alert-danger">{sqlError}</div>
            ) : (
              sqlResult && (
                <div className="fdb-table-wrap">
                  <table className="fdb-table">
                    <thead>
                      <tr>
                        {sqlResult.columns.map((col) => (
                          <th key={col}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sqlResult.rows.map((row, idx) => (
                        <tr key={idx}>
                          {sqlResult.columns.map((col) => (
                            <td key={col}>{String(row[col])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        )}

        {activeTab === "manage" && (
          <div className="fdb-panel">
            <h5 style={{ fontWeight: 800, marginBottom: "14px" }}>
              Insert New Flight Record
            </h5>
            <form onSubmit={handleInsertFlight}>
              <Row className="g-2 mb-3">
                <Col md={2}>
                  <input
                    className="fdb-input"
                    placeholder="Flight ID (e.g. PK-301)"
                    required
                    value={formState.id}
                    onChange={(e) => setFormState({ ...formState, id: e.target.value })}
                  />
                </Col>
                <Col md={2}>
                  <input
                    className="fdb-input"
                    placeholder="Origin (LHE)"
                    required
                    value={formState.origin}
                    onChange={(e) => setFormState({ ...formState, origin: e.target.value })}
                  />
                </Col>
                <Col md={2}>
                  <input
                    className="fdb-input"
                    placeholder="Origin City"
                    value={formState.originCity}
                    onChange={(e) =>
                      setFormState({ ...formState, originCity: e.target.value })
                    }
                  />
                </Col>
                <Col md={2}>
                  <input
                    className="fdb-input"
                    placeholder="Dest (DXB)"
                    required
                    value={formState.destination}
                    onChange={(e) =>
                      setFormState({ ...formState, destination: e.target.value })
                    }
                  />
                </Col>
                <Col md={2}>
                  <input
                    className="fdb-input"
                    placeholder="Dest City"
                    value={formState.destinationCity}
                    onChange={(e) =>
                      setFormState({ ...formState, destinationCity: e.target.value })
                    }
                  />
                </Col>
                <Col md={2}>
                  <input
                    className="fdb-input"
                    placeholder="Airline"
                    required
                    value={formState.airline}
                    onChange={(e) =>
                      setFormState({ ...formState, airline: e.target.value })
                    }
                  />
                </Col>
              </Row>
              <Row className="g-2 mb-3 align-items-center">
                <Col md={2}>
                  <input
                    type="number"
                    min="0"
                    className="fdb-input"
                    placeholder="Stops"
                    value={formState.stops}
                    onChange={(e) => setFormState({ ...formState, stops: e.target.value })}
                  />
                </Col>
                <Col md={2}>
                  <input
                    type="number"
                    min="30"
                    className="fdb-input"
                    placeholder="Duration (mins)"
                    value={formState.durationMins}
                    onChange={(e) =>
                      setFormState({ ...formState, durationMins: e.target.value })
                    }
                  />
                </Col>
                <Col md={2}>
                  <input
                    type="number"
                    min="1"
                    className="fdb-input"
                    placeholder="Price (USD)"
                    value={formState.price}
                    onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                  />
                </Col>
                <Col md={2}>
                  <input
                    type="number"
                    min="1"
                    className="fdb-input"
                    placeholder="Seats Left"
                    value={formState.seatsLeft}
                    onChange={(e) =>
                      setFormState({ ...formState, seatsLeft: e.target.value })
                    }
                  />
                </Col>
                <Col md={4}>
                  <Button type="submit" variant="primary">
                    Insert Into Database
                  </Button>
                </Col>
              </Row>
            </form>

            <h6 style={{ fontWeight: 800, marginTop: "20px", marginBottom: "10px" }}>
              Stored Records ({flights.length})
            </h6>
            <div className="fdb-table-wrap">
              <table className="fdb-table">
                <thead>
                  <tr>
                    <th>Flight ID</th>
                    <th>Route</th>
                    <th>Airline</th>
                    <th>Snapshots</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {flights.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <strong>{f.id}</strong>
                      </td>
                      <td>
                        {f.origin} → {f.destination}
                      </td>
                      <td>{f.airline}</td>
                      <td>{f.snapshots.length}</td>
                      <td>
                        <Button
                          variant="outline-dark"
                          size="sm"
                          onClick={() => handleDeleteFlight(f.id)}
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "schema" && (
          <div className="fdb-panel">
            <p style={{ color: "#444444", fontWeight: 600 }}>
              Normalized relational + time-series schema (also saved at{" "}
              <code>src/projects/flight-db/schema.sql</code>):
            </p>
            <pre className="fdb-schema-pre">{SCHEMA_SQL_TEXT}</pre>
          </div>
        )}
      </Container>
    </Container>
  );
}

export default FlightDbApp;
