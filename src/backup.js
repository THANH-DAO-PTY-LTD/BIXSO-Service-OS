// Export and import of the local data as one JSON file.
// Reading a file never changes local data: parseBackup only checks it, and
// the caller decides whether to call replace() from local.js afterwards.
import { validateFlow } from './lib/spFlowApi.js';

export const BACKUP_FORMAT = 'bixso-service-os-backup';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 5_000_000;

export function createBackup(state, now = new Date()) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: { company: state.company, flows: state.flows, work: state.work },
  };
}

export function backupFileName(now = new Date()) {
  return `service-os-backup-${now.toISOString().slice(0, 10)}.json`;
}

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = value => typeof value === 'string' && value.length > 0;

function refuse(message) {
  throw new Error(message);
}

function checkFlow(flow, flows) {
  if (!isRecord(flow) || !isId(flow.id)) refuse('Every Flow needs an identifier.');
  if (flows.has(flow.id)) refuse(`Flow ${flow.id} appears twice.`);
  if (!Array.isArray(flow.nodes) || !flow.nodes.every(isRecord)) refuse(`Flow ${flow.id} needs a list of steps.`);
  if (!Array.isArray(flow.edges) || !flow.edges.every(isRecord)) refuse(`Flow ${flow.id} needs a list of connections.`);
  if (typeof flow.state !== 'string' || !Number.isInteger(flow.revision) || flow.revision < 1) {
    refuse(`Flow ${flow.id} needs a state and a revision number.`);
  }
  try {
    validateFlow(flow);
  } catch (error) {
    refuse(`Flow ${flow.id}: ${error.message}`);
  }
  flows.set(flow.id, new Set(flow.nodes.map(node => node.id)));
}

function checkWork(work, flows, seen) {
  if (!isRecord(work) || !isId(work.id)) refuse('Every Work item needs an identifier.');
  if (seen.has(work.id)) refuse(`Work ${work.id} appears twice.`);
  const steps = flows.get(work.flowId);
  if (!steps) refuse(`Work ${work.id} points to Flow ${work.flowId}, which is not in the file.`);
  if (!steps.has(work.nodeId)) refuse(`Work ${work.id} points to step ${work.nodeId}, which is not in Flow ${work.flowId}.`);
  for (const field of ['title', 'customer', 'status']) {
    if (typeof work[field] !== 'string') refuse(`Work ${work.id} needs a ${field}.`);
  }
  seen.add(work.id);
}

export function parseBackup(text) {
  if (typeof text !== 'string' || !text.trim()) refuse('The file is empty.');
  if (text.length > MAX_BACKUP_BYTES) refuse('The file is too large for a local backup.');
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    refuse('The file is not valid JSON.');
  }
  if (!isRecord(file) || file.format !== BACKUP_FORMAT) refuse('This is not a Service OS backup file.');
  if (!Number.isInteger(file.version) || file.version < 1) refuse('The backup has no valid format version.');
  if (file.version > BACKUP_VERSION) {
    refuse(`This backup uses format ${file.version}, which is newer than this version of Service OS reads (${BACKUP_VERSION}). Update Service OS and try again.`);
  }
  const { data } = file;
  if (!isRecord(data)) refuse('The backup has no data.');
  if (typeof data.company !== 'string' || !data.company.trim()) refuse('The backup needs a company name.');
  if (!Array.isArray(data.flows)) refuse('The backup needs a list of Flows.');
  if (!Array.isArray(data.work)) refuse('The backup needs a list of Work.');

  const flows = new Map();
  data.flows.forEach(flow => checkFlow(flow, flows));
  const seen = new Set();
  data.work.forEach(work => checkWork(work, flows, seen));

  return {
    exportedAt: typeof file.exportedAt === 'string' ? file.exportedAt : null,
    data: { company: data.company, flows: data.flows, work: data.work },
  };
}

function compare(before, after) {
  const beforeIds = new Set(before.map(row => row.id));
  const afterIds = new Set(after.map(row => row.id));
  const replaced = [...afterIds].filter(id => beforeIds.has(id)).length;
  return {
    before: before.length,
    after: after.length,
    added: afterIds.size - replaced,
    removed: beforeIds.size - replaced,
    replaced,
  };
}

// What an import would change, for the confirmation step.
export function summariseImport(current, incoming) {
  return {
    company: { before: current.company, after: incoming.company },
    flows: compare(current.flows, incoming.flows),
    work: compare(current.work, incoming.work),
  };
}
