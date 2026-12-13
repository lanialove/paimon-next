const modules = import.meta.glob<string>(
  '../../assets/update-covers/*.{webp,avif,jpg,jpeg,png}',
  { eager: true, query: '?url', import: 'default' },
);

export const UPDATE_COVERS: readonly string[] = Object.entries(modules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, url]) => url);
