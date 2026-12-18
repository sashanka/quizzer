import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

// Save the original parsed result, including invalid questions, for correction
// and replay. A failed save must stop the request before any Forms side effects.
export function saveQuizOutput(value: unknown, directory = 'output'): string {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const title = typeof record.title === 'string' ? record.title : 'untitled';
  const safeTitle = (title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'untitled').slice(0, 100);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${safeTitle}_${stamp}_${randomUUID()}.json`;
  const serialized = JSON.stringify(value, null, 2);
  if (serialized === undefined) throw new Error('No parsed quiz JSON to save');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, filename), serialized, { flag: 'wx' });
  return filename;
}
