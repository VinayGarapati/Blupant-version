import React, { useState } from 'react';
import { Crosshair, ExternalLink, MapPin, Navigation } from 'lucide-react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Custom inline SVG divIcons so Leaflet markers never rely on broken external CDN PNGs
const makePinIcon = (color, label) =>
  L.divIcon({
    className: 'blupant-map-pin',
    html: `<div style="background:${color};color:#fff;width:30px;height:30px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(19,36,59,0.25)">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

const providerIcon = makePinIcon('#1456C0', 'P');
const destinationIcon = makePinIcon('#08766D', 'D');

function RecenterHelper({ center }) {
  const map = useMap();
  return (
    <button
      type="button"
      onClick={() => map.setView(center, map.getZoom())}
      aria-label="Recenter map"
      className="absolute top-2 right-2 z-[500] inline-flex items-center gap-1 px-sm py-xs rounded-md bg-surface border border-border text-caption font-label text-text shadow-sm hover:bg-background"
    >
      <Crosshair className="w-4 h-4 text-primary" />
      Recenter
    </button>
  );
}

export function SimulatedMap({
  providerCoords = [78.415, 17.428], // [lng, lat]
  destinationCoords = [78.4071, 17.4326],
  etaMinutes = 10,
  distanceRemainingKm = 2.1,
  lastUpdatedAt = null,
  destinationLabel = 'Jubilee Hills, Hyderabad',
}) {
  const [useOsmTiles, setUseOsmTiles] = useState(false);

  const pLatLng = [providerCoords[1], providerCoords[0]];
  const dLatLng = [destinationCoords[1], destinationCoords[0]];
  const center = [(pLatLng[0] + dLatLng[0]) / 2, (pLatLng[1] + dLatLng[1]) / 2];

  const isStale = lastUpdatedAt && Date.now() - new Date(lastUpdatedAt).getTime() > 5 * 60 * 1000;
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${pLatLng[0]},${pLatLng[1]}&destination=${dLatLng[0]},${dLatLng[1]}`;

  return (
    <div className="bg-surface border border-border rounded-lg overflow-hidden flex flex-col">
      <div className="px-md py-sm bg-primary-container/60 border-b border-border flex items-center justify-between gap-sm">
        <div className="flex items-center gap-xs">
          <Navigation className="w-4 h-4 text-primary" aria-hidden="true" />
          <span className="font-caption text-caption font-semibold text-primary">
            Demo tracking (Hyderabad) • ETA {etaMinutes} min • {distanceRemainingKm} km
          </span>
        </div>
        <button
          type="button"
          onClick={() => setUseOsmTiles((v) => !v)}
          className="font-caption text-caption text-primary underline"
        >
          {useOsmTiles ? 'Offline vector' : 'OSM tiles'}
        </button>
      </div>

      {isStale && (
        <div className="px-md py-xs bg-warning-container text-warning font-caption text-caption">
          Location update is stale. Showing last known demo position.
        </div>
      )}

      <div className="relative h-[220px] w-full bg-[#EEF3FA]">
        {!useOsmTiles && (
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-60"
            viewBox="0 0 400 220"
            preserveAspectRatio="none"
          >
            <path d="M0 40 H400 M0 110 H400 M0 175 H400" stroke="#D5DFEC" strokeWidth="1.5" />
            <path d="M60 0 V220 M180 0 V220 M310 0 V220" stroke="#D5DFEC" strokeWidth="1.5" />
            <path d="M20 200 Q 190 90 380 30" stroke="#CBD8EA" strokeWidth="10" fill="none" />
          </svg>
        )}

        <MapContainer
          center={center}
          zoom={14}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%', background: 'transparent' }}
          attributionControl={useOsmTiles}
        >
          {useOsmTiles && (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          )}
          <RecenterHelper center={center} />
          <Polyline positions={[pLatLng, dLatLng]} pathOptions={{ color: '#1456C0', weight: 4, dashArray: '6 6' }} />
          <Marker position={pLatLng} icon={providerIcon}>
            <Popup>Assigned Partner (Demo GPS)</Popup>
          </Marker>
          <Marker position={dLatLng} icon={destinationIcon}>
            <Popup>{destinationLabel}</Popup>
          </Marker>
        </MapContainer>
      </div>

      <div className="p-md flex items-center justify-between gap-sm bg-surface border-t border-border">
        <div className="flex items-center gap-xs min-w-0">
          <MapPin className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
          <span className="font-caption text-caption text-text-secondary truncate">{destinationLabel}</span>
        </div>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-caption text-caption font-semibold text-primary hover:underline shrink-0"
        >
          Open in Google Maps
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

