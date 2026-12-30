import { randomUUID } from 'node:crypto';
import * as fs from 'fs';
import * as path from 'path';
import { Piskel, PiskelData } from '../core/Piskel.js';
import { Palette } from '../core/Palette.js';

const PROJECTS_DIR = 'projects';
const PALETTES_FILE = 'palettes.json';

export function resolveDataDir(override?: string): string {
  if (override) return override;
  if (process.env.PISKEL_DATA_DIR) return process.env.PISKEL_DATA_DIR;
  return path.join(process.cwd(), '.piskel-mcp');
}

export function ensureDataDir(dataDir: string): void {
  fs.mkdirSync(path.join(dataDir, PROJECTS_DIR), { recursive: true });
}

/** A file that exists on disk but could not be loaded. */
export interface LoadError {
  file: string;
  message: string;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function loadAllProjectsWithErrors(
  dataDir: string
): { projects: Map<string, Piskel>; errors: LoadError[] } {
  const projectsDir = path.join(dataDir, PROJECTS_DIR);
  if (!fs.existsSync(projectsDir)) {
    return { projects: new Map(), errors: [] };
  }

  const projects = new Map<string, Piskel>();
  const errors: LoadError[] = [];
  const files = fs.readdirSync(projectsDir).filter(f => f.endsWith('.json'));
  for (const file of files) {
    try {
      const filePath = path.join(projectsDir, file);
      const raw = fs.readFileSync(filePath, 'utf-8');
      const data = JSON.parse(raw) as PiskelData;
      projects.set(path.basename(file, '.json'), Piskel.fromJSON(data));
    } catch (err) {
      console.error(`[PiskelStore] Failed to load ${file}:`, err);
      errors.push({ file, message: errorMessage(err) });
    }
  }
  return { projects, errors };
}

export function loadAllProjects(dataDir: string): Map<string, Piskel> {
  return loadAllProjectsWithErrors(dataDir).projects;
}

export function saveProject(dataDir: string, projectId: string, piskel: Piskel): void {
  ensureDataDir(dataDir);
  const filePath = path.join(dataDir, PROJECTS_DIR, `${sanitizeId(projectId)}.json`);
  writeAtomic(filePath, JSON.stringify(piskel.toJSON()));
}

export function deleteProjectFile(dataDir: string, projectId: string): void {
  const filePath = path.join(dataDir, PROJECTS_DIR, `${sanitizeId(projectId)}.json`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export function loadPalettesWithErrors(
  dataDir: string
): { palettes: Map<string, Palette>; errors: LoadError[] } {
  const filePath = path.join(dataDir, PALETTES_FILE);
  if (!fs.existsSync(filePath)) {
    return { palettes: new Map(), errors: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw) as Record<string, { name: string; colors: string[] }>;
    const palettes = new Map<string, Palette>();
    for (const [id, p] of Object.entries(data)) {
      palettes.set(id, new Palette(p.name, p.colors));
    }
    return { palettes, errors: [] };
  } catch (err) {
    console.error('[PiskelStore] Failed to load palettes:', err);
    return {
      palettes: new Map(),
      errors: [{ file: PALETTES_FILE, message: errorMessage(err) }],
    };
  }
}

export function loadPalettes(dataDir: string): Map<string, Palette> {
  return loadPalettesWithErrors(dataDir).palettes;
}

export function savePalettesToDisk(dataDir: string, palettes: Map<string, Palette>): void {
  ensureDataDir(dataDir);
  const filePath = path.join(dataDir, PALETTES_FILE);
  const data: Record<string, { name: string; colors: string[] }> = {};
  for (const [id, palette] of palettes) {
    data[id] = { name: palette.getName(), colors: palette.getColors() };
  }
  writeAtomic(filePath, JSON.stringify(data));
}

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

// Rename on the same filesystem: readers see either the previous or the full new file.
export function writeAtomic(filePath: string, data: string | Buffer): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx' });
    fs.renameSync(tmp, filePath);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
