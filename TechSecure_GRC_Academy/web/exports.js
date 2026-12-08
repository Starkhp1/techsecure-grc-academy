import { riskAssessment as assessment, riskLevel as level } from '../src/grc-calculations.mjs';
import { simulationNotice } from './export-data.js';
export { assessment, level };

export function reportLines(report) {
  return report.sections.flatMap(section => [section.title,
    ...section.blocks.map(block => typeof block === 'string' ? block : block.text).filter(Boolean), '']);
}

export function reportText(report, note) {
  return [simulationNotice, report.title, report.note, note, '', ...reportLines(report)].filter(value=>value!=null).join('\n');
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
