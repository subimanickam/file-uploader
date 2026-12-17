import { IncompleteFolder } from '@/lib/dossierReview';

interface Props {
  folders: IncompleteFolder[];
  requiredCount: number;
}

export function IncompleteFolders({ folders, requiredCount }: Props) {
  if (folders.length === 0) return null;

  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm space-y-3 max-h-80 overflow-auto">
      <p className="font-medium text-destructive">
        {folders.length} folder{folders.length === 1 ? '' : 's'} {folders.length === 1 ? 'is' : 'are'} missing
        one of the {requiredCount} documents and will not be uploaded.
      </p>
      {folders.map((folder) => (
        <div key={folder.path} className="space-y-0.5">
          <div className="font-semibold text-foreground">Folder: {folder.name}</div>
          <div className="font-mono text-xs break-all text-muted-foreground">Path: {folder.path}</div>
          {folder.lotName && <div className="text-foreground">Lot: {folder.lotName}</div>}
          <div className="text-destructive">Error: Missing {folder.missing.join(', ')}</div>
        </div>
      ))}
    </div>
  );
}
