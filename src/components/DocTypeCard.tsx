import { DocType, FileUploadItem } from '@/types/upload';
import { FolderOpen, FileText, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Props {
  docType: DocType;
  files: FileUploadItem[];
}

const statusIcon = {
  pending: <FileText className="h-3.5 w-3.5 text-muted-foreground" />,
  uploading: <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />,
  success: <CheckCircle2 className="h-3.5 w-3.5 text-success" />,
  error: <XCircle className="h-3.5 w-3.5 text-destructive" />,
};

export function DocTypeCard({ docType, files }: Props) {
  const successCount = files.filter((f) => f.status === 'success').length;
  const uploadStarted = files.some((file) => file.status !== 'pending');
  const countLabel =
    files.length === 0 ? 'No files' : uploadStarted ? `${successCount}/${files.length}` : String(files.length);

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-5 w-5 text-primary" />
          <h3 className="font-semibold text-card-foreground">{docType.name}</h3>
        </div>
        <Badge variant={files.length === 0 ? 'secondary' : successCount === files.length && files.length > 0 ? 'default' : 'outline'}>
          {countLabel}
        </Badge>
      </div>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
              {statusIcon[f.status]}
              <span className="truncate flex-1">{f.file.name}</span>
              {f.error && <span className="text-xs text-destructive">{f.error}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
