// Bundled fictional Hyderabad route coordinates for simulated GPS without external map API keys
export const HYDERABAD_ROUTES = {
  jubileeToApollo: [
    [78.4071, 17.4326],
    [78.4105, 17.4292],
    [78.4142, 17.4258],
    [78.4184, 17.4221],
    [78.4216, 17.4195],
    [78.4251, 17.4167],
  ],
  banjaraToYashoda: [
    [78.4483, 17.4156],
    [78.4512, 17.4191],
    [78.4548, 17.4224],
    [78.4579, 17.4251],
    [78.4604, 17.4272],
  ],
  gachibowliToAig: [
    [78.3489, 17.4401],
    [78.3532, 17.4418],
    [78.3586, 17.4435],
    [78.3631, 17.4449],
    [78.3672, 17.4461],
  ],
};

export function haversineKm([lng1, lat1], [lng2, lat2]) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export function interpolateStep(fromCoords, toCoords, stepRatio = 0.25) {
  const [lng1, lat1] = fromCoords;
  const [lng2, lat2] = toCoords;
  const nextLng = Number((lng1 + (lng2 - lng1) * stepRatio).toFixed(6));
  const nextLat = Number((lat1 + (lat2 - lat1) * stepRatio).toFixed(6));
  const distKm = haversineKm([nextLng, nextLat], [lng2, lat2]);
  const etaMinutes = Math.max(1, Math.round(distKm * 3.5));
  return {
    coordinates: [nextLng, nextLat],
    distanceRemainingKm: distKm,
    etaMinutes,
  };
}

