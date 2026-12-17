import { useState, useCallback, useRef } from 'react';
import { FileUploadItem } from '@/types/upload';
import { API_CONFIG } from '@/config/api';

export interface FailedDossier {
  folder: string;
  reason: string;
}

const readFailure = (err: unknown) => {
  const name = (err as DOMException | undefined)?.name;
  if (name === 'NotFoundError') return 'file no longer exists at this path';
  if (name === 'NotReadableError') {
    return 'file could not be read (changed, moved, or still syncing from cloud storage)';
  }
  return (err as Error | undefined)?.message || 'file could not be read';
};

// Read every file before sending so one unreadable file never leaves CEE with a partial dossier.
const readDossierFile = async (file: File): Promise<File> => {
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch (err) {
    throw new Error(readFailure(err));
  }
  if (bytes.byteLength === 0) throw new Error('file is empty');
  const header = new TextDecoder('latin1').decode(bytes.slice(0, 1024));
  if (!header.includes('%PDF')) throw new Error('not a valid PDF (damaged or wrong format)');
  return new File([bytes], file.name, { type: 'application/pdf' });
};

export function useFileUploader() {
  const [files, setFiles] = useState<FileUploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedDossiers, setFailedDossiers] = useState<FailedDossier[]>([]);
  const dossierTimeoutMs = 120000;
  const defaultRetryAfterSeconds = 60;
  const stopRequestedRef = useRef(false);
  const activeControllerRef = useRef<AbortController | null>(null);

  const waitForRetry = (ms: number) =>
    new Promise<void>((resolve) => {
      const end = Date.now() + ms;
      const tick = () => {
        if (stopRequestedRef.current || Date.now() >= end) return resolve();
        window.setTimeout(tick, 250);
      };
      tick();
    });

  const addFiles = useCallback((newFiles: FileUploadItem[]) => {
    setUploadError(null);
    setUploadProgress(null);
    setFailedDossiers([]);
    setFiles(newFiles);
  }, []);

  const clearFiles = useCallback(() => {
    setFiles([]);
    setUploadError(null);
    setUploadProgress(null);
    setFailedDossiers([]);
  }, []);

  const stopUpload = useCallback(() => {
    stopRequestedRef.current = true;
    activeControllerRef.current?.abort();
  }, []);

  const uploadAll = async (processId: string, installerId: string, authToken: string) => {
    if (!installerId) {
      setUploadError('Installer ID is required for upload.');
      return;
    }

    const pendingIndexes = files
      .map((file, index) => ({ file, index }))
      .filter(({ file }) => file.status !== 'success');
    if (pendingIndexes.length === 0) {
      setUploadError('No pending files to upload. Check doc-name matching or reset and reselect.');
      return;
    }

    stopRequestedRef.current = false;
    setUploading(true);
    setUploadError(null);
    setFailedDossiers([]);
    const updated = [...files];
    const groupedPending = pendingIndexes.reduce(
      (acc, current) => {
        // Same-named folders under different parents are different dossiers.
        const key = current.file.folderPath || current.file.groupKey || 'default';
        if (!acc[key]) acc[key] = [];
        acc[key].push(current);
        return acc;
      },
      {} as Record<string, typeof pendingIndexes>
    );
    const groups = Object.values(groupedPending);
    const failures: FailedDossier[] = [];

    let stopped = false;
    for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
      if (stopRequestedRef.current) {
        stopped = true;
        break;
      }
      const group = groups[groupIndex];
      const dossier = group[0]?.file.groupKey || 'dossier';
      setUploadProgress(`Uploading dossier ${groupIndex + 1} of ${groups.length} (${dossier})`);
      group.forEach(({ index }) => {
        updated[index] = { ...updated[index], status: 'uploading', progress: 0, error: undefined };
      });
      setFiles([...updated]);

      if (stopRequestedRef.current) {
        stopped = true;
        group.forEach(({ index }) => {
          updated[index] = { ...updated[index], status: 'pending', progress: 0, error: undefined };
        });
        setFiles([...updated]);
        break;
      }

      const folder = group[0]?.file.folderPath || dossier;
      const readyFiles: File[] = [];
      let badFile: { name: string; reason: string } | null = null;
      for (const { file } of group) {
        try {
          readyFiles.push(await readDossierFile(file.file));
        } catch (err) {
          badFile = { name: file.file.name, reason: (err as Error).message };
          break;
        }
      }
      if (badFile) {
        const { name, reason } = badFile;
        failures.push({ folder, reason: `${name}: ${reason}. Dossier not uploaded.` });
        group.forEach(({ index, file }) => {
          updated[index] = {
            ...updated[index],
            status: 'error',
            error: file.file.name === name ? reason : `Not uploaded: ${name} failed`,
          };
        });
        setFiles([...updated]);
        continue;
      }

      try {
        const formData = new FormData();
        const documents = group.map(({ file }, fileIndex) => {
          formData.append('files', readyFiles[fileIndex]);
          return {
            document_type_id: file.docTypeId,
            file_index: fileIndex,
          };
        });
        formData.append(
          'upload_data',
          JSON.stringify({
            process_id: processId,
            installer_id: installerId,
            documents,
          })
        );

        // A 429 (queue full or rate limited) means CEE created nothing, so resending is safe.
        const postDossier = async (): Promise<Response> => {
          for (;;) {
            const controller = new AbortController();
            activeControllerRef.current = controller;
            const timer = window.setTimeout(() => controller.abort(), dossierTimeoutMs);
            let response: Response;
            try {
              response = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.uploadEndpoint}`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${authToken}`,
                },
                body: formData,
                signal: controller.signal,
              });
            } finally {
              window.clearTimeout(timer);
              activeControllerRef.current = null;
            }
            if (response.status !== 429) return response;

            const retryAfter = Number(response.headers.get('Retry-After'));
            const waitSeconds =
              Number.isFinite(retryAfter) && retryAfter > 0
                ? Math.min(Math.max(retryAfter, 5), 300)
                : defaultRetryAfterSeconds;
            setUploadProgress(
              `CEE queue is full. Waiting ${waitSeconds}s, then retrying dossier ${groupIndex + 1} of ${groups.length} (${dossier})`
            );
            await waitForRetry(waitSeconds * 1000);
            if (stopRequestedRef.current) throw new DOMException('Upload stopped', 'AbortError');
            setUploadProgress(`Uploading dossier ${groupIndex + 1} of ${groups.length} (${dossier})`);
          }
        };

        const uploadRes = await postDossier();
        if (!uploadRes.ok) {
          const body = await uploadRes.json().catch(() => null);
          const detail = typeof body?.detail === 'string' ? `: ${body.detail}` : '';
          throw new Error(`Upload failed (${uploadRes.status})${detail}`);
        }

        group.forEach(({ index }) => {
          updated[index] = { ...updated[index], status: 'success', progress: 100, error: undefined };
        });
      } catch (err: any) {
        if (stopRequestedRef.current) {
          stopped = true;
          group.forEach(({ index }) => {
            updated[index] = { ...updated[index], status: 'pending', progress: 0, error: undefined };
          });
          break;
        }
        // The browser reports a dropped connection as a TypeError; CEE may or may not have the dossier.
        const message =
          err?.name === 'AbortError'
            ? 'Timed out after 2 minutes'
            : err instanceof TypeError
              ? 'Connection to CEE dropped. Check CEE for this dossier before pressing Upload again'
              : err?.message || 'Upload failed';
        failures.push({ folder, reason: message });
        group.forEach(({ index }) => {
          updated[index] = { ...updated[index], status: 'error', error: message };
        });
      } finally {
        setFiles([...updated]);
      }
    }

    stopRequestedRef.current = false;
    setUploadProgress(null);
    setFailedDossiers(failures);
    setUploadError(
      stopped
        ? 'Upload stopped. Files already sent stay uploaded. Press Upload to continue the rest.'
        : failures.length > 0
          ? `${failures.length} dossier(s) were not uploaded. See the folders below.`
          : null
    );
    setUploading(false);
  };

  return {
    files,
    addFiles,
    clearFiles,
    uploadAll,
    stopUpload,
    uploading,
    uploadProgress,
    uploadError,
    setUploadError,
    failedDossiers,
  };
}
