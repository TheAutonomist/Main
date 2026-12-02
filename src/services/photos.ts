import { PHOTO_BASE_URL } from '@/config/site';
import type { Photo } from '@/types/models';

interface ManifestItem {
  path: string;
  width?: number;
  height?: number;
  addedAt?: string;
}

let cache: Photo[] | null = null;

export function photoUrl(path: string): string {
  return PHOTO_BASE_URL + path.replace(/^\/+/, '');
}

export async function fetchPhotos(force = false): Promise<Photo[]> {
  if (cache && !force) return cache;
  const res = await fetch(`${PHOTO_BASE_URL}manifest.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  const json = (await res.json()) as { items?: ManifestItem[] };
  cache = (json.items ?? []).map((it) => {
    const photo: Photo = {
      path: it.path,
      url: photoUrl(it.path),
      name: it.path.split('/').pop() ?? it.path,
    };
    if (it.width) photo.width = it.width;
    if (it.height) photo.height = it.height;
    if (it.addedAt) photo.addedAt = it.addedAt;
    return photo;
  });
  return cache;
}
