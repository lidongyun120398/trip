'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, statuses, upload, type ContentType, type Guide, type Item, type User } from '../lib/api';

type ManagementProps = {
  guide: Guide;
  items: Item[];
  user: User;
  edit: (entry: Item | null, type: ContentType) => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
};

type Invitation = { id: string; email: string; expiresAt: string };
type IssuedInvitation = Omit<Invitation, 'id'> & { token: string };
type Accounts = {
  users: Omit<User, 'effectivePermissions'>[];
  editDelegationEnabled: boolean;
  invitations: Invitation[];
};

function errorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : '操作失败，请稍后重试';
}

export function Management({ guide, items, user, edit, refresh, notify }: ManagementProps) {
  const [tab, setTab] = useState('items');
  const [filter, setFilter] = useState<ContentType | ''>('');
  const [saving, setSaving] = useState(false);
  const isAdmin = user.role === 'ADMIN';
  if (!isAdmin && !user.effectivePermissions.edit) return null;

  const selected = !isAdmin && tab === 'permissions' ? 'items' : tab;
  const tabs = [
    ['items', '旅行事项'],
    ['types', isAdmin ? '内容类别与城市照片' : '内容类别'],
    ...(isAdmin ? [['permissions', '用户权限']] : []),
  ];
  const visible = filter ? items.filter(item => item.type === filter) : items;
  const labels = new Map(guide.types.map(option => [option.value, option.label]));
  const path = '/guides/' + encodeURIComponent(guide.slug);

  async function updateGuide(change: () => Promise<void>, message: string) {
    if (saving) return;
    setSaving(true);
    try {
      await change();
      try {
        await refresh();
        notify(message);
      } catch (reason) {
        notify(message + '，刷新失败：' + errorMessage(reason));
      }
    } catch (reason) {
      notify(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  function changeCover(file: File | null) {
    if (!isAdmin) return;
    if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return notify('请选择 JPG、PNG 或 WebP 照片');
    return updateGuide(async () => {
      const coverUrl = file ? await upload(file) : null;
      await api(path + '/cover', 'PATCH', { coverUrl });
    }, file ? '已更新城市照片' : '已移除城市照片');
  }

  return (
    <div className="admin-layout">
      <nav className="admin-tabs" aria-label="攻略管理区域">
        {tabs.map(([value, label]) => (
          <button key={value} type="button" className={selected === value ? 'admin-tab is-selected' : 'admin-tab'}
            data-admin-tab={value} aria-pressed={selected === value} aria-controls={'admin-' + value}
            onClick={() => setTab(value)}>{label}</button>
        ))}
      </nav>
      <section className="admin-panel" id="admin-items" data-admin-panel="items" hidden={selected !== 'items'} aria-busy={saving}>
        <div className="admin-panel-head">
          <div><h2>共用攻略清单</h2><p>新增事项、调整共享行程状态；来源提及数据保持不变。</p></div>
          <button className="primary-button" type="button" data-action="add-item" disabled={saving}
            onClick={() => edit(null, filter || 'FOOD')}>添加事项</button>
        </div>
        <label className="select-wrap">
          <span className="visually-hidden">筛选事项类型</span>
          <select id="admin-type-filter" value={filter} onChange={event => setFilter(event.target.value as ContentType | '')}>
            <option value="">全部类型</option>
            {guide.types.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <div className="admin-store-list" id="admin-store-list">
          {visible.map(item => (
            <div className="admin-store-row" data-id={item.id} key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <p>{labels.get(item.type)} · {item.category} · {item.locationText || '待核'}</p>
              </div>
              <select aria-label={item.name + '的行程状态'} value={item.status} disabled={saving}
                onChange={event => {
                  const status = event.target.value;
                  updateGuide(() => api(path + '/items/' + encodeURIComponent(item.id), 'PATCH', { status }), '已更新行程状态');
                }}>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <button className="text-button" type="button" aria-label={'编辑' + item.name} disabled={saving}
                onClick={() => edit(item, item.type)}>编辑</button>
            </div>
          ))}
          {!visible.length && <p className="empty-inline">暂无事项，可通过“添加事项”录入。</p>}
        </div>
      </section>
      <section className="admin-panel" id="admin-types" data-admin-panel="types" hidden={selected !== 'types'} aria-busy={saving}>
        <div className="admin-panel-head">
          <div><h2>内容类别</h2><p>旅客只看到有内容的类别；可以直接向空类别添加事项。</p></div>
        </div>
        <div className="admin-categories" id="admin-categories">
          {guide.types.map(({ value, label, count }) => (
            <div className="admin-category-row" key={value}>
              <strong>{label}</strong><span>{count ? count + ' 项' : '暂无事项，访客不可见'}</span>
              <button type="button" className="secondary-button" data-type={value} disabled={saving}
                onClick={() => edit(null, value)}>添加{label}</button>
            </div>
          ))}
        </div>
        {isAdmin && (
          <section className="admin-subsection">
            <div className="subsection-copy">
              <h3>{guide.city.name}城市实景照</h3>
              <p>仅展示管理员提供的城市实拍；未上传照片时不占用页面空间。</p>
            </div>
            {guide.coverUrl && <img className="admin-photo" src={guide.coverUrl} alt={guide.city.name + '城市实景照'} />}
            <label className="secondary-button upload-button">选择城市照片
              <input className="visually-hidden" id="city-cover-upload" type="file" accept="image/jpeg,image/png,image/webp" disabled={saving}
                onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) changeCover(file);
                }} />
            </label>
            {guide.coverUrl && <button id="remove-city-cover" className="text-button" type="button" disabled={saving}
              onClick={() => changeCover(null)}>移除照片</button>}
          </section>
        )}
      </section>
      {isAdmin && <Permissions key={user.id} hidden={selected !== 'permissions'} notify={notify} />}
    </div>
  );
}

function Permissions({ hidden, notify }: { hidden: boolean; notify: ManagementProps['notify'] }) {
  const [accounts, setAccounts] = useState<Accounts | null>(null);
  const [invitations, setInvitations] = useState<(Invitation | (IssuedInvitation & { id?: string }))[]>([]);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hidden) return;
    let cancelled = false;
    setBusy(true);
    setError('');
    api<Accounts>('/auth/management').then(result => {
      if (cancelled) return;
      setAccounts(result);
      setInvitations(current => result.invitations.map(invitation => {
        const previous = current.find(code => code.email === invitation.email && code.expiresAt === invitation.expiresAt);
        return { ...previous, ...invitation };
      }));
      setBusy(false);
    }, reason => {
      if (cancelled) return;
      setError(errorMessage(reason));
      setAccounts(null);
      setBusy(false);
    });
    return () => { cancelled = true; };
  }, [hidden, revision]);

  async function change(action: () => Promise<void>, message: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      notify(message);
      setRevision(current => current + 1);
    } catch (reason) {
      setBusy(false);
      notify(errorMessage(reason));
    }
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get('email')).trim().toLowerCase();
    change(async () => {
      const invitation = await api<IssuedInvitation>('/auth/invitations', 'POST', { email });
      setInvitations(current => [invitation, ...current.filter(code => code.email !== invitation.email)]);
      form.reset();
    }, '邀请码已生成，请复制后私下分享');
  }

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(token);
      notify('已复制邀请码');
    } catch {
      notify('无法访问剪贴板，请选中邀请码手动复制');
    }
  }

  function revoke(id: string) {
    change(async () => {
      await api('/auth/invitations/' + encodeURIComponent(id), 'DELETE');
      setInvitations(current => current.filter(invitation => invitation.id !== id));
    }, '已撤销邀请');
  }

  const members = accounts?.users.filter(account => account.role === 'MEMBER') ?? [];
  return (
    <section className="admin-panel permission-panel" id="admin-permissions" data-admin-panel="permissions" hidden={hidden} aria-busy={busy}>
      <div className="admin-panel-head">
        <div><h2>三档访问权限</h2><p>普通用户和游客可读，获邀用户可写，可编辑默认仅限管理员。</p></div>
        <button className="text-button" type="button" disabled={busy} onClick={() => setRevision(current => current + 1)}>
          {busy ? '更新中…' : '刷新'}
        </button>
      </div>
      {error && <p className="empty-inline" role="alert">{error}，请刷新重试。</p>}
      {accounts && (
        <div className="permission-card">
          <div className="permission-setting">
            <div><strong>允许下放攻略编辑权限</strong><p>开启后可单独委任协作者；关闭后仅管理员可编辑。</p></div>
            <label className="switch">
              <input id="delegate-edit-toggle" type="checkbox" checked={accounts.editDelegationEnabled} disabled={busy}
                onChange={event => {
                  const enabled = event.target.checked;
                  change(() => api('/auth/delegation', 'PATCH', { enabled }), enabled ? '已开启编辑权限下放' : '已关闭编辑权限下放');
                }} />
              <span className="switch-track" aria-hidden="true" />
              <span className="visually-hidden">允许下放攻略编辑权限</span>
            </label>
          </div>
          <div className="delegation-control" id="delegation-control">
            {members.map(member => (
              <label className="permission-account" key={member.id}>
                <span>{member.displayName}<br />{member.email}</span>
                <select data-account={member.id} aria-label={member.email + '的访问权限'} value={member.accessLevel} disabled={busy}
                  onChange={event => {
                    const accessLevel = event.target.value;
                    change(() => api('/auth/users/' + encodeURIComponent(member.id), 'PATCH', { accessLevel }), '已更新账号权限');
                  }}>
                  <option value="READ">普通用户 · 可读</option>
                  <option value="WRITE">受邀用户 · 可评分</option>
                  {accounts.editDelegationEnabled && <option value="EDIT">协作编辑者 · 可编辑</option>}
                  {!accounts.editDelegationEnabled && member.accessLevel === 'EDIT' && <option value="EDIT" disabled>协作编辑者 · 编辑已暂停</option>}
                </select>
              </label>
            ))}
            {!members.length && <p className="empty-inline">还没有参与者，可通过邀请码邀请。</p>}
          </div>
        </div>
      )}
      <section className="permission-card invite-card">
        <div>
          <h3>邀请参与者</h3>
          <p>受邀用户可为去过的地点评分。系统不会发邮件，请手动分享邀请码，离开管理页后无法再次查看明码。</p>
        </div>
        <form className="invite-form" id="invite-form" onSubmit={invite}>
          <label className="field-label" htmlFor="invite-email">邀请邮箱</label>
          <input id="invite-email" name="email" type="email" placeholder="name@example.com" autoComplete="email" maxLength={254} required disabled={!accounts || busy} />
          <button className="primary-button" type="submit" disabled={!accounts || busy}>生成邀请码</button>
        </form>
        <div className="invite-results" id="invite-results" aria-live="polite">
          {invitations.map(invitation => (
            <div className="invite-result-row" key={invitation.email}>
              <span>{invitation.email}</span>
              <span>有效期至 <time dateTime={invitation.expiresAt}>{new Date(invitation.expiresAt).toLocaleString('zh-CN')}</time></span>
              {'token' in invitation && <>
                <code>{invitation.token.slice(0, 24)}<wbr />{invitation.token.slice(24)}</code>
                <button className="text-button" type="button" onClick={() => copy(invitation.token)}>复制邀请码</button>
              </>}
              {invitation.id && <button className="text-button" type="button" disabled={busy || !accounts}
                onClick={() => revoke(invitation.id!)}>撤销邀请</button>}
            </div>
          ))}
          {accounts && !invitations.length && <p className="empty-inline">暂无待用邀请。</p>}
        </div>
      </section>
      <div className="permission-legend">
        <span><strong>可读</strong>游客、普通用户</span>
        <span><strong>可写</strong>管理员邀请</span>
        <span><strong>可编辑</strong>管理员；开启后可以单独委托</span>
      </div>
    </section>
  );
}
