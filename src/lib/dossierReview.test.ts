import { describe, expect, it } from 'vitest';
import { DocType, FileUploadItem } from '@/types/upload';
import { isIgnoredUploadFile, reviewDossiers } from './dossierReview';

const docTypes: DocType[] = [
  { id: '1', code: 'AH', name: 'Attestation Honneur' },
  { id: '2', code: 'DEVIS', name: 'Devis' },
  { id: '3', code: 'EA', name: 'Energy audit' },
  { id: '4', code: 'FACTURE', name: 'Facture' },
];

const item = (docTypeId: string, folderPath: string): FileUploadItem => ({
  file: { name: `${docTypeId}.pdf` } as File,
  docTypeId,
  docTypeCode: docTypeId,
  groupKey: folderPath.split('/').pop() || folderPath,
  folderPath,
  status: 'pending',
  progress: 0,
});

describe('isIgnoredUploadFile', () => {
  it('rejects macOS and Windows system files', () => {
    expect(isIgnoredUploadFile('.DS_Store')).toBe(true);
    expect(isIgnoredUploadFile('._ETUDE SYNTHESE.pdf')).toBe(true);
    expect(isIgnoredUploadFile('Thumbs.db')).toBe(true);
    expect(isIgnoredUploadFile('desktop.ini')).toBe(true);
    expect(isIgnoredUploadFile('note.txt')).toBe(true);
    expect(isIgnoredUploadFile('ETUDE SYNTHESE.pdf', 'Guyane/__MACOSX/ETUDE SYNTHESE.pdf')).toBe(
      true
    );
  });

  it('keeps document PDFs', () => {
    expect(isIgnoredUploadFile('ETUDE SYNTHESE - Synthese.pdf')).toBe(false);
    expect(isIgnoredUploadFile('AH SIGNEE.pdf')).toBe(false);
  });
});

describe('reviewDossiers', () => {
  it('uploads only folders that contain every required document', () => {
    const complete = ['1', '2', '3', '4'].map((id) => item(id, 'root/COMPANY'));
    const missingEnergyAudit = ['1', '2', '4'].map((id) => item(id, 'root/OTHER'));

    const { ready, incomplete } = reviewDossiers([...complete, ...missingEnergyAudit], docTypes);

    expect(ready.map((file) => file.folderPath)).toEqual([
      'root/COMPANY',
      'root/COMPANY',
      'root/COMPANY',
      'root/COMPANY',
    ]);
    expect(incomplete).toEqual([
      {
        name: 'OTHER',
        path: 'root/OTHER',
        missing: ['Energy audit'],
      },
    ]);
  });
});
