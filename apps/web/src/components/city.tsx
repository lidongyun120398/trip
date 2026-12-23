'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, ApiError, type Guide, type ContentType, type Item, type Detail, type User } from '../lib/api';
import { GuideList } from './list';
import { ItemDetail } from './detail';
import { Management } from './management';
import { Editor } from './editor';
import { Account } from './account';
import { Icon, Problem, Theme } from './shared';

type Draft = { entry: Item | null; type: ContentType };

function route() {
  const hash = location.hash.slice(1);
  return /^(admin|auth|invite|detail\/[a-zA-Z0-9_-]+)$/.test(hash) ? hash : 'guide';
}

export function City({ slug }: { slug: string }) {
  const base = '/guides/' + encodeURIComponent(slug);
  const [screen, setScreen] = useState('guide');
  const [record, setRecord] = useState<{ guide: Guide; items: Item[] }>();
  const [user, setUser] = useState<User | null>(null);
  const [detail, setDetail] = useState<Detail>();
  const [draft, setDraft] = useState<Draft>();
  const [type, setType] = useState<ContentType>('FOOD');
  const [error, setError] = useState('');
  const [notice, notify] = useState('');
  const [revision, setRevision] = useState(0);
  const returnTo = useRef('guide');
  const listScroll = useRef(0);
  const sessionRequest = useRef(0);
  const detailId = screen.startsWith('detail/') ? screen.slice(7) : '';
  const account = screen === 'auth' || screen === 'invite';
  const editable = user?.effectivePermissions.edit;

  const readSession = useCallback(async () => {
    const task = ++sessionRequest.current;
    const identity = await api<User>('/auth/me').catch(reason => {
      if (reason instanceof ApiError && reason.status === 401) return null;
      throw reason;
    });
    if (task === sessionRequest.current) setUser(identity);
  }, []);

  const loadList = useCallback(async () => {
    const [guide, items] = await Promise.all([api<Guide>(base), api<{ data: Item[] }>(base + '/items')]);
    setRecord({ guide, items: items.data });
  }, [base]);

  useEffect(() => {
    const check = () => { void readSession().catch(() => notify('账户暂时无法同步，请刷新重试。')); };
    check();
    window.addEventListener('focus', check);
    window.addEventListener('session-change', check);
    return () => {
      window.removeEventListener('focus', check);
      window.removeEventListener('session-change', check);
    };
  }, [readSession]);

  useLayoutEffect(() => {
    let previous = route();
    setScreen(previous);
    const navigate = () => {
      const next = route();
      if (previous === 'guide') listScroll.current = window.scrollY;
      if (next === 'auth' || next === 'invite') returnTo.current = previous.startsWith('detail/') ? previous : 'guide';
      previous = next;
      setDraft(undefined);
      setError('');
      setScreen(next);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useLayoutEffect(() => {
    window.scrollTo({ top: screen === 'guide' ? listScroll.current : 0, behavior: 'instant' });
  }, [screen]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    void loadList().catch(reason => setError(reason.message));
  }, [loadList, revision]);

  useEffect(() => {
    let stale = false;
    if (!detailId) { setDetail(undefined); return; }
    api<Detail>(base + '/items/' + detailId).then(result => {
      if (!stale) setDetail(result);
    }).catch(reason => { if (!stale) setError(reason.message); });
    return () => { stale = true; };
  }, [base, detailId, revision]);

  useEffect(() => {
    if (!editable) setDraft(undefined);
    if (record) document.title = (detail?.name || record.guide.city.name + '旅行清单') + ' · 城市旅行攻略';
  }, [editable, record, detail]);

  async function refresh() {
    await Promise.all([loadList(), detailId && api<Detail>(base + '/items/' + detailId).then(setDetail)]);
  }

  async function signOut() {
    try {
      await api('/auth/logout', 'POST');
      sessionRequest.current++;
      setUser(null);
      if (screen === 'admin') location.hash = 'guide';
      notify('已退出登录');
    } catch (reason) { notify(reason instanceof Error ? reason.message : '退出失败'); }
  }

  const guide = record?.guide;
  const city = guide?.city.name || '';
  const active = guide?.types.find(row => row.value === type && (editable || row.count))?.value
    || guide?.types.find(row => row.count)?.value || type;
  const back = account ? returnTo.current : 'guide';
  const retry = () => { setError(''); setRevision(value => value + 1); };
  return <main className={'screen page-screen ' + (account ? 'auth-screen' : screen === 'admin' ? 'admin-screen' : '')}>
    <header className="pagebar">
      <div className="route-line">
        {screen === 'guide' ? <Link className="back-link" href="/" aria-label="返回地图"><Icon name="back" /></Link> :
          <a className="back-link" href={'#' + back}><Icon name="back" />{back.startsWith('detail/') ? '返回详情' : '返回' + city + '清单'}</a>}
        {guide && <span className="breadcrumb">{account ? '账户访问' : screen === 'admin' ? '攻略管理' :
          <><span>{guide.city.provinceName}</span><span className="breadcrumb-sep">/</span><span>{city}</span></>}</span>}
      </div>
      <div className="page-actions">
        {user && <span className="admin-role-caption">{user.displayName} · {editable ? '可编辑' : user.effectivePermissions.write ? '可评分' : '可读'}</span>}
        <Theme />
        {user ? <button className="auth-link" onClick={signOut}><Icon name="person" />退出</button> : !account && <a className="auth-link" href="#auth"><Icon name="person" />登录</a>}
        {editable && screen !== 'admin' && <a className="admin-link" href="#admin">攻略管理</a>}
      </div>
    </header>
    {error ? <Problem message={error} retry={retry} /> : !record && <p className="empty-state" role="status">正在加载攻略…</p>}
    {record && <>
      <div hidden={screen !== 'guide'}><GuideList key={active} guide={record.guide} items={record.items} type={active} select={setType}
        add={editable ? () => setDraft({ entry: null, type: active }) : undefined} /></div>
      {detailId && !error && (detail?.id === detailId ? <ItemDetail key={detailId} item={detail} user={user} refresh={refresh} notify={notify}
        edit={() => setDraft({ entry: detail, type: detail.type })} /> : <p className="empty-state" role="status">正在加载详情…</p>)}
      {account && (!user ? <Account key={screen} city={city} invite={screen === 'invite'} signedIn={identity => {
        sessionRequest.current++;
        setUser(identity);
        location.hash = back;
        notify('已登录 · ' + identity.displayName);
      }} /> : <p className="empty-state">已登录，<a className="text-button" href={'#' + back}>返回攻略</a></p>)}
      {screen === 'admin' && (editable && user ? <Management guide={record.guide} items={record.items} user={user} refresh={refresh} notify={notify}
        edit={(entry, value) => setDraft({ entry, type: value })} /> : <p className="empty-state">需要编辑权限。{!user && <a className="text-button" href="#auth">登录</a>}</p>)}
      {editable && user && draft && <Editor guide={record.guide} user={user} entry={draft.entry} type={draft.type} close={() => setDraft(undefined)}
        saved={async value => {
          await refresh();
          if (screen !== 'admin') setType(value);
          setDraft(undefined);
          notify(draft.entry ? '已保存事项' : '已添加事项');
        }} />}
    </>}
    {notice && <div className="toast" role="status">{notice}</div>}
  </main>;
}
