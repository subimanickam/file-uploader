import { useState, useCallback, useRef } from 'react';
import { FileUploadItem } from '@/types/upload';
import { API_CONFIG } from '@/config/api';

export function useFileUploader() {
  const [files, setFiles] = useState<FileUploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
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
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const clearFiles = useCallback(() => {
    setFiles([]);
    setUploadError(null);
    setUploadProgress(null);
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
    const updated = [...files];
    const groupedPending = pendingIndexes.reduce(
      (acc, current) => {
        const key = current.file.groupKey || 'default';
        if (!acc[key]) acc[key] = [];
        acc[key].push(current);
        return acc;
      },
      {} as Record<string, typeof pendingIndexes>
    );
    const groups = Object.values(groupedPending);
    const failures: string[] = [];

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

      try {
        const formData = new FormData();
        const documents = group.map(({ file }, fileIndex) => {
          formData.append('files', file.file);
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
        failures.push(`${dossier}: ${message}`);
        group.forEach(({ index }) => {
          updated[index] = { ...updated[index], status: 'error', error: message };
        });
      } finally {
        setFiles([...updated]);
      }
    }

    stopRequestedRef.current = false;
    setUploadProgress(null);
    setUploadError(
      stopped
        ? 'Upload stopped. Files already sent stay uploaded. Press Upload to continue the rest.'
        : failures.length > 0
          ? `${failures.length} dossier(s) failed. ${failures.slice(0, 3).join(' | ')}`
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
  };
}
