// Geradores de arquivos (Excel, PDF, DOCX e relatório de texto). O app carrega este módulo só quando uma
// exportação é pedida (import() em app.js): a abertura das telas não baixa nem interpreta esse código.
export { reportPdfBlob } from './export-pdf.js';
export { buildReport } from './export-report.js';
export { excelFilename, workbookBlob } from './export-xlsx.js';
export { buildWorkbookData } from './export-xlsx-data.js';
export { policyDocxBlob } from './export-docx.js';
