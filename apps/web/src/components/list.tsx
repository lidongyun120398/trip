'use client';

import { useEffect, useRef, useState } from 'react';
import { statuses, type Guide, type Item, type ContentType } from '../lib/api';
import { Icon, StateLabel } from './shared';

type ListProps = {
  guide: Guide;
  items: Item[];
  type: ContentType;
  select: (type: ContentType) => void;
  add?: () => void;
};

const initial = { query: '', district: '', status: '', category: '', ascending: false };

export function GuideList({ guide, items, type, select, add }: ListProps) {
  const [filters, setFilters] = useState(initial);
  const [limit, setLimit] = useState(20);
  const input = useRef<HTMLInputElement>(null);
  const categories = useRef<HTMLDivElement>(null);
  const { query, district, status, category, ascending } = filters;
  const types = guide.types.filter(row => add || row.count > 0);
  const label = types.find(row => row.value === type)?.label;
  const food = type === 'FOOD';
  const prompt = food ? '搜索店名、菜品或位置' : '搜索名称、说明或位置';
  const group = food ? '菜品分类' : '事项分类';
  const source = items.filter(item => item.type === type);
  const sums = new Map<string, number>();
  for (const item of source) sums.set(item.category, (sums.get(item.category) || 0) + item.networkMentions);
  const groups = [...sums.entries()].sort((first, second) => second[1] - first[1]);
  const matches = source.filter(item => (!category || category === item.category) &&
    (!district || district === String(item.districtCode ?? 'unknown')) &&
    [item.name, item.category, item.locationText, item.recommendedDishes, item.district?.name]
      .some(value => value?.toLowerCase().includes(query.toLowerCase().trim())));
  const rows = matches.filter(item => !status || item.status === status)
    .sort((first, second) => (first.networkMentions - second.networkMentions) * (ascending ? 1 : -1));
  const mentions = rows.reduce((total, item) => total + item.networkMentions, 0);

  function change(values: Partial<typeof initial>) {
    setFilters(previous => ({ ...previous, ...values }));
    setLimit(20);
  }

  useEffect(() => {
    const strip = categories.current;
    const selected = strip?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (strip && selected) strip.scrollLeft += selected.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - selected.offsetWidth) / 2;
  }, [category]);

  function sortButton(mobile = false) {
    return <button id={mobile ? undefined : 'mention-sort'} className={(mobile ? 'mobile-sort' : '') + (ascending ? ' ascending' : '')}
      onClick={() => change({ ascending: !ascending })} aria-label={ascending ? '网络提及从低到高，点击降序' : '网络提及从高到低，点击升序'}>
      网络提及<Icon name="sort" />
    </button>;
  }

  return <div className="guide-layout">
    <h1 className="visually-hidden">{guide.city.name}旅行清单</h1>
    {guide.coverUrl && <figure className="city-cover"><img src={guide.coverUrl} alt={guide.city.name + '城市实景'} /><figcaption>{guide.city.name} · 城市实景</figcaption></figure>}
    {types.length > 1 && <nav className="type-filter" aria-label="旅行事项类型">
      {types.map(row => <button key={row.value} aria-pressed={row.value === type} onClick={() => select(row.value)}>{row.label}</button>)}
      {add && <button className="text-button" onClick={add}><Icon name="plus" />添加{label}</button>}
    </nav>}
    <section className="guide-filters" aria-label="筛选旅行清单">
      <div className="filter-row filter-row-primary">
        <div className="segmented-filter" role="group" aria-label="按筹备状态筛选">
          {Object.entries({ '': '全部', ...statuses }).map(([value, text]) => <button key={value} className="filter-tab"
            aria-pressed={status === value} onClick={() => change({ status: value })}>
            {text} <span>{value ? matches.filter(item => item.status === value).length : matches.length}</span>
          </button>)}
        </div>
        <label className="select-wrap category-select-wrap"><Icon name="tiles" />
          <select aria-label={'按' + group + '筛选'} value={category} onChange={event => change({ category: event.target.value })}>
            <option value="">{group}</option>
            {groups.map(([name, count]) => <option key={name} value={name}>{name} · {count} 次</option>)}
          </select><Icon name="caret" />
        </label>
        <div className="search-wrap"><Icon name="search" />
          <input ref={input} type="search" autoComplete="off" placeholder={prompt} aria-label={prompt} value={query} onChange={event => change({ query: event.target.value })} />
          {query && <button className="search-clear" aria-label="清除搜索内容" onClick={() => { change({ query: '' }); input.current?.focus(); }}>清除</button>}
        </div>
      </div>
      {groups.length > 0 && <div className="filter-row-secondary">
        <div ref={categories} className="popular-categories" aria-label={group}>
          {['', ...groups.map(([name]) => name)].map(name => <button key={name} aria-pressed={name === category} onClick={() => change({ category: name })}>{name || '全部分类'}</button>)}
        </div>
        <label className="select-wrap district-select-wrap">
          <select aria-label="按区县筛选" value={district} onChange={event => change({ district: event.target.value })}>
            <option value="">全部区县</option>
            {guide.districts.map(row => <option key={row.code} value={row.code}>{row.name}</option>)}
            <option value="unknown">区县待确认</option>
          </select><Icon name="caret" />
        </label>
      </div>}
      <div className="source-note"><span role="status">{rows.length}{food ? ' 家' : ' 项'}{mentions ? ' · ' + mentions + ' 次独立提及' : ''}</span>
        {(query || category || district || status) && <button className="text-button" onClick={() => change(initial)}>清除筛选</button>}
        {sortButton(true)}
      </div>
    </section>
    <section className="guide-content" aria-label={guide.city.name + label + '清单'}>
      <div className="store-list" role="list">
        {rows.slice(0, limit).map(item => {
          const area = item.district?.name;
          const address = !item.locationText || item.locationText === '待核' ? '地址待核' : item.locationText;
          return <article className="store-card" role="listitem" key={item.id}>
            <a className="store-card-link" href={'#detail/' + item.id}>
              {item.photoUrl && <img className="store-card-photo" src={item.photoUrl} alt={item.name + '的照片，由管理员添加'} />}
              <div className="store-card-body">
                <div className="store-card-topline"><span className="store-category">{item.category}</span>
                  <span className="store-card-mentions">{item.networkMentions ? item.networkMentions + ' 次提及' : '暂无提及'}</span></div>
                <strong className="store-card-title">{item.name}</strong>
                {item.recommendedDishes && <span className="store-card-dishes">{item.recommendedDishes}</span>}
                <span className="store-card-location"><Icon name="locate" />
                  <span>{area && !address.includes(area) ? area + ' · ' : ''}{address}</span></span>
                <span className="store-card-footer"><StateLabel status={item.status} />
                  <span className="store-card-more">查看详情 <Icon name="next" /></span></span>
              </div>
            </a>
          </article>;
        })}
      </div>
      {!rows.length && <div className="empty-state">{source.length ? '没有匹配的事项。试试其他关键词，或清除筛选。' : '还没有' + (label ?? '') + '事项。'}</div>}
      {limit < rows.length && <button className="load-more" onClick={() => setLimit(limit + 20)}>查看更多（还剩 {rows.length - limit} 项）</button>}
    </section>
  </div>;
}
