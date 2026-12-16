import { useCallback, useEffect, useState } from 'react';
import { NavLink, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Delete02Icon, PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { ModalDialog } from '../components/ModalDialog';
import { Skeleton } from '../components/Skeleton';
import { StaffApiError } from './staffApi';
import { StaffConfirmDialog, type StaffConfirmState } from './StaffConfirmDialog';
import {
  assignStaffAffiliation, assignStaffTagCharacter, createStaffTagAlias, deleteStaffAffiliation,
  deleteStaffTag, deleteStaffTagAlias, getStaffAffiliations, getStaffTag, getStaffTags,
  saveStaffAffiliation, setStaffTagStatus, unassignStaffAffiliation,
  type StaffAffiliation, type StaffAffiliationCharacter, type StaffTag, type StaffTagCharacter,
} from './staffOperations';

type PageProps = { csrf: string; onSessionExpired: () => void };
type TagData = Awaited<ReturnType<typeof getStaffTags>>;
type AffiliationData = Awaited<ReturnType<typeof getStaffAffiliations>>;
const STATUS_LABELS = { ACTIVE: 'Активен', DELETED: 'Удалён', BLOCKED: 'Заблокирован' } as const;

function TaxonomyTabs() {
  return <nav className="staff-content-tabs" aria-label="Теги и принадлежности"><NavLink to="/tags">Теги и алиасы</NavLink><NavLink to="/affiliations">Принадлежности</NavLink></nav>;
}

function TagDetail({ id, csrf, onClose, onChanged, onSessionExpired }: {
  id: number;
  csrf: string;
  onClose: () => void;
  onChanged: () => void;
  onSessionExpired: () => void;
}) {
  const [data, setData] = useState<{ tag: StaffTag; characters: StaffTagCharacter[] }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getStaffTag(id, signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить тег');
    }
  }, [id, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const changeStatus = async (status: StaffTag['status']) => {
    if (!data) return;
    setBusy(true); setError('');
    try { setData(await setStaffTagStatus(id, status, csrf)); onChanged(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось изменить статус');
    }
    finally { setBusy(false); }
  };
  const removeAlias = async (aliasId: number) => {
    setBusy(true); setError('');
    try { await deleteStaffTagAlias(aliasId, csrf); await load(); onChanged(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось удалить алиас');
    }
    finally { setBusy(false); }
  };
  const remove = () => {
    if (!data) return;
    setConfirmState({
      title: `Удалить тег «${data.tag.name}»?`,
      description: 'Тег и все его связи будут удалены.',
      confirmLabel: 'Удалить тег',
      onConfirm: async () => {
        setBusy(true); setError('');
        try { await deleteStaffTag(id, csrf); onChanged(); onClose(); }
        catch (reason) {
          if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
          setError(reason instanceof Error ? reason.message : 'Не удалось удалить тег');
        }
        finally { setBusy(false); }
      },
    });
  };
  return <><ModalDialog label={data?.tag.name ?? 'Тег'} onClose={() => { if (!busy) onClose(); }}><div className="staff-form staff-tag-detail">
    {!data && error && <><p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p><div className="staff-editor-actions"><button type="button" className="staff-secondary-button" onClick={onClose}>Закрыть</button></div></>}
    {!data && !error && <Skeleton height="18rem" />}
    {data && <><div className="staff-panel-heading"><div><h2>#{data.tag.name}</h2><p>{data.tag.usages} публикаций, {data.tag.subscriptions} подписчиков</p></div><span className="staff-role-badge">{STATUS_LABELS[data.tag.status]}</span></div>{error && <p className="staff-inline-error" role="alert">{error}</p>}
      <label>Статус<select disabled={busy} value={data.tag.status} onChange={event => void changeStatus(event.target.value as StaffTag['status'])}>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <section><h3>Алиасы</h3><div className="staff-badge-list">{data.tag.aliases.map(alias => <span className="staff-role-badge" key={alias.id}>{alias.alias}<button type="button" disabled={busy} aria-label={`Удалить алиас ${alias.alias}`} onClick={() => void removeAlias(alias.id)}><HugeiconsIcon icon={Delete02Icon} size={14} /></button></span>)}{!data.tag.aliases.length && <p className="staff-empty">Алиасов нет.</p>}</div></section>
      <section><h3>Связанные карточки</h3><div className="staff-linked-cards">{data.characters.map(character => <span key={character.id}><strong>{character.name}</strong><small>{character.ownerTag || 'Без владельца'}</small></span>)}{!data.characters.length && <p className="staff-empty">Связанных карточек нет.</p>}</div></section>
      <div className="staff-editor-actions"><button type="button" className="staff-danger-outline-button" disabled={busy} onClick={remove}>Удалить тег</button><button type="button" className="staff-secondary-button" disabled={busy} onClick={onClose}>Закрыть</button></div></>}
  </div></ModalDialog><StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} /></>;
}

export function TagsAdminPage({ csrf, onSessionExpired }: PageProps) {
  const [data, setData] = useState<TagData>();
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [params, setParams] = useSearchParams();
  const [alias, setAlias] = useState({ tagId: '', alias: '' });
  const [link, setLink] = useState({ tagId: '', characterId: '' });
  const [busy, setBusy] = useState(false);
  const search = params.toString();
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getStaffTags(search ? `?${search}` : '', signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить теги');
    }
  }, [search, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const updateFilter = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next, { replace: true }); };
  const submitAlias = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await createStaffTagAlias(Number(alias.tagId), alias.alias, csrf); setAlias({ tagId: '', alias: '' }); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось добавить алиас');
    }
    finally { setBusy(false); }
  };
  const submitLink = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await assignStaffTagCharacter(Number(link.tagId), Number(link.characterId), csrf); setLink({ tagId: '', characterId: '' }); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось привязать персонажа');
    }
    finally { setBusy(false); }
  };
  return <div className="staff-content-page"><TaxonomyTabs /><header className="staff-page-heading"><div><span className="staff-kicker">Связи сообщества</span><h1>Теги и алиасы</h1><p>Модерация тегов, общие триггеры и связи пользовательских ролей с публикациями и подписками.</p></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}
    {!data && !error ? <Skeleton height="32rem" /> : data ? <>
      <div className="staff-two-panels"><section className="staff-panel staff-directory-section"><h2>Добавить алиас</h2><form className="staff-stacked-form" onSubmit={submitAlias}><label>Основной тег<select required value={alias.tagId} onChange={event => setAlias({ ...alias, tagId: event.target.value })}><option value="" disabled>Выберите тег</option>{data.tagOptions.map(tag => <option key={tag.id} value={tag.id}>{tag.name}</option>)}</select></label><label>Новый алиас<input required maxLength={100} value={alias.alias} onChange={event => setAlias({ ...alias, alias: event.target.value })} /></label><button className="staff-secondary-button" disabled={busy}><HugeiconsIcon icon={Add01Icon} size={16} />Привязать</button></form></section>
        <section className="staff-panel staff-directory-section"><h2>Привязать персонажа</h2><form className="staff-stacked-form" onSubmit={submitLink}><label>Карточка<select required value={link.characterId} onChange={event => setLink({ ...link, characterId: event.target.value })}><option value="" disabled>Выберите карточку</option>{data.characters.map(character => <option key={character.id} value={character.id}>{character.name} — {character.ownerTag || 'Без владельца'}</option>)}</select></label><label>Основной тег<select required value={link.tagId} onChange={event => setLink({ ...link, tagId: event.target.value })}><option value="" disabled>Выберите тег</option>{data.tagOptions.map(tag => <option key={tag.id} value={tag.id}>{tag.name}</option>)}</select></label><button className="staff-secondary-button" disabled={busy}>Привязать</button></form></section></div>
      <section className="staff-panel staff-catalog-list"><div className="staff-filter-bar"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-tags-q">Поиск</label><input id="staff-tags-q" value={params.get('q') ?? ''} onChange={event => updateFilter('q', event.target.value)} placeholder="Начало тега или алиаса" /></div><div className="staff-filter-group"><label htmlFor="staff-tags-status">Статус</label><select id="staff-tags-status" value={params.get('status') ?? ''} onChange={event => updateFilter('status', event.target.value)}><option value="">Все статусы</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Тег</th><th>Алиасы</th><th>Публикации</th><th>Подписчики</th><th>Статус</th></tr></thead><tbody>{data.tags.map(tag => <tr key={tag.id}><td data-label="Тег"><button type="button" className="staff-table-link" onClick={() => setSelected(tag.id)}>#{tag.name}</button></td><td data-label="Алиасы">{tag.aliases.map(item => item.alias).join(', ') || '—'}</td><td data-label="Публикации">{tag.usages}</td><td data-label="Подписчики">{tag.subscriptions}</td><td data-label="Статус"><span className="staff-role-badge">{STATUS_LABELS[tag.status]}</span></td></tr>)}</tbody></table>{!data.tags.length && <p className="staff-empty">Теги не найдены.</p>}</div></section>
      <section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Привязки персонажей</h2><p>Поиск по имени роли, владельцу или тегу.</p></div></div><div className="staff-filter-bar"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-tag-characters-q">Поиск</label><input id="staff-tag-characters-q" value={params.get('character_q') ?? ''} onChange={event => updateFilter('character_q', event.target.value)} /></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Персонаж</th><th>Игрок</th><th>Основные теги</th></tr></thead><tbody>{data.characters.map(character => <tr key={character.id}><td data-label="Персонаж">{character.name}</td><td data-label="Игрок">{character.ownerTag || '—'}</td><td data-label="Основные теги">{character.tagNames || 'Нет привязки'}</td></tr>)}</tbody></table></div></section>
    </> : null}{selected && <TagDetail id={selected} csrf={csrf} onClose={() => setSelected(null)} onChanged={() => void load()} onSessionExpired={onSessionExpired} />}
  </div>;
}

export function AffiliationsAdminPage({ csrf, onSessionExpired }: PageProps) {
  const [data, setData] = useState<AffiliationData>();
  const [form, setForm] = useState<{ id?: number; name: string; parentId: number | null }>({ name: '', parentId: null });
  const [link, setLink] = useState({ characterId: '', affiliationId: '' });
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const search = params.toString();
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getStaffAffiliations(search ? `?${search}` : '', signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить принадлежности');
    }
  }, [search, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const updateFilter = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next, { replace: true }); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await saveStaffAffiliation({ name: form.name, parentId: form.parentId }, csrf, form.id); setForm({ name: '', parentId: null }); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить принадлежность');
    }
    finally { setBusy(false); }
  };
  const assign = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await assignStaffAffiliation(Number(link.characterId), Number(link.affiliationId), csrf); setLink({ characterId: '', affiliationId: '' }); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось назначить принадлежность');
    }
    finally { setBusy(false); }
  };
  const remove = (affiliation: StaffAffiliation) => {
    setConfirmState({
      title: `Удалить принадлежность «${affiliation.name}»?`,
      description: 'Принадлежность и все её связи будут удалены.',
      confirmLabel: 'Удалить',
      onConfirm: async () => {
        setBusy(true); setError('');
        try { await deleteStaffAffiliation(affiliation.id, csrf); await load(); }
        catch (reason) {
          if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
          setError(reason instanceof Error ? reason.message : 'Не удалось удалить принадлежность');
        }
        finally { setBusy(false); }
      },
    });
  };
  const unassign = async (character: StaffAffiliationCharacter, affiliationId: number) => {
    setBusy(true); setError('');
    try { await unassignStaffAffiliation(character.id, affiliationId, csrf); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось удалить связь');
    }
    finally { setBusy(false); }
  };
  return <div className="staff-content-page"><TaxonomyTabs /><header className="staff-page-heading"><div><span className="staff-kicker">Пользовательские роли</span><h1>Принадлежности</h1><p>Организации, иерархия и несколько независимых связей для каждой карточки игрока.</p></div></header>{error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}{!data && !error ? <Skeleton height="32rem" /> : data ? <>
    <div className="staff-two-panels"><section className="staff-panel staff-directory-section"><h2>{form.id ? 'Изменить принадлежность' : 'Создать принадлежность'}</h2><form className="staff-stacked-form" onSubmit={save}><label>Название<input required maxLength={100} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label><label>Родитель<select value={form.parentId ?? ''} onChange={event => setForm({ ...form, parentId: event.target.value ? Number(event.target.value) : null })}><option value="">Без родителя</option>{data.options.filter(item => item.id !== form.id).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><div className="staff-editor-actions"><button className="staff-secondary-button" disabled={busy}>{form.id ? 'Сохранить' : 'Создать'}</button>{form.id && <button type="button" className="staff-text-button" onClick={() => setForm({ name: '', parentId: null })}>Отмена</button>}</div></form></section>
      <section className="staff-panel staff-directory-section"><h2>Назначить персонажу</h2><form className="staff-stacked-form" onSubmit={assign}><label>Карточка<select required value={link.characterId} onChange={event => setLink({ ...link, characterId: event.target.value })}><option value="" disabled>Выберите карточку</option>{data.characters.map(character => <option key={character.id} value={character.id}>{character.name} — {character.ownerTag || 'Без владельца'}</option>)}</select></label><label>Принадлежность<select required value={link.affiliationId} onChange={event => setLink({ ...link, affiliationId: event.target.value })}><option value="" disabled>Выберите принадлежность</option>{data.options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button className="staff-secondary-button" disabled={busy}>Назначить</button></form></section></div>
    <section className="staff-panel staff-catalog-list"><div className="staff-filter-bar"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-affiliations-q">Поиск</label><input id="staff-affiliations-q" value={params.get('q') ?? ''} onChange={event => updateFilter('q', event.target.value)} placeholder="Начало названия" /></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Название</th><th>Родитель</th><th>Персонажей</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{data.affiliations.map(item => <tr key={item.id}><td data-label="Название"><strong className="staff-action-name">{item.name}</strong></td><td data-label="Родитель">{item.parentName || '—'}</td><td data-label="Персонажей">{item.characterCount}</td><td data-label="Действия"><div className="staff-account-actions"><button type="button" aria-label={`Изменить ${item.name}`} onClick={() => setForm({ id: item.id, name: item.name, parentId: item.parentId })}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></button><button type="button" className="staff-danger-action" disabled={busy} aria-label={`Удалить ${item.name}`} onClick={() => remove(item)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></td></tr>)}</tbody></table></div></section>
    <section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Принадлежности персонажей</h2><p>Здесь отображаются только связи пользовательских ролей.</p></div></div><div className="staff-filter-bar"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-affiliation-characters-q">Поиск</label><input id="staff-affiliation-characters-q" value={params.get('character_q') ?? ''} onChange={event => updateFilter('character_q', event.target.value)} /></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Персонаж</th><th>Игрок</th><th>Принадлежности</th></tr></thead><tbody>{data.characters.map(character => <tr key={character.id}><td data-label="Персонаж">{character.name}</td><td data-label="Игрок">{character.ownerTag || '—'}</td><td data-label="Принадлежности"><div className="staff-badge-list">{character.memberships.map(item => <span className="staff-role-badge" key={item.id}>{item.name}<button type="button" disabled={busy} aria-label={`Удалить ${item.name} у ${character.name}`} onClick={() => void unassign(character, item.id)}><HugeiconsIcon icon={Delete02Icon} size={14} /></button></span>)}{!character.memberships.length && (character.affiliationNames || 'Нет принадлежностей')}</div></td></tr>)}</tbody></table></div></section>
  </> : null}<StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} /></div>;
}
