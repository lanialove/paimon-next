import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Analytics01Icon, Image02Icon, Refresh01Icon, Tag01Icon, UserGroupIcon,
} from '@hugeicons/core-free-icons';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { legacyHref } from '../app/navigation';
import { buildSubscriptionSegments, buildUsageChart, subscriptionGradient } from './dashboardChart';
import {
  getStaffDashboard, StaffApiError, type StaffDashboard, type StaffTagCount,
} from './staffApi';
import { staffActionLabel, staffEntityLabel } from './staffAuditLabels';
import { formatDateSafe } from '../utils/safe';

const number = new Intl.NumberFormat('ru-RU');
const ACTION_LABELS = staffActionLabel;
const ENTITY_LABELS = staffEntityLabel;

function DashboardSkeleton() {
  return <div className="staff-dashboard" aria-busy="true" aria-label="Загружаем статистику">
    <div className="staff-page-heading"><div><Skeleton width="10rem" height=".8rem" /><Skeleton width="min(26rem, 80vw)" height="3.4rem" /><Skeleton width="min(32rem, 90vw)" height="1rem" /></div></div>
    <div className="staff-metrics">{Array.from({ length: 4 }, (_, index) => <div className="staff-metric staff-panel" key={index}><Skeleton shape="pill" width="2.4rem" height="2.4rem" /><Skeleton width="5rem" height="2.4rem" /><Skeleton width="8rem" height=".8rem" /></div>)}</div>
    <div className="staff-dashboard-primary"><Skeleton className="staff-chart-skeleton" height="25rem" /><Skeleton className="staff-chart-skeleton" height="25rem" /></div>
    <div className="staff-dashboard-secondary">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} height="17rem" />)}</div>
  </div>;
}

function UsageChart({ data }: { data: StaffDashboard }) {
  const chart = useMemo(() => buildUsageChart(data.usage.buckets), [data.usage.buckets]);
  const total = data.usage.buckets.reduce((sum, bucket) => sum + bucket.total, 0);
  const innerHeight = chart.height - chart.padding.top - chart.padding.bottom;
  const labelDateFormatter = useMemo(() => new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit', month: '2-digit',
    ...(data.usage.interval === '5 minutes' || data.usage.interval === '1 hour'
      ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone: 'UTC',
  }), [data.usage.interval]);
  const labelFormatter = (timestamp: string) => formatDateSafe(timestamp, labelDateFormatter, '');
  return <section className="staff-panel staff-usage-panel" aria-labelledby="staff-usage-title">
    <div className="staff-panel-heading">
      <div><span className="staff-kicker">Динамика</span><h2 id="staff-usage-title">Публикации и отметки</h2><p>{number.format(total)} за выбранный период</p></div>
      <span className="staff-panel-total">{number.format(total)}</span>
    </div>
    <div className="staff-chart-legend">{chart.lines.map(series => <span key={series.key}><i style={{ background: series.color }} />{series.label}</span>)}</div>
    <div className="staff-usage-chart">
      {!total && <p className="staff-chart-empty">За выбранный период публикаций нет.</p>}
      <svg viewBox={`0 0 ${chart.width} ${chart.height}`} role="img" aria-label={`График публикаций, всего ${total}`}>
        <defs><linearGradient id="staff-usage-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".24" /><stop offset="100%" stopColor="var(--accent)" stopOpacity="0" /></linearGradient></defs>
        {chart.gridValues.map(value => {
          const y = chart.padding.top + innerHeight - value * innerHeight / chart.maximum;
          return <g key={value}><line className="staff-chart-grid" x1={chart.padding.left} x2={chart.width - chart.padding.right} y1={y} y2={y} /><text className="staff-chart-axis" x={chart.padding.left - 10} y={y + 4} textAnchor="end">{number.format(value)}</text></g>;
        })}
        {chart.areaPath && <path d={chart.areaPath} fill="url(#staff-usage-fill)" />}
        {chart.lines.map(series => <path key={series.key} className={`staff-chart-line staff-chart-line--${series.key}`} d={series.path} stroke={series.color} />)}
        {chart.labels.map(label => <text key={label.timestamp} className="staff-chart-axis" x={label.x} y={chart.height - 10} textAnchor="middle">{labelFormatter(label.timestamp)}</text>)}
      </svg>
    </div>
    <p className="staff-chart-note">Группировка и время графика указаны в UTC</p>
  </section>;
}

function SubscriptionsPanel({ data }: { data: StaffDashboard }) {
  const segments = buildSubscriptionSegments(data.subscriptions.tags);
  return <section className="staff-panel staff-subscriptions-panel" aria-labelledby="staff-subscriptions-title">
    <div className="staff-panel-heading"><div><span className="staff-kicker">Подписки</span><h2 id="staff-subscriptions-title">Интерес к тегам</h2></div></div>
    {segments.length ? <>
      <div className="staff-donut" style={{ background: subscriptionGradient(data.subscriptions.tags) }} role="img" aria-label={`${data.subscriptions.total} активных подписок`}><div><strong>{number.format(data.subscriptions.total)}</strong><span>подписок</span></div></div>
      <ul className="staff-subscription-list">{segments.map(segment => <li key={segment.id || segment.name}><i style={{ background: segment.color }} /><span>{segment.name}</span><strong>{number.format(segment.count)}</strong><small>{segment.percent.toFixed(1).replace('.', ',')}%</small></li>)}</ul>
    </> : <p className="staff-empty">Активных подписок пока нет.</p>}
  </section>;
}

function TagRanking({ title, subtitle, tags }: { title: string; subtitle: string; tags: StaffTagCount[] }) {
  return <section className="staff-panel staff-ranking-panel"><div className="staff-panel-heading"><div><span className="staff-kicker">{subtitle}</span><h2>{title}</h2></div></div>
    {tags.length ? <ol className="staff-tag-ranking">{tags.slice(0, 7).map(tag => {
      const href = legacyHref(`/media?tag=${tag.id}`);
      return <li key={tag.id}><span className="staff-tag-name">{href ? <a href={href} target="_blank" rel="noopener noreferrer">#{tag.name}</a> : `#${tag.name}`}</span><strong>{number.format(tag.count)}</strong></li>;
    })}</ol> : <p className="staff-empty">Данных за этот день нет.</p>}
  </section>;
}

function DailyPanel({ data }: { data: StaffDashboard }) {
  const rows = [
    { label: 'Фото', value: data.daily.photo, color: '#79c7c0' },
    { label: 'Видео', value: data.daily.video, color: '#9caee8' },
    { label: 'Ссылки', value: data.daily.videoLink, color: '#d99aa9' },
  ];
  return <section className="staff-panel staff-ranking-panel"><div className="staff-panel-heading"><div><span className="staff-kicker">Выбранный день</span><h2>{number.format(data.daily.total)} публикаций</h2></div></div>
    <div className="staff-daily-bars">{rows.map(row => <div key={row.label}><span>{row.label}</span><div><i style={{ width: `${data.daily.total ? Math.max(row.value ? 5 : 0, row.value * 100 / data.daily.total) : 0}%`, background: row.color }} /></div><strong>{number.format(row.value)}</strong></div>)}</div>
    <p className="staff-empty">Учитываются все отметки медиа за день.</p>
  </section>;
}

const auditDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function AuditPanel({ data }: { data: StaffDashboard }) {
  return <section className="staff-panel staff-audit-panel" aria-labelledby="staff-audit-title"><div className="staff-panel-heading"><div><span className="staff-kicker">Журнал</span><h2 id="staff-audit-title">Последние действия</h2></div><Link className="staff-text-button" to="/audit">Все действия</Link></div>
    {data.audit.length ? <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Дата</th><th>Действие</th><th>Объект</th><th>Администратор</th></tr></thead><tbody>{data.audit.map(entry => <tr key={entry.id}>
      <td data-label="Дата"><time dateTime={entry.createdAt}>{formatDateSafe(entry.createdAt, auditDateFormatter)}</time></td>
      <td data-label="Действие"><span className="staff-action-name">{ACTION_LABELS(entry.action)}</span></td>
      <td data-label="Объект"><span className="staff-entity">{ENTITY_LABELS(entry.entityType)}<strong>#{entry.entityId}</strong></span></td>
      <td data-label="Администратор">{entry.admin}</td>
    </tr>)}</tbody></table></div> : <p className="staff-empty">Действий администраторов пока не было.</p>}
  </section>;
}

export function DashboardPage({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<StaffDashboard | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const search = searchParams.toString();

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    getStaffDashboard(search ? `?${search}` : '', controller.signal).then(setData).catch((reason: unknown) => {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить статистику');
    });
    return () => controller.abort();
  }, [search, reload, onSessionExpired]);

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next);
  }

  function changePeriod(period: string) {
    const next = new URLSearchParams(searchParams);
    next.set('period', period);
    if (period === 'custom') {
      if (!next.get('date_from')) next.set('date_from', data?.selectedDay ?? '');
      if (!next.get('date_to')) next.set('date_to', data?.selectedDay ?? '');
    } else {
      next.delete('date_from');
      next.delete('date_to');
    }
    setSearchParams(next);
  }

  if (!data && error) return <PageState kind="error" onRetry={() => setReload(value => value + 1)} />;
  if (!data) return <DashboardSkeleton />;
  const selectedPeriod = searchParams.get('period') || data.period.selected;
  const selectedDay = searchParams.get('day') || data.selectedDay;
  return <div className="staff-dashboard">
    <header className="staff-page-heading"><div><span className="staff-kicker">Панель команды</span><h1>Обзор сообщества</h1><p>Активность архива, интерес к тегам и последние изменения.</p></div><button className="staff-icon-button staff-refresh" type="button" aria-label="Обновить статистику" onClick={() => setReload(value => value + 1)}><HugeiconsIcon icon={Refresh01Icon} size={19} /></button></header>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => setReload(value => value + 1)}>Повторить</button></p>}
    <section className="staff-metrics" aria-label="Основные показатели">
      {[
        { label: 'участников', value: data.overview.users, icon: UserGroupIcon, tone: 'orange' },
        { label: 'ролей игроков', value: data.overview.characters, icon: Analytics01Icon, tone: 'blue' },
        { label: 'активных тегов', value: data.overview.tags, icon: Tag01Icon, tone: 'green' },
        { label: 'материалов в архиве', value: data.overview.media, icon: Image02Icon, tone: 'pink' },
      ].map(metric => <article className="staff-metric staff-panel" key={metric.label}><span className="staff-metric-icon" data-tone={metric.tone}><HugeiconsIcon icon={metric.icon} size={20} /></span><div><strong>{number.format(metric.value)}</strong><span>{metric.label}</span></div></article>)}
    </section>
    <div className="staff-filter-bar staff-panel">
      <div className="staff-filter-group"><label htmlFor="staff-period">Период графика</label><select id="staff-period" value={selectedPeriod} onChange={event => changePeriod(event.target.value)}>{data.period.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
      {selectedPeriod === 'custom' && <div className="staff-custom-dates"><label>С даты<input type="date" value={searchParams.get('date_from') || data.period.dateFrom} max={searchParams.get('date_to') || data.period.dateTo} onChange={event => updateParam('date_from', event.target.value)} /></label><label>По дату<input type="date" value={searchParams.get('date_to') || data.period.dateTo} min={searchParams.get('date_from') || data.period.dateFrom} onChange={event => updateParam('date_to', event.target.value)} /></label></div>}
      <div className="staff-filter-group staff-day-filter"><label htmlFor="staff-day">День для тегов</label><input id="staff-day" type="date" value={selectedDay} onChange={event => updateParam('day', event.target.value)} /></div>
      {searchParams.has('day') && <button className="staff-quiet-button" type="button" onClick={() => updateParam('day', '')}>Сегодня</button>}
    </div>
    <div className="staff-dashboard-primary"><UsageChart data={data} /><SubscriptionsPanel data={data} /></div>
    <div className="staff-dashboard-secondary"><DailyPanel data={data} /><TagRanking title="Популярные теги" subtitle="За выбранный день" tags={data.popularTags} /><TagRanking title="Самые редкие" subtitle="За выбранный день" tags={data.rareTags} /></div>
    <AuditPanel data={data} />
  </div>;
}
