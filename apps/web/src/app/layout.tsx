import type { Metadata } from 'next';
import './global.css';
import './ink.css';

export const metadata: Metadata = {
  title: '旅行地图 · 城市旅行攻略',
  description: '从点亮的城市进入旅行清单，查阅网络推荐、受邀评分和实地体验。',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN" data-theme="light" suppressHydrationWarning>
    <head>
      <link rel="stylesheet" href="/atlas/prototype.css" />
    </head>
    <body>
      <svg className="icon-library" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <mask id="ink-mask" maskContentUnits="objectBoundingBox" style={{ maskType: 'alpha' }}>
      <rect width="1" height="1" fill="white" filter="url(#ink-diffusion)" />
    </mask>
    <filter id="ink-diffusion" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feImage id="ink-arrival" preserveAspectRatio="none" />
      <feComponentTransfer result="pigment">
        <feFuncA id="ink-flow" type="linear" slope="21" intercept="-21" />
      </feComponentTransfer>
      <feComposite in="SourceGraphic" in2="pigment" operator="in" />
    </filter>
    <symbol id="icon-back" viewBox="0 0 20 20"><path d="m12 4-6 6 6 6M6.5 10H17"/></symbol>
    <symbol id="icon-search" viewBox="0 0 20 20"><circle cx="8.8" cy="8.8" r="5.8"/><path d="m13.2 13.2 4 4"/></symbol>
    <symbol id="icon-moon" viewBox="0 0 20 20"><path d="M16.5 12.4A7.1 7.1 0 0 1 7.6 3.5 7.5 7.5 0 1 0 16.5 12.4Z"/></symbol>
    <symbol id="icon-sun" viewBox="0 0 20 20"><circle cx="10" cy="10" r="3.4"/><path d="M10 1.8v2M10 16.2v2M18.2 10h-2M3.8 10h-2m14-5.8-1.4 1.4M5.6 14.4l-1.4 1.4m11.6 0-1.4-1.4M5.6 5.6 4.2 4.2"/></symbol>
    <symbol id="icon-plus" viewBox="0 0 20 20"><path d="M10 3.3v13.4M3.3 10h13.4"/></symbol>
    <symbol id="icon-minus" viewBox="0 0 20 20"><path d="M3.3 10h13.4"/></symbol>
    <symbol id="icon-locate" viewBox="0 0 20 20"><path d="M10 2.3v3.1m0 9.2v3.1m7.7-7.7h-3.1m-9.2 0H2.3m7.7-5.4a5.4 5.4 0 1 0 0 10.8 5.4 5.4 0 0 0 0-10.8Z"/></symbol>
    <symbol id="icon-caret" viewBox="0 0 20 20"><path d="m5 7.5 5 5 5-5"/></symbol>
    <symbol id="icon-close" viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"/></symbol>
    <symbol id="icon-person" viewBox="0 0 20 20"><circle cx="10" cy="6" r="3.7"/><path d="M3.3 18c0-8 13.4-8 13.4 0"/></symbol>
    <symbol id="icon-tiles" viewBox="0 0 20 20"><path d="M3 3h5v5H3zm9 0h5v5h-5zM3 12h5v5H3zm9 0h5v5h-5z"/></symbol>
    <symbol id="icon-next" viewBox="0 0 20 20"><path d="m8 5 5 5-5 5"/></symbol>
    <symbol id="icon-sort" viewBox="0 0 20 20"><path d="M10 3v14m-5-5 5 5 5-5"/></symbol>
    <symbol id="icon-star" viewBox="0 0 20 20"><path d="m10 1.8 2.5 5.3 5.7.8-4.1 4 .9 5.8-5-2.8-5 2.8.9-5.8-4.1-4 5.7-.8Z"/></symbol>
    <symbol id="icon-more" viewBox="0 0 20 20"><circle cx="4.5" cy="10" r=".7"/><circle cx="10" cy="10" r=".7"/><circle cx="15.5" cy="10" r=".7"/></symbol>
    <symbol id="icon-tick" viewBox="0 0 20 20"><path d="M4 10.5 8 15 16 5.5"/></symbol>
    <symbol id="icon-bookmark" viewBox="0 0 20 20"><path d="M4.5 3.5Q4.5 2 6 2h8q1.5 0 1.5 1.5V18L10 14l-5.5 4Z"/></symbol>
    <symbol id="icon-clock" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.8"/><path d="M10 5.8v4.5l2.8 1.5"/></symbol>
  </svg>
      {children}
    </body>
  </html>;
}
