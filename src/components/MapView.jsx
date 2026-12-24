import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function Fit({ points }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat},${p.lng}`).join('|');
  useEffect(() => {
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 12);
    else if (points.length > 1) map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [32, 32], maxZoom: 13 });
  }, [key, map]);
  return null;
}
function Picker({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.lng.toFixed(5) }) });
  return null;
}

export default function MapView({ points = [], route, onPick, picked, height = '24rem', popup }) {
  const all = picked ? [picked] : points;
  return (
    <div className="overflow-hidden rounded-2xl border border-line" style={{ height, position: 'relative', zIndex: 0 }}>
      <MapContainer center={[22.5, 80]} zoom={4} scrollWheelZoom={false} style={{ height: '100%' }}>
        <TileLayer attribution="© OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Fit points={all} />
        {onPick && <Picker onPick={onPick} />}
        {points.map((p, i) => (
          <CircleMarker key={p.id ?? i} center={[p.lat, p.lng]} radius={10} pathOptions={{ color: '#fff', weight: 2, fillOpacity: 0.95, fillColor: css(`--${p.urgency || 'high'}`) }}>
            {popup && <Popup>{popup(p)}</Popup>}
          </CircleMarker>
        ))}
        {picked && <CircleMarker center={[picked.lat, picked.lng]} radius={11} pathOptions={{ color: '#fff', weight: 3, fillColor: css('--brand'), fillOpacity: 1 }} />}
        {route?.length > 1 && <Polyline positions={route.map((p) => [p.lat, p.lng])} pathOptions={{ color: css('--brand'), dashArray: '6 8', weight: 3 }} />}
      </MapContainer>
    </div>
  );
}
