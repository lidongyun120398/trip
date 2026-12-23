'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mountAtlas } from '../lib/atlas';
import { api } from '../lib/api';
import { Theme, Problem } from '../components/shared';

type City = { code: string; guideSlug: string };

export default function Home() {
  const router = useRouter();
  const [city, setCity] = useState<City>();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    Promise.all([
      fetch('/atlas/geometry.json').then(response => response.json()),
      api<{ data: City[] }>('/map/cities'),
    ]).then(([geometry, cities]) => {
      if (cancelled) return;
      const destination = cities.data.find(row => row.code === String(geometry.GUIDE_GEO.zhangzhou.properties.adcode));
      const enter = destination ? () => router.push('/guides/' + encodeURIComponent(destination.guideSlug)) : null;
      dispose = mountAtlas(geometry, enter);
      setCity(destination);
      setLoaded(true);
    }).catch(() => { if (!cancelled) setError('地图加载失败，请检查网络或服务状态。'); });
    return () => { cancelled = true; dispose?.(); };
  }, [router]);
  return <main className="screen map-screen" data-screen="map" aria-label="全国旅行地图">
    <svg id="china-map" className="china-map" viewBox="0 0 1600 980" role="group" aria-labelledby="china-map-description" preserveAspectRatio="xMidYMid meet">
      <title id="china-map-description">点击省份查看地名。点击亮起的城市进入攻略。</title>
      <defs>
        <linearGradient id="jade" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0" stopColor="var(--jade-light)"/><stop offset="1" stopColor="var(--jade)"/>
        </linearGradient>
      </defs>
      <g id="map-world">
        <g id="province-layer"></g>
        <path id="city-boundaries"/>
        <g id="sea-layer"></g>
        <path id="zhangzhou-region" className="zhangzhou-region" role={city ? "button" : undefined} tabIndex={city ? 0 : undefined} aria-hidden={!city} aria-label="打开福建省漳州市攻略"></path>
        <g id="district-layer" aria-hidden="true"></g>
      </g>
      <g id="map-labels" textAnchor="middle" dominantBaseline="central" aria-hidden="true"></g>
    </svg>
    <Theme map />
    <button id="map-origin" className="back-link map-origin" type="button" data-zoom="reset" aria-label="返回全国视图" hidden><svg className="icon" aria-hidden="true"><use href="#icon-back"/></svg>全国</button>
    <div className="map-tools" aria-label="地图缩放控制">
      <button className="icon-button map-zoom" type="button" data-zoom="in" aria-label="放大地图"><svg className="icon" aria-hidden="true"><use href="#icon-plus"/></svg></button>
      <button className="icon-button map-zoom" type="button" data-zoom="out" aria-label="缩小地图"><svg className="icon" aria-hidden="true"><use href="#icon-minus"/></svg></button>
      <span className="tool-divider" aria-hidden="true"></span>
      <button className="icon-button map-reset" type="button" data-zoom="reset" aria-label="重置地图缩放"><svg className="icon" aria-hidden="true"><use href="#icon-locate"/></svg></button>
    </div>
    <p className="map-live visually-hidden" aria-live="polite">{city ? "点击地图上亮起的漳州市区域，打开旅行攻略。" : ""}</p>
    {error && <Problem message={error} retry={() => location.reload()} />}
    {loaded && !city && <div className="app-problem">暂无公开攻略</div>}
  </main>;
}
