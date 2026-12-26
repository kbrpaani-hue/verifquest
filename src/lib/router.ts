import { useEffect, useState } from 'react';
import type { PageId } from '../types';

export interface Route {
  page: PageId;
  lessonId?: string;
  query: URLSearchParams;
}

const PAGES: PageId[] = ['dashboard', 'roadmap', 'lessons', 'practice', 'lab', 'focus', 'login', 'settings'];

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = clean.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const first = parts[0] ?? 'dashboard';
  const query = new URLSearchParams(queryPart);
  if (first === 'lessons' && parts[1]) {
    return { page: 'lessons', lessonId: decodeURIComponent(parts[1]), query };
  }
  if ((PAGES as string[]).includes(first)) {
    return { page: first as PageId, query };
  }
  return { page: 'dashboard', query };
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(path: string) {
  const next = path.startsWith('#') ? path : `#${path}`;
  if (window.location.hash !== next) window.location.hash = next;
}
