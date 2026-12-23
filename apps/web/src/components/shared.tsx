'use client';

import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { prepareInk, revealTheme } from '../lib/ink';
import { statuses, type Status } from '../lib/api';

export function Icon({ name }: { name: string }) {
  const extra = name === 'caret' ? 'select-caret' : name + '-icon';
  return <svg className={'icon ' + extra} aria-hidden="true"><use href={'#icon-' + name} /></svg>;
}

export function Theme({ map = false }: { map?: boolean }) {
  const [dark, setDark] = useState(false);
  useLayoutEffect(() => {
    const stored = localStorage.getItem('guide-theme');
    const mode = stored === 'light' || stored === 'dark' ? stored : 'light';
    document.documentElement.dataset.theme = mode;
    setDark(mode === 'dark');
    prepareInk();
  }, [map]);
  function toggle(button: HTMLButtonElement) {
    revealTheme(button, () => {
      const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = theme;
      flushSync(() => setDark(theme === 'dark'));
      localStorage.setItem('guide-theme', theme);
    });
  }
  const label = dark ? '日间' : '夜间';
  return <button className={'theme-toggle' + (map ? ' map-theme' : '')} aria-label={'切换为' + label + '模式'} onClick={event => toggle(event.currentTarget)}>
    <Icon name={dark ? 'sun' : 'moon'} /><span className="theme-label">{label}</span>
  </button>;
}

export function StateLabel({ status }: { status: Status }) {
  const icons = { CONSIDERING: 'clock', PLANNED: 'bookmark', VISITED: 'tick' };
  return <span className={'status ' + status.toLowerCase()}><Icon name={icons[status]} />{statuses[status]}</span>;
}

export function Problem({ message, retry }: { message: string; retry: () => void }) {
  return <div className="app-problem" role="alert">{message}<button className="text-button" onClick={retry}>重新加载</button></div>;
}
