import { useState } from 'react';
import { InstallerOption, ProcessInfo, ProcessOption } from '@/types/upload';
import { API_CONFIG } from '@/config/api';

interface RawRequiredDocument {
  document_type_id?: string;
  document_type_code?: string;
}

interface RawProcessResponse {
  id?: string;
  code?: string;
  name?: string;
  category?: string;
  installer_id?: string;
  installerId?: string;
  installer?: { id?: string };
  is_active?: boolean;
  isActive?: boolean;
  is_active_for_client?: boolean | string;
  isActiveForClient?: boolean | string;
  status?: string;
  required_documents?: RawRequiredDocument[];
}

interface RawInstallerResponse {
  id?: string;
  name?: string;
  company_name?: string;
  companyName?: string;
  legal_name?: string;
  legalName?: string;
  code?: string;
}

interface RawDocumentTypeResponse {
  id: string;
  code: string;
  name: string;
  description?: string;
  classification_hints?: unknown;
}

const extractStringValues = (value: unknown): string[] => {
  if (!value) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap((item) => extractStringValues(item));
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).flatMap((item) =>
      extractStringValues(item)
    );
  }
  return [];
};

export function useProcessInfo() {
  const [processInfo, setProcessInfo] = useState<ProcessInfo | null>(null);
  const [installerOptions, setInstallerOptions] = useState<InstallerOption[]>([]);
  const [processOptions, setProcessOptions] = useState<ProcessOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extractProcessArray = (payload: unknown): RawProcessResponse[] => {
    if (Array.isArray(payload)) return payload as RawProcessResponse[];
    if (!payload || typeof payload !== 'object') return [];
    const container = payload as Record<string, unknown>;
    const candidates = [container.items, container.data, container.results];
    const list = candidates.find(Array.isArray);
    return (list as RawProcessResponse[] | undefined) ?? [];
  };

  const extractInstallerArray = (payload: unknown): RawInstallerResponse[] => {
    if (Array.isArray(payload)) return payload as RawInstallerResponse[];
    if (!payload || typeof payload !== 'object') return [];
    const container = payload as Record<string, unknown>;
    const candidates = [container.items, container.data, container.results];
    const list = candidates.find(Array.isArray);
    return (list as RawInstallerResponse[] | undefined) ?? [];
  };

  const fetchProcessCatalog = async (authToken: string) => {
    setLoadingCatalog(true);
    setError(null);
    try {
      const installersUrl = new URL(
        `${API_CONFIG.baseUrl}${API_CONFIG.installersEndpoint}`,
        window.location.origin
      );
      installersUrl.searchParams.set('page', '1');
      installersUrl.searchParams.set('limit', '200');

      const processListUrl = new URL(
        `${API_CONFIG.baseUrl}${API_CONFIG.processesEndpoint}`,
        window.location.origin
      );
      processListUrl.searchParams.set('page', '1');
      processListUrl.searchParams.set('limit', '200');

      const headers = {
        Authorization: `Bearer ${authToken}`,
      };

      const [installersResponse, processesResponse] = await Promise.all([
        fetch(installersUrl.toString(), { headers }),
        fetch(processListUrl.toString(), { headers }),
      ]);
      if (!installersResponse.ok) {
        throw new Error(`Failed to load installers (${installersResponse.status})`);
      }
      if (!processesResponse.ok) throw new Error(`Failed to load process catalog (${processesResponse.status})`);

      const installersPayload = await installersResponse.json();
      const installers = extractInstallerArray(installersPayload);
      const installersOptions: InstallerOption[] = installers
        .map((installer) => ({
          id: installer.id ?? '',
          name:
            installer.company_name ??
            installer.companyName ??
            installer.legal_name ??
            installer.legalName ??
            installer.name ??
            installer.code ??
            installer.id ??
            '',
        }))
        .filter((installer) => installer.id);
      setInstallerOptions(installersOptions);

      const payload = await processesResponse.json();
      const processes = extractProcessArray(payload);
      const activeProcesses = processes.filter((process) => {
        const isActiveForClient = process.is_active_for_client ?? process.isActiveForClient;
        if (typeof isActiveForClient === 'boolean') return isActiveForClient;
        if (typeof isActiveForClient === 'string') {
          return isActiveForClient.toLowerCase() === 'true';
        }

        if (process.is_active === true || process.isActive === true) return true;
        if (typeof process.status === 'string') {
          const normalizedStatus = process.status.toLowerCase();
          return normalizedStatus === 'active' || normalizedStatus === 'enabled';
        }
        // If API does not expose active flags, keep the process.
        return true;
      });
      const effectiveProcesses = activeProcesses.length > 0 ? activeProcesses : processes;
      const options: ProcessOption[] = effectiveProcesses
        .map((process) => ({
          id: process.id ?? '',
          code: process.code ?? process.id ?? '',
          name: process.name ?? process.code ?? process.id ?? '',
          installerId:
            process.installer_id ?? process.installerId ?? process.installer?.id ?? '',
        }))
        .filter((option) => option.id);

      setProcessOptions(options);
    } catch (err: any) {
      setError(err.message || 'Failed to load process catalog');
      setInstallerOptions([]);
      setProcessOptions([]);
      throw err;
    } finally {
      setLoadingCatalog(false);
    }
  };

  const fetchProcessInfo = async (
    processId: string,
    installerId: string,
    authToken: string
  ) => {
    setLoading(true);
    setError(null);
    setProcessInfo(null);

    try {
      const processInfoUrl = new URL(
        `${API_CONFIG.baseUrl}${API_CONFIG.processInfoEndpoint}/${encodeURIComponent(processId)}`,
        window.location.origin
      );
      const authHeaders = {
        Authorization: `Bearer ${authToken}`,
      };
      const processRes = await fetch(processInfoUrl.toString(), {
        headers: {
          ...authHeaders,
        },
      });
      if (!processRes.ok) throw new Error(`Process not found (${processRes.status})`);
      const processData: RawProcessResponse = await processRes.json();

      const buildDocumentTypesUrl = (withCategory: boolean) => {
        const url = new URL(
          `${API_CONFIG.baseUrl}${API_CONFIG.documentTypesEndpoint}`,
          window.location.origin
        );
        if (withCategory && processData.category) {
          url.searchParams.set('category', processData.category);
        }
        url.searchParams.set('is_active', 'true');
        url.searchParams.set('page', '1');
        url.searchParams.set('limit', '100');
        return url;
      };

      const docTypesRes = await fetch(buildDocumentTypesUrl(true).toString(), {
        headers: {
          ...authHeaders,
        },
      });
      if (!docTypesRes.ok) throw new Error(`Failed to resolve document types (${docTypesRes.status})`);
      let allDocTypes: RawDocumentTypeResponse[] = await docTypesRes.json();
      if (allDocTypes.length === 0) {
        const fallbackDocTypesRes = await fetch(buildDocumentTypesUrl(false).toString(), {
          headers: {
            ...authHeaders,
          },
        });
        if (!fallbackDocTypesRes.ok) {
          throw new Error(`Failed to resolve document types (${fallbackDocTypesRes.status})`);
        }
        allDocTypes = await fallbackDocTypesRes.json();
      }

      const requiredById = new Set(
        (processData.required_documents ?? [])
          .map((document) => document.document_type_id)
          .filter(Boolean)
      );
      const requiredByCode = new Set(
        (processData.required_documents ?? [])
          .map((document) => document.document_type_code?.toLowerCase())
          .filter(Boolean)
      );

      const requiredDocTypes = allDocTypes.filter(
        (docType) =>
          requiredById.has(docType.id) || requiredByCode.has(docType.code.toLowerCase())
      );
      const effectiveDocTypes = requiredDocTypes.length > 0 ? requiredDocTypes : allDocTypes;

      const normalizedProcessInfo: ProcessInfo = {
        processId: processData.id ?? processId,
        processCode: processData.code ?? processId,
        installerId,
        docTypes: requiredDocTypes.map((docType) => ({
          id: docType.id,
          code: docType.code,
          name: docType.name,
          aliases: [
            docType.code,
            docType.name,
            ...(docType.description ? [docType.description] : []),
            ...extractStringValues(docType.classification_hints),
          ],
        })),
      };
      const normalizedWithFallback: ProcessInfo = {
        ...normalizedProcessInfo,
        docTypes: effectiveDocTypes.map((docType) => ({
          id: docType.id,
          code: docType.code,
          name: docType.name,
          aliases: [
            docType.code,
            docType.name,
            ...(docType.description ? [docType.description] : []),
            ...extractStringValues(docType.classification_hints),
          ],
        })),
      };
      setProcessInfo(normalizedWithFallback);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch process info');
    } finally {
      setLoading(false);
    }
  };

  const clearProcess = () => {
    setProcessInfo(null);
    setError(null);
  };

  return {
    processInfo,
    installerOptions,
    processOptions,
    loading,
    loadingCatalog,
    error,
    fetchProcessInfo,
    fetchProcessCatalog,
    clearProcess,
  };
}
