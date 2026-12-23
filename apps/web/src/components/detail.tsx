'use client';

import { useState, type FormEvent } from 'react';
import { api, statuses, type Detail, type Feedback, type User } from '../lib/api';
import { Icon, StateLabel } from './shared';

const tags = { LOCAL: '本地人', OUT_OF_TOWN: '外地游客' };

type Props = {
  item: Detail;
  user: User | null;
  edit: () => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
};

export function ItemDetail({ item, user, edit, refresh, notify }: Props) {
  const [busy, setBusy] = useState(false);
  const admin = user?.role === 'ADMIN';
  const ratings = item.feedback.filter(row => row.kind === 'RATING');
  const experiences = item.feedback.filter(row => row.kind === 'EXPERIENCE');
  const current = ratings.find(row => row.authorId === user?.id);
  const sources = item.sourceParts?.map((count, index) => count ? '第' + (index + 1) + '篇 ' + count + ' 次' : '').filter(Boolean);

  async function commit(action: () => Promise<void>, message: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      notify(message);
      await refresh().catch(() => notify(message + '，请刷新查看最新内容。'));
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : '操作未完成，请重试。');
    } finally { setBusy(false); }
  }

  function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const body = String(fields.get('body') || '').trim();
    if (admin && !body) return notify('请填写实地体验。');
    const data = admin ? { body } : { body, score: Number(fields.get('score')), identityTag: fields.get('identityTag') || undefined };
    void commit(async () => {
      await api('/items/' + item.id + (admin ? '/experiences' : '/rating'), 'POST', data);
      if (admin) form.reset();
    }, admin ? '已发布体验，并标记为已体验' : current ? '已更新评分' : '已提交评分');
  }

  function contribution(row: Feedback) {
    const label = row.kind === 'RATING' ? '评分' : '实地体验';
    return <article key={row.id} className="feedback">
      <div className="feedback-author"><strong>{row.authorDisplayName}</strong>
        {row.identityTag && <span className="feedback-tag">{tags[row.identityTag]}</span>}
        <time dateTime={row.updatedAt}>{new Date(row.updatedAt).toLocaleDateString('zh-CN')}</time>
        {row.score && <span className="feedback-rating"><Icon name="star" />{row.score} 星</span>}
      </div>
      {row.body && <p>{row.body}</p>}
      {admin && <button aria-label={'删除' + row.authorDisplayName + '的' + label} className="delete-feedback" disabled={busy} onClick={() => {
        if (confirm('确定删除这条' + label + '吗？')) void commit(() => api('/admin/feedback/' + row.id, 'DELETE'), '已删除' + label);
      }}><Icon name="close" /></button>}
    </article>;
  }

  return <article className="detail-layout">
    <div className="detail-top">
      <div className="detail-heading-line"><div className="detail-title-group"><h1>{item.name}</h1>
        <p className="detail-dishes">{item.recommendedDishes || item.category}</p></div><StateLabel status={item.status} /></div>
      {item.photoUrl && <figure className="detail-item-photo"><img src={item.photoUrl} alt={item.name + '的照片，由管理员添加'} /></figure>}
      <dl className="detail-meta">
        <div><dt>网络帖子与评论提及</dt><dd>{item.networkMentions ? <b>{item.networkMentions} 次</b> : '暂无提及'}</dd></div>
        <div><dt>原始分篇明细</dt><dd>{sources?.join(' · ') || '暂无网络来源'}</dd></div>
        <div><dt>所在区县</dt><dd>{item.district?.name || '未从来源确认'}</dd></div>
        <div><dt>位置 / 备注</dt><dd>{item.locationText || '地址待核'}</dd></div>
        <div><dt>行程状态</dt><dd>{statuses[item.status]} · 共享清单</dd></div>
      </dl>
    </div>
    <section className="detail-section">
      <div className="detail-section-head"><h2>受邀用户评分</h2>
        {ratings.length > 0 && <div className="review-summary"><strong>{item.feedbackSummary.ratingAverage?.toFixed(1)} / 5</strong><span>{ratings.length} 人评分</span></div>}
      </div>
      <div className="detail-feedback-list">{ratings.length ? ratings.map(contribution) : <p className="feedback-empty">暂无评分。</p>}</div>
      {!user && <p className="login-nudge">受邀用户可<a className="text-button" href="#auth">登录</a>或<a className="text-button" href="#invite">接受邀请</a>后评分。</p>}
      {!admin && user?.effectivePermissions.write && <form key={user.id + (current?.updatedAt || '')} className="feedback-composer" onSubmit={post}>
        <div className="feedback-form-row">
          <div className="rating-field"><span className="rating-label">我的评分</span><div className="rating-stars" role="radiogroup" aria-label="我的评分">
            {[1, 2, 3, 4, 5].map(score => <label className="rating-star" key={score} title={score + ' 星'}>
              <input type="radio" name="score" value={score} aria-label={score + ' 星'} required defaultChecked={current?.score === score} /><Icon name="star" />
            </label>)}
          </div></div>
          <label htmlFor="identity">身份（可选）</label><select id="identity" name="identityTag" defaultValue={current?.identityTag || ''}>
            <option value="">不标注</option>{Object.entries(tags).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <label className="field-label">评价（选填）<textarea name="body" defaultValue={current?.body || ''} maxLength={1000} placeholder="写下实际体验，帮下一位旅行者做选择。" /></label>
        <button className="primary-button feedback-submit" disabled={busy}>{current ? '更新评分' : '提交评分'}</button>
      </form>}
    </section>
    <section className="detail-section">
      <div className="detail-section-head"><h2>管理员实地体验</h2></div>
      <div className="detail-feedback-list">{experiences.length ? experiences.map(contribution) : <p className="feedback-empty">暂无实地体验。</p>}</div>
      {admin && <form className="feedback-composer" onSubmit={post}>
        <label className="field-label">记录实地体验<textarea required name="body" maxLength={1000} placeholder="发布后，该事项将标记为已体验。" /></label>
        <button className="primary-button feedback-submit" disabled={busy}>发布体验</button>
      </form>}
    </section>
    {user?.effectivePermissions.edit && <button className="primary-button" id="edit-detail" onClick={edit}>编辑此事项</button>}
  </article>;
}
