import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';
import { isIgnoredUploadFile } from '@/lib/dossierReview';
import { lotNameFromFolderPath } from '@/lib/lotName';
import { DocType, FileUploadItem } from '@/types/upload';

interface Props {
  processId: string;
  processCode?: string;
  docTypes: DocType[];
  onFilesSelected: (files: FileUploadItem[]) => void;
  onSelectionDebug?: (debug: {
    totalSelected: number;
    matched: number;
    ignored: number;
    unmatched: Array<{ fileName: string; normalized: string }>;
  }) => void;
}

// CEE stores only PDFs and silently drops files above its 50 MB limit.
const MAX_FILE_BYTES = 50 * 1024 * 1024;

export function FolderUploader({
  processId,
  processCode,
  docTypes,
  onFilesSelected,
  onSelectionDebug,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const allowedRootFolders = new Set(
    [processId, processCode]
      .filter(Boolean)
      .map((value) => String(value).toLowerCase())
  );
  const normalizeText = (value: string) =>
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const normalizedDocTypes = docTypes.map((docType) => ({
    id: docType.id,
    code: docType.code,
    normalizedCode: normalizeText(docType.code),
    normalizedName: normalizeText(docType.name),
    normalizedAliases: (docType.aliases ?? [])
      .map((alias) => normalizeText(alias))
      .filter(Boolean),
  }));

  const computeTokenScore = (left: string, right: string) => {
    const leftTokens = new Set(left.split(' ').filter(Boolean));
    const rightTokens = new Set(right.split(' ').filter(Boolean));
    if (leftTokens.size === 0 || rightTokens.size === 0) return 0;
    let overlap = 0;
    leftTokens.forEach((token) => {
      if (rightTokens.has(token)) overlap += 1;
    });
    return overlap / Math.max(leftTokens.size, rightTokens.size);
  };

  const isAttestationHonneur = (docType: (typeof normalizedDocTypes)[number]) =>
    docType.normalizedName.includes('attestation honneur') ||
    docType.normalizedCode.includes('attestation honneur') ||
    docType.normalizedAliases.some((alias) => alias.includes('attestation honneur'));

  const isEnergyAudit = (docType: (typeof normalizedDocTypes)[number]) => {
    const labels = [docType.normalizedName, docType.normalizedCode, ...docType.normalizedAliases];
    return labels.some(
      (label) =>
        label === 'ea' ||
        label.includes('energy audit') ||
        label.includes('etude synthese') ||
        label.includes('audit energetique')
    );
  };

  const isAhFileName = (normalizedValue: string) => {
    const tokens = normalizedValue.split(' ').filter(Boolean);
    return tokens.includes('ah') || normalizedValue.includes('ah signee');
  };

  const isEnergyAuditFileName = (normalizedValue: string) => {
    const compact = normalizedValue.replace(/ /g, '');
    const tokens = normalizedValue.split(' ').filter(Boolean);
    return (
      tokens[0] === 'ea' ||
      normalizedValue === 'ea' ||
      normalizedValue.includes('etude synthese') ||
      normalizedValue.includes('synthese etude') ||
      normalizedValue.includes('etude de synthese') ||
      normalizedValue.includes('etude rapport') ||
      normalizedValue.includes('rapport etude') ||
      compact.includes('etudesynthese') ||
      compact.includes('syntheseetude') ||
      compact.includes('etuderapport') ||
      compact.includes('rapportetude')
    );
  };

  const matchDocType = (value: string) => {
    const normalizedValue = normalizeText(value);
    if (isAhFileName(normalizedValue)) {
      const attestationHonneur = normalizedDocTypes.find(isAttestationHonneur);
      if (attestationHonneur) return attestationHonneur;
    }

    if (isEnergyAuditFileName(normalizedValue)) {
      const energyAudit =
        normalizedDocTypes.find(
          (docType) =>
            docType.normalizedName.includes('etude synthese') ||
            docType.normalizedCode.includes('etude synthese')
        ) ?? normalizedDocTypes.find(isEnergyAudit);
      if (energyAudit) return energyAudit;
    }

    const exactMatch = normalizedDocTypes.find(
      (docType) =>
        docType.normalizedCode === normalizedValue ||
        docType.normalizedName === normalizedValue ||
        docType.normalizedAliases.includes(normalizedValue)
    );
    if (exactMatch) return exactMatch;

    const containsMatch = normalizedDocTypes.find(
      (docType) =>
        normalizedValue.includes(docType.normalizedName) ||
        docType.normalizedName.includes(normalizedValue) ||
        docType.normalizedAliases.some(
          (alias) => normalizedValue.includes(alias) || alias.includes(normalizedValue)
        )
    );
    if (containsMatch) return containsMatch;

    let bestMatch: (typeof normalizedDocTypes)[number] | null = null;
    let bestScore = 0;
    for (const docType of normalizedDocTypes) {
      const candidates = [docType.normalizedName, docType.normalizedCode, ...docType.normalizedAliases];
      for (const candidate of candidates) {
        const score = computeTokenScore(normalizedValue, candidate);
        if (score > bestScore) {
          bestScore = score;
          bestMatch = docType;
        }
      }
    }
    return bestScore >= 0.6 ? bestMatch : undefined;
  };

  const getDocTypeFromFileNamePrefix = (fileName: string) => {
    const separators = ['-', '_'];
    for (const separator of separators) {
      const [prefix] = fileName.split(separator);
      if (!prefix) continue;
      const matched = matchDocType(prefix);
      if (matched) return matched;
    }
    return null;
  };

  const documentLabel = (fileName: string) => {
    const baseName = fileName.replace(/\.[^.]+$/, '');
    const head = baseName.split(/\s+-\s+/)[0] ?? baseName;
    return head.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  };

  const getDocTypeFromFileName = (fileName: string) => {
    const label = documentLabel(fileName);
    const fromLabel = label ? matchDocType(label) : undefined;
    if (fromLabel) return fromLabel;
    const baseName = fileName.replace(/\.[^.]+$/, '');
    return matchDocType(baseName) ?? null;
  };

  const findDocTypeCode = (relativePath: string) => {
    const segments = relativePath.split(/[\\/]/).filter(Boolean);
    if (segments.length === 0) return null;

    const processIndex = segments.findIndex((segment) =>
      allowedRootFolders.has(segment.toLowerCase())
    );
    const candidateSegments = processIndex >= 0 ? segments.slice(processIndex + 1) : segments;

    if (candidateSegments.length === 0) return null;

    for (const segment of candidateSegments) {
      const matched = matchDocType(segment);
      if (matched) return matched;
    }

    const fileName = candidateSegments[candidateSegments.length - 1];
    const fromPrefix = getDocTypeFromFileNamePrefix(fileName);
    if (fromPrefix) return fromPrefix;
    const fromFileName = getDocTypeFromFileName(fileName);
    if (fromFileName) return fromFileName;

    return null;
  };

  const getGroupKey = (relativePath: string) => {
    const segments = relativePath.split(/[\\/]/).filter(Boolean);
    if (segments.length <= 1) return 'default';
    const parent = segments[segments.length - 2];
    if (allowedRootFolders.has(parent.toLowerCase())) return 'default';
    return parent;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList) return;

    const items: FileUploadItem[] = [];
    const unmatched: Array<{ fileName: string; normalized: string }> = [];
    let ignored = 0;

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      // .DS_Store, Thumbs.db, Office lock files, and anything that is not a PDF are not documents.
      if (isIgnoredUploadFile(file.name, path)) {
        ignored += 1;
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        unmatched.push({ fileName: file.name, normalized: 'larger than 50 MB, not uploaded' });
        continue;
      }
      const fromFileName = getDocTypeFromFileName(file.name);
      const docTypeCode = fromFileName ?? findDocTypeCode(path);
      if (!docTypeCode) {
        unmatched.push({
          fileName: file.name,
          normalized: normalizeText(file.name.replace(/\.[^.]+$/, '')),
        });
        continue;
      }

      const folderPath = path.split(/[\\/]/).slice(0, -1).join('/') || '(selected folder)';
      items.push({
        file,
        docTypeId: docTypeCode.id,
        docTypeCode: docTypeCode.code,
        groupKey: getGroupKey(path),
        folderPath,
        lotName:
          lotNameFromFolderPath(folderPath, [processId, processCode ?? '']) ?? undefined,
        status: 'pending',
        progress: 0,
      });
    }

    onSelectionDebug?.({
      totalSelected: fileList.length,
      matched: items.length,
      ignored,
      unmatched: unmatched.slice(0, 20),
    });
    onFilesSelected(items);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        // @ts-ignore - webkitdirectory is not in standard types
        webkitdirectory=""
        multiple
        onChange={handleChange}
        className="hidden"
      />
      <Button
        variant="outline"
        className="w-full h-24 border-dashed border-2 hover:border-primary hover:bg-primary/5 transition-colors"
        onClick={() => inputRef.current?.click()}
      >
        <div className="flex flex-col items-center gap-2">
          <Upload className="h-6 w-6 text-muted-foreground" />
          <div className="text-sm text-muted-foreground">
            Select folder: <span className="font-mono text-foreground">{processId}/</span>
          </div>
        </div>
      </Button>

      <p className="text-xs text-muted-foreground">
        Each dossier folder must contain every required PDF. .DS_Store and other system files are ignored. Nothing is uploaded until you approve.
      </p>
    </div>
  );
}
