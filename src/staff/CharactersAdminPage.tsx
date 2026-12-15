import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, ArrowLeft01Icon, Delete02Icon, PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { StaffApiError } from './staffApi';
import { DirectoryTabs } from './DirectoryTabs';
import { StaffSearchSelect, type StaffSearchSelectOption } from './StaffSearchSelect';
import { StaffConfirmDialog, type StaffConfirmState } from './StaffConfirmDialog';
import {
  createStaffCharacter, deleteStaffCharacter, deleteStaffPosition,
  getStaffCharacter, getStaffCharacterOptions, getStaffCharacters, getStaffPositions,
  saveStaffPosition, searchStaffCatalogOptions, updateStaffCharacter,
  type StaffCatalogOption, type StaffCharacter, type StaffCharacterOptions,
  type StaffCharacterPage, type StaffCharacterSummary, type StaffPosition,
} from './staffOperations';

type PageProps = { csrf: string; onSessionExpired: () => void };
const ownerName = (owner: { id: number; tag: string | null }) => owner.tag || `Игрок #${owner.id}`;

export function CharactersAdminPage({ csrf, onSessionExpired }: PageProps) {
  const [data, setData] = useState<StaffCharacterPage>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const requestQuery = params.toString();
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getStaffCharacters(requestQuery, signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить карточки');
    }
  }, [onSessionExpired, requestQuery]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: key !== 'page' });
  };
  const remove = (character: StaffCharacterSummary) => {
    setConfirmState({
      title: `Удалить карточку «${character.name}»?`,
      confirmLabel: 'Удалить карточку',
      onConfirm: async () => {
        setBusy(true);
        setError('');
        try {
          await deleteStaffCharacter(character.id, csrf);
          if (data?.characters.length === 1 && data.page > 1) update('page', String(data.page - 1));
          else await load();
        } catch (reason) {
          if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
          setError(reason instanceof Error ? reason.message : 'Не удалось удалить карточку');
        } finally {
          setBusy(false);
        }
      },
    });
  };
  return <div className="staff-content-page"><DirectoryTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Сообщество</span><h1>Карточки персонажей</h1><p>Пользовательские роли связаны с каноническим каталогом, но сохраняют владельца, имя, историю и фотографию.</p></div><Link className="button button-light" to="/characters/new"><HugeiconsIcon icon={Add01Icon} size={18} />Добавить карточку</Link></header>
    <div className="staff-filter-bar staff-panel"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-characters-q">Поиск</label><input id="staff-characters-q" type="search" value={query} placeholder="Персонаж, владелец или игра" onChange={event => update('q', event.target.value)} /></div><div className="staff-filter-group"><label htmlFor="staff-characters-page-size">На странице</label><select id="staff-characters-page-size" value={params.get('page_size') ?? '25'} onChange={event => update('page_size', event.target.value)}>{[10, 25, 50, 100].map(value => <option key={value} value={value}>{value}</option>)}</select></div><span className="staff-filter-count">Найдено: {data?.total ?? 0}</span></div>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}
    {!data && !error ? <Skeleton height="30rem" /> : data ? <section className="staff-panel staff-catalog-list"><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Персонаж</th><th>Владелец</th><th>Канонический</th><th>Должность</th><th>Статус</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{data.characters.map(character => <tr key={character.id}>
      <td data-label="Персонаж"><div className="staff-catalog-character">{character.photo && <SmoothImage src={character.photo} alt="" width={256} height={256} />}<div><strong>{character.name}</strong><span>{character.position || 'Без должности'}</span></div></div></td><td data-label="Владелец">{ownerName(character.owner)}</td><td data-label="Канонический">{character.gameName || character.catalogId || 'Не привязан'}</td><td data-label="Должность">{character.position || '—'}</td><td data-label="Статус">{character.isPrimary ? 'Основной' : 'Дополнительный'}</td><td data-label="Действия"><div className="staff-account-actions"><Link aria-label={`Изменить ${character.name}`} to={`/characters/${character.id}/edit`}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></Link><button type="button" className="staff-danger-action" disabled={busy} aria-label={`Удалить ${character.name}`} onClick={() => remove(character)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></td>
    </tr>)}</tbody></table>{!data.characters.length && <p className="staff-empty">Карточки не найдены.</p>}</div>
      {data.pages > 1 && <nav className="staff-pagination" aria-label="Страницы карточек"><button type="button" className="staff-secondary-button" disabled={data.page <= 1} onClick={() => update('page', String(data.page - 1))}>Назад</button><span>Страница {data.page} из {data.pages}</span><button type="button" className="staff-secondary-button" disabled={data.page >= data.pages} onClick={() => update('page', String(data.page + 1))}>Вперёд</button></nav>}
    </section> : null}
    <StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} />
  </div>;
}

const catalogSelectOption = (character: StaffCatalogOption): StaffSearchSelectOption => ({
  value: character.id, label: character.name, description: character.gameName ?? undefined, image: character.image,
});

function blankCharacter(options: StaffCharacterOptions): StaffCharacter {
  return {
    id: 0, ownerUserId: options.owners[0]?.id ?? 0, name: '', catalogId: null,
    description: '', wikiUrl: '', positionId: null, isPrimary: false, version: 1,
    photo: null, photoPositionX: 50, photoPositionY: 50,
  };
}

export function CharacterEditor({ csrf, onSessionExpired }: PageProps) {
  const { id } = useParams();
  const characterId = id ? Number(id) : 0;
  const isNew = !id;
  const navigate = useNavigate();
  const [options, setOptions] = useState<StaffCharacterOptions>();
  const [form, setForm] = useState<StaffCharacter>();
  const [selectedCatalog, setSelectedCatalog] = useState<StaffSearchSelectOption>();
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try {
      if (isNew) {
        const data = await getStaffCharacterOptions(signal);
        setOptions(data); setForm(blankCharacter(data)); setSelectedCatalog(undefined);
      } else {
        const data = await getStaffCharacter(characterId, signal);
        setOptions(data); setForm(data.character); setSelectedCatalog(data.catalog[0] ? catalogSelectOption(data.catalog[0]) : undefined);
      }
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить карточку');
    }
  }, [characterId, isNew, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const loadCatalogOptions = useCallback(async (search: string, signal: AbortSignal) => {
    const result = await searchStaffCatalogOptions(search, signal);
    return result.options.map(catalogSelectOption);
  }, []);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setBusy(true); setError('');
    const payload = new FormData();
    payload.set('name', form.name); payload.set('catalog_id', form.catalogId ?? '');
    payload.set('description', form.description); payload.set('wiki_url', form.wikiUrl);
    payload.set('position_id', form.positionId ? String(form.positionId) : '');
    if (photo) payload.set('photo', photo);
    try {
      if (isNew) {
        payload.set('owner_user_id', String(form.ownerUserId)); payload.set('is_primary', String(form.isPrimary));
        await createStaffCharacter(payload, csrf);
      } else {
        payload.set('version', String(form.version));
        payload.set('photo_position_x', String(form.photoPositionX)); payload.set('photo_position_y', String(form.photoPositionY));
        payload.set('remove_photo', String(removePhoto));
        payload.set('owner_user_id', String(form.ownerUserId)); payload.set('is_primary', String(form.isPrimary));
        await updateStaffCharacter(characterId, payload, csrf);
      }
      navigate('/characters');
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить карточку');
    }
    finally { setBusy(false); }
  };
  if (!options || !form) return <div className="staff-content-page"><DirectoryTabs />{error ? <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p> : <Skeleton height="34rem" />}</div>;
  return <div className="staff-content-page"><DirectoryTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Карточки персонажей</span><h1>{isNew ? 'Новая карточка' : form.name}</h1><p>Игровые свойства и день рождения наследуются из канонического каталога.</p></div><Link className="staff-secondary-button" to="/characters"><HugeiconsIcon icon={ArrowLeft01Icon} size={16} />К карточкам</Link></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    <form className="staff-panel staff-directory-editor" onSubmit={save}>
      <StaffSearchSelect
        label="Владелец"
        value={form.ownerUserId ? String(form.ownerUserId) : ''}
        options={options.owners.map(owner => ({ value: String(owner.id), label: ownerName(owner), description: `ID: ${owner.id}` }))}
        placeholder="Выберите владельца"
        searchPlaceholder="Имя или ID игрока"
        onChange={option => setForm({ ...form, ownerUserId: Number(option.value) })}
      />
      <StaffSearchSelect
        label="Канонический персонаж"
        value={form.catalogId ?? ''}
        options={options.catalog.map(catalogSelectOption)}
        selectedOption={selectedCatalog}
        loadOptions={loadCatalogOptions}
        placeholder="Выберите персонажа"
        searchPlaceholder="Имя или альтернативное имя"
        onChange={option => {
          setSelectedCatalog(option);
          setForm({ ...form, catalogId: option.value, name: isNew && !form.name ? option.label : form.name });
        }}
      />
      <label>Отображаемое имя<input required maxLength={100} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
      <label>Должность<select value={form.positionId ?? ''} onChange={event => setForm({ ...form, positionId: event.target.value ? Number(event.target.value) : null })}><option value="">Не назначена</option>{options.positions.map(position => <option key={position.id} value={position.id}>{position.name}</option>)}</select></label>
      <label className="staff-field-wide">Ссылка на Wiki<input type="url" maxLength={2048} value={form.wikiUrl} onChange={event => setForm({ ...form, wikiUrl: event.target.value })} /></label>
      <label className="staff-field-wide">История и описание<textarea rows={8} maxLength={5000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></label>
      <label className="staff-active-checkbox staff-field-wide"><input type="checkbox" checked={form.isPrimary} onChange={event => setForm({ ...form, isPrimary: event.target.checked })} />Основной персонаж игрока</label>
      <section className="staff-photo-editor staff-field-wide"><div className="staff-character-photo">{form.photo && !removePhoto ? <SmoothImage src={form.photo} alt="Текущая фотография" width={512} height={512} /> : <span>Нет фотографии</span>}</div><div><label>Заменить фотографию<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => { setPhoto(event.target.files?.[0] ?? null); setRemovePhoto(false); }} /></label>{form.photo && <label className="staff-active-checkbox"><input type="checkbox" checked={removePhoto} onChange={event => setRemovePhoto(event.target.checked)} />Удалить текущую фотографию</label>}{!isNew && <div className="staff-form-grid"><label>Кадр по горизонтали<input type="range" min={0} max={100} value={form.photoPositionX} onChange={event => setForm({ ...form, photoPositionX: Number(event.target.value) })} /></label><label>Кадр по вертикали<input type="range" min={0} max={100} value={form.photoPositionY} onChange={event => setForm({ ...form, photoPositionY: Number(event.target.value) })} /></label></div>}</div></section>
      <div className="staff-editor-actions staff-field-wide"><button className="button button-light" disabled={busy || !form.catalogId || !form.ownerUserId}>{busy ? 'Сохраняем…' : 'Сохранить карточку'}</button><Link className="staff-secondary-button" to="/characters">Отмена</Link></div>
    </form>
  </div>;
}

export function PositionsAdminPage({ csrf, onSessionExpired }: PageProps) {
  const [positions, setPositions] = useState<StaffPosition[]>();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<StaffPosition | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const load = useCallback(async () => {
    setError('');
    try { setPositions(await getStaffPositions()); } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить должности');
    }
  }, [onSessionExpired]);
  useEffect(() => { void load(); }, [load]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError('');
    try { await saveStaffPosition(name, csrf, editing?.id); setName(''); setEditing(null); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить должность');
    }
    finally { setBusy(false); }
  };
  const remove = (position: StaffPosition) => {
    setConfirmState({
      title: `Удалить должность «${position.name}»?`,
      description: 'Она будет снята с карточек персонажей.',
      confirmLabel: 'Удалить должность',
      onConfirm: async () => {
        setBusy(true); setError('');
        try { await deleteStaffPosition(position.id, csrf); await load(); }
        catch (reason) {
          if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
          setError(reason instanceof Error ? reason.message : 'Не удалось удалить должность');
        }
        finally { setBusy(false); }
      },
    });
  };
  return <div className="staff-content-page"><DirectoryTabs /><header className="staff-page-heading"><div><span className="staff-kicker">Справочники</span><h1>Должности</h1><p>Единый список должностей для пользовательских карточек персонажей.</p></div></header>{error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}
    <section className="staff-panel staff-directory-section"><form className="staff-inline-form" onSubmit={save}><label>{editing ? 'Изменить должность' : 'Новая должность'}<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label><button className="button button-light" disabled={busy}>{editing ? 'Сохранить' : 'Добавить'}</button>{editing && <button className="staff-secondary-button" type="button" onClick={() => { setEditing(null); setName(''); }}>Отмена</button>}</form></section>
    {!positions && !error ? <Skeleton height="20rem" /> : positions ? <section className="staff-panel staff-catalog-list"><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Название</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{positions.map(position => <tr key={position.id}><td data-label="Название"><strong className="staff-action-name">{position.name}</strong></td><td data-label="Действия"><div className="staff-account-actions"><button type="button" aria-label={`Изменить ${position.name}`} onClick={() => { setEditing(position); setName(position.name); }}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></button><button type="button" className="staff-danger-action" disabled={busy} aria-label={`Удалить ${position.name}`} onClick={() => remove(position)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></td></tr>)}</tbody></table>{!positions.length && <p className="staff-empty">Должностей пока нет.</p>}</div></section> : null}
    <StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} />
  </div>;
}
