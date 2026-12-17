export interface DocType {
  id: string;
  code: string;
  name: string;
  aliases?: string[];
}

export interface ProcessInfo {
  processId: string;
  processCode: string;
  installerId: string;
  docTypes: DocType[];
}

export interface ProcessOption {
  id: string;
  code: string;
  name: string;
  installerId: string;
}

export interface InstallerOption {
  id: string;
  name: string;
}

export type UploadStatus = 'pending' | 'uploading' | 'success' | 'error';

export interface FileUploadItem {
  file: File;
  docTypeId: string;
  docTypeCode: string;
  groupKey: string;
  folderPath: string;
  lotName?: string;
  status: UploadStatus;
  progress: number;
  error?: string;
}
