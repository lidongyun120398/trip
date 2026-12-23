export type User = {
  id: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'MEMBER';
  accessLevel: 'READ' | 'WRITE' | 'EDIT';
  effectivePermissions: { read: boolean; write: boolean; edit: boolean };
};
export type ContentType = 'FOOD' | 'LODGING' | 'ATTRACTION' | 'TRANSPORT';
export const statuses = { CONSIDERING: '待考虑', PLANNED: '计划去', VISITED: '已体验' };
export type Status = keyof typeof statuses;
type District = { name: string; code: number };
export type Guide = {
  slug: string;
  city: { name: string; provinceName: string; code: string };
  coverUrl: string | null;
  types: { value: ContentType; label: string; count: number }[];
  districts: District[];
};
export type Item = {
  id: string;
  name: string;
  type: ContentType;
  status: Status;
  category: string;
  recommendedDishes: string;
  locationText: string;
  districtCode: number | null;
  district: District | null;
  photoUrl: string | null;
  networkMentions: number;
  sourceParts: number[] | null;
  feedbackSummary: { ratingAverage: number | null; ratingCount: number; experienceCount: number };
};
export type Feedback = {
  id: string;
  authorId: string;
  authorDisplayName: string;
  kind: 'RATING' | 'EXPERIENCE';
  score: number | null;
  body: string | null;
  identityTag: 'LOCAL' | 'OUT_OF_TOWN' | null;
  updatedAt: string;
};
export type Detail = Item & { feedback: Feedback[] };

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function api<Result = void>(path: string, method = 'GET', body?: unknown): Promise<Result> {
  const json = body !== undefined && !(body instanceof FormData);
  const response = await fetch('/api' + path, {
    method, cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(25000),
    headers: json ? { 'Content-Type': 'application/json' } : undefined,
    body: body instanceof FormData ? body : JSON.stringify(body),
  }).catch(() => { throw new Error('暂时无法连接，检查网络后重试。'); });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    if ((response.status === 401 || response.status === 403) && path !== '/auth/me' && path !== '/auth/login') {
      window.dispatchEvent(new Event('session-change'));
    }
    const message = response.status === 413 ? '照片不能超过 8 MB' : response.status >= 500 ? '服务暂时不可用，请稍后重试。' : result?.message;
    throw new ApiError(response.status, message || '请求未完成，请重试。');
  }
  return result as Result;
}

export async function upload(file: File) {
  if (file.size > 8 * 1024 * 1024) throw new Error('照片不能超过 8 MB');
  const form = new FormData();
  form.append('file', file);
  const result = await api<{ photoUrl: string }>('/photos', 'POST', form);
  return result.photoUrl;
}
