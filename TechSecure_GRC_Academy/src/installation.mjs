import {createHash} from 'node:crypto';
import path from 'node:path';
export function installationId(dataDirectory){let normalized=path.resolve(dataDirectory);if(process.platform==='win32')normalized=normalized.toLowerCase();return createHash('sha256').update(normalized).digest('hex')}
