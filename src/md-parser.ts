import {
	BidiSegment,
	BlockNode,
	DigitStyle,
	DirectionSetting,
	DocumentMetadata,
	FootnoteDef,
	ImageRef,
	InlineNode,
	ListItemNode,
	ParsedDocument,
	ParsiDocxSettings,
	TableAlignment,
	TextDirection,
} from './types';

// ============================================================================
// Unicode BiDi & Digit Helpers
// ============================================================================

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function isStrongRtlChar(code: number): boolean {
	return (
		(code >= 0x0590 && code <= 0x05ff) ||
		(code >= 0x0600 && code <= 0x06ff && !(code >= 0x0660 && code <= 0x0669) && !(code >= 0x06f0 && code <= 0x06f9)) ||
		(code >= 0x0700 && code <= 0x07bf) ||
		(code >= 0x08a0 && code <= 0x08ff) ||
		(code >= 0xfb50 && code <= 0xfdff) ||
		(code >= 0xfe70 && code <= 0xfeff) ||
		code === 0x200f ||
		code === 0x061c
	);
}

function isStrongLtrChar(code: number): boolean {
	return (
		(code >= 0x0041 && code <= 0x005a) ||
		(code >= 0x0061 && code <= 0x007a) ||
		(code >= 0x00c0 && code <= 0x00d6) ||
		(code >= 0x00d8 && code <= 0x00f6) ||
		(code >= 0x00f8 && code <= 0x024f) ||
		(code >= 0x0370 && code <= 0x04ff) ||
		code === 0x200e
	);
}

function isLatinDigit(code: number): boolean {
	return code >= 0x0030 && code <= 0x0039;
}

function isRtlDigit(code: number): boolean {
	return (code >= 0x0660 && code <= 0x0669) || (code >= 0x06f0 && code <= 0x06f9);
}

function isZwnjOrArabicMark(code: number): boolean {
	return code === 0x200c || code === 0x200d || (code >= 0x064b && code <= 0x065f) || code === 0x0670;
}

function stripMarkdownForDirection(text: string): string {
	return text
		.replace(/`[^`]*`/g, ' ')
		.replace(/!\[\[[^\]]*\]\]/g, ' ')
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
		.replace(/\[\[([^\]]+)\]\]/g, '$1')
		.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
		.replace(/\[\^[^\]]+\]/g, ' ')
		.replace(/\^\[[^\]]*\]/g, ' ')
		.replace(/https?:\/\/\S+/gi, ' ')
		.replace(/<\/?(?:sup|sub|u|br)\s*\/?>/gi, ' ')
		.replace(/[*_~=`#>-]/g, ' ');
}

export function detectDirection(text: string, fallback: TextDirection = 'rtl'): TextDirection {
	const cleaned = stripMarkdownForDirection(text);
	for (let i = 0; i < cleaned.length; i++) {
		const code = cleaned.charCodeAt(i);
		if (isStrongRtlChar(code)) return 'rtl';
		if (isStrongLtrChar(code)) return 'ltr';
	}
	return fallback;
}

export function detectMajorityDirection(text: string, fallback: TextDirection = 'rtl'): TextDirection {
	const cleaned = stripMarkdownForDirection(text);
	let rtlCount = 0;
	let ltrCount = 0;
	for (let i = 0; i < cleaned.length; i++) {
		const code = cleaned.charCodeAt(i);
		if (isStrongRtlChar(code)) rtlCount++;
		else if (isStrongLtrChar(code)) ltrCount++;
	}
	if (rtlCount === 0 && ltrCount === 0) return fallback;
	return rtlCount >= ltrCount ? 'rtl' : 'ltr';
}

export function resolveDirection(
	text: string,
	setting: DirectionSetting,
	fallback: TextDirection = 'rtl',
): TextDirection {
	if (setting === 'rtl' || setting === 'ltr') return setting;
	return detectDirection(text, fallback);
}

export function convertDigits(text: string, style: DigitStyle): string {
	if (style === 'keep') return text;
	return text.replace(/[0-9\u0660-\u0669\u06f0-\u06f9]/g, (ch) => {
		const code = ch.charCodeAt(0);
		let value: number;
		if (code >= 0x0030 && code <= 0x0039) value = code - 0x0030;
		else if (code >= 0x0660 && code <= 0x0669) value = code - 0x0660;
		else value = code - 0x06f0;

		if (style === 'persian') return PERSIAN_DIGITS[value];
		if (style === 'arabic') return ARABIC_DIGITS[value];
		return String(value);
	});
}

type CharClass = 'rtl' | 'ltr' | 'digit' | 'neutral';

export function splitBidiRuns(text: string, baseDirection: TextDirection): BidiSegment[] {
	if (!text) return [];

	const urlPattern =
		/(https?:\/\/[^\s<>()[\]]+|www\.[^\s<>()[\]]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
	const rawSegments: BidiSegment[] = [];

	let lastIndex = 0;
	let match: RegExpExecArray | null;
	while ((match = urlPattern.exec(text)) !== null) {
		if (match.index > lastIndex) {
			rawSegments.push(...splitPlainTextBidi(text.slice(lastIndex, match.index), baseDirection));
		}
		rawSegments.push({ text: match[0], direction: 'ltr' });
		lastIndex = match.index + match[0].length;
	}

	if (lastIndex < text.length) {
		rawSegments.push(...splitPlainTextBidi(text.slice(lastIndex), baseDirection));
	}

	return mergeBidiSegments(rawSegments);
}

function splitPlainTextBidi(text: string, baseDirection: TextDirection): BidiSegment[] {
	const len = text.length;
	const classes: CharClass[] = new Array(len);

	for (let i = 0; i < len; i++) {
		const code = text.charCodeAt(i);
		if (isStrongRtlChar(code)) classes[i] = 'rtl';
		else if (isStrongLtrChar(code)) classes[i] = 'ltr';
		else if (isRtlDigit(code)) classes[i] = 'rtl';
		else if (isLatinDigit(code)) classes[i] = 'digit';
		else if (isZwnjOrArabicMark(code)) classes[i] = i > 0 && classes[i - 1] === 'rtl' ? 'rtl' : baseDirection;
		else classes[i] = 'neutral';
	}

	const resolved: TextDirection[] = new Array(len);
	let lastStrong: TextDirection = baseDirection;

	for (let i = 0; i < len; i++) {
		const cls = classes[i];
		if (cls === 'rtl') {
			resolved[i] = 'rtl';
			lastStrong = 'rtl';
		} else if (cls === 'ltr') {
			resolved[i] = 'ltr';
			lastStrong = 'ltr';
		} else if (cls === 'digit') {
			// Digits attached to an LTR token stay LTR; otherwise follow baseDirection
			let nextStrong: TextDirection | null = null;
			for (let j = i + 1; j < len; j++) {
				if (classes[j] === 'ltr') {
					nextStrong = 'ltr';
					break;
				}
				if (classes[j] === 'rtl') {
					nextStrong = 'rtl';
					break;
				}
				if (classes[j] === 'neutral' && !/[.,:/-]/.test(text[j])) break;
			}
			resolved[i] = lastStrong === 'ltr' || nextStrong === 'ltr' ? 'ltr' : baseDirection;
		} else {
			resolved[i] = baseDirection;
		}
	}

	let i = 0;
	while (i < len) {
		if (classes[i] !== 'neutral') {
			i++;
			continue;
		}
		const start = i;
		while (i < len && classes[i] === 'neutral') i++;
		const end = i;

		const prevDir: TextDirection | null = start > 0 ? resolved[start - 1] : null;
		const nextDir: TextDirection | null = end < len ? resolved[end] : null;
		const span = text.slice(start, end);
		const hasPersianPunct = /[،؛؟\n]/.test(span);

		const assigned: TextDirection =
			!hasPersianPunct && prevDir && nextDir && prevDir === nextDir ? prevDir : baseDirection;
		for (let j = start; j < end; j++) {
			resolved[j] = assigned;
		}
	}

	const segments: BidiSegment[] = [];
	let runStart = 0;
	for (let k = 1; k <= len; k++) {
		if (k === len || resolved[k] !== resolved[runStart]) {
			segments.push({ text: text.slice(runStart, k), direction: resolved[runStart] });
			runStart = k;
		}
	}
	return segments;
}

function mergeBidiSegments(segments: BidiSegment[]): BidiSegment[] {
	const merged: BidiSegment[] = [];
	for (const seg of segments) {
		if (!seg.text) continue;
		const prev = merged[merged.length - 1];
		if (prev && prev.direction === seg.direction) {
			prev.text += seg.text;
		} else {
			merged.push({ text: seg.text, direction: seg.direction });
		}
	}
	return merged;
}

// ============================================================================
// Frontmatter & Obsidian Pre-Processing
// ============================================================================

function extractFrontmatter(markdown: string, stripFrontmatter: boolean): {
	metadata: DocumentMetadata;
	body: string;
} {
	const metadata: DocumentMetadata = { raw: {} };
	const normalized = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

	const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
	if (!fmMatch) {
		return { metadata, body: normalized };
	}

	for (const line of fmMatch[1].split('\n')) {
		const kvMatch = line.match(/^\s*([A-Za-z0-9_-]+)\s*:\s*(.*)\s*$/);
		if (!kvMatch) continue;
		const key = kvMatch[1].toLowerCase();
		let val = kvMatch[2].trim();
		if (
			(val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
			(val.startsWith("'") && val.endsWith("'") && val.length >= 2)
		) {
			val = val.slice(1, -1);
		}
		metadata.raw[key] = val;
		if (key === 'title') metadata.title = val;
		else if (key === 'subtitle') metadata.subtitle = val;
		else if (key === 'author') metadata.author = val;
		else if (key === 'dir' || key === 'direction') {
			const lower = val.toLowerCase();
			if (lower === 'rtl' || lower === 'ltr' || lower === 'auto') {
				metadata.direction = lower;
			}
		}
	}

	return {
		metadata,
		body: stripFrontmatter ? normalized.slice(fmMatch[0].length) : normalized,
	};
}

function preprocessObsidianSyntax(
	markdown: string,
	stripComments: boolean,
	stripBlockIds: boolean,
): string {
	if (!stripComments && !stripBlockIds) return markdown;

	const lines = markdown.split('\n');
	const outLines: string[] = [];

	let inFence = false;
	let fenceChar = '';
	let fenceLen = 0;
	let inMultilineComment = false;

	for (const rawLine of lines) {
		if (!inMultilineComment) {
			const fenceMatch = rawLine.match(/^\s*(`{3,}|~{3,})/);
			if (fenceMatch) {
				const token = fenceMatch[1];
				if (!inFence) {
					inFence = true;
					fenceChar = token[0];
					fenceLen = token.length;
				} else if (token[0] === fenceChar && token.length >= fenceLen) {
					inFence = false;
					fenceChar = '';
					fenceLen = 0;
				}
				outLines.push(rawLine);
				continue;
			}
		}

		if (inFence) {
			outLines.push(rawLine);
			continue;
		}

		let line = rawLine;

		if (stripComments) {
			let result = '';
			let i = 0;
			let inInlineCode = false;
			let codeTicks = 0;

			while (i < line.length) {
				if (inMultilineComment) {
					const closeIdx = line.indexOf('%%', i);
					if (closeIdx === -1) {
						i = line.length;
					} else {
						inMultilineComment = false;
						i = closeIdx + 2;
					}
					continue;
				}

				if (line[i] === '`') {
					let tickEnd = i;
					while (tickEnd < line.length && line[tickEnd] === '`') tickEnd++;
					const count = tickEnd - i;
					if (!inInlineCode) {
						inInlineCode = true;
						codeTicks = count;
					} else if (count === codeTicks) {
						inInlineCode = false;
						codeTicks = 0;
					}
					result += line.slice(i, tickEnd);
					i = tickEnd;
					continue;
				}

				if (!inInlineCode && line[i] === '%' && line[i + 1] === '%') {
					const closeIdx = line.indexOf('%%', i + 2);
					if (closeIdx !== -1) {
						i = closeIdx + 2;
					} else {
						inMultilineComment = true;
						i = line.length;
					}
					continue;
				}

				result += line[i];
				i++;
			}

			if (inMultilineComment && result.trim() === '') continue;
			line = result;
		}

		if (stripBlockIds) {
			if (/^\s*\^[A-Za-z0-9-]+\s*$/.test(line)) continue;
			line = line.replace(/[ \t]+\^[A-Za-z0-9-]+\s*$/, '');
		}

		outLines.push(line);
	}

	return outLines.join('\n');
}

// ============================================================================
// Footnote Definition Extractor
// ============================================================================

function extractFootnoteDefinitions(markdown: string): {
	body: string;
	definitions: Map<string, string[]>;
} {
	const lines = markdown.split('\n');
	const bodyLines: string[] = [];
	const definitions = new Map<string, string[]>();

	let inFence = false;
	let fenceChar = '';
	let fenceLen = 0;

	let i = 0;
	while (i < lines.length) {
		const line = lines[i];
		const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
		if (fenceMatch) {
			const token = fenceMatch[1];
			if (!inFence) {
				inFence = true;
				fenceChar = token[0];
				fenceLen = token.length;
			} else if (token[0] === fenceChar && token.length >= fenceLen) {
				inFence = false;
				fenceChar = '';
				fenceLen = 0;
			}
			bodyLines.push(line);
			i++;
			continue;
		}

		if (!inFence) {
			const defMatch = line.match(/^\[\^([^\]]+)\]:[ \t]*(.*)$/);
			if (defMatch) {
				const key = defMatch[1].trim();
				const paragraphs: string[] = [];
				let currentParaLines: string[] = [];

				if (defMatch[2].trim().length > 0) {
					currentParaLines.push(defMatch[2]);
				}

				i++;
				while (i < lines.length) {
					const nextLine = lines[i];
					if (/^(?: {2,4}|\t)/.test(nextLine)) {
						currentParaLines.push(nextLine.replace(/^(?: {2,4}|\t)/, ''));
						i++;
					} else if (nextLine.trim() === '') {
						let lookahead = i + 1;
						while (lookahead < lines.length && lines[lookahead].trim() === '') {
							lookahead++;
						}
						if (lookahead < lines.length && /^(?: {2,4}|\t)/.test(lines[lookahead])) {
							if (currentParaLines.length > 0) {
								paragraphs.push(currentParaLines.join(' '));
								currentParaLines = [];
							}
							i = lookahead;
						} else {
							break;
						}
					} else {
						break;
					}
				}

				if (currentParaLines.length > 0) {
					paragraphs.push(currentParaLines.join(' '));
				}
				definitions.set(key, paragraphs.length > 0 ? paragraphs : ['']);
				continue;
			}
		}

		bodyLines.push(line);
		i++;
	}

	return { body: bodyLines.join('\n'), definitions };
}

// ============================================================================
// Parser Context & Helpers
// ============================================================================

interface ParserContext {
	settings: ParsiDocxSettings;
	effectiveDirectionSetting: DirectionSetting;
	documentDirection: TextDirection;
	rawFootnoteDefs: Map<string, string[]>;
	assignedRefFootnotes: Map<string, number>;
	collectedFootnotes: FootnoteDef[];
	images: ImageRef[];
	nextImageSeq: number;
	inFootnote: boolean;
}

function registerImage(ctx: ParserContext, image: Omit<ImageRef, 'id'>): ImageRef {
	const id = `img_${++ctx.nextImageSeq}`;
	const ref: ImageRef = { id, ...image };
	ctx.images.push(ref);
	return ref;
}

function parseImageSize(sizeToken: string): { widthPx?: number; heightPx?: number } {
	const trimmed = sizeToken.trim();
	const wh = trimmed.match(/^(\d+)\s*[x×]\s*(\d+)$/i);
	if (wh) {
		return { widthPx: parseInt(wh[1], 10), heightPx: parseInt(wh[2], 10) };
	}
	const w = trimmed.match(/^(\d+)$/);
	if (w) {
		return { widthPx: parseInt(w[1], 10) };
	}
	return {};
}

function collectReferenceFootnote(ctx: ParserContext, key: string): number {
	// Always allocate a unique w:id per reference so Word never triggers a duplicate-ID repair error
	const id = ctx.collectedFootnotes.length + 1;

	const rawParas = ctx.rawFootnoteDefs.get(key) ?? [`[${key}]`];
	const prevInFootnote = ctx.inFootnote;
	ctx.inFootnote = true;

	const paragraphs = rawParas.map((raw) => {
		const dir = resolveDirection(raw, ctx.effectiveDirectionSetting, ctx.documentDirection);
		return {
			children: parseInline(raw, dir, ctx),
			direction: dir,
		};
	});

	ctx.inFootnote = prevInFootnote;

	const fnDir = paragraphs[0]?.direction ?? ctx.documentDirection;
	ctx.collectedFootnotes.push({
		id,
		originalKey: key,
		paragraphs,
		direction: fnDir,
	});
	return id;
}

function collectInlineFootnote(ctx: ParserContext, content: string): number {
	const id = ctx.collectedFootnotes.length + 1;
	const prevInFootnote = ctx.inFootnote;
	ctx.inFootnote = true;

	const dir = resolveDirection(content, ctx.effectiveDirectionSetting, ctx.documentDirection);
	const children = parseInline(content, dir, ctx);

	ctx.inFootnote = prevInFootnote;

	ctx.collectedFootnotes.push({
		id,
		paragraphs: [{ children, direction: dir }],
		direction: dir,
	});
	return id;
}

function makeTextNode(text: string, baseDir: TextDirection): InlineNode {
	return {
		type: 'text',
		text,
		runs: splitBidiRuns(text, baseDir),
	};
}

// ============================================================================
// Inline Parser
// ============================================================================

function findClosingDelimiter(text: string, start: number, delim: string): number {
	let idx = start;
	while (idx < text.length) {
		if (text[idx] === '\\') {
			idx += 2;
			continue;
		}
		if (text.startsWith(delim, idx)) {
			return idx;
		}
		idx++;
	}
	return -1;
}

function parseInline(text: string, baseDir: TextDirection, ctx: ParserContext): InlineNode[] {
	const nodes: InlineNode[] = [];
	let buffer = '';

	const flushBuffer = () => {
		if (buffer.length > 0) {
			nodes.push(makeTextNode(buffer, baseDir));
			buffer = '';
		}
	};

	let i = 0;
	while (i < text.length) {
		const ch = text[i];

		// Escaped character
		if (ch === '\\' && i + 1 < text.length && /[\\`*_{}[\]()#+\-.!~=|<>^]/.test(text[i + 1])) {
			buffer += text[i + 1];
			i += 2;
			continue;
		}

		// Hard line break: two spaces + \n or <br>
		if (ch === '\n') {
			flushBuffer();
			nodes.push({ type: 'lineBreak' });
			i++;
			continue;
		}

		// HTML tags: <br>, <u>, <sup>, <sub>
		if (ch === '<') {
			const brMatch = text.slice(i).match(/^<br\s*\/?>/i);
			if (brMatch) {
				flushBuffer();
				nodes.push({ type: 'lineBreak' });
				i += brMatch[0].length;
				continue;
			}
			const tagMatch = text.slice(i).match(/^<(u|sup|sub)>([\s\S]*?)<\/\1>/i);
			if (tagMatch) {
				flushBuffer();
				const tag = tagMatch[1].toLowerCase();
				const inner = parseInline(tagMatch[2], baseDir, ctx);
				if (tag === 'u') nodes.push({ type: 'underline', children: inner });
				else if (tag === 'sup') nodes.push({ type: 'superscript', children: inner });
				else nodes.push({ type: 'subscript', children: inner });
				i += tagMatch[0].length;
				continue;
			}
		}

		// Inline code: `code`
		if (ch === '`') {
			let tickEnd = i;
			while (tickEnd < text.length && text[tickEnd] === '`') tickEnd++;
			const ticks = text.slice(i, tickEnd);
			const closeIdx = text.indexOf(ticks, tickEnd);
			if (closeIdx !== -1) {
				flushBuffer();
				const code = text.slice(tickEnd, closeIdx).trim();
				nodes.push({ type: 'inlineCode', code });
				i = closeIdx + ticks.length;
				continue;
			}
		}

		// Inline footnote: ^[text]
		if (!ctx.inFootnote && ch === '^' && text[i + 1] === '[') {
			let depth = 1;
			let j = i + 2;
			while (j < text.length && depth > 0) {
				if (text[j] === '\\') {
					j += 2;
					continue;
				}
				if (text[j] === '[') depth++;
				else if (text[j] === ']') depth--;
				j++;
			}
			if (depth === 0) {
				flushBuffer();
				const fnBody = text.slice(i + 2, j - 1).trim();
				const fnId = collectInlineFootnote(ctx, fnBody);
				nodes.push({ type: 'footnoteRef', id: fnId });
				i = j;
				continue;
			}
		}

		// Reference footnote: [^key]
		if (!ctx.inFootnote && ch === '[' && text[i + 1] === '^') {
			const closeIdx = text.indexOf(']', i + 2);
			if (closeIdx !== -1 && text[closeIdx + 1] !== ':') {
				const key = text.slice(i + 2, closeIdx).trim();
				if (key.length > 0 && !/\s/.test(key)) {
					flushBuffer();
					const fnId = collectReferenceFootnote(ctx, key);
					nodes.push({ type: 'footnoteRef', id: fnId, originalKey: key });
					i = closeIdx + 1;
					continue;
				}
			}
		}

		// Obsidian image embed: ![[img.png|300]]
		if (ch === '!' && text[i + 1] === '[' && text[i + 2] === '[') {
			const closeIdx = text.indexOf(']]', i + 3);
			if (closeIdx !== -1) {
				const inner = text.slice(i + 3, closeIdx).trim();
				const parts = inner.split('|');
				const source = parts[0].trim();
				const sizeInfo = parts[1] ? parseImageSize(parts[1]) : {};
				if (ctx.settings.embedImages && /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(source)) {
					flushBuffer();
					const img = registerImage(ctx, {
						source,
						alt: parts[1] && !sizeInfo.widthPx ? parts[1].trim() : source,
						isWikilink: true,
						...sizeInfo,
					});
					nodes.push({ type: 'image', image: img });
				} else {
					buffer += parts[1] ? parts[1].trim() : source;
				}
				i = closeIdx + 2;
				continue;
			}
		}

		// Standard markdown image: ![alt](url)
		if (ch === '!' && text[i + 1] === '[') {
			const altEnd = text.indexOf(']', i + 2);
			if (altEnd !== -1 && text[altEnd + 1] === '(') {
				const urlEnd = text.indexOf(')', altEnd + 2);
				if (urlEnd !== -1) {
					const rawAlt = text.slice(i + 2, altEnd);
					const rawUrl = text.slice(altEnd + 2, urlEnd).trim().replace(/^<|>$/g, '');
					const altParts = rawAlt.split('|');
					const alt = altParts[0].trim();
					const sizeInfo = altParts[1] ? parseImageSize(altParts[1]) : {};
					if (ctx.settings.embedImages) {
						flushBuffer();
						const img = registerImage(ctx, {
							source: rawUrl,
							alt,
							isWikilink: false,
							...sizeInfo,
						});
						nodes.push({ type: 'image', image: img });
					}
					i = urlEnd + 1;
					continue;
				}
			}
		}

		// Obsidian wikilink: [[Page|Alias]] or [[Page#Heading]]
		if (ch === '[' && text[i + 1] === '[') {
			const closeIdx = text.indexOf(']]', i + 2);
			if (closeIdx !== -1) {
				const raw = text.slice(i + 2, closeIdx);
				if (ctx.settings.wikilinkMode === 'keep') {
					buffer += `[[${raw}]]`;
				} else if (ctx.settings.wikilinkMode === 'text') {
					const pipeIdx = raw.indexOf('|');
					if (pipeIdx !== -1) {
						buffer += raw.slice(pipeIdx + 1).trim();
					} else {
						const hashIdx = raw.indexOf('#');
						buffer += hashIdx !== -1 ? raw.slice(hashIdx + 1).trim() || raw.slice(0, hashIdx).trim() : raw.trim();
					}
				}
				// if 'strip', emit nothing
				i = closeIdx + 2;
				continue;
			}
		}

		// Markdown link: [text](url)
		if (ch === '[') {
			const labelEnd = text.indexOf(']', i + 1);
			if (labelEnd !== -1 && text[labelEnd + 1] === '(') {
				const urlEnd = text.indexOf(')', labelEnd + 2);
				if (urlEnd !== -1) {
					const label = text.slice(i + 1, labelEnd);
					const url = text.slice(labelEnd + 2, urlEnd).trim().split(/\s+/)[0].replace(/^<|>$/g, '');
					flushBuffer();
					nodes.push({
						type: 'link',
						url,
						children: parseInline(label, baseDir, ctx),
					});
					i = urlEnd + 1;
					continue;
				}
			}
		}

		// Highlight: ==text==
		if (ch === '=' && text[i + 1] === '=') {
			const closeIdx = findClosingDelimiter(text, i + 2, '==');
			if (closeIdx !== -1 && closeIdx > i + 2) {
				flushBuffer();
				nodes.push({ type: 'highlight', children: parseInline(text.slice(i + 2, closeIdx), baseDir, ctx) });
				i = closeIdx + 2;
				continue;
			}
		}

		// Strikethrough: ~~text~~
		if (ch === '~' && text[i + 1] === '~') {
			const closeIdx = findClosingDelimiter(text, i + 2, '~~');
			if (closeIdx !== -1 && closeIdx > i + 2) {
				flushBuffer();
				nodes.push({ type: 'strikethrough', children: parseInline(text.slice(i + 2, closeIdx), baseDir, ctx) });
				i = closeIdx + 2;
				continue;
			}
		}

		// Bold+Italic: ***text*** or ___text___
		if ((ch === '*' || ch === '_') && text[i + 1] === ch && text[i + 2] === ch) {
			const delim = ch + ch + ch;
			const closeIdx = findClosingDelimiter(text, i + 3, delim);
			if (closeIdx !== -1 && closeIdx > i + 3) {
				flushBuffer();
				nodes.push({
					type: 'strong',
					children: [{ type: 'emphasis', children: parseInline(text.slice(i + 3, closeIdx), baseDir, ctx) }],
				});
				i = closeIdx + 3;
				continue;
			}
		}

		// Bold: **text** or __text__
		if ((ch === '*' || ch === '_') && text[i + 1] === ch) {
			const delim = ch + ch;
			const closeIdx = findClosingDelimiter(text, i + 2, delim);
			if (closeIdx !== -1 && closeIdx > i + 2) {
				flushBuffer();
				nodes.push({ type: 'strong', children: parseInline(text.slice(i + 2, closeIdx), baseDir, ctx) });
				i = closeIdx + 2;
				continue;
			}
		}

		// Italic: *text* or _text_ (avoid splitting snake_case in Latin identifiers)
		if (ch === '*' || (ch === '_' && (i === 0 || /\s|[(\[«"']/.test(text[i - 1])))) {
			const closeIdx = findClosingDelimiter(text, i + 1, ch);
			if (closeIdx !== -1 && closeIdx > i + 1 && text[i + 1] !== ' ') {
				flushBuffer();
				nodes.push({ type: 'emphasis', children: parseInline(text.slice(i + 1, closeIdx), baseDir, ctx) });
				i = closeIdx + 1;
				continue;
			}
		}

		buffer += ch;
		i++;
	}

	flushBuffer();
	return nodes;
}

// ============================================================================
// Block Parser
// ============================================================================

function isTableSeparatorLine(line: string): boolean {
	const trimmed = line.trim();
	if (!trimmed.includes('-')) return false;
	const stripped = trimmed.replace(/^\||\|$/g, '');
	const cells = stripped.split('|');
	return cells.length >= 1 && cells.every((c) => /^\s*:?-{3,}:?\s*$/.test(c));
}

function splitTableRow(line: string): string[] {
	const trimmed = line.trim().replace(/^\||\|$/g, '');
	const cells: string[] = [];
	let current = '';
	for (let i = 0; i < trimmed.length; i++) {
		if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
			current += '|';
			i++;
		} else if (trimmed[i] === '|') {
			cells.push(current.trim());
			current = '';
		} else {
			current += trimmed[i];
		}
	}
	cells.push(current.trim());
	return cells;
}

function parseTableAlignments(sepLine: string): TableAlignment[] {
	return splitTableRow(sepLine).map((cell) => {
		const left = cell.startsWith(':');
		const right = cell.endsWith(':');
		if (left && right) return 'center';
		if (right) return 'right';
		if (left) return 'left';
		return 'none';
	});
}

function measureLeadingSpaces(ws: string): number {
	let count = 0;
	for (let i = 0; i < ws.length; i++) {
		count += ws[i] === '\t' ? 4 : 1;
	}
	return count;
}

function isListLine(line: string): { rawIndent: number; ordered: boolean; checked?: boolean; content: string } | null {
	const taskMatch = line.match(/^([ \t]*)[-*+]\s+\[([ xX])\]\s+(.*)$/);
	if (taskMatch) {
		return {
			rawIndent: measureLeadingSpaces(taskMatch[1]),
			ordered: false,
			checked: taskMatch[2].toLowerCase() === 'x',
			content: taskMatch[3].trimEnd(),
		};
	}

	const ulMatch = line.match(/^([ \t]*)[-*+]\s+(.*)$/);
	if (ulMatch) {
		return {
			rawIndent: measureLeadingSpaces(ulMatch[1]),
			ordered: false,
			content: ulMatch[2].trimEnd(),
		};
	}

	const olMatch = line.match(/^([ \t]*)(?:\d+|[۰-۹]+|[٠-٩]+)[.)]\s+(.*)$/);
	if (olMatch) {
		return {
			rawIndent: measureLeadingSpaces(olMatch[1]),
			ordered: true,
			content: olMatch[2].trimEnd(),
		};
	}

	return null;
}

function isBlockBoundary(lines: string[], idx: number): boolean {
	const line = lines[idx];
	if (line.trim() === '') return true;
	if (/^\s*(`{3,}|~{3,})/.test(line)) return true;
	if (/^\s*#{1,6}\s+/.test(line)) return true;
	if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) return true;
	if (/^\s*>\s?/.test(line)) return true;
	if (isListLine(line) !== null) return true;
	if (idx + 1 < lines.length && line.includes('|') && isTableSeparatorLine(lines[idx + 1])) return true;
	return false;
}

function parseBlocks(lines: string[], ctx: ParserContext): BlockNode[] {
	const blocks: BlockNode[] = [];
	let i = 0;

	while (i < lines.length) {
		const line = lines[i];
		const trimmed = line.trim();

		if (trimmed === '') {
			i++;
			continue;
		}

		// Fenced code block
		const fenceMatch = line.match(/^\s*(`{3,}|~{3,})\s*([^\s`~]*)/);
		if (fenceMatch) {
			const fenceChar = fenceMatch[1][0];
			const fenceLen = fenceMatch[1].length;
			const language = (fenceMatch[2] || '').trim();
			const codeLines: string[] = [];
			i++;
			while (i < lines.length) {
				const closeMatch = lines[i].match(/^\s*(`{3,}|~{3,})\s*$/);
				if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
					i++;
					break;
				}
				codeLines.push(lines[i]);
				i++;
			}
			blocks.push({ type: 'code', language, code: codeLines.join('\n') });
			continue;
		}

		// Heading H1-H6
		const headingMatch = line.match(/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/);
		if (headingMatch) {
			const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
			const content = headingMatch[2];
			const dir = resolveDirection(content, ctx.effectiveDirectionSetting, ctx.documentDirection);
			blocks.push({
				type: 'heading',
				level,
				children: parseInline(content, dir, ctx),
				direction: dir,
			});
			i++;
			continue;
		}

		// Horizontal rule
		if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) {
			blocks.push({ type: 'hr' });
			i++;
			continue;
		}

		// Standalone image line
		const standaloneWikiImg = trimmed.match(/^!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/);
		if (standaloneWikiImg && ctx.settings.embedImages && /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(standaloneWikiImg[1].trim())) {
			const source = standaloneWikiImg[1].trim();
			const sizeInfo = standaloneWikiImg[2] ? parseImageSize(standaloneWikiImg[2]) : {};
			const img = registerImage(ctx, {
				source,
				alt: standaloneWikiImg[2] && !sizeInfo.widthPx ? standaloneWikiImg[2].trim() : source,
				isWikilink: true,
				...sizeInfo,
			});
			blocks.push({ type: 'image', image: img });
			i++;
			continue;
		}

		const standaloneMdImg = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
		if (standaloneMdImg && ctx.settings.embedImages) {
			const altParts = standaloneMdImg[1].split('|');
			const sizeInfo = altParts[1] ? parseImageSize(altParts[1]) : {};
			const img = registerImage(ctx, {
				source: standaloneMdImg[2].trim().replace(/^<|>$/g, ''),
				alt: altParts[0].trim(),
				isWikilink: false,
				...sizeInfo,
			});
			blocks.push({ type: 'image', image: img });
			i++;
			continue;
		}

		// Callout or Blockquote
		if (/^\s*>\s?/.test(line)) {
			const quoteLines: string[] = [];
			while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
				quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
				i++;
			}

			const calloutMatch = ctx.settings.renderCallouts
				? quoteLines[0].match(/^\[!([A-Za-z0-9_-]+)\][+-]?\s*(.*)$/)
				: null;

			if (calloutMatch) {
				const calloutType = calloutMatch[1].toLowerCase();
				const titleText = calloutMatch[2].trim();
				const bodyLines = quoteLines.slice(1);
				const sampleText = titleText || bodyLines.join(' ');
				const dir = resolveDirection(sampleText, ctx.effectiveDirectionSetting, ctx.documentDirection);
				blocks.push({
					type: 'callout',
					calloutType,
					title: titleText ? parseInline(titleText, dir, ctx) : [],
					children: parseBlocks(bodyLines, ctx),
					direction: dir,
				});
			} else {
				const dir = resolveDirection(quoteLines.join(' '), ctx.effectiveDirectionSetting, ctx.documentDirection);
				blocks.push({
					type: 'blockquote',
					children: parseBlocks(quoteLines, ctx),
					direction: dir,
				});
			}
			continue;
		}

		// GFM Table
		if (i + 1 < lines.length && line.includes('|') && isTableSeparatorLine(lines[i + 1])) {
			const headerCells = splitTableRow(line);
			const alignments = parseTableAlignments(lines[i + 1]);
			const rawRows: string[][] = [];
			i += 2;
			while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
				rawRows.push(splitTableRow(lines[i]));
				i++;
			}
			const sample = [...headerCells, ...rawRows.flat()].join(' ');
			const tableDir = resolveDirection(sample, ctx.effectiveDirectionSetting, ctx.documentDirection);
			const headers = headerCells.map((c) => parseInline(c, tableDir, ctx));
			const rows = rawRows.map((row) => {
				const padded = [...row];
				while (padded.length < headers.length) padded.push('');
				return padded.slice(0, headers.length).map((c) => parseInline(c, tableDir, ctx));
			});
			blocks.push({
				type: 'table',
				alignments,
				headers,
				rows,
				direction: tableDir,
			});
			continue;
		}

		// Lists (ordered, unordered, task) with accurate indent-stack nesting
		const firstList = isListLine(line);
		if (firstList !== null) {
			const items: ListItemNode[] = [];
			const indentStack: number[] = [firstList.rawIndent];
			while (i < lines.length) {
				const parsedItem = isListLine(lines[i]);
				if (!parsedItem) break;

				const raw = parsedItem.rawIndent;
				let level = 0;
				if (raw > indentStack[indentStack.length - 1]) {
					indentStack.push(raw);
					level = indentStack.length - 1;
				} else {
					while (indentStack.length > 1 && raw < indentStack[indentStack.length - 1]) {
						indentStack.pop();
					}
					level = indentStack.length - 1;
				}
				level = Math.min(8, Math.max(0, level));

				const itemDir = resolveDirection(parsedItem.content, ctx.effectiveDirectionSetting, ctx.documentDirection);
				items.push({
					children: parseInline(parsedItem.content, itemDir, ctx),
					indent: level,
					ordered: parsedItem.ordered,
					checked: parsedItem.checked,
					direction: itemDir,
				});
				i++;
			}
			blocks.push({
				type: 'list',
				ordered: firstList.ordered,
				items,
				direction: items[0]?.direction ?? ctx.documentDirection,
			});
			continue;
		}

		// Paragraph: preserve Obsidian single-Enter lines as clean Word paragraphs (pure ^p, zero ^l)
		// and preserve leading tab/space indentation as Word paragraph indentLevel
		const leadingWsMatch = line.match(/^([ \t]*)/);
		const leadingSpaces = leadingWsMatch ? measureLeadingSpaces(leadingWsMatch[1]) : 0;
		const indentLevel = leadingSpaces >= 2 ? Math.min(6, Math.max(1, Math.round(leadingSpaces / 4))) : 0;
		const cleanLine = line.trim().replace(/<br\s*\/?>\s*$/i, '').trim();
		i++;
		if (cleanLine.length > 0) {
			// If user explicitly wrote <br> inside a line, split into clean separate paragraphs instead of ^l
			const subLines = cleanLine.split(/<br\s*\/?>/i).map((s) => s.trim()).filter(Boolean);
			for (const sub of subLines) {
				const paraDir = resolveDirection(sub, ctx.effectiveDirectionSetting, ctx.documentDirection);
				blocks.push({
					type: 'paragraph',
					children: parseInline(sub, paraDir, ctx),
					direction: paraDir,
					indentLevel: indentLevel > 0 ? indentLevel : undefined,
				});
			}
		}
	}

	return blocks;
}

// ============================================================================
// Public Entry Point
// ============================================================================

export function parseMarkdownDocument(
	markdown: string,
	settings: ParsiDocxSettings,
	fallbackTitle?: string,
	directionOverride?: DirectionSetting,
): ParsedDocument {
	const { metadata, body: afterFrontmatter } = extractFrontmatter(markdown, settings.stripFrontmatter);
	const preprocessed = preprocessObsidianSyntax(
		afterFrontmatter,
		settings.stripComments,
		settings.stripBlockIds,
	);
	const { body, definitions } = extractFootnoteDefinitions(preprocessed);

	const effectiveDirectionSetting: DirectionSetting =
		directionOverride ?? metadata.direction ?? settings.direction;
	const documentDirection: TextDirection =
		effectiveDirectionSetting === 'rtl' || effectiveDirectionSetting === 'ltr'
			? effectiveDirectionSetting
			: detectMajorityDirection(body || metadata.title || '', 'rtl');

	const ctx: ParserContext = {
		settings,
		effectiveDirectionSetting,
		documentDirection,
		rawFootnoteDefs: definitions,
		assignedRefFootnotes: new Map<string, number>(),
		collectedFootnotes: [],
		images: [],
		nextImageSeq: 0,
		inFootnote: false,
	};

	const blocks = parseBlocks(body.split('\n'), ctx);

	// Optionally prepend H1 title from frontmatter or filename if document doesn't start with H1
	const docTitle = metadata.title || (settings.includeTitleFromFilename ? fallbackTitle : undefined);
	const startsWithH1 = blocks.length > 0 && blocks[0].type === 'heading' && blocks[0].level === 1;
	if (docTitle && !startsWithH1) {
		const titleDir = resolveDirection(docTitle, effectiveDirectionSetting, documentDirection);
		blocks.unshift({
			type: 'heading',
			level: 1,
			children: parseInline(docTitle, titleDir, ctx),
			direction: titleDir,
		});
	}

	return {
		metadata: { ...metadata, title: metadata.title || fallbackTitle },
		direction: documentDirection,
		blocks,
		footnotes: ctx.collectedFootnotes,
		images: ctx.images,
	};
}
