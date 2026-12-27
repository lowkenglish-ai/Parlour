export function isValidSupportUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch {
    return false;
  }
}

export function getSupportButtonLabel(platformLabel?: string): string {
  const clean = platformLabel?.trim();
  if (!clean) return 'Apoyar el proyecto';
  return `Apoyar en ${clean}`;
}

export interface SupportLinkLike {
  id: string;
  url: string;
  platformLabel?: string;
}

export function getValidSupportLinks<T extends SupportLinkLike>(links: T[]): T[] {
  return links
    .filter((link) => isValidSupportUrl(link.url))
    .map((link) => ({
      ...link,
      url: link.url.trim(),
      platformLabel: link.platformLabel?.trim(),
    }));
}

export function buildPublicShareUrl(origin: string, pathname: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanOrigin}${cleanPath}`;
}
