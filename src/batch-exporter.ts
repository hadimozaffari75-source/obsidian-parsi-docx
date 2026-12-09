import { App, normalizePath, TFile, TFolder } from 'obsidian';
import {
	BatchExportOptions,
	BlockNode,
	FootnoteDef,
	InlineNode,
	ParsedDocument,
	BatchExportSummary,
	BatchFileResult,
	BatchProgress,
	CancellationToken,
	ConflictPolicy,
	DirectionSetting,
	ImageRef,
	ParsiDocxSettings,
	ResolvedImage,
} from './types';
import { parseMarkdownDocument } from './md-parser';
import { buildDocxBuffer } from './ooxml-builder';

// ============================================================================
// Pure-JS Binary Image Header Parser (Zero DOM / Zero Node Buffer)
// ============================================================================

function detectImageDimensions(bytes: Uint8Array): { widthPx: number; heightPx: number } {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

	// PNG
	if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
		return { widthPx: view.getUint32(16, false), heightPx: view.getUint32(20, false) };
	}

	// GIF
	if (bytes.length >= 10 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
		return { widthPx: view.getUint16(6, true), heightPx: view.getUint16(8, true) };
	}

	// BMP
	if (bytes.length >= 26 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
		return { widthPx: Math.abs(view.getInt32(18, true)), heightPx: Math.abs(view.getInt32(22, true)) };
	}

	// JPEG
	if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
		let offset = 2;
		while (offset + 9 < bytes.length) {
			if (bytes[offset] !== 0xff) {
				offset++;
				continue;
			}
			const marker = bytes[offset + 1];
			if (marker === 0xd9 || marker === 0xda) break;
			const len = view.getUint16(offset + 2, false);
			if (
				(marker >= 0xc0 && marker <= 0xc3) ||
				(marker >= 0xc5 && marker <= 0xc7) ||
				(marker >= 0xc9 && marker <= 0xcb) ||
				(marker >= 0xcd && marker <= 0xcf)
			) {
				const h = view.getUint16(offset + 5, false);
				const w = view.getUint16(offset + 7, false);
				if (w > 0 && h > 0) return { widthPx: w, heightPx: h };
			}
			if (len < 2) break;
			offset += 2 + len;
		}
	}

	return { widthPx: 500, heightPx: 350 };
}

function inferImageType(ext: string): { extension: string; mimeType: string } {
	const clean = ext.toLowerCase().replace(/^\./, '');
	if (clean === 'jpg' || clean === 'jpeg') return { extension: 'jpeg', mimeType: 'image/jpeg' };
	if (clean === 'gif') return { extension: 'gif', mimeType: 'image/gif' };
	if (clean === 'bmp') return { extension: 'bmp', mimeType: 'image/bmp' };
	if (clean === 'webp') return { extension: 'webp', mimeType: 'image/webp' };
	return { extension: 'png', mimeType: 'image/png' };
}

async function resolveVaultImages(
	app: App,
	sourceFile: TFile,
	imageRefs: ImageRef[],
): Promise<Map<string, ResolvedImage>> {
	const map = new Map<string, ResolvedImage>();
	for (const ref of imageRefs) {
		if (/^https?:\/\//i.test(ref.source)) {
			// Skip remote downloads to stay 100% offline & privacy-preserving
			continue;
		}
		const decoded = decodeURIComponent(ref.source.split('#')[0]);
		const target = app.metadataCache.getFirstLinkpathDest(decoded, sourceFile.path);
		if (!target) continue;

		try {
			const buf = await app.vault.readBinary(target);
			const data = new Uint8Array(buf);
			const dims = detectImageDimensions(data);
			const { extension, mimeType } = inferImageType(target.extension);
			map.set(ref.id, {
				id: ref.id,
				source: ref.source,
				alt: ref.alt,
				data,
				mimeType,
				extension,
				widthPx: dims.widthPx,
				heightPx: dims.heightPx,
				requestedWidthPx: ref.widthPx,
				requestedHeightPx: ref.heightPx,
			});
		} catch {
			// Gracefully skip unreadable images rather than aborting document export
		}
	}
	return map;
}

// ============================================================================
// Vault Folder & Conflict Utilities
// ============================================================================

async function ensureFolderExists(app: App, folderPath: string): Promise<void> {
	const normalized = normalizePath(folderPath);
	if (!normalized || normalized === '/' || normalized === '.') return;

	const segments = normalized.split('/').filter(Boolean);
	let current = '';
	for (const seg of segments) {
		current = current ? `${current}/${seg}` : seg;
		const exists = await app.vault.adapter.exists(current);
		if (!exists) {
			await app.vault.createFolder(current);
		}
	}
}

async function resolveOutputPath(
	app: App,
	dirPath: string,
	baseName: string,
	conflictPolicy: ConflictPolicy,
): Promise<string> {
	const cleanDir = dirPath && dirPath !== '/' ? normalizePath(dirPath) : '';
	const makePath = (name: string) => normalizePath(cleanDir ? `${cleanDir}/${name}.docx` : `${name}.docx`);

	const initial = makePath(baseName);
	if (conflictPolicy === 'overwrite') return initial;

	if (!(await app.vault.adapter.exists(initial))) {
		return initial;
	}

	let counter = 1;
	while (counter < 1000) {
		const candidate = makePath(`${baseName} (${counter})`);
		if (!(await app.vault.adapter.exists(candidate))) {
			return candidate;
		}
		counter++;
	}
	return makePath(`${baseName}-${Date.now()}`);
}

export function collectMarkdownFilesInFolder(folder: TFolder, includeSubfolders: boolean): TFile[] {
	const files: TFile[] = [];

	const walk = (current: TFolder) => {
		const sorted = [...current.children].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
		for (const child of sorted) {
			if (child instanceof TFile && child.extension.toLowerCase() === 'md') {
				files.push(child);
			} else if (includeSubfolders && child instanceof TFolder) {
				walk(child);
			}
		}
	};

	walk(folder);
	return files;
}

// ============================================================================
// Single File Export & Batch Folder Export
// ============================================================================

export async function exportSingleFile(
	app: App,
	file: TFile,
	settings: ParsiDocxSettings,
	overrides?: {
		outputDir?: string;
		conflictPolicy?: ConflictPolicy;
		directionOverride?: DirectionSetting;
	},
): Promise<string> {
	const markdown = await app.vault.read(file);
	const parsed = parseMarkdownDocument(markdown, settings, file.basename, overrides?.directionOverride);
	const resolvedImages = settings.embedImages
		? await resolveVaultImages(app, file, parsed.images)
		: new Map<string, ResolvedImage>();

	const docxBytes = buildDocxBuffer(parsed, settings, resolvedImages);

	const outputDir =
		overrides?.outputDir !== undefined
			? overrides.outputDir
			: settings.outputMode === 'custom-folder' && settings.customOutputFolder.trim()
			? normalizePath(settings.customOutputFolder.trim())
			: file.parent?.path ?? '';

	if (outputDir) {
		await ensureFolderExists(app, outputDir);
	}

	const conflictPolicy = overrides?.conflictPolicy ?? settings.conflictPolicy;
	const targetPath = await resolveOutputPath(app, outputDir, file.basename, conflictPolicy);

	const arrayBuffer = docxBytes.buffer.slice(
		docxBytes.byteOffset,
		docxBytes.byteOffset + docxBytes.byteLength,
	) as ArrayBuffer;
	const existingFile = app.vault.getAbstractFileByPath(targetPath);
	if (existingFile instanceof TFile) {
		await app.vault.modifyBinary(existingFile, arrayBuffer);
	} else {
		await app.vault.createBinary(targetPath, arrayBuffer);
	}

	return targetPath;
}


function remapInlines(nodes: InlineNode[], fnOffset: number, imgPrefix: string): void {
	for (const n of nodes) {
		if (n.type === 'footnoteRef') {
			n.id += fnOffset;
		} else if (n.type === 'image') {
			n.image.id = `${imgPrefix}_${n.image.id}`;
		} else if ('children' in n && Array.isArray(n.children)) {
			remapInlines(n.children, fnOffset, imgPrefix);
		}
	}
}

function remapBlocks(blocks: BlockNode[], fnOffset: number, imgPrefix: string): void {
	for (const b of blocks) {
		if (b.type === 'heading' || b.type === 'paragraph') {
			remapInlines(b.children, fnOffset, imgPrefix);
		} else if (b.type === 'image') {
			b.image.id = `${imgPrefix}_${b.image.id}`;
		} else if (b.type === 'blockquote') {
			remapBlocks(b.children, fnOffset, imgPrefix);
		} else if (b.type === 'callout') {
			remapInlines(b.title, fnOffset, imgPrefix);
			remapBlocks(b.children, fnOffset, imgPrefix);
		} else if (b.type === 'list') {
			for (const item of b.items) remapInlines(item.children, fnOffset, imgPrefix);
		} else if (b.type === 'table') {
			for (const h of b.headers) remapInlines(h, fnOffset, imgPrefix);
			for (const row of b.rows) {
				for (const cell of row) remapInlines(cell, fnOffset, imgPrefix);
			}
		}
	}
}

async function exportFolderMergedBook(
	app: App,
	folder: TFolder,
	files: TFile[],
	settings: ParsiDocxSettings,
	options: BatchExportOptions,
	startMs: number,
	onProgress?: (progress: BatchProgress) => void,
	cancelToken?: CancellationToken,
): Promise<BatchExportSummary> {
	const mergedBlocks: BlockNode[] = [];
	const mergedFootnotes: FootnoteDef[] = [];
	const mergedImages: ImageRef[] = [];
	const mergedResolvedImages = new Map<string, ResolvedImage>();
	const results: BatchFileResult[] = [];
	const failed: Array<{ sourcePath: string; error: string }> = [];
	let fnOffset = 0;
	let cancelled = false;
	let bookDir: 'rtl' | 'ltr' = settings.direction === 'ltr' ? 'ltr' : 'rtl';
	const bookTitle = folder.name || 'Book';

	const bookSettings: ParsiDocxSettings = {
		...settings,
		includeTitleFromFilename: true,
		bookSectionPerH1: true,
		headerStyle: settings.headerStyle === 'off' ? 'classic-book' : settings.headerStyle,
		headerText: settings.headerText.trim() || bookTitle,
	};

	for (let i = 0; i < files.length; i++) {
		if (cancelToken?.cancelled) {
			cancelled = true;
			break;
		}
		const file = files[i];
		const fileStart = Date.now();
		onProgress?.({
			current: i + 1,
			total: files.length,
			currentFilePath: file.path,
			succeeded: results.filter((r) => r.success).length,
			failed: failed.length,
			percent: files.length > 0 ? Math.round((i / files.length) * 100) : 100,
			cancelled: false,
		});

		try {
			const md = await app.vault.read(file);
			const parsed = parseMarkdownDocument(md, bookSettings, file.basename, options.directionOverride);
			if (i === 0) bookDir = parsed.direction;

			const imgPrefix = `ch${i + 1}`;
			remapBlocks(parsed.blocks, fnOffset, imgPrefix);
			for (const fn of parsed.footnotes) {
				fn.id += fnOffset;
				for (const p of fn.paragraphs) remapInlines(p.children, fnOffset, imgPrefix);
				mergedFootnotes.push(fn);
			}
			fnOffset += parsed.footnotes.length;

			if (settings.embedImages) {
				const resolved = await resolveVaultImages(app, file, parsed.images);
				for (const [oldId, imgObj] of resolved.entries()) {
					const newId = `${imgPrefix}_${oldId}`;
					mergedResolvedImages.set(newId, { ...imgObj, id: newId });
				}
			}
			for (const ref of parsed.images) {
				mergedImages.push({ ...ref, id: `${imgPrefix}_${ref.id}` });
			}
			mergedBlocks.push(...parsed.blocks);

			results.push({ sourcePath: file.path, success: true, durationMs: Date.now() - fileStart });
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			failed.push({ sourcePath: file.path, error: msg });
			results.push({ sourcePath: file.path, success: false, error: msg, durationMs: Date.now() - fileStart });
		}
		await new Promise((resolve) => window.setTimeout(resolve, 0));
	}

	const outputPaths: string[] = [];
	if (!cancelled && mergedBlocks.length > 0) {
		const mergedDoc: ParsedDocument = {
			metadata: { title: bookTitle, raw: {} },
			direction: bookDir,
			blocks: mergedBlocks,
			footnotes: mergedFootnotes,
			images: mergedImages,
		};
		const docxBytes = buildDocxBuffer(mergedDoc, bookSettings, mergedResolvedImages);
		const outputDir =
			options.outputMode === 'custom-folder' && options.customOutputFolder.trim()
				? normalizePath(options.customOutputFolder.trim())
				: folder.path === '/' ? '' : folder.path;
		if (outputDir) await ensureFolderExists(app, outputDir);
		const targetPath = await resolveOutputPath(app, outputDir, bookTitle, options.conflictPolicy);
		const arrayBuffer = docxBytes.buffer.slice(
			docxBytes.byteOffset,
			docxBytes.byteOffset + docxBytes.byteLength,
		) as ArrayBuffer;
		const existing = app.vault.getAbstractFileByPath(targetPath);
		if (existing instanceof TFile) await app.vault.modifyBinary(existing, arrayBuffer);
		else await app.vault.createBinary(targetPath, arrayBuffer);
		outputPaths.push(targetPath);
	}

	const succeededCount = results.filter((r) => r.success).length;
	onProgress?.({
		current: results.length,
		total: files.length,
		currentFilePath: outputPaths[0] || '',
		succeeded: succeededCount,
		failed: failed.length,
		percent: 100,
		cancelled,
	});

	return {
		folderPath: folder.path || '/',
		totalFiles: files.length,
		succeededCount,
		failedCount: failed.length,
		cancelled,
		elapsedMs: Date.now() - startMs,
		outputPaths,
		results,
		failed,
	};
}

export async function exportFolderBatch(
	app: App,
	folder: TFolder,
	settings: ParsiDocxSettings,
	options: BatchExportOptions,
	onProgress?: (progress: BatchProgress) => void,
	cancelToken?: CancellationToken,
): Promise<BatchExportSummary> {
	const startMs = Date.now();
	const files = collectMarkdownFilesInFolder(folder, options.includeSubfolders);
	if (options.mergeToSingleBook) {
		return exportFolderMergedBook(app, folder, files, settings, options, startMs, onProgress, cancelToken);
	}
	const results: BatchFileResult[] = [];
	const failed: Array<{ sourcePath: string; error: string }> = [];
	const outputPaths: string[] = [];

	let succeededCount = 0;
	let failedCount = 0;
	let cancelled = false;

	const folderPrefix = folder.path === '/' || folder.path === '' ? '' : `${folder.path}/`;

	for (let i = 0; i < files.length; i++) {
		if (cancelToken?.cancelled) {
			cancelled = true;
			break;
		}

		const file = files[i];
		const fileStart = Date.now();

		onProgress?.({
			current: i + 1,
			total: files.length,
			currentFilePath: file.path,
			succeeded: succeededCount,
			failed: failedCount,
			percent: files.length > 0 ? Math.round((i / files.length) * 100) : 100,
			cancelled: false,
		});

		try {
			let outputDir = file.parent?.path ?? '';
			if (options.outputMode === 'custom-folder' && options.customOutputFolder.trim()) {
				const baseCustom = normalizePath(options.customOutputFolder.trim());
				if (options.preserveStructure) {
					const relParent = file.parent?.path ?? '';
					const subRel = folderPrefix && relParent.startsWith(folderPrefix)
						? relParent.slice(folderPrefix.length)
						: relParent === folder.path
						? ''
						: relParent;
					outputDir = subRel ? normalizePath(`${baseCustom}/${subRel}`) : baseCustom;
				} else {
					outputDir = baseCustom;
				}
			}

			const outPath = await exportSingleFile(app, file, settings, {
				outputDir,
				conflictPolicy: options.conflictPolicy,
				directionOverride: options.directionOverride,
			});

			succeededCount++;
			outputPaths.push(outPath);
			results.push({
				sourcePath: file.path,
				outputPath: outPath,
				success: true,
				durationMs: Date.now() - fileStart,
			});
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			failedCount++;
			failed.push({ sourcePath: file.path, error: msg });
			results.push({
				sourcePath: file.path,
				success: false,
				error: msg,
				durationMs: Date.now() - fileStart,
			});
		}

		// Yield to event loop so Obsidian UI remains smooth during large folder conversions
		await new Promise((resolve) => window.setTimeout(resolve, 0));
	}

	onProgress?.({
		current: results.length,
		total: files.length,
		currentFilePath: '',
		succeeded: succeededCount,
		failed: failedCount,
		percent: 100,
		cancelled,
	});

	return {
		folderPath: folder.path || '/',
		totalFiles: files.length,
		succeededCount,
		failedCount,
		cancelled,
		elapsedMs: Date.now() - startMs,
		outputPaths,
		results,
		failed,
	};
}
