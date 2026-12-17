import { DocType, FileUploadItem } from '@/types/upload';

export interface IncompleteFolder {
  name: string;
  path: string;
  missing: string[];
  lotName?: string;
}

const IGNORED_FILE_NAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini', '.localized']);

export function isIgnoredUploadFile(name: string, relativePath = ''): boolean {
  const base = name.trim().toLowerCase();
  if (
    IGNORED_FILE_NAMES.has(base) ||
    base.startsWith('._') ||
    base.startsWith('~$') ||
    base.startsWith('.')
  ) {
    return true;
  }

  const segments = relativePath
    .split(/[\\/]/)
    .filter(Boolean)
    .map((segment) => segment.toLowerCase());
  if (segments.some((segment) => segment === '__macosx' || segment === '.ds_store')) {
    return true;
  }

  return !base.endsWith('.pdf');
}

export function reviewDossiers(items: FileUploadItem[], docTypes: DocType[]) {
  const groups = new Map<string, FileUploadItem[]>();
  for (const item of items) {
    const key = item.folderPath || item.groupKey || 'default';
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  const ready: FileUploadItem[] = [];
  const incomplete: IncompleteFolder[] = [];
  for (const [path, group] of groups) {
    const present = new Set(group.map((item) => item.docTypeId));
    const missing = docTypes.filter((docType) => !present.has(docType.id));
    if (docTypes.length > 0 && missing.length > 0) {
      incomplete.push({
        name: group[0]?.groupKey || path.split('/').pop() || path,
        path,
        missing: missing.map((docType) => docType.name),
        ...(group[0]?.lotName ? { lotName: group[0].lotName } : {}),
      });
    } else {
      ready.push(...group);
    }
  }

  incomplete.sort((left, right) => left.path.localeCompare(right.path));
  return { ready, incomplete };
}
