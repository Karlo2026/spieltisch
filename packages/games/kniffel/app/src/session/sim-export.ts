import { resultFiles } from '@kniffel/bots';
import type { SimRecord } from './sim-run.ts';

export type ExportFormat = 'csv' | 'json';

/** Dateiname und Inhalt wie im Labor (`summary.csv`, `result.json`). */
export function exportFile(record: SimRecord, format: ExportFormat): File {
  const files = resultFiles(record.result);
  const content = (format === 'csv' ? files['summary.csv'] : files['result.json']) ?? '';
  const type = format === 'csv' ? 'text/csv' : 'application/json';
  return new File([content], `kniffel-simulation-seed${String(record.settings.seed)}.${format}`, {
    type,
  });
}

/** Teilen-Menü, wo es das gibt; sonst als Datei laden. */
export async function shareFile(file: File): Promise<void> {
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // Abbrechen im Teilen-Menü ist kein Fehler.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}
