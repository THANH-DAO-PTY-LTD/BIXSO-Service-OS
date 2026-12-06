import assert from 'node:assert/strict';
import test from 'node:test';
import { BACKUP_FORMAT, BACKUP_VERSION, backupFileName, createBackup, parseBackup, summariseImport } from '../src/backup.js';
import { read, replace } from '../src/local.js';
import { createFlow, draftFlowAI } from '../src/lib/spFlowApi.js';

function useMemoryStorage() {
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) },
  });
  return values;
}

function fileFor(data, overrides = {}) {
  return JSON.stringify({ ...createBackup(data, new Date('2026-11-29T10:00:00Z')), ...overrides });
}

test('the sample data round-trips through export and import', () => {
  const values = useMemoryStorage();
  const sample = read();
  const file = createBackup(sample, new Date('2026-11-29T10:00:00Z'));
  assert.equal(file.format, BACKUP_FORMAT);
  assert.equal(file.version, BACKUP_VERSION);
  assert.equal(file.exportedAt, '2026-11-29T10:00:00.000Z');
  assert.equal(backupFileName(new Date('2026-11-29T10:00:00Z')), 'service-os-backup-2026-11-29.json');

  const backup = parseBackup(JSON.stringify(file, null, 2));
  assert.equal(values.size, 0, 'reading a backup must not touch local data');
  replace(backup.data);
  assert.deepEqual(read(), sample);
});

test('an export keeps saved Flows, Work and handover notes', async () => {
  useMemoryStorage();
  const draft = await draftFlowAI('Fictional brochure layout');
  await createFlow({ ...draft, name: 'Brochure layout' });
  const before = read();
  before.work[0].handover = 'Sent the fictional square image.';
  replace(before);

  const text = JSON.stringify(createBackup(read()));
  useMemoryStorage();
  replace(parseBackup(text).data);
  assert.deepEqual(read(), before);
  assert.equal(read().flows.length, 2);
});

test('files that are not a valid backup are refused with a reason', () => {
  const sample = (useMemoryStorage(), read());
  assert.throws(() => parseBackup(''), /empty/);
  assert.throws(() => parseBackup('{ not json'), /not valid JSON/);
  assert.throws(() => parseBackup(JSON.stringify(sample)), /not a Service OS backup/);
  assert.throws(() => parseBackup(fileFor(sample, { version: 'one' })), /format version/);
  assert.throws(() => parseBackup(fileFor(sample, { version: BACKUP_VERSION + 1 })), /newer/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, company: '' } })), /company name/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, work: undefined } })), /list of Work/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, flows: [sample.flows[0], sample.flows[0]] } })), /FLOW-1 appears twice/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, flows: [{ ...sample.flows[0], nodes: [null] }] } })), /FLOW-1/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, flows: [{ ...sample.flows[0], edges: [{ from: 'prepare', to: 'missing' }] }] } })), /FLOW-1: Connect only existing steps/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, work: [{ ...sample.work[0], flowId: 'FLOW-9' }] } })), /WORK-1 .*FLOW-9/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, work: [{ ...sample.work[0], nodeId: 'missing' }] } })), /WORK-1 .*missing/);
  assert.throws(() => parseBackup(fileFor(sample, { data: { ...sample, work: [sample.work[0], sample.work[0]] } })), /WORK-1 appears twice/);
});

test('the import summary says what will change before anything is replaced', () => {
  const values = useMemoryStorage();
  const current = read();
  const incoming = structuredClone(current);
  incoming.company = 'Willow Design · Sample';
  incoming.flows.push({ ...incoming.flows[0], id: 'FLOW-2', name: 'Logo refresh' });
  incoming.work = [];

  assert.deepEqual(summariseImport(current, incoming), {
    company: { before: 'Juniper Studio · Sample', after: 'Willow Design · Sample' },
    flows: { before: 1, after: 2, added: 1, removed: 0, replaced: 1 },
    work: { before: 1, after: 0, added: 0, removed: 1, replaced: 0 },
  });
  assert.equal(values.size, 0);
});
