import { useState } from 'react';
import { ProcessIdInput } from '@/components/ProcessIdInput';
import { DocTypeCard } from '@/components/DocTypeCard';
import { FolderUploader } from '@/components/FolderUploader';
import { useAuth } from '@/hooks/useAuth';
import { useProcessInfo } from '@/hooks/useProcessInfo';
import { useFileUploader } from '@/hooks/useFileUploader';
import { IncompleteFolders } from '@/components/IncompleteFolders';
import { IncompleteFolder, reviewDossiers } from '@/lib/dossierReview';
import { Button } from '@/components/ui/button';
import { AlertCircle, CloudUpload, RotateCcw, Server, Square } from 'lucide-react';

const Index = () => {
  const {
    processInfo,
    installerOptions,
    processOptions,
    loading,
    loadingCatalog,
    error,
    fetchProcessInfo,
    fetchProcessCatalog,
    clearProcess,
  } = useProcessInfo();
  const { login, authLoading, authError } = useAuth();
  const {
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
  } = useFileUploader();
  const [signedInUsers, setSignedInUsers] = useState<Array<{ email: string; token: string }>>([]);
  const [activeEmail, setActiveEmail] = useState('');
  const authToken = signedInUsers.find((user) => user.email === activeEmail)?.token ?? '';
  const [selectionDebug, setSelectionDebug] = useState<{
    totalSelected: number;
    matched: number;
    ignored: number;
    unmatched: Array<{ fileName: string; normalized: string }>;
  } | null>(null);
  const [selectedInstallerName, setSelectedInstallerName] = useState('');
  const [incompleteFolders, setIncompleteFolders] = useState<IncompleteFolder[]>([]);
  const uploadableCount = files.filter(
    (file) => file.status === 'pending' || file.status === 'error'
  ).length;

  const handleSignIn = async ({
    email,
    password,
    clientCode,
  }: {
    email: string;
    password: string;
    clientCode?: string;
  }) => {
    clearFiles();
    setIncompleteFolders([]);
    try {
      const token = await login({ email, password, clientCode });
      setSignedInUsers((current) => {
        const withoutCurrent = current.filter((user) => user.email !== email);
        return [...withoutCurrent, { email, token }];
      });
      setActiveEmail(email);
      clearProcess();
      setSelectedInstallerName('');
      await fetchProcessCatalog(token);
    } catch {
      // A failed attempt leaves users who already signed in unchanged.
    }
  };

  const handleSwitchUser = async (email: string) => {
    const user = signedInUsers.find((signedInUser) => signedInUser.email === email);
    if (!user) return;
    setActiveEmail(email);
    clearFiles();
    setIncompleteFolders([]);
    clearProcess();
    setSelectedInstallerName('');
    setUploadError(null);
    await fetchProcessCatalog(user.token);
  };

  const handleProcessLookup = ({
    processId,
    installerId,
    installerName,
  }: {
    processId: string;
    installerId: string;
    installerName: string;
  }) => {
    if (!authToken) return;
    clearFiles();
    setIncompleteFolders([]);
    setSelectedInstallerName(installerName);
    fetchProcessInfo(processId, installerId, authToken);
  };

  const handleUpload = () => {
    if (!processInfo || !authToken) return;
    if (uploadableCount === 0) {
      setUploadError('All matched files are already uploaded.');
      return;
    }
    setUploadError(null);
    uploadAll(processInfo.processId, processInfo.installerId, authToken);
  };

  const handleFilesSelected = (newFiles: typeof files) => {
    if (!processInfo) return;
    const review = reviewDossiers(newFiles, processInfo.docTypes);
    setIncompleteFolders(review.incomplete);
    if (review.ready.length === 0 && review.incomplete.length === 0) {
      clearFiles();
      setUploadError(
        'No PDF documents matched the required types. .DS_Store and other system files are ignored.'
      );
      return;
    }
    addFiles(review.ready);
    setUploadError(null);
  };

  const handleReset = () => {
    clearFiles();
    setIncompleteFolders([]);
  };

  const readyFolderCount = new Set(files.map((file) => file.folderPath || file.groupKey)).size;
  const foldersByLot = new Map<string, Set<string>>();
  for (const file of files) {
    const lot = file.lotName ?? '';
    const folders = foldersByLot.get(lot) ?? new Set<string>();
    folders.add(file.folderPath || file.groupKey);
    foldersByLot.set(lot, folders);
  }
  const lotRows = Array.from(foldersByLot.entries())
    .map(([lot, folders]) => ({ lot, folders: folders.size }))
    .sort((left, right) => left.lot.localeCompare(right.lot));

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container max-w-4xl py-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center">
              <CloudUpload className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">File Upload Automation</h1>
              <p className="text-sm text-muted-foreground">
                Upload documents to S3 based on process configuration
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="container max-w-4xl py-8 space-y-8">
        {/* Step 1: Process ID */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
            <h2 className="font-semibold text-foreground">Sign in, then select installer + process</h2>
          </div>
          <ProcessIdInput
            onLogin={handleSignIn}
            onSubmit={handleProcessLookup}
            installerOptions={installerOptions}
            processOptions={processOptions}
            signedInUsers={signedInUsers.map((user) => user.email)}
            activeEmail={activeEmail}
            onSwitchUser={handleSwitchUser}
            loading={loading || loadingCatalog || authLoading}
          />
          {(authError || error) && (
            <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {authError ?? error}
            </div>
          )}
        </section>

        {/* Step 2: Process Info */}
        {processInfo && (
          <section className="space-y-3 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
              <h2 className="font-semibold text-foreground">Process Configuration</h2>
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted rounded-lg p-3">
              <Server className="h-4 w-4 shrink-0" />
              <span>
                Installer:{' '}
                <span className="font-semibold text-foreground">
                  {selectedInstallerName || processInfo.installerId}
                </span>
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {processInfo.docTypes.map((dt) => (
                <DocTypeCard
                  key={dt.id}
                  docType={dt}
                  files={files.filter((f) => f.docTypeCode === dt.code)}
                />
              ))}
            </div>
            {files.length > 0 && (
              <div className="text-sm text-muted-foreground space-y-2">
                <p>
                  {readyFolderCount} folder{readyFolderCount === 1 ? '' : 's'} ready, {files.length} PDF
                  {files.length === 1 ? '' : 's'}. Each folder contains all {processInfo.docTypes.length}{' '}
                  documents. The count on each card is the number of those PDFs.
                </p>
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1">
                  {lotRows.map((row) => (
                    <div key={row.lot || 'no-lot'}>
                      {row.lot ? (
                        <>
                          Lot: <span className="font-medium text-foreground">{row.lot}</span>
                        </>
                      ) : (
                        <span className="text-foreground">No lot folder</span>
                      )}
                      {' · '}
                      {row.folders} folder{row.folders === 1 ? '' : 's'}
                    </div>
                  ))}
                  <p>
                    The lot is the folder above each dossier, such as LOT 21 PARIS. The dossier is
                    the folder that holds the PDFs, such as AROTCE BENAT - AXT-2026-11985-1. On
                    approve, that lot is used or created, and those PDFs are uploaded together.
                  </p>
                </div>
              </div>
            )}
            {incompleteFolders.length > 0 && (
              <IncompleteFolders folders={incompleteFolders} requiredCount={processInfo.docTypes.length} />
            )}
          </section>
        )}

        {/* Step 3: Upload */}
        {processInfo && (
          <section className="space-y-3 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
              <h2 className="font-semibold text-foreground">Select & Upload Files</h2>
            </div>

            <FolderUploader
              processId={processInfo.processId}
              processCode={processInfo.processCode}
              docTypes={processInfo.docTypes}
              onFilesSelected={handleFilesSelected}
              onSelectionDebug={setSelectionDebug}
            />
            {uploadProgress && (
              <div className="text-sm text-muted-foreground bg-muted rounded-lg p-3">{uploadProgress}</div>
            )}
            {uploadError && (
              <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {uploadError}
              </div>
            )}
            {failedDossiers.length > 0 && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm space-y-2 max-h-64 overflow-auto">
                {failedDossiers.map((failure) => (
                  <div key={failure.folder}>
                    <div className="font-mono text-foreground break-all">{failure.folder}</div>
                    <div className="text-destructive">{failure.reason}</div>
                  </div>
                ))}
              </div>
            )}
            {selectionDebug && (
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground space-y-1">
                <div>
                  Selected: <span className="font-mono text-foreground">{selectionDebug.totalSelected}</span> |
                  Matched: <span className="font-mono text-foreground"> {selectionDebug.matched}</span> |
                  Unmatched: <span className="font-mono text-foreground"> {selectionDebug.totalSelected - selectionDebug.matched - selectionDebug.ignored}</span> |
                  Ignored (.DS_Store and other non-PDFs): <span className="font-mono text-foreground"> {selectionDebug.ignored}</span>
                </div>
                {selectionDebug.unmatched.length > 0 && (
                  <div className="max-h-32 overflow-auto space-y-0.5">
                    {selectionDebug.unmatched.map((item, index) => (
                      <div key={`${item.fileName}-${index}`} className="font-mono">
                        {item.fileName} {' -> '} {item.normalized}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {files.length > 0 && (
              <div className="flex gap-3">
                <Button
                  onClick={handleUpload}
                  disabled={uploading || uploadableCount === 0}
                  className="flex-1"
                >
                  <CloudUpload className="h-4 w-4 mr-2" />
                  {uploading
                    ? uploadProgress ?? 'Uploading...'
                    : uploadableCount === 0
                      ? 'All files uploaded'
                      : `Approve and upload ${readyFolderCount} folder${readyFolderCount === 1 ? '' : 's'}`}
                </Button>
                {uploading && (
                  <Button variant="destructive" onClick={stopUpload}>
                    <Square className="h-4 w-4 mr-2" />
                    Stop
                  </Button>
                )}
                <Button variant="outline" onClick={handleReset} disabled={uploading}>
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Index;
