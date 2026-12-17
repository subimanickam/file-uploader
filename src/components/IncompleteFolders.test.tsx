import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IncompleteFolders } from './IncompleteFolders';

describe('IncompleteFolders', () => {
  it('shows the folder name, path, and the missing documents', () => {
    render(
      <IncompleteFolders
        requiredCount={4}
        folders={[
          {
            name: 'CODIMA GUYANE - AXT-2026-11564',
            path: 'Guyane 11/CODIMA GUYANE - AXT-2026-11564',
            missing: ['Energy audit'],
          },
        ]}
      />
    );

    expect(screen.getByText('Folder: CODIMA GUYANE - AXT-2026-11564')).toBeInTheDocument();
    expect(screen.getByText('Path: Guyane 11/CODIMA GUYANE - AXT-2026-11564')).toBeInTheDocument();
    expect(screen.getByText('Error: Missing Energy audit')).toBeInTheDocument();
  });
});
