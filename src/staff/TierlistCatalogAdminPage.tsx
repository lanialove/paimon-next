import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Delete02Icon, Download01Icon, PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { ModalDialog } from '../components/ModalDialog';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { StaffApiError } from './staffApi';
import {
  createTierlistCatalogCharacter, deleteTierlistCatalogCharacter, getTierlistCatalogCharacter,
  getTierlistCatalogJson, listTierlistCatalog, saveTierlistCatalogJson,
  updateTierlistCatalogCharacter, type TierlistCharacter,
} from './staffTierlists';
import { TierlistTabs } from './TierlistTabs';

type PageProps = { csrf: string; onSessionExpired: () => void };

export function newCatalogCharacter(): TierlistCharacter {
  return {
    id: 'new_character', name: 'Новый персонаж', game: 'genshin',
    region: { id: 'unknown', name: 'Неизвестно' }, element: { id: 'unknown', name: 'Неизвестно' },
    gender: { id: 'unknown', name: 'Неизвестно' }, rarity: 5, release: null, image: '',
    availability: 'playable', affiliations: [],
  };
}

export function catalogCharacterForSave(character: TierlistCharacter): TierlistCharacter {
  return { ...character, image: character.image ? new URL(character.image, 'http://localhost').pathname : '' };
}

export function StaffTierlistCatalogPage({ csrf, onSessionExpired }: PageProps) {
  const [data, setData] = useState<{ characters: TierlistCharacter[]; games: { code: string; name: string }[] } | null>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<TierlistCharacter | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const game = searchParams.get('game') || '';
  const load = useCallback(async () => {
    setError('');
    try { setData(await listTierlistCatalog()); } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить каталог');
    }
  }, [onSessionExpired]);
  useEffect(() => { void load(); }, [load]);
  function filter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next);
  }
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError('');
    try { await deleteTierlistCatalogCharacter(csrf, deleting.id); setDeleting(null); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось скрыть персонажа');
    }
    finally { setBusy(false); }
  }
  if (!data && error) return <PageState kind="error" onRetry={() => void load()} />;
  if (!data) return <Skeleton height="30rem" />;
  const characters = data.characters.filter(character => (!game || character.game === game)
    && `${character.name} ${character.id}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));
  return <div className="staff-content-page"><TierlistTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Тирлисты</span><h1>Каталог персонажей</h1><p>Игровой пул, порядок, свойства и изображения для всех раскладок.</p></div><div className="staff-heading-actions"><Link className="staff-secondary-button" to="/tierlist-catalog/json">Общий JSON</Link><Link className="button button-light" to="/tierlist-catalog/new"><HugeiconsIcon icon={Add01Icon} size={18} />Добавить</Link></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    <div className="staff-filter-bar staff-panel"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-catalog-query">Поиск</label><input id="staff-catalog-query" type="search" value={query} placeholder="Имя или ID" onChange={event => filter('q', event.target.value)} /></div><div className="staff-filter-group"><label htmlFor="staff-catalog-game">Игра</label><select id="staff-catalog-game" value={game} onChange={event => filter('game', event.target.value)}><option value="">Все игры</option>{data.games.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></div><span className="staff-filter-count">{characters.length} из {data.characters.length}</span></div>
    <section className="staff-panel staff-catalog-list"><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Персонаж</th><th>Игра</th><th>Регион</th><th>Стихия</th><th>Тип</th><th>Редкость</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{characters.map(character => <tr key={character.id}>
      <td data-label="Персонаж"><div className="staff-catalog-character"><SmoothImage src={character.image} alt="" width={256} height={256} /><div><strong>{character.name}</strong><code>{character.id}</code></div></div></td><td data-label="Игра">{data.games.find(item => item.code === character.game)?.name || character.game}</td><td data-label="Регион">{character.region.name}</td><td data-label="Стихия">{character.element.name}</td><td data-label="Тип">{{ playable: 'Игровой', upcoming: 'Скоро', npc: 'NPC' }[character.availability || 'playable']}</td><td data-label="Редкость">{character.rarity === null ? '—' : `${character.rarity}★`}</td><td data-label="Действия"><div className="staff-account-actions"><Link aria-label={`Изменить ${character.name}`} to={`/tierlist-catalog/${character.id}/edit`}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></Link><button className="staff-danger-action" type="button" aria-label={`Скрыть ${character.name}`} onClick={() => setDeleting(character)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></td>
    </tr>)}</tbody></table></div></section>
    {deleting && <ModalDialog label="Скрыть персонажа каталога" onClose={() => { if (!busy) setDeleting(null); }}><div className="staff-delete-dialog"><h2>Скрыть {deleting.name}?</h2><p>Персонаж исчезнет из редактора тирлистов. Уже сохранённые раскладки не будут удалены.</p><div className="staff-delete-actions"><button className="staff-secondary-button" disabled={busy} type="button" autoFocus onClick={() => setDeleting(null)}>Отмена</button><button className="staff-danger-button" disabled={busy} type="button" onClick={() => void remove()}>Скрыть персонажа</button></div></div></ModalDialog>}
  </div>;
}

export function StaffTierlistCatalogEditor({ csrf, onSessionExpired }: PageProps) {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const [character, setCharacter] = useState<TierlistCharacter | null>(isNew ? newCatalogCharacter() : null);
  const [json, setJson] = useState(isNew ? JSON.stringify(newCatalogCharacter(), null, 2) : '');
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (isNew) {
      const fresh = newCatalogCharacter();
      setCharacter(fresh);
      setJson(JSON.stringify(fresh, null, 2));
      setVersion(0);
      setError('');
      return;
    }
    const controller = new AbortController();
    setCharacter(null);
    setError('');
    getTierlistCatalogCharacter(id, controller.signal).then(result => {
      setCharacter(result.character);
      setJson(JSON.stringify(result.character, null, 2));
      setVersion(result.version);
    }).catch((reason: unknown) => {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить персонажа');
    });
    return () => controller.abort();
  }, [id, isNew, attempt, onSessionExpired]);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const parsed = catalogCharacterForSave(JSON.parse(json));
      const form = new FormData(event.currentTarget);
      form.set('character_json', JSON.stringify(parsed));
      if (isNew) await createTierlistCatalogCharacter(csrf, form);
      else { form.set('version', String(version)); await updateTierlistCatalogCharacter(csrf, id, form); }
      navigate('/tierlist-catalog');
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить персонажа');
    }
    finally { setBusy(false); }
  }
  if (!character && error) return <PageState kind="error" onRetry={() => setAttempt(value => value + 1)} />;
  if (!character) return <Skeleton height="30rem" />;
  return <div className="staff-content-page"><TierlistTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Каталог тирлистов</span><h1>{isNew ? 'Новый персонаж' : character.name}</h1><p>ID существующей записи, игровые свойства и изображение.</p></div><Link className="staff-secondary-button" to="/tierlist-catalog">К каталогу</Link></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    <form className="staff-panel staff-catalog-editor" onSubmit={save}><div className="staff-current-cover">{character.image && <SmoothImage src={character.image} alt={character.name} width={256} height={256} />}</div><label>Изображение<input name="photo" type="file" required={isNew} accept="image/png,image/jpeg,image/webp" /><small>Для новой записи обязательно. PNG, JPEG или WEBP до 10 МБ.</small></label><label className="staff-catalog-json-label">Данные персонажа в JSON<textarea className="staff-json-textarea" value={json} onChange={event => setJson(event.target.value)} rows={28} spellCheck={false} /></label><div className="staff-editor-actions"><button className="staff-secondary-button" type="button" onClick={() => { try { setJson(JSON.stringify(JSON.parse(json), null, 2)); setError(''); } catch { setError('Проверьте синтаксис JSON'); } }}>Форматировать</button><button className="button button-light" disabled={busy} type="submit">Сохранить персонажа</button></div></form>
  </div>;
}

export function StaffTierlistCatalogJson({ csrf, onSessionExpired }: PageProps) {
  const [json, setJson] = useState('');
  const [version, setVersion] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    getTierlistCatalogJson(controller.signal).then(result => { setJson(result.json); setVersion(result.version); setLoaded(true); })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === 'AbortError') return;
        if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
        setError(reason instanceof Error ? reason.message : 'Не удалось загрузить JSON');
      });
    return () => controller.abort();
  }, [attempt, onSessionExpired]);
  async function save() {
    setBusy(true);
    setError('');
    setNotice('');
    try { await saveTierlistCatalogJson(csrf, json, version); const current = await getTierlistCatalogJson(); setJson(current.json); setVersion(current.version); setNotice('Каталог сохранён'); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить каталог');
    }
    finally { setBusy(false); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'tierlist_characters.json';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="staff-content-page"><TierlistTabs /><header className="staff-page-heading"><div><span className="staff-kicker">Массовое редактирование</span><h1>JSON каталога</h1><p>Порядок объектов определяет порядок персонажей. Отсутствующие записи будут скрыты.</p></div><Link className="staff-secondary-button" to="/tierlist-catalog">К каталогу</Link></header>{error && <p className="staff-inline-error" role="alert">{error}{!loaded && <button type="button" onClick={() => setAttempt(value => value + 1)}>Повторить</button>}</p>}{notice && <p className="staff-auth-notice" role="status">{notice}</p>}{loaded ? <section className="staff-panel staff-catalog-json-editor"><div className="staff-editor-actions"><button className="staff-secondary-button" type="button" onClick={() => { try { setJson(JSON.stringify(JSON.parse(json), null, 2)); setError(''); } catch { setError('Проверьте синтаксис JSON'); } }}>Форматировать</button><button className="staff-secondary-button" type="button" onClick={download}><HugeiconsIcon icon={Download01Icon} size={17} />Скачать</button><button className="button button-light" disabled={busy} type="button" onClick={() => void save()}>Сохранить весь каталог</button></div><textarea className="staff-json-textarea" value={json} onChange={event => setJson(event.target.value)} rows={36} spellCheck={false} /><small>Версия: {version}</small></section> : !error ? <Skeleton height="35rem" /> : null}</div>;
}
