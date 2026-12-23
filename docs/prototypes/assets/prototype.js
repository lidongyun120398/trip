const find = selector => document.querySelector(selector);
const all = selector => document.querySelectorAll(selector);
const escapeText = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#icon-' + name + '"/></svg>';
const types = ['餐饮', '住宿', '景点', '交通'];
const districts = ['芗城区', '龙文区', '龙海区', '长泰区', '漳浦县', '云霄县', '东山县', '诏安县', '南靖县', '平和县', '华安县'];
const statuses = {considering: '待考虑', planned: '计划去', visited: '已体验'};
const statusIcons = {considering: 'clock', planned: 'bookmark', visited: 'tick'};
const entries = GUIDE_DATA.entries.map((entry, index) => ({
  ...entry,
  type: '餐饮',
  district: districts.find(name => entry.location.includes(name)) || '',
  status: ['planned', 'visited', 'considering', 'planned', 'considering', 'visited', 'considering', 'considering', 'planned', 'considering', 'considering'][index % 11]
}));
const people = [
  {name: '访客', role: 'guest'},
  {name: '普通用户', email: 'guest@example.com', role: 'read'},
  {name: '受邀用户', email: 'travel@example.com', role: 'write'},
  {name: '管理员', role: 'admin'}
];
const invites = [];
const feedback = [
  {entry: 'food-1', kind: 'rating', email: 'xiaoman@example.com', name: '小满', tag: '外地游客', rating: 4},
  {entry: 'food-2', kind: 'rating', email: 'atao@example.com', name: '阿陶', tag: '本地人', rating: 5},
  {entry: 'food-1', kind: 'experience', name: '管理员', body: '和朋友分了一杯冬瓜青茶。对我来说有点甜，下次想试试加水晶条的冰茶。'},
  {entry: 'food-2', kind: 'experience', name: '管理员', body: '这次和朋友各点了一种口味，我更喜欢原味，朋友更喜欢椰汁。'}
];
let person = people[0];
let allowEditors = false;
let cover = '';
let page;
let authReturn = 'guide';
let authMode = 'login';
let activeEntry;
let selectedTab = 'items';
let type = '餐饮';
let statusFilter = 'all';
let category = '';
let descending = true;
let listLimit = 20;
let guideScroll = 0;
let categoryScroll = 0;
let themeChoice;
let noticeTimer;
const isAdmin = () => person.role === 'admin';
const canEdit = () => isAdmin() || (allowEditors && person.role === 'edit');
const canRate = () => person.role === 'write';
const roleText = member => member.role === 'admin' || (allowEditors && member.role === 'edit') ? '可编辑' : member.role === 'write' ? '可评分' : '可读';
const nameOf = member => member.role === 'edit' && member === people[2] ? '协作编辑者' : member.name;
const search = find('#store-search');
const districtFilter = find('#district-select');
const categoryFilter = find('#category-select');
const categories = find('#popular-categories');
const dock = find('.prototype-dock');
const panel = find('#prototype-controls');
const roleButton = find('#prototype-dock-toggle');
const admin = setupAdmin({entries, types, districts, statuses, escape: escapeText, notify, refresh, isAdmin, canEdit,
  getCover: () => cover, setCover: url => {cover = url;}
});

function notify(message) {
  const toast = find('#app-toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {toast.hidden = true;}, 2400);
}
function renderPermissions() {
  find('#delegate-edit-toggle').checked = allowEditors;
  const assignments = find('#delegation-control');
  const choices = {read: '普通用户 · 可读', write: '受邀用户 · 可评分'};
  if (allowEditors) choices.edit = '协作编辑者 · 可编辑';
  assignments.innerHTML = people.map((member, index) => {
    if (!member.email) return '';
    const options = Object.entries(choices).map(([key, label]) =>
      '<option value="' + key + '"' + (key === member.role ? ' selected' : '') + '>' + label + '</option>').join('');
    return '<label class="permission-account"><span>' + escapeText(member.email) + '</span><select data-account="' + index + '">' + options + '</select></label>';
  }).join('');
  assignments.onchange = event => {
    const select = event.target.closest('[data-account]');
    if (!select || !isAdmin()) return;
    const member = people[+select.dataset.account];
    if (!member?.email || !Object.hasOwn(choices, select.value)) return;
    member.role = select.value;
    renderRoles();
    notify('已更新演示权限');
  };
  renderInvites();
}
function renderInvites() {
  find('#invite-results').innerHTML = invites.length ? invites.map(invite =>
    '<div class="invite-result-row"><span>' + escapeText(invite.email) + '</span>' + (invite.accepted ? '<span>已接受</span>' : '<code>' + invite.code + '</code><button class="text-button" data-accept="' + invite.code + '">模拟接受邀请</button>') + '</div>').join('') : '<p class="empty-inline">本次会话尚无邀请。</p>';
}
find('#invite-form').onsubmit = event => {
  event.preventDefault();
  if (!isAdmin()) return;
  const email = find('#invite-email').value.trim().toLowerCase();
  if (people.some(member => member.email === email && member.role !== 'read')) return notify('这个账号已有参与权限');
  if (invites.some(invite => invite.email === email && !invite.accepted)) return notify('此邮箱已有待接受的邀请');
  invites.push({email, code: 'DEMO-' + String(invites.length + 1).padStart(4, '0')});
  event.currentTarget.reset();
  renderInvites();
  notify('已生成演示邀请，不会发送邮件');
};
find('#invite-results').onclick = event => {
  const invite = invites.find(item => item.code === event.target.dataset.accept && !item.accepted);
  if (!isAdmin() || !invite) return;
  authReturn = 'guide';
  authMode = 'invite';
  find('#auth-email').value = invite.email;
  find('#auth-invite-code').value = invite.code;
  navigate('auth');
};
find('#delegate-edit-toggle').onchange = event => {
  if (!isAdmin()) return event.target.checked = allowEditors;
  allowEditors = event.target.checked;
  if (!allowEditors) people.forEach(member => {if (member.role === 'edit') member.role = 'write';});
  renderPermissions();
  renderRoles();
  notify(allowEditors ? '已开启协作编辑下放，可逐人设置。' : '已关闭编辑权限下放。');
};
function showAuth(mode) {
  authMode = mode;
  const invite = mode === 'invite';
  all('[data-auth-mode]').forEach(button => {
    button.classList.toggle('is-selected', button.dataset.authMode === mode);
    button.setAttribute('aria-pressed', String(button.dataset.authMode === mode));
  });
  find('#invite-code-field').hidden = !invite;
  find('#auth-invite-code').required = invite;
  find('#auth-invite-code').disabled = !invite;
  find('#auth-hint').textContent = invite
    ? '请填写受邀邮箱和管理员生成的演示邀请码，接受邀请后即可评分。'
    : '受邀用户登录后可评分。可用 guest@example.com 体验只读账号。';
  find('.auth-submit').textContent = invite ? '模拟接受邀请' : '模拟登录';
}
all('[data-auth-mode]').forEach(button => button.onclick = () => showAuth(button.dataset.authMode));
find('#auth-form').onsubmit = event => {
  event.preventDefault();
  const email = find('#auth-email').value.trim().toLowerCase();
  let member = people.find(account => account.email === email);
  const code = find('#auth-invite-code').value.trim().toUpperCase();
  const invite = invites.find(item => item.email === email && item.code === code && !item.accepted);
  if (authMode === 'invite' && !invite) return notify('邮箱与邀请码不匹配或邀请已被接受，请核对后重试');
  if (!member) {
    member = {name: email.split('@')[0], email, role: 'read'};
    people.push(member);
  }
  if (authMode === 'invite') {
    invite.accepted = true;
    if (member.role === 'read') member.role = 'write';
  }
  switchUser(member);
};
window.addEventListener('hashchange', refresh);
window.addEventListener('pageshow', refresh);
refresh();

function theme() {
  const mode = themeChoice || (page === 'map' ? 'light' : 'dark');
  const dark = mode === 'dark';
  document.documentElement.dataset.theme = mode;
  find('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue(page === 'map' ? '--ocean' : '--paper');
  all('.theme-toggle').forEach(button => {
    const next = dark ? '日间' : '夜间';
    button.innerHTML = icon(dark ? 'sun' : 'moon') + '<span class="theme-label">' + next + '</span>';
    button.setAttribute('aria-label', '切换为' + next + '模式');
  });
}
all('.theme-toggle').forEach(button => {
  button.onclick = () => revealTheme(() => {
    themeChoice = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    theme();
  });
});

function navigate(route) {
  if (location.hash === '#' + route) refresh();
  else location.hash = route;
}
function refresh() {
  const previous = page;
  const [route, id] = location.hash.slice(1).split('/');
  page = ['guide', 'detail', 'admin', 'auth'].includes(route) ? route : 'map';
  activeEntry = entries.find(entry => entry.id === id);
  if ((page === 'admin' && !canEdit()) || (page === 'detail' && !activeEntry)) {
    page = 'guide';
    history.replaceState(null, '', '#guide');
  }
  if (!isAdmin() && selectedTab === 'permissions') selectedTab = 'items';
  const changing = previous !== page;
  if (changing && previous === 'guide') guideScroll = window.scrollY;
  if (changing) {
    find('dialog[open]')?.close();
    find('#app-toast').hidden = true;
    closeRoles();
  }
  all('[data-screen]').forEach(screen => {screen.hidden = screen.dataset.screen !== page;});
  document.body.dataset.page = page;
  const titles = {map: '旅行地图', guide: '漳州旅行清单', detail: activeEntry?.name, admin: '管理漳州攻略', auth: '账号演示'};
  document.title = titles[page] + ' · 旅行攻略原型';
  const current = find('[data-screen="' + page + '"]');
  dock.hidden = page === 'map';
  if (!dock.hidden) current.querySelector('.page-actions').append(dock);
  renderRoles();
  theme();
  if (page === 'guide') renderGuide();
  if (page === 'detail') renderDetail();
  if (page === 'auth') showAuth(authMode);
  if (page === 'admin') {
    showAdminTab(selectedTab);
    admin.render();
    if (isAdmin()) renderPermissions();
  }
  if (changing) {
    current.tabIndex = -1;
    current.focus({preventScroll: true});
    window.scrollTo({top: page === 'guide' && previous !== 'map' ? guideScroll : 0, behavior: 'instant'});
  }
}

function renderRoles() {
  find('.prototype-role-current').textContent = nameOf(person);
  find('#role-list').innerHTML = people.map((member, index) =>
    `<button data-person="${index}" aria-pressed="${member === person}">${escapeText(nameOf(member))}<span>${roleText(member)}</span></button>`).join('');
  all('.auth-link').forEach(button => {
    button.innerHTML = icon('person') + (person === people[0] ? '登录' : '退出');
  });
  all('.admin-link').forEach(button => {button.hidden = !canEdit();});
  find('.admin-role-caption').textContent = isAdmin() ? '管理员 · 可编辑' : '协作编辑 · 可编辑';
  find('[data-admin-tab="permissions"]').hidden = !isAdmin();
}
function closeRoles() {
  panel.hidden = true;
  roleButton.setAttribute('aria-expanded', 'false');
}
roleButton.onclick = () => {
  panel.hidden = !panel.hidden;
  roleButton.setAttribute('aria-expanded', String(!panel.hidden));
  if (!panel.hidden) find('#role-list [aria-pressed="true"]').focus();
};
function switchUser(member) {
  person = member;
  closeRoles();
  if (page === 'auth') navigate(authReturn);
  else refresh();
}
find('#role-list').onclick = event => {
  const choice = event.target.closest('[data-person]');
  if (choice) {
    switchUser(people[+choice.dataset.person]);
    roleButton.focus();
  }
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden) {
    closeRoles();
    roleButton.focus();
  }
});
document.addEventListener('click', event => {
  if (!dock.contains(event.target)) closeRoles();
  const button = event.target.closest('[data-route]');
  if (!button) return;
  const route = button.dataset.route;
  if (route === 'auth') {
    if (person !== people[0] && button.matches('.auth-link')) return switchUser(people[0]);
    authReturn = location.hash.slice(1) || 'guide';
    authMode = button.dataset.mode || 'login';
    find('#auth-email').value = person.email || (authMode === 'login' ? people[1].email : '');
    find('#auth-invite-code').value = '';
  }
  if (page === 'auth' && route === 'guide') return navigate(authReturn);
  navigate(route);
});

function resetFilters() {
  statusFilter = 'all';
  category = '';
  districtFilter.value = 'all';
  search.value = '';
  categoryScroll = 0;
  listLimit = 20;
  descending = true;
}
function selectType(name) {
  type = name;
  resetFilters();
  renderGuide();
}
function renderGuide() {
  const available = types.filter(name => canEdit() || entries.some(entry => entry.type === name));
  if (!available.includes(type)) {
    type = available[0];
    resetFilters();
  }
  const photo = find('#city-cover');
  photo.hidden = !cover;
  photo.querySelector('img')?.remove();
  if (cover) {
    const image = new Image();
    image.alt = '漳州城市实景，由管理员添加';
    image.src = cover;
    photo.prepend(image);
  }
  find('#type-filter').hidden = available.length < 2;
  find('#type-filter').innerHTML = available.map(name =>
    `<button data-type="${name}" aria-pressed="${type === name}">${name}</button>`).join('') +
    (canEdit() ? '<button class="text-button" id="add-to-list">' + icon('plus') + '添加' + type + '</button>' : '');
  const food = type === '餐饮';
  search.placeholder = food ? '搜索店名、菜品或位置' : '搜索名称、说明或位置';
  search.setAttribute('aria-label', search.placeholder);
  find('#name-heading').textContent = food ? '店名 / 推荐菜品' : '名称 / 说明';
  find('#guide-content').setAttribute('aria-label', '漳州' + type + '清单');
  const counts = new Map();
  entries.filter(entry => entry.type === type).forEach(entry => {
    counts.set(entry.category, (counts.get(entry.category) || 0) + entry.mentions);
  });
  const groups = [...counts.keys()].sort((first, second) => counts.get(second) - counts.get(first));
  if (!counts.has(category)) category = '';
  const label = food ? '菜品分类' : '事项分类';
  categoryFilter.setAttribute('aria-label', '按' + label + '筛选');
  categoryFilter.innerHTML = '<option value="">' + label + '</option>' + groups.map(name =>
    `<option value="${escapeText(name)}">${escapeText(name)} · ${counts.get(name)} 次</option>`).join('');
  categories.parentElement.hidden = groups.length === 0;
  categories.innerHTML = ['', ...groups].map(name => `<button data-category="${escapeText(name)}">${escapeText(name || '全部分类')}</button>`).join('');
  categories.scrollLeft = categoryScroll;
  renderRows();
}

function stateLabel(entry) {
  return `<span class="status ${entry.status}">${icon(statusIcons[entry.status])}${statuses[entry.status]}</span>`;
}
function positionOf(entry) {
  const address = entry.location === '待核' ? '地址待核' : entry.location;
  return escapeText(entry.district && !address.includes(entry.district) ? entry.district + ' · ' + address : address);
}
function renderRows() {
  const query = search.value.toLowerCase().trim();
  const district = districtFilter.value;
  const matches = entries.filter(entry => entry.type === type && (!category || category === entry.category) &&
    (district === 'all' || (entry.district || 'unknown') === district) &&
    [entry.name, entry.dishes, entry.location, entry.category, entry.district].some(text => text.toLowerCase().includes(query)));
  all('.filter-tab').forEach(tab => {
    const status = tab.dataset.status;
    tab.setAttribute('aria-pressed', String(statusFilter === status));
    tab.querySelector('span').textContent = status === 'all' ? matches.length : matches.filter(entry => entry.status === status).length;
  });
  const rows = matches.filter(entry => statusFilter === 'all' || entry.status === statusFilter)
    .sort((first, second) => (second.mentions - first.mentions) * (descending ? 1 : -1));
  categoryFilter.value = category;
  all('[data-category]').forEach(button => button.setAttribute('aria-pressed', String(category === button.dataset.category)));
  find('.search-clear').hidden = !search.value;
  all('#mention-sort, .mobile-sort').forEach(button => {
    button.classList.toggle('ascending', !descending);
    button.setAttribute('aria-label', descending ? '网络提及从高到低，点击升序' : '网络提及从低到高，点击降序');
  });
  const mentions = rows.reduce((total, entry) => total + entry.mentions, 0);
  find('#result-count').textContent = rows.length + (type === '餐饮' ? ' 家' : ' 项') + (mentions ? ' · ' + mentions + ' 次独立提及' : '');
  find('#reset-filters').hidden = !query && !category && district === 'all' && statusFilter === 'all';
  const empty = !entries.some(entry => entry.type === type);
  find('#empty-stores').hidden = rows.length > 0;
  find('#empty-stores').innerHTML = empty ? '还没有' + type + '事项。' : '没有匹配的事项。试试其他关键词，或清除筛选。';
  find('#store-list').innerHTML = rows.slice(0, listLimit).map((entry, index) => `
    <div role="listitem"><a class="store-row list-grid" href="#detail/${entry.id}">
      <span class="store-title"><span class="rank">${index + 1}</span><span><strong>${escapeText(entry.name)}</strong>${entry.dishes ? '<span class="dishes">' + escapeText(entry.dishes) + '</span>' : ''}</span></span>
      <span class="store-category">${escapeText(entry.category)}</span>
      <span class="mentions">${entry.mentions ? '<span>网络提及 </span><b>' + entry.mentions + ' 次</b>' : '暂无提及'}</span>
      <span class="location">${positionOf(entry)}</span>
      ${stateLabel(entry)}<span class="row-more">${icon('next')}</span>
    </a></div>`).join('');
  find('#load-more').hidden = listLimit >= rows.length;
  find('#load-more').textContent = '查看更多（还剩 ' + Math.max(0, rows.length - listLimit) + ' 项）';
}
function filterRows() {
  listLimit = 20;
  renderRows();
}
function chooseCategory(name) {
  category = name;
  filterRows();
  const selected = categories.querySelector('[aria-pressed="true"]');
  categories.scrollLeft += selected.getBoundingClientRect().left - categories.getBoundingClientRect().left - (categories.clientWidth - selected.offsetWidth) / 2;
}
find('#type-filter').onclick = event => {
  const button = event.target.closest('button');
  if (button?.dataset.type) selectType(button.dataset.type);
  else if (button) admin.edit(null, type);
};
find('#status-filters').onclick = event => {
  const button = event.target.closest('button');
  if (button) {
    statusFilter = button.dataset.status;
    filterRows();
  }
};
categories.onclick = event => {
  if (event.target.matches('button')) chooseCategory(event.target.dataset.category);
};
categories.onscroll = () => {categoryScroll = categories.scrollLeft;};
categoryFilter.onchange = () => chooseCategory(categoryFilter.value);
districtFilter.innerHTML += districts.map(name => '<option>' + name + '</option>').join('') + '<option value="unknown">区县待确认</option>';
districtFilter.onchange = filterRows;
search.oninput = filterRows;
find('.search-clear').onclick = () => {search.value = ''; filterRows(); search.focus();};
find('#reset-filters').onclick = () => {resetFilters(); renderGuide();};
all('#mention-sort, .mobile-sort').forEach(button => {
  button.onclick = () => {descending = !descending; filterRows();};
});
find('#load-more').onclick = () => {listLimit += 20; renderRows();};
function showAdminTab(name) {
  selectedTab = name;
  all('[data-admin-tab]').forEach(button => button.classList.toggle('is-selected', button.dataset.adminTab === name));
  all('[data-admin-panel]').forEach(section => {section.hidden = section.dataset.adminPanel !== name;});
}
all('[data-admin-tab]').forEach(button => button.onclick = () => showAdminTab(button.dataset.adminTab));

function myRating(id) {
  return feedback.find(item => item.entry === id && item.kind === 'rating' && item.email === person.email);
}
function renderFeedback(item) {
  const rating = item.kind === 'rating';
  const badge = item.tag ? '<span class="feedback-tag">' + escapeText(item.tag) + '</span>' : '';
  const content = rating
    ? '<div class="feedback-author"><strong>' + escapeText(item.name) + '</strong>' + badge + '<span class="feedback-rating">' + icon('star') + item.rating + ' 星</span></div>'
    : '<div class="feedback-author"><strong>' + escapeText(item.name) + '</strong></div><p>' + escapeText(item.body) + '</p>';
  const label = rating ? '删除' + escapeText(item.name) + '的评分' : '删除这条实地体验';
  const removal = isAdmin() ? '<button class="delete-feedback" data-delete-feedback="' + feedback.indexOf(item) + '" aria-label="' + label + '">' + icon('close') + '</button>' : '';
  return '<article class="feedback">' + content + removal + '</article>';
}
function renderFeedbackSection(id, kind, title) {
  const items = feedback.filter(item => item.entry === id && item.kind === kind);
  let summary = '';
  if (kind === 'rating' && items.length) {
    const average = items.reduce((sum, item) => sum + item.rating, 0) / items.length;
    summary = '<div class="review-summary"><strong>' + average.toFixed(1) + ' / 5</strong><span>' + items.length + ' 人评分</span></div>';
  }
  const empty = kind === 'rating' ? '暂无评分。' : '暂无实地体验。';
  return '<section class="detail-section" aria-labelledby="section-' + kind + '"><div class="detail-section-head"><h2 id="section-' + kind + '">' + title + '</h2>' + summary + '</div><div class="detail-feedback-list">' +
    (items.length ? items.map(renderFeedback).join('') : '<p class="feedback-empty">' + empty + '</p>') + '</div>' +
    (kind === 'rating' ? renderRatingComposer(id) : renderExperienceComposer()) + '</section>';
}
function renderRatingComposer(id) {
  if (!canRate()) {
    if (person.role !== 'guest' && person.role !== 'read') return '';
    const login = person.role === 'guest' ? '受邀用户可<button class="text-button" data-route="auth">登录</button>或' : '';
    return '<p class="login-nudge">' + login + '<button class="text-button" data-route="auth" data-mode="invite">接受邀请</button>后评分。</p>';
  }
  const current = myRating(id);
  const stars = [1, 2, 3, 4, 5].map(value =>
    `<label class="rating-star" title="${value} 星"><input type="radio" name="rating" value="${value}" aria-label="${value} 星" required${current?.rating === value ? ' checked' : ''}>${icon('star')}</label>`).join('');
  const tags = ['本地人', '外地游客'].map(tag => `<option${current?.tag === tag ? ' selected' : ''}>${tag}</option>`).join('');
  return `<form class="feedback-composer" data-feedback-form="rating">
    <div class="feedback-form-row">
      <div class="rating-field"><span class="rating-label" id="rating-label">我的评分</span><div class="rating-stars" role="radiogroup" aria-labelledby="rating-label">${stars}</div></div>
      <label for="review-tag">身份（可选）</label><select id="review-tag" name="tag"><option value="">不标注</option>${tags}</select>
    </div>
    <button class="primary-button feedback-submit" type="submit">${current ? '更新评分' : '提交评分'}</button>
  </form>`;
}
function renderExperienceComposer() {
  if (!isAdmin()) return '';
  return '<form class="feedback-composer" data-feedback-form="experience">' +
    '<label class="field-label">记录实地体验<textarea name="body" required minlength="6" maxlength="500" placeholder="写下亲自到访后的感受。"></textarea></label>' +
    '<button class="primary-button feedback-submit" type="submit">发布体验</button></form>';
}
function renderDetail() {
  const entry = activeEntry;
  if (!entry) return navigate('guide');
  const sourceSplit = entry.parts.map((count, index) => count ? '第' + (index + 1) + '篇 ' + count + ' 次' : '').filter(Boolean).join(' · ') || '暂无网络来源';
  const photo = entry.photo ? '<figure class="detail-item-photo"><img src="' + escapeText(entry.photo) + '" alt="' + escapeText(entry.name) + '的照片，由管理员添加"></figure>' : '';
  find('#detail-content').innerHTML = '<div class="detail-top">' +
    '<div class="detail-heading-line"><div class="detail-title-group"><h1>' + escapeText(entry.name) + '</h1><p class="detail-dishes">' + escapeText(entry.dishes || '暂无补充说明') + '</p></div>' + stateLabel(entry) + '</div>' + photo +
    '<dl class="detail-meta"><div><dt>网络帖子与评论提及</dt><dd>' + (entry.mentions ? '<b>' + entry.mentions + ' 次</b>' : '暂无提及') + '</dd></div><div><dt>原始分篇明细</dt><dd>' + escapeText(sourceSplit) + '</dd></div><div><dt>所在区县</dt><dd>' + escapeText(entry.district || '未从来源确认') + '</dd></div><div><dt>位置 / 备注</dt><dd>' + escapeText(entry.location || '地址待核') + '</dd></div><div><dt>行程状态（演示）</dt><dd>' + escapeText(statuses[entry.status]) + ' · 共享清单</dd></div></dl>' +
    '<p class="detail-demo-note">以下评分和实地体验均为演示数据，刷新后重置。</p></div>' +
    renderFeedbackSection(entry.id, 'rating', '受邀用户评分') + renderFeedbackSection(entry.id, 'experience', '管理员实地体验') +
    (canEdit() ? '<button class="primary-button" id="edit-detail" type="button">编辑此事项</button>' : '');
  find('#detail-content').onclick = event => {
    const remove = event.target.closest('[data-delete-feedback]');
    if (remove && isAdmin()) {
      const index = Number(remove.dataset.deleteFeedback);
      const item = feedback[index];
      if (item?.entry !== entry.id) return;
      feedback.splice(index, 1);
      renderDetail();
      notify(item.kind === 'rating' ? '已删除评分' : '已删除实地体验');
    }
    if (event.target.closest('#edit-detail')) admin.edit(entry.id);
  };
  find('#detail-content').onsubmit = event => {
    const form = event.target.closest('[data-feedback-form]');
    if (!form) return;
    event.preventDefault();
    const values = new FormData(form);
    const kind = form.dataset.feedbackForm;
    if (kind === 'rating') {
      if (!canRate()) return notify('仅受邀用户可评分');
      const rating = Number(values.get('rating'));
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return notify('请选择 1 到 5 星');
      const tag = values.get('tag') || '';
      const current = myRating(entry.id);
      if (current) Object.assign(current, {rating, tag});
      else feedback.push({entry: entry.id, kind, email: person.email, name: nameOf(person), rating, tag});
      notify(current ? '已更新评分' : '已提交评分');
    } else if (kind === 'experience') {
      if (!isAdmin()) return notify('仅管理员可记录实地体验');
      const body = values.get('body')?.trim();
      if (!body || body.length < 6) return notify('请至少填写 6 个字');
      feedback.push({entry: entry.id, kind, name: nameOf(person), body});
      notify('已发布实地体验');
    } else return;
    renderDetail();
  };
}

