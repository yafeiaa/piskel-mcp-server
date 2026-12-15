import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { CallToolResult, Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod/v3';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { Piskel } from '../core/Piskel.js';
import { blendModes } from '../core/Layer.js';
import { cloneProject, commands, paintDraft, target } from '../tools/batch.js';
import { primitiveSchemas } from '../tools/primitives.js';
import { crop, file, preview, renderScene, replaceImage, replaceSchema, sceneSchema, view } from '../tools/scene.js';
import { animationSchemas, runAnimation } from '../export/animation.js';
import { animationPreviewSchema, encodeAnimationPreview } from '../export/previewGif.js';
import { decodePiskel, encodePiskel } from '../export/piskelFormat.js';
import { decodeAseprite, encodeAseprite } from '../export/aseprite.js';
import { writeAtomic } from './PiskelStore.js';

const id = z.string().min(1).max(256).refine(s => s !== '__palettes__', 'Reserved project ID');
const optionalPreview = z.boolean().optional();
const snapshot = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const batch = z.object({ commands: commands.optional(), commandsFile: file.optional(),
  atomic: z.literal(true).optional(), preview: optionalPreview }).strict();
const scene = z.object({ manifest: sceneSchema.optional(), manifestPath: file.optional(),
  overwrite: z.boolean().optional(), preview: optionalPreview }).strict();
const imports = z.object({ filePath: file, overwrite: z.boolean().optional(), preview: optionalPreview }).strict();
const output = z.object({ outputPath: file, overwrite: z.boolean().optional() }).strict();
const snapshotArgs = z.object({ snapshot }).strict();
const exportImage = new Set(['export_atlas', 'export_tilemap']);
const primitiveTools = { ...primitiveSchemas, set_layer_blend_mode: z.object({ mode: z.enum(blendModes) }) };
const descriptions: Record<string, string> = {
  import_scene: 'Create a layered project atomically from an inline manifest or a JSON manifestPath. Static PNGs repeat across frames. Optional commands and image preview.',
  execute_batch: 'Apply up to 4096 ordered {op,...args} drawing commands atomically. Pass commands or commandsFile, not both. No I/O commands. Returns failing index on error.',
  replace_layer: 'Update one layer frame by name or index with an exact-size PNG. replace (default) clears stale pixels; overlay skips transparent; blend is source-over.',
  preview_project: 'Return inline PNG without writing files. showLayers optionally overrides visibility. Downsamples to maxWidth (default 1024).',
  preview_region: 'Return an inline nearest-neighbor PNG of a rectangle, without changing the project.',
  save_snapshot: 'Save an immutable named project checkpoint, including hidden layers and blend modes.',
  restore_snapshot: 'Restore an existing named checkpoint, replacing this project atomically.',
  list_snapshots: 'List checkpoint names for a project, including after restart.',
  import_piskel: 'Import a Piskel v2 editor file into a new project. Explicit overwrite required to replace.',
  export_piskel: 'Write editable Piskel v2 layers and animation to a .piskel file.',
  preview_animation: 'Return an inline looping GIF of selected frames with optional per-frame delays. One-bit transparency, at most 256 colors per frame.',
  import_aseprite: 'Import a supported RGBA .aseprite project. Unsupported features return errors.',
  export_aseprite: 'Write an RGBA .aseprite project with editable layers and frames.',
  export_atlas: 'Write a PNG atlas plus a sibling JSON with rectangles, pivot, timing and animation tags.',
  export_tilemap: 'Write unique tile PNG plus JSON map using exact RGBA deduplication.',
  preview_onion_skin: 'Preview neighboring animation frames as an inline onion-skin PNG.',
  validate_asset: 'Report invalid asset dimensions, frame count, empty frames or palette issues.',
  diff_frames: 'Compare two composited animation frames and report changed pixels and bounds.',
  draw_ascii: 'Paint a character grid using a palette; dots are transparent by default.',
  stamp_sprite: 'Stamp an ASCII sprite at multiple positions with optional flips and integer scale.',
  draw_pattern: 'Tile a character grid within a rectangle.',
  mirror_region: 'Reflect a rectangle across a vertical or horizontal boundary; preserve original by default.',
  draw_polygon: 'Draw a pixel polygon from ordered points.',
  draw_bezier: 'Draw a Bézier curve with pixel control points.',
  draw_gradient: 'Paint an axis-aligned color gradient.',
  palette_quantize: 'Map a frame to a fixed palette, optionally dithering.',
  dither: 'Reduce colors with an ordered Bayer pattern, retaining alpha.',
  apply_mask: 'Mask pixels using the specified pattern.',
  set_layer_blend_mode: 'Composite a layer in normal, multiply, screen or overlay mode.',
};

// File-backed tools are only registered on stdio. Inline drawing is also available on HTTP.
const localOnly = new Set(['import_piskel', 'export_piskel', 'import_aseprite', 'export_aseprite', ...exportImage]);
const specs: Record<string, z.ZodTypeAny> = {
  import_scene: scene, execute_batch: batch, replace_layer: replaceSchema, preview_project: view, preview_region: crop,
  save_snapshot: snapshotArgs, list_snapshots: z.object({}).strict(), restore_snapshot: snapshotArgs,
  import_piskel: imports, export_piskel: output, import_aseprite: imports, export_aseprite: output,
  ...primitiveTools, ...animationSchemas, preview_animation: animationPreviewSchema,
};

function tool(name: string, schema: z.ZodTypeAny): Tool {
  const json = zodToJsonSchema(schema, { $refStrategy: 'none' }) as Tool['inputSchema'];
  const extra = Object.hasOwn(primitiveTools, name) ? target : exportImage.has(name) ? output.shape : {};
  const shared = zodToJsonSchema(z.object({ projectId: id, ...extra }), { $refStrategy: 'none' }) as Tool['inputSchema'];
  return { name, description: descriptions[name] ?? `Apply ${name} to a single frame.`, inputSchema: {
    type: 'object', properties: { ...shared.properties, ...json.properties }, additionalProperties: false,
    required: [...(shared.required ?? []), ...(json.required ?? [])],
  } };
}
const tools = Object.entries(specs).map(([name, schema]) => tool(name, schema));
export function pipelineTools(local: boolean): Tool[] {
  return local ? tools : tools.filter(t => !localOnly.has(t.name));
}

export function response(metadata: object, image?: Buffer, mimeType = 'image/png'): CallToolResult {
  const result: CallToolResult = { content: [{ type: 'text', text: JSON.stringify(metadata) }] };
  if (image) result.content.push({ type: 'image', mimeType, data: image.toString('base64') });
  return result;
}

function readFile(filename: string, local: boolean) {
  if (!local) throw new Error('File inputs require stdio; provide inline data');
  const stat = fs.statSync(filename);
  if (!stat.isFile() || stat.size > 128 * 1024 * 1024) throw new Error('Expected a file up to 128 MiB');
  return fs.readFileSync(filename);
}

function checkOutput(filename: string, extension: string, overwrite = false) {
  if (path.extname(filename).toLowerCase() !== extension) throw new Error(`Expected ${extension} outputPath`);
  if (!overwrite && fs.existsSync(filename)) throw new Error(`Output exists: ${filename}. Set overwrite: true to replace it.`);
}

export interface PipelineContext {
  projects: Map<string, Piskel>;
  dataDir: string;
  local: boolean;
  commit: (id: string, project: Piskel) => void;
}

/** Synchronous transaction: no request can see the draft or interleave before publication. */
export function runPipeline(ctx: PipelineContext, op: string, input: Record<string, unknown>): CallToolResult | undefined {
  if (!Object.hasOwn(specs, op)) return;
  if (!ctx.local && localOnly.has(op)) throw new Error('File tools require stdio');
  const { projectId: rawId, ...args } = input;
  const projectId = id.parse(rawId);
  const current = ctx.projects.get(projectId);
  const read = (filename: string) => readFile(filename, ctx.local);
  function existing(): Piskel {
    if (!current) throw new Error(`Project "${projectId}" not found`);
    return current;
  }
  function publish(draft: Piskel, display = false, extra = {}) {
    const result = response({ success: true, projectId, width: draft.width, height: draft.height,
      layerCount: draft.getLayerCount(), frameCount: draft.getFrameCount(), ...extra },
    display ? preview(draft, view.parse({})) : undefined);
    ctx.commit(projectId, draft);
    return result;
  }
  function checkDestination(overwrite = false) {
    if (current && !overwrite) throw new Error('Project exists. Set overwrite: true to replace it.');
  }
  if (op === 'import_scene') {
    const a = scene.parse(args);
    checkDestination(a.overwrite);
    if (!!a.manifest === !!a.manifestPath) throw new Error('Provide either manifest or manifestPath');
    const base = a.manifestPath ? path.dirname(a.manifestPath) : process.cwd();
    const data = a.manifestPath ? JSON.parse(read(a.manifestPath).toString('utf8')) : a.manifest;
    const draft = renderScene(data, name => read(path.resolve(base, name)));
    return publish(draft, a.preview);
  }
  if (op === 'execute_batch') {
    const a = batch.parse(args);
    if (!!a.commands === !!a.commandsFile) throw new Error('Provide either commands or commandsFile');
    const list = a.commandsFile ? JSON.parse(read(a.commandsFile).toString('utf8')) : a.commands;
    const draft = cloneProject(existing());
    const executed = paintDraft(draft, list);
    return publish(draft, a.preview, { executed });
  }
  if (op === 'replace_layer') {
    const draft = cloneProject(existing());
    replaceImage(draft, args, read);
    return publish(draft);
  }
  if (op === 'preview_project' || op === 'preview_region') {
    const options = op === 'preview_project' ? view.parse(args) : crop.parse(args);
    return response({ projectId, frameIndex: options.frameIndex }, preview(existing(), options));
  }
  if (op === 'import_piskel' || op === 'import_aseprite') {
    const a = imports.parse(args);
    checkDestination(a.overwrite);
    const bytes = read(a.filePath);
    const project = op === 'import_piskel' ? decodePiskel(bytes.toString('utf8')) : decodeAseprite(bytes);
    if (op === 'import_aseprite') project.setName(path.parse(a.filePath).name);
    return publish(project, a.preview);
  }
  if (op === 'export_piskel' || op === 'export_aseprite') {
    const { outputPath, overwrite } = output.parse(args);
    const native = op === 'export_piskel';
    checkOutput(outputPath, native ? '.piskel' : '.aseprite', overwrite);
    const project = existing();
    writeAtomic(outputPath, native ? encodePiskel(project) : encodeAseprite(project));
    return response({ success: true, outputPath });
  }
  if (op === 'save_snapshot' || op === 'restore_snapshot' || op === 'list_snapshots') {
    const dir = path.join(ctx.dataDir, 'snapshots', createHash('sha256').update(projectId).digest('hex'));
    if (op === 'list_snapshots') {
      specs[op].parse(args);
      const snapshots = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort() : [];
      return response({ projectId, snapshots });
    }
    const { snapshot } = snapshotArgs.parse(args);
    const name = path.join(dir, snapshot + '.json');
    if (op === 'save_snapshot') {
      checkOutput(name, '.json');
      writeAtomic(name, JSON.stringify(existing().toJSON()));
      return response({ success: true, projectId, snapshot });
    }
    return publish(Piskel.fromJSON(JSON.parse(fs.readFileSync(name, 'utf8'))), false, { snapshot });
  }
  if (Object.hasOwn(primitiveTools, op)) {
    if ('op' in args) throw new Error('Unexpected op parameter');
    const draft = cloneProject(existing());
    paintDraft(draft, [{ ...args, op }]);
    return publish(draft);
  }
  if (exportImage.has(op)) {
    const { outputPath, overwrite, ...options } = args;
    const dest = output.parse({ outputPath, overwrite });
    const jsonPath = dest.outputPath.slice(0, -4) + '.json';
    checkOutput(dest.outputPath, '.png', dest.overwrite);
    checkOutput(jsonPath, '.json', dest.overwrite);
    const { png, metadata } = runAnimation(existing(), op, options);
    if (!png) throw new Error('Missing atlas image');
    writeAtomic(dest.outputPath, png);
    writeAtomic(jsonPath, JSON.stringify({ ...metadata, image: path.basename(dest.outputPath) }, null, 2));
    return response({ success: true, outputPath: dest.outputPath, jsonPath });
  }
  if (op === 'preview_animation') {
    const { gif, metadata } = encodeAnimationPreview(existing(), args);
    return response({ projectId, ...metadata }, gif, 'image/gif');
  }
  const { metadata, png } = runAnimation(existing(), op, args);
  return response(metadata, png);
}
