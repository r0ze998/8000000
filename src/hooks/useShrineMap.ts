import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Supercluster from 'supercluster';
import { findGreatShrine } from '../constants/greatShrines';
import { Shrine } from '../types';
import { UserLocation } from '../utils/geoUtils';
import { MapArea } from '../utils/nearby';

// 国土地理院の淡色地図。キーは不要で、出典の表示が利用条件になっている
const TILE_URL = 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>' +
  ' ・ 神社：<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>';

const JAPAN: L.LatLngBoundsLiteral = [[31, 129.6], [43.6, 145]];
const NAME_ZOOM = 14;
/** 近くへ寄せるときの、いちばん細かい縮尺と、端に残す余白（見えている幅に対する割合） */
const NEAR_ZOOM = 15;
const NEAR_MARGIN = 0.1;
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.2c3 .9 15 .9 18 0M5 9.4h14M7.6 6v13M16.4 6v13"/></svg>';

type MapStatus = 'loading' | 'ready' | 'error';

/** 地図の下や横が、一覧の札で隠れる幅 */
interface MapInset {
  bottom: number;
  left: number;
}

const measureInset = (map: HTMLElement, panel: HTMLElement | null, isWide: boolean): MapInset => {
  if (!panel) return { bottom: 0, left: 0 };
  const [outer, inner] = [map.getBoundingClientRect(), panel.getBoundingClientRect()];
  if (isWide) return { bottom: 0, left: inner.right - outer.left };
  // 検索中は札が上まで広がるので、地図の見える分を残す
  return { bottom: Math.min(outer.bottom - inner.top, outer.height * 0.6), left: 0 };
};

/** 隠れていない範囲の中央に点が来る、地図の中心 */
const shiftCenter = (map: L.Map, { lat, lng }: { lat: number; lng: number }, zoom: number, inset: MapInset) =>
  map.unproject(map.project([lat, lng], zoom).add([-inset.left / 2, inset.bottom / 2]), zoom);

/** 地図に出す範囲。まだ決まらないあいだは null で、地図を開かずに待つ */
export type MapView = MapArea | 'japan' | null;

/** 全国の神社の印を並べた地図。近いものどうしは1つにまとめる */
export function useShrineMap(
  shrines: Shrine[],
  visitedIds: Set<string>,
  selected: Shrine | null,
  onSelect: (shrine: Shrine) => void,
  userLocation: UserLocation | null,
  view: MapView,
  panelRef: React.RefObject<HTMLElement>,
  isWide: boolean
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const isWideRef = useRef(isWide);
  const [status, setStatus] = useState<MapStatus>('loading');

  useEffect(() => {
    onSelectRef.current = onSelect;
    isWideRef.current = isWide;
  });

  const getInset = useCallback(
    () => measureInset(containerRef.current!, panelRef.current, isWideRef.current),
    [panelRef]
  );

  const isOpen = view !== null;
  useEffect(() => {
    if (!isOpen || !containerRef.current) return undefined;

    const map = L.map(containerRef.current, { minZoom: 4, zoomControl: false });
    map.attributionControl.setPrefix(false).setPosition('topright');

    let loaded = false;
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, minZoom: 4, minNativeZoom: 5, maxZoom: 18 })
      .on('tileload', () => {
        loaded = true;
        setStatus('ready');
      })
      .on('tileerror', () => {
        // 1枚も届いていないときだけ失敗とみなす
        if (!loaded) setStatus('error');
      })
      .addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      userMarkerRef.current = null;
      layerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [isOpen]);

  // 印を並べるより先に、範囲を決める
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !view) return;
    const inset = getInset();
    if (view === 'japan') {
      map.fitBounds(JAPAN, { paddingTopLeft: [inset.left, 20], paddingBottomRight: [0, inset.bottom] });
      return;
    }
    const { lat, lng, latSpan, lngSpan } = view;
    const { x: width, y: height } = map.getSize();
    const zoom = Math.min(
      NEAR_ZOOM,
      map.getBoundsZoom(
        [[lat - latSpan, lng - lngSpan], [lat + latSpan, lng + lngSpan]],
        false,
        L.point(
          inset.left + (width - inset.left) * NEAR_MARGIN * 2,
          inset.bottom + (height - inset.bottom) * NEAR_MARGIN * 2
        )
      )
    );
    map.setView(shiftCenter(map, view, zoom, inset), zoom);
  }, [view, getInset]);

  // 見えている範囲の印だけを描く
  const selectedId = selected?.id ?? null;
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return undefined;

    const index = new Supercluster<{ shrine: Shrine }>({ radius: 64, maxZoom: 15 }).load(
      shrines.map(shrine => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [shrine.location.lng, shrine.location.lat] },
        properties: { shrine }
      }))
    );

    const draw = () => {
      layer.clearLayers();
      const zoom = Math.round(map.getZoom());
      const bounds = map.getBounds().pad(0.15);
      index
        .getClusters([bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()], zoom)
        .forEach(feature => {
          const [lng, lat] = feature.geometry.coordinates as [number, number];
          if ('cluster' in feature.properties) {
            const { cluster_id: clusterId, point_count: count } = feature.properties;
            const size = 34 + Math.min(26, Math.log10(count) * 11);
            L.marker([lat, lng], {
              icon: L.divIcon({
                className: 'map-cluster',
                html: `<span>${count}</span>`,
                iconSize: [size, size]
              }),
              title: `${count}社`,
              alt: `${count}社。押すと拡大`
            })
              .on('click', () => map.flyTo([lat, lng], Math.min(18, index.getClusterExpansionZoom(clusterId)), { duration: 0.5 }))
              .addTo(layer);
            return;
          }

          const { shrine } = feature.properties;
          const isGreat = findGreatShrine(shrine.id) !== undefined;
          const size = isGreat ? 48 : 40;
          const state = [
            isGreat ? 'great' : '',
            visitedIds.has(shrine.id) ? 'visited' : '',
            shrine.id === selectedId ? 'selected' : ''
          ].join(' ');
          const marker = L.marker([lat, lng], {
            icon: L.divIcon({ className: `map-pin ${state}`, html: PIN, iconSize: [size, size] }),
            title: shrine.name,
            alt: shrine.name,
            zIndexOffset: shrine.id === selectedId ? 1000 : isGreat ? 500 : 0
          })
            .on('click', () => onSelectRef.current(shrine))
            .addTo(layer);
          if (zoom >= NAME_ZOOM) {
            const label = document.createElement('span');
            label.textContent = shrine.name;
            marker.bindTooltip(label, { permanent: true, direction: 'bottom', offset: [0, 16], className: 'map-name' });
          }
        });
    };

    draw();
    map.on('moveend', draw);
    return () => {
      map.off('moveend', draw);
    };
  }, [isOpen, shrines, visitedIds, selectedId]);

  // 選んだ神社を、隠れていない範囲の中央に寄せる
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    const zoom = Math.max(map.getZoom(), 15);
    map.flyTo(shiftCenter(map, selected.location, zoom, getInset()), zoom, { duration: 0.6 });
  }, [isOpen, selected, getInset]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lng], {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 1
    })
      .bindTooltip('現在地')
      .addTo(map);
  }, [isOpen, userLocation]);

  return { containerRef, status };
}

export default useShrineMap;
