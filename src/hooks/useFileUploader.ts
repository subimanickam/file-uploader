import { useState, useCallback } from 'react';
import { FileUploadItem } from '@/types/upload';
import { API_CONFIG } from '@/config/api';

export function useFileUploader() {
  const [files, setFiles] = useState<FileUploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const addFiles = useCallback((newFiles: FileUploadItem[]) => {
    setUploadError(null);
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const clearFiles = useCallback(() => {
    setFiles([]);
    setUploadError(null);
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

    setUploading(true);
    setUploadError(null);
    const updated = [...files];
    pendingIndexes.forEach(({ index }) => {
      updated[index] = { ...updated[index], status: 'uploading', progress: 0, error: undefined };
    });
    setFiles([...updated]);

    try {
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

      for (const group of groups) {
        const formData = new FormData();
        const documents = group.map(({ file }, fileIndex) => {
          formData.append('files', file.file);
          return {
            document_type_id: file.docTypeId,
            file_index: fileIndex,
          };
        });

        const uploadData = {
          process_id: processId,
          installer_id: installerId,
          documents,
        };
        formData.append('upload_data', JSON.stringify(uploadData));

        const uploadRes = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.uploadEndpoint}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
          body: formData,
        });
        if (!uploadRes.ok) throw new Error(`Upload failed (${uploadRes.status})`);

        group.forEach(({ index }) => {
          updated[index] = { ...updated[index], status: 'success', progress: 100, error: undefined };
        });
        setFiles([...updated]);
      }
    } catch (err: any) {
      const message = err.message || 'Upload failed';
      setUploadError(message);
      pendingIndexes.forEach(({ index }) => {
        updated[index] = {
          ...updated[index],
          status: 'error',
          error: message,
        };
      });
      setFiles([...updated]);
    } finally {
      setUploading(false);
    }
  };

  return { files, addFiles, clearFiles, uploadAll, uploading, uploadError, setUploadError };
}
