/**
 * Geospatial helpers. Pure functions, no external calls.
 *
 * We deliberately do NOT depend on a map/geocoding provider: the only operation
 * the field-service workflow needs server-side is the great-circle distance
 * between two known coordinate pairs (the technician's REACHED GPS and the
 * customer's registered service address), to classify a reach as within or
 * outside the allowed radius.
 */

const EARTH_RADIUS_M = 6_371_000; // mean Earth radius in metres

const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * Great-circle (haversine) distance in metres between two lat/lng points.
 * Returns null if any coordinate is missing or non-finite, so callers treat an
 * un-computable distance as "location unavailable" rather than a fake 0.
 */
export function haversineMeters(lat1, lng1, lat2, lng2) {
  const a1 = Number(lat1);
  const o1 = Number(lng1);
  const a2 = Number(lat2);
  const o2 = Number(lng2);
  if (![a1, o1, a2, o2].every(Number.isFinite)) return null;

  const dLat = toRad(a2 - a1);
  const dLng = toRad(o2 - o1);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a1)) * Math.cos(toRad(a2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  return EARTH_RADIUS_M * c;
}

/**
 * Classify a reach: compares the captured point against the service address.
 * Explicit outcomes only — never invents a VERIFIED when it cannot measure.
 *   - LOCATION_UNAVAILABLE : a coordinate is missing (GPS denied / no geocoded address)
 *   - VERIFIED             : distance <= allowed radius
 *   - OUTSIDE_ALLOWED_RADIUS : distance > allowed radius
 * Returns { status, distanceMeters }.
 */
export function classifyReach({ lat, lng, addrLat, addrLng, radiusMeters }) {
  const distance = haversineMeters(lat, lng, addrLat, addrLng);
  if (distance == null) return { status: 'LOCATION_UNAVAILABLE', distanceMeters: null };
  return {
    status: distance <= radiusMeters ? 'VERIFIED' : 'OUTSIDE_ALLOWED_RADIUS',
    distanceMeters: Math.round(distance * 100) / 100,
  };
}
