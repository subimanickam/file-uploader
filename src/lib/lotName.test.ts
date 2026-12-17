import { describe, expect, it } from 'vitest';
import { isLotFolderName, lotNameFromFolderPath, matchLot } from './lotName';

describe('lot folder names', () => {
  it('recognizes the sample lot folders', () => {
    expect(isLotFolderName('Guyane 3')).toBe(true);
    expect(isLotFolderName('Guyane 9')).toBe(true);
    expect(isLotFolderName('Guyane 11')).toBe(true);
    expect(isLotFolderName('Guyane 12')).toBe(true);
    expect(isLotFolderName('Guyane Lot 10')).toBe(true);
    expect(isLotFolderName('Guyane lot 4')).toBe(true);
    expect(isLotFolderName('LOT 31 PARIS')).toBe(true);
    expect(isLotFolderName('LOT 41 PARIS CORRECTION')).toBe(true);
    expect(isLotFolderName('LOT 43 BIS')).toBe(true);
    expect(isLotFolderName('MARTINIQUE 14 BIS')).toBe(true);
  });

  it('does not treat a company or zip folder as a lot', () => {
    expect(isLotFolderName('CODIMA GUYANE - AXT-2026-11564')).toBe(false);
    expect(isLotFolderName('GUYANE MATERIELS - AXT-2026-7961-1-20261216T062928Z-1-001')).toBe(
      false
    );
    expect(isLotFolderName('drive-download-20261216T080941Z-1-001')).toBe(false);
    expect(isLotFolderName('bulk')).toBe(false);
    expect(isLotFolderName('2 - ADRESSE SIRET')).toBe(false);
    expect(isLotFolderName('AROTCE BENAT - AXT-2026-11985-1')).toBe(false);
  });
});

describe('lotNameFromFolderPath', () => {
  it('uses the lot folder above the dossier', () => {
    expect(
      lotNameFromFolderPath(
        'new/drive-download-20261216T080941Z-1-001/Guyane 11/CODIMA GUYANE - AXT-2026-11564'
      )
    ).toBe('Guyane 11');
    expect(
      lotNameFromFolderPath('new/drive-download-20261216T080941Z-1-001/LOT 31 PARIS/SOCIETE')
    ).toBe('LOT 31 PARIS');
    expect(
      lotNameFromFolderPath(
        'new/drive-download-20261216T080941Z-1-001/MARTINIQUE 14 BIS/SOCIETE'
      )
    ).toBe('MARTINIQUE 14 BIS');
  });

  it('uses LOT 21 PARIS as the lot and leaves the AXT folder as the dossier', () => {
    const folderPath =
      'DOSSIER CEE PIXEL/2 - ADRESSE SIRET/LOT 21 PARIS/AROTCE BENAT - AXT-2026-11985-1';
    expect(lotNameFromFolderPath(folderPath)).toBe('LOT 21 PARIS');
    expect(folderPath.split('/').pop()).toBe('AROTCE BENAT - AXT-2026-11985-1');
  });

  it('leaves dossiers that are not inside a lot folder unassigned', () => {
    expect(lotNameFromFolderPath('7540')).toBeNull();
    expect(lotNameFromFolderPath('bulk/2026-7971')).toBeNull();
    expect(
      lotNameFromFolderPath(
        'new/bulk/GUYANE MATERIELS - AXT-2026-7961-1-20261216T062928Z-1-001/GUYANE MATERIELS - AXT-2026-7961-1'
      )
    ).toBeNull();
  });
});

describe('matchLot', () => {
  it('matches the folder name without creating a second lot for different casing', () => {
    const lots = [
      { id: 'lot-11', name: 'GUYANE 11' },
      { id: 'lot-1', name: 'Guyane 1' },
    ];
    expect(matchLot(lots, 'Guyane 11')?.id).toBe('lot-11');
    expect(matchLot(lots, 'Guyane 1')?.id).toBe('lot-1');
  });
});
