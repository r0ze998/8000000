import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Shrine } from '../types';

// 国土地理院の淡色地図。キーは不要で、出典の表示が利用条件になっている
const TILE_URL = 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>';

const TOKYO: L.LatLngTuple = [35.6895, 139.7454];

export interface UserLocation {
  lat: number;
  lng: number;
}

type MapStatus = 'loading' | 'ready' | 'error';

/**
 * 神社の印を並べた地図。containerRef を付けた要素の中に描く。
 * embedded は長いページの途中に置く場合で、ページのスクロールを地図が奪わないようにする
 */
export function useShrineMap(
  shrines: Shrine[],
  selectedId: string | null,
  onSelect: (shrine: Shrine) => void,
  userLocation: UserLocation | null,
  embedded: boolean
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const [status, setStatus] = useState<MapStatus>('loading');

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const markers = markersRef.current;
    const map = L.map(containerRef.current, {
      center: TOKYO,
      zoom: 12,
      scrollWheelZoom: !embedded,
      dragging: !(embedded && L.Browser.mobile),
    });
    map.attributionControl.setPrefix(false);

    let loaded = false;
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, minZoom: 5, maxZoom: 18 })
      .on('tileload', () => {
        loaded = true;
        setStatus('ready');
      })
      .on('tileerror', () => {
        // 1枚も届いていないときだけ失敗とみなす
        if (!loaded) setStatus('error');
      })
      .addTo(map);
    mapRef.current = map;

    return () => {
      markers.clear();
      userMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [embedded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(marker => marker.remove());
    markersRef.current.clear();

    shrines.forEach(shrine => {
      const marker = L.marker([shrine.location.lat, shrine.location.lng], {
        icon: L.divIcon({
          className: `shrine-pin rarity-${shrine.rarity}`,
          html: '<span>⛩️</span>',
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        }),
        title: shrine.name,
        alt: shrine.name,
      })
        .on('click', () => onSelectRef.current(shrine))
        .addTo(map);
      markersRef.current.set(shrine.id, marker);
    });

    if (shrines.length > 0) {
      map.fitBounds(
        L.latLngBounds(shrines.map(s => [s.location.lat, s.location.lng] as L.LatLngTuple)),
        { padding: [48, 48], maxZoom: 15 }
      );
    }
  }, [shrines]);

  useEffect(() => {
    markersRef.current.forEach((marker, id) => {
      marker.getElement()?.classList.toggle('selected', id === selectedId);
    });
  }, [selectedId, shrines]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lng], {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 1,
    })
      .bindTooltip('現在地')
      .addTo(map);
    map.setView([userLocation.lat, userLocation.lng], 14);
  }, [userLocation]);

  return { containerRef, status };
}

export default useShrineMap;
