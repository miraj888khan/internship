const STORAGE_KEY = "miraj_flight_db_v1";

/**
 * Loads persisted flights from localStorage or seeds with initial time-series data.
 */
export function loadFlights(initialData) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to initial data if storage is unavailable
  }
  return initialData;
}

export function saveFlights(flights) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(flights));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetFlightsStorage(initialData) {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return initialData;
}

/**
 * Computes time-series analytics and a hybrid ranking score (0-100) for each flight.
 */
export function enrichFlight(flight) {
  const prices = flight.snapshots.map((s) => s.price);
  const currentPrice = prices[prices.length - 1] ?? 0;
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const avgPrice =
    prices.reduce((sum, p) => sum + p, 0) / Math.max(prices.length, 1);
  const deltaPct =
    avgPrice > 0 ? Math.round(((currentPrice - avgPrice) / avgPrice) * 1000) / 10 : 0;

  // Hybrid rank combines affordability, price drop vs 7-day average, fewer stops, and shorter duration.
  const priceScore = Math.max(0, 45 - currentPrice / 30);
  const dropBonus = deltaPct < 0 ? Math.min(25, Math.abs(deltaPct) * 2.2) : 0;
  const stopScore = flight.stops === 0 ? 20 : Math.max(0, 12 - flight.stops * 6);
  const speedScore = Math.max(0, 15 - flight.durationMins / 70);
  const hybridScore = Math.round(
    Math.min(99, Math.max(10, priceScore + dropBonus + stopScore + speedScore))
  );

  return {
    ...flight,
    price: currentPrice,
    minPrice,
    maxPrice,
    avgPrice: Math.round(avgPrice * 100) / 100,
    deltaPct,
    hybridScore,
  };
}

/**
 * Filters and ranks flights for the interactive explorer view.
 */
export function searchFlights(flights, filters) {
  const enriched = flights.map(enrichFlight);
  const query = (filters.search || "").trim().toLowerCase();

  const filtered = enriched.filter((f) => {
    if (filters.origin && filters.origin !== "ALL" && f.origin !== filters.origin) {
      return false;
    }
    if (
      filters.destination &&
      filters.destination !== "ALL" &&
      f.destination !== filters.destination
    ) {
      return false;
    }
    if (filters.maxStops !== "ALL" && f.stops > Number(filters.maxStops)) {
      return false;
    }
    if (filters.maxPrice && f.price > Number(filters.maxPrice)) {
      return false;
    }
    if (query) {
      const hay = `${f.id} ${f.origin} ${f.originCity} ${f.destination} ${f.destinationCity} ${f.airline} ${f.cabin}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const sortBy = filters.sortBy || "hybridScore";
  filtered.sort((a, b) => {
    if (sortBy === "priceAsc") return a.price - b.price;
    if (sortBy === "priceDesc") return b.price - a.price;
    if (sortBy === "deltaAsc") return a.deltaPct - b.deltaPct;
    return b.hybridScore - a.hybridScore;
  });

  return filtered;
}

/**
 * Lightweight SQL-like query evaluator over the enriched flights table.
 * Supports: SELECT <cols|*> FROM flights [WHERE cond [AND cond...]] [ORDER BY col [ASC|DESC]]
 */
export function executeSqlQuery(flights, sqlText) {
  const start = performance.now();
  const rows = flights.map(enrichFlight);
  const normalized = sqlText.trim().replace(/;$/, "");

  const match = normalized.match(
    /^SELECT\s+(.+?)\s+FROM\s+flights(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+([a-zA-Z0-9_]+)(?:\s+(ASC|DESC))?)?$/i
  );

  if (!match) {
    throw new Error(
      "Syntax: SELECT <columns|*> FROM flights [WHERE field = value AND ...] [ORDER BY field ASC|DESC]"
    );
  }

  const [, selectPart, wherePart, orderField, orderDir] = match;

  let result = rows;
  if (wherePart) {
    const conditions = wherePart.split(/\s+AND\s+/i);
    result = result.filter((row) =>
      conditions.every((cond) => evaluateCondition(row, cond.trim()))
    );
  }

  if (orderField) {
    const dir = (orderDir || "ASC").toUpperCase() === "DESC" ? -1 : 1;
    result = [...result].sort((a, b) => {
      const av = a[orderField];
      const bv = b[orderField];
      if (av === undefined && bv === undefined) return 0;
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av ?? "").localeCompare(String(bv ?? "")) * dir;
    });
  }

  const defaultCols = [
    "id",
    "origin",
    "destination",
    "airline",
    "stops",
    "price",
    "avgPrice",
    "deltaPct",
    "hybridScore",
  ];
  const columns =
    selectPart.trim() === "*"
      ? defaultCols
      : selectPart.split(",").map((c) => c.trim()).filter(Boolean);

  const projected = result.map((row) => {
    const obj = {};
    columns.forEach((col) => {
      obj[col] = row[col] !== undefined ? row[col] : "—";
    });
    return obj;
  });

  const elapsedMs = Math.max(0.1, Math.round((performance.now() - start) * 100) / 100);
  return { columns, rows: projected, elapsedMs };
}

function evaluateCondition(row, condition) {
  const m = condition.match(/^([a-zA-Z0-9_]+)\s*(=|!=|<=|>=|<|>)\s*(.+)$/);
  if (!m) {
    throw new Error(`Invalid WHERE condition: "${condition}"`);
  }
  const [, field, op, rawVal] = m;
  const cleaned = rawVal.trim().replace(/^['"]|['"]$/g, "");
  const rowVal = row[field];
  if (rowVal === undefined) {
    throw new Error(`Unknown column: "${field}"`);
  }

  const numRight = Number(cleaned);
  const isNumeric = !Number.isNaN(numRight) && typeof rowVal === "number";
  const left = isNumeric ? rowVal : String(rowVal).toLowerCase();
  const right = isNumeric ? numRight : cleaned.toLowerCase();

  switch (op) {
    case "=":
      return left === right;
    case "!=":
      return left !== right;
    case "<":
      return left < right;
    case "<=":
      return left <= right;
    case ">":
      return left > right;
    case ">=":
      return left >= right;
    default:
      return false;
  }
}
