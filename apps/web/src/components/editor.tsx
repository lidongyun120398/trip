'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, statuses, upload, type ContentType, type Guide, type Item, type User } from '../lib/api';

type EditorProps = {
  guide: Guide;
  user: User;
  entry: Item | null;
  type: ContentType;
  close: () => void;
  saved: (type: ContentType) => Promise<void>;
};

export function Editor(props: EditorProps) {
  const { guide, user, entry, type } = props;
  if (user.role !== 'ADMIN' && !user.effectivePermissions.edit) return null;
  return <ItemDialog key={[user.id, guide.slug, entry?.id ?? type].join(':')} {...props} />;
}

function ItemDialog({ guide, user, entry, type, close, saved }: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isAdmin = user.role === 'ADMIN';
  const [photo, setPhoto] = useState<{ url: string; file?: File } | null>(
    entry?.photoUrl ? { url: entry.photoUrl } : null,
  );
  const [saving, setSaving] = useState(false);
  const [savedType, setSavedType] = useState<ContentType | null>(null);
  const [error, setError] = useState('');
  const locked = saving || savedType !== null;

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  useEffect(() => {
    if (photo?.file) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    let committed = savedType;
    try {
      if (!committed) {
        const fields = new FormData(event.currentTarget);
        const value = (name: string) => String(fields.get(name) ?? '').trim();
        const selectedType = value('type') as ContentType;
        const district = value('districtCode');
        const payload = {
          name: value('name'),
          type: selectedType,
          category: value('category') || '未分类',
          recommendedDishes: value('recommendedDishes'),
          locationText: value('locationText') || '待核',
          districtCode: district ? Number(district) : null,
          status: value('status'),
        };
        let photoUrl = photo?.url ?? null;
        if (isAdmin && photo?.file) {
          photoUrl = await upload(photo.file);
          setPhoto({ url: photoUrl });
        }
        const path = '/guides/' + encodeURIComponent(guide.slug) + '/items';
        await api(entry ? path + '/' + encodeURIComponent(entry.id) : path, entry ? 'PATCH' : 'POST', {
          ...payload,
          ...(isAdmin && photoUrl !== (entry?.photoUrl ?? null) ? { photoUrl } : {}),
        });
        committed = selectedType;
        setSavedType(committed);
      }
      await saved(committed);
      close();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : '请稍后重试';
      setError(committed ? '事项已保存，清单刷新失败：' + message : message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="admin-dialog" aria-labelledby="admin-dialog-title"
      onCancel={event => {
        event.preventDefault();
        if (!saving) close();
      }}>
      <form className="admin-form" onSubmit={submit} aria-busy={saving}>
        <h2 id="admin-dialog-title">{entry ? '编辑事项' : '添加事项'}</h2>
        <label className="field-label">事项名称
          <input name="name" defaultValue={entry?.name} maxLength={120} required pattern=".*\S.*"
            title="请输入事项名称" autoFocus disabled={locked} />
        </label>
        <label className="field-label">类型
          <select name="type" defaultValue={entry?.type ?? type} disabled={locked}>
            {guide.types.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="field-label">分类
          <input name="category" defaultValue={entry?.category} maxLength={60} placeholder="未分类" disabled={locked} />
        </label>
        <label className="field-label">推荐菜品或事项说明（选填）
          <textarea name="recommendedDishes" defaultValue={entry?.recommendedDishes} maxLength={1000} disabled={locked} />
        </label>
        <label className="field-label">位置或备注
          <input name="locationText" defaultValue={entry?.locationText} maxLength={500} placeholder="待核" disabled={locked} />
        </label>
        <label className="field-label">区县（选填）
          <select name="districtCode" defaultValue={entry?.districtCode ?? ''} disabled={locked}>
            <option value="">暂不指定</option>
            {guide.districts.map(district => <option key={district.code} value={district.code}>{district.name}</option>)}
          </select>
        </label>
        <label className="field-label">行程状态
          <select name="status" defaultValue={entry?.status ?? 'CONSIDERING'} disabled={locked}>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {isAdmin && (
          <div className="admin-subsection">
            {photo && <img className="admin-photo" src={photo.url} alt="事项照片预览" />}
            <label className="secondary-button upload-button">选择事项照片（选填）
              <input className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" disabled={locked}
                onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (!file) return;
                  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setError('请选择 JPG、PNG 或 WebP 照片');
                  if (file.size > 8 * 1024 * 1024) return setError('照片不能超过 8 MB');
                  setError('');
                  setPhoto({ url: URL.createObjectURL(file), file });
                }} />
            </label>
            {photo && <button type="button" className="text-button" disabled={locked} onClick={() => setPhoto(null)}>移除照片</button>}
          </div>
        )}
        {error && <p className="form-hint" role="alert">{error}</p>}
        <div className="admin-form-actions">
          <button type="button" className="secondary-button" data-cancel="" disabled={saving} onClick={close}>
            {savedType ? '关闭' : '取消'}
          </button>
          <button type="submit" className="primary-button" disabled={saving}>
            {savedType ? (saving ? '刷新中…' : '重新刷新清单') : (saving ? '保存中…' : '保存事项')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
