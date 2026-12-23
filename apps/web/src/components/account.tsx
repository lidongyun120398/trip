'use client';

import { useState, type FormEvent } from 'react';
import { api, type User } from '../lib/api';

export function Account({ city, invite, signedIn }: { city: string; invite: boolean; signedIn: (user: User) => void }) {
  const [joining, setJoining] = useState(invite);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (joining) fields.token = String(fields.token).trim();
    setPending(true);
    setError('');
    try {
      const user = await api<User>(joining ? '/auth/invitations/accept' : '/auth/login', 'POST', fields);
      signedIn(user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '请稍后再试');
    } finally { setPending(false); }
  }

  return <section className="auth-layout">
    <div className="auth-copy"><h1>加入{city}攻略</h1><p>公开清单无需登录。接受管理员邀请后，可以为去过的地点评分、写下感受。</p></div>
    <div className="auth-panel">
      <div className="auth-mode" role="group" aria-label="账户操作">
        {[false, true].map(mode => <button key={String(mode)} className={joining === mode ? 'is-selected' : ''} aria-pressed={joining === mode} disabled={pending}
          onClick={() => { setJoining(mode); setError(''); }}>{mode ? '接受邀请' : '登录'}</button>)}
      </div>
      <form key={String(joining)} onSubmit={submit} id="auth-form">
        {joining ? <>
          <label className="field-label">邀请码<input name="token" autoComplete="off" required placeholder="填写管理员提供的一次性邀请码" /></label>
          <label className="field-label">公开昵称<input name="displayName" autoComplete="nickname" minLength={2} maxLength={50} required /></label>
        </> : <label className="field-label">邮箱<input name="email" required type="email" autoComplete="username" maxLength={254} /></label>}
        <label className="field-label">{joining ? '设置密码' : '密码'}<input name="password" type="password" required minLength={8} maxLength={128}
          autoComplete={joining ? 'new-password' : 'current-password'} placeholder={joining ? '至少 8 位' : undefined} /></label>
        {joining && <p className="form-hint">注册后使用受邀邮箱和此密码登录。昵称将在评价中公开。</p>}
        {error && <p role="alert" className="form-hint">{error}</p>}
        <button className="primary-button auth-submit" disabled={pending}>{pending ? '请稍候…' : joining ? '接受邀请并登录' : '登录'}</button>
      </form>
    </div>
  </section>;
}
