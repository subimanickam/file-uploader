const PLACE_LOT =
  /^(?:guyane|martinique|guadeloupe|reunion|mayotte)(?:\s+lot)?\s+\d+\b/;
const NUMBERED_LOT = /^lot\s+\d+\b/;

export const normalizeLotName = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const isLotFolderName = (name: string) => {
  const normalized = normalizeLotName(name);
  return NUMBERED_LOT.test(normalized) || PLACE_LOT.test(normalized);
};

const isGroupFolder = (normalized: string) =>
  /^\d+\s+\S/.test(normalized) && !NUMBERED_LOT.test(normalized) && !PLACE_LOT.test(normalized);

const isContainerFolder = (normalized: string, ignoredRoots: Set<string>) =>
  ignoredRoots.has(normalized) ||
  isGroupFolder(normalized) ||
  normalized === 'new' ||
  normalized === 'bulk' ||
  normalized.startsWith('bulk ') ||
  normalized.startsWith('drive download') ||
  normalized.startsWith('macosx');

/** The lot is the nearest ancestor folder named like "Guyane 11" or "LOT 31 PARIS". */
export const lotNameFromFolderPath = (folderPath: string, ignoredRoots: string[] = []) => {
  const segments = folderPath.split(/[\\/]/).filter(Boolean);
  if (segments.length < 2) return null;

  const ignored = new Set(ignoredRoots.map((root) => normalizeLotName(root)).filter(Boolean));
  const ancestors = segments.slice(0, -1);
  for (let index = ancestors.length - 1; index >= 0; index -= 1) {
    const segment = ancestors[index];
    const normalized = normalizeLotName(segment);
    if (!normalized || isContainerFolder(normalized, ignored)) continue;
    if (isLotFolderName(segment)) return segment.trim();
  }
  return null;
};

export interface LotRecord {
  id: string;
  name: string;
}

export const matchLot = (lots: LotRecord[], wantedName: string) => {
  const wanted = normalizeLotName(wantedName);
  return lots.find((lot) => normalizeLotName(lot.name) === wanted);
};
