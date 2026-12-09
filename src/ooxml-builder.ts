import {
	BlockNode,
	FootnoteDef,
	InlineNode,
	PageSize,
	ParsedDocument,
	ParsiDocxSettings,
	ResolvedImage,
	TableAlignment,
	TextDirection,
} from './types';
import { convertDigits } from './md-parser';
import { ZipWriter } from './zip-writer';

// ============================================================================
// Constants & Units
// ============================================================================

const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
const NS_RELS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const NS_CT = 'http://schemas.openxmlformats.org/package/2006/content-types';

const TWIPS_PER_MM = 1440 / 25.4;
const EMU_PER_TWIP = 635;
const EMU_PER_PX = 9525;

const PAGE_SIZES_MM: Record<PageSize, { widthMm: number; heightMm: number }> = {
	A4: { widthMm: 210, heightMm: 297 },
	A5: { widthMm: 148, heightMm: 210 },
	Vaziri: { widthMm: 170, heightMm: 240 },
	Letter: { widthMm: 215.9, heightMm: 279.4 },
};

interface CalloutStyle {
	border: string;
	fill: string;
	titleColor: string;
	labelFa: string;
	labelEn: string;
}

const CALLOUT_STYLES: Record<string, CalloutStyle> = {
	note: { border: '2563EB', fill: 'EFF6FF', titleColor: '1D4ED8', labelFa: 'یادداشت', labelEn: 'Note' },
	info: { border: '0284C7', fill: 'F0F9FF', titleColor: '0369A1', labelFa: 'اطلاعات', labelEn: 'Info' },
	todo: { border: '0284C7', fill: 'F0F9FF', titleColor: '0369A1', labelFa: 'انجام‌دادنی', labelEn: 'Todo' },
	tip: { border: '0D9488', fill: 'F0FDFA', titleColor: '0F766E', labelFa: 'نکته', labelEn: 'Tip' },
	hint: { border: '0D9488', fill: 'F0FDFA', titleColor: '0F766E', labelFa: 'راهنما', labelEn: 'Hint' },
	important: { border: '0D9488', fill: 'F0FDFA', titleColor: '0F766E', labelFa: 'مهم', labelEn: 'Important' },
	success: { border: '16A34A', fill: 'F0FDF4', titleColor: '15803D', labelFa: 'موفق', labelEn: 'Success' },
	warning: { border: 'D97706', fill: 'FFFBEB', titleColor: 'B45309', labelFa: 'هشدار', labelEn: 'Warning' },
	caution: { border: 'D97706', fill: 'FFFBEB', titleColor: 'B45309', labelFa: 'احتیاط', labelEn: 'Caution' },
	danger: { border: 'DC2626', fill: 'FEF2F2', titleColor: 'B91C1C', labelFa: 'خطر', labelEn: 'Danger' },
	error: { border: 'DC2626', fill: 'FEF2F2', titleColor: 'B91C1C', labelFa: 'خطا', labelEn: 'Error' },
	bug: { border: 'DC2626', fill: 'FEF2F2', titleColor: 'B91C1C', labelFa: 'اشکال', labelEn: 'Bug' },
	question: { border: '7C3AED', fill: 'F5F3FF', titleColor: '6D28D9', labelFa: 'پرسش', labelEn: 'Question' },
	example: { border: '9333EA', fill: 'FAF5FF', titleColor: '7E22CE', labelFa: 'مثال', labelEn: 'Example' },
	abstract: { border: '0891B2', fill: 'ECFEFF', titleColor: '0E7490', labelFa: 'چکیده', labelEn: 'Abstract' },
	summary: { border: '0891B2', fill: 'ECFEFF', titleColor: '0E7490', labelFa: 'خلاصه', labelEn: 'Summary' },
	quote: { border: '64748B', fill: 'F8FAFC', titleColor: '475569', labelFa: 'نقل‌قول', labelEn: 'Quote' },
};

function mmToTwips(mm: number): number {
	return Math.round(mm * TWIPS_PER_MM);
}

function ptToHalfPt(pt: number): number {
	return Math.round(pt * 2);
}

function sanitizeHexColor(hex: string | undefined, fallback: string): string {
	const clean = (hex || '').trim().replace(/^#/, '');
	return /^[0-9A-Fa-f]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

/** Strips XML 1.0 illegal control characters and escapes XML entities. */
export function escapeXml(input: string): string {
	let cleaned = '';
	for (let i = 0; i < input.length; i++) {
		const code = input.charCodeAt(i);
		if (
			code === 0x09 ||
			code === 0x0a ||
			code === 0x0d ||
			(code >= 0x20 && code <= 0xd7ff) ||
			(code >= 0xe000 && code <= 0xfffd)
		) {
			cleaned += input[i];
		}
	}
	return cleaned
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

// ============================================================================
// Relationship & Media Tracking
// ============================================================================

interface RelEntry {
	id: string;
	type: string;
	target: string;
	targetMode?: 'External';
}

interface BuildState {
	doc: ParsedDocument;
	settings: ParsiDocxSettings;
	resolvedImages: Map<string, ResolvedImage>;
	docRels: RelEntry[];
	footnoteRels: RelEntry[];
	nextDocRelNum: number;
	nextFnRelNum: number;
	nextDrawingId: number;
	nextBookmarkId: number;
	tocEntries: Array<{ level: number; text: string; bookmarkName: string }>;
	nextOrderedNumId: number;
	orderedNumIds: number[];
	mediaFiles: Array<{ path: string; data: Uint8Array; ext: string; mime: string }>;
	imageRelCache: Map<string, string>;
	contentWidthTwips: number;
	pageWidthTwips: number;
	pageHeightTwips: number;
	marginTwips: number;
}

function addHyperlinkRel(state: BuildState, url: string, inFootnote: boolean): string {
	const safeUrl = url.trim();
	if (inFootnote) {
		const id = `rIdFn${state.nextFnRelNum++}`;
		state.footnoteRels.push({
			id,
			type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
			target: safeUrl,
			targetMode: 'External',
		});
		return id;
	}
	const id = `rId${state.nextDocRelNum++}`;
	state.docRels.push({
		id,
		type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
		target: safeUrl,
		targetMode: 'External',
	});
	return id;
}

function registerImageMedia(state: BuildState, img: ResolvedImage): string {
	const cached = state.imageRelCache.get(img.id);
	if (cached) return cached;

	const ext = img.extension.toLowerCase().replace(/^\./, '') || 'png';
	const fileName = `${img.id}.${ext}`;
	const target = `media/${fileName}`;
	const relId = `rId${state.nextDocRelNum++}`;

	state.docRels.push({
		id: relId,
		type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image',
		target,
	});
	state.mediaFiles.push({
		path: `word/${target}`,
		data: img.data,
		ext,
		mime: img.mimeType,
	});
	state.imageRelCache.set(img.id, relId);
	return relId;
}

// ============================================================================
// Run & Inline Rendering (Strict ECMA-376 EG_RPrBase Order + BiDi)
// ============================================================================

interface RunStyleFlags {
	bold?: boolean;
	italic?: boolean;
	strike?: boolean;
	underline?: boolean;
	highlight?: boolean;
	superscript?: boolean;
	subscript?: boolean;
	color?: string;
	fontSizePt?: number;
	inFootnote?: boolean;
}

/**
 * Emits <w:rPr> in strict ECMA-376 EG_RPrBase sequence:
 * rFonts -> b/bCs -> i/iCs -> strike -> color -> sz/szCs -> highlight -> u -> shd -> vertAlign -> rtl
 */
function buildRunPropsXml(
	settings: ParsiDocxSettings,
	dir: TextDirection,
	flags: RunStyleFlags,
	isCode = false,
): string {
	const parts: string[] = [];

	if (isCode) {
		const cf = escapeXml(settings.codeFont || 'Consolas');
		parts.push(`<w:rFonts w:ascii="${cf}" w:hAnsi="${cf}" w:cs="${cf}"/>`);
	} else {
		const pf = escapeXml(settings.persianFont || 'B Nazanin');
		const lf = escapeXml(settings.latinFont || 'Calibri');
		parts.push(`<w:rFonts w:ascii="${lf}" w:hAnsi="${lf}" w:cs="${pf}" w:eastAsia="${lf}"/>`);
	}

	if (flags.bold) parts.push('<w:b/><w:bCs/>');
	if (flags.italic) parts.push('<w:i/><w:iCs/>');
	if (flags.strike) parts.push('<w:strike/>');
	if (flags.color) parts.push(`<w:color w:val="${escapeXml(flags.color)}"/>`);

	const sizePt =
		flags.fontSizePt ?? (flags.inFootnote ? settings.footnoteFontSize : settings.bodyFontSize);
	const halfPt = ptToHalfPt(isCode ? Math.max(8, sizePt - 1.5) : sizePt);
	parts.push(`<w:sz w:val="${halfPt}"/><w:szCs w:val="${halfPt}"/>`);

	if (flags.highlight) parts.push('<w:highlight w:val="yellow"/>');
	if (flags.underline) parts.push('<w:u w:val="single"/>');
	if (isCode) parts.push('<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>');

	if (flags.superscript) parts.push('<w:vertAlign w:val="superscript"/>');
	else if (flags.subscript) parts.push('<w:vertAlign w:val="subscript"/>');

	if (isCode || dir === 'ltr') parts.push('<w:rtl w:val="0"/>');
	else parts.push('<w:rtl/>');

	return `<w:rPr>${parts.join('')}</w:rPr>`;
}

function buildDrawingXml(state: BuildState, img: ResolvedImage): string {
	const relId = registerImageMedia(state, img);
	const docPrId = state.nextDrawingId++;

	const maxWidthEmu = Math.floor(state.contentWidthTwips * EMU_PER_TWIP * 0.96);
	const maxHeightEmu = Math.floor((state.pageHeightTwips - state.marginTwips * 2) * EMU_PER_TWIP * 0.75);

	let widthPx = img.requestedWidthPx ?? img.widthPx ?? 500;
	let heightPx = img.requestedHeightPx ?? img.heightPx ?? 350;

	if (img.requestedWidthPx && !img.requestedHeightPx && img.widthPx > 0 && img.heightPx > 0) {
		heightPx = Math.round((img.requestedWidthPx * img.heightPx) / img.widthPx);
	}

	let cx = Math.max(EMU_PER_PX * 20, Math.round(widthPx * EMU_PER_PX));
	let cy = Math.max(EMU_PER_PX * 20, Math.round(heightPx * EMU_PER_PX));

	if (cx > maxWidthEmu) {
		const ratio = maxWidthEmu / cx;
		cx = maxWidthEmu;
		cy = Math.round(cy * ratio);
	}
	if (cy > maxHeightEmu) {
		const ratio = maxHeightEmu / cy;
		cy = maxHeightEmu;
		cx = Math.round(cx * ratio);
	}

	const safeName = escapeXml(img.alt || img.id);

	return (
		`<w:r><w:drawing>` +
		`<wp:inline distT="0" distB="0" distL="0" distR="0">` +
		`<wp:extent cx="${cx}" cy="${cy}"/>` +
		`<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
		`<wp:docPr id="${docPrId}" name="${safeName}" descr="${safeName}"/>` +
		`<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${NS_A}" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
		`<a:graphic xmlns:a="${NS_A}">` +
		`<a:graphicData uri="${NS_PIC}">` +
		`<pic:pic xmlns:pic="${NS_PIC}">` +
		`<pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${safeName}"/><pic:cNvPicPr/></pic:nvPicPr>` +
		`<pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
		`<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
		`<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
		`</pic:pic></a:graphicData></a:graphic>` +
		`</wp:inline></w:drawing></w:r>`
	);
}

function renderInlines(
	nodes: InlineNode[],
	baseDir: TextDirection,
	state: BuildState,
	flags: RunStyleFlags = {},
): string {
	let xml = '';

	for (const node of nodes) {
		switch (node.type) {
			case 'text': {
				for (const seg of node.runs) {
					const text =
						seg.direction === 'rtl'
							? convertDigits(seg.text, state.settings.digitStyle)
							: seg.text;
					if (!text) continue;
					const rPr = buildRunPropsXml(state.settings, seg.direction, flags, false);
					xml += `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
				}
				break;
			}
			case 'strong':
				xml += renderInlines(node.children, baseDir, state, { ...flags, bold: true });
				break;
			case 'emphasis':
				xml += renderInlines(node.children, baseDir, state, { ...flags, italic: true });
				break;
			case 'strikethrough':
				xml += renderInlines(node.children, baseDir, state, { ...flags, strike: true });
				break;
			case 'highlight':
				xml += renderInlines(node.children, baseDir, state, { ...flags, highlight: true });
				break;
			case 'underline':
				xml += renderInlines(node.children, baseDir, state, { ...flags, underline: true });
				break;
			case 'superscript':
				xml += renderInlines(node.children, baseDir, state, { ...flags, superscript: true });
				break;
			case 'subscript':
				xml += renderInlines(node.children, baseDir, state, { ...flags, subscript: true });
				break;
			case 'inlineCode': {
				const rPr = buildRunPropsXml(state.settings, 'ltr', flags, true);
				xml += `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(node.code)}</w:t></w:r>`;
				break;
			}
			case 'link': {
				const relId = addHyperlinkRel(state, node.url, Boolean(flags.inFootnote));
				const inner = renderInlines(node.children, baseDir, state, {
					...flags,
					color: '1D4ED8',
					underline: true,
				});
				xml += `<w:hyperlink r:id="${relId}" w:history="1">${inner}</w:hyperlink>`;
				break;
			}
			case 'footnoteRef': {
				const fnRPr =
					`<w:rPr><w:rStyle w:val="FootnoteReference"/>` +
					`<w:vertAlign w:val="superscript"/>` +
					`${baseDir === 'rtl' ? '<w:rtl/>' : '<w:rtl w:val="0"/>'}</w:rPr>`;
				xml += `<w:r>${fnRPr}<w:footnoteReference w:id="${node.id}"/></w:r>`;
				break;
			}
			case 'image': {
				const resolved = state.resolvedImages.get(node.image.id);
				if (resolved) {
					xml += buildDrawingXml(state, resolved);
				} else {
					const fallback = `[تصویر: ${node.image.alt || node.image.source}]`;
					const rPr = buildRunPropsXml(state.settings, baseDir, { ...flags, italic: true, color: '64748B' });
					xml += `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(fallback)}</w:t></w:r>`;
				}
				break;
			}
			case 'lineBreak':
				// Avoid ^l (Shift+Enter) in Word; emit a space if an inline break ever occurs
				xml += '<w:r><w:t xml:space="preserve"> </w:t></w:r>';
				break;
		}
	}

	return xml;
}

// ============================================================================
// Block Rendering (Strict ECMA-376 CT_PPrBase & CT_TblPr Order)
// ============================================================================

/**
 * Emits <w:pPr> in strict ECMA-376 CT_PPrBase sequence:
 * pStyle -> keepNext -> keepLines -> pageBreakBefore -> numPr -> bidi -> spacing -> ind -> jc
 */
function buildParagraphPropsXml(
	settings: ParsiDocxSettings,
	dir: TextDirection,
	opts: {
		styleId?: string;
		align?: 'start' | 'right' | 'left' | 'both' | 'center';
		spaceBefore?: number;
		spaceAfter?: number;
		keepNext?: boolean;
		pageBreakBefore?: boolean;
		numPrXml?: string;
		indXml?: string;
	} = {},
): string {
	const parts: string[] = [];
	if (opts.styleId) parts.push(`<w:pStyle w:val="${opts.styleId}"/>`);
	if (opts.keepNext) parts.push('<w:keepNext/><w:keepLines/>');
	if (opts.pageBreakBefore) parts.push('<w:pageBreakBefore/>');
	if (opts.numPrXml) parts.push(opts.numPrXml);
	if (dir === 'rtl') parts.push('<w:bidi/>');
	else parts.push('<w:bidi w:val="0"/>');

	const lineVal = Math.round((settings.lineSpacing || 1.4) * 240);
	const defaultAfterTwips = Math.round(Math.max(0, settings.paragraphSpacingAfterPt ?? 6) * 20);
	const before = opts.spaceBefore ?? 0;
	const after = opts.spaceAfter ?? defaultAfterTwips;
	parts.push(`<w:spacing w:before="${before}" w:after="${after}" w:line="${lineVal}" w:lineRule="auto"/>`);

	if (opts.indXml) parts.push(opts.indXml);

	const align = opts.align ?? (settings.justifyText ? 'both' : 'start');
	parts.push(`<w:jc w:val="${align}"/>`);

	return `<w:pPr>${parts.join('')}</w:pPr>`;
}

function isTableBackedBlock(b: BlockNode): boolean {
	return b.type === 'table' || b.type === 'callout' || b.type === 'blockquote' || b.type === 'code';
}

function renderBlocks(blocks: BlockNode[], state: BuildState, inContainer = false): string {
	let xml = '';

	for (let bi = 0; bi < blocks.length; bi++) {
		const block = blocks[bi];
		// Prevent Word from merging two immediately adjacent <w:tbl> blocks
		if (bi > 0 && isTableBackedBlock(blocks[bi - 1]) && isTableBackedBlock(block)) {
			xml += '<w:p><w:pPr><w:spacing w:before="0" w:after="40" w:line="120" w:lineRule="exact"/></w:pPr></w:p>';
		}
		switch (block.type) {
			case 'heading': {
				const styleId = `Heading${block.level}`;
				const sizes: Record<number, number> = {
					1: state.settings.bodyFontSize + 6,
					2: state.settings.bodyFontSize + 4,
					3: state.settings.bodyFontSize + 2.5,
					4: state.settings.bodyFontSize + 1.5,
					5: state.settings.bodyFontSize + 0.5,
					6: state.settings.bodyFontSize,
				};
				const primaryHeadingColor = sanitizeHexColor(state.settings.headingColor, '1E3A5F');
				const pPr = buildParagraphPropsXml(state.settings, block.direction, {
					styleId,
					align: 'start',
					spaceBefore: block.level === 1 ? 260 : 200,
					spaceAfter: 100,
					keepNext: true,
					pageBreakBefore: !inContainer && block.level === 1 && bi > 0 && Boolean(state.settings.pageBreakBeforeH1),
				});
				const runs = renderInlines(block.children, block.direction, state, {
					bold: true,
					fontSizePt: sizes[block.level],
					color: block.level <= 2 ? primaryHeadingColor : '1E293B',
				});
				const bmId = state.nextBookmarkId++;
				const bmName = `_Toc${100000 + bmId}`;
				const plainHeading = extractPlainTextFromInlines(block.children);
				if (plainHeading) {
					state.tocEntries.push({ level: block.level, text: plainHeading, bookmarkName: bmName });
				}
				xml += `<w:p>${pPr}<w:bookmarkStart w:id="${bmId}" w:name="${bmName}"/>${runs}<w:bookmarkEnd w:id="${bmId}"/></w:p>`;
				break;
			}

			case 'paragraph': {
				let indXml: string | undefined;
				if (block.indentLevel && block.indentLevel > 0) {
					indXml = `<w:ind w:left="${block.indentLevel * 540}"/>`;
				} else if (!inContainer && state.settings.firstLineIndentMm > 0) {
					indXml = `<w:ind w:firstLine="${mmToTwips(state.settings.firstLineIndentMm)}"/>`;
				}
				const paraAfterTwips = Math.round(Math.max(0, state.settings.paragraphSpacingAfterPt ?? 6) * 20);
				const pPr = buildParagraphPropsXml(state.settings, block.direction, {
					spaceAfter: inContainer ? Math.min(60, paraAfterTwips) : paraAfterTwips,
					indXml,
				});
				const runs = renderInlines(block.children, block.direction, state);
				xml += `<w:p>${pPr}${runs}</w:p>`;
				break;
			}

			case 'hr': {
				const pPr =
					`<w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CBD5E1"/></w:pBdr>` +
					`<w:spacing w:before="120" w:after="160"/></w:pPr>`;
				xml += `<w:p>${pPr}</w:p>`;
				break;
			}

			case 'image': {
				const resolved = state.resolvedImages.get(block.image.id);
				const pPr = `<w:pPr><w:spacing w:before="120" w:after="120"/><w:jc w:val="center"/></w:pPr>`;
				if (resolved) {
					xml += `<w:p>${pPr}${buildDrawingXml(state, resolved)}</w:p>`;
				} else {
					const fallback = `[تصویر یافت نشد: ${block.image.source}]`;
					const rPr = buildRunPropsXml(state.settings, state.doc.direction, {
						italic: true,
						color: '94A3B8',
					});
					xml += `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(fallback)}</w:t></w:r></w:p>`;
				}
				break;
			}

			case 'code': {
				const codeLines = block.code.split('\n');
				const cellInner = codeLines
					.map((line) => {
						const rPr = buildRunPropsXml(state.settings, 'ltr', {}, true);
						return (
							`<w:p><w:pPr><w:bidi w:val="0"/>` +
							`<w:spacing w:before="0" w:after="20" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>` +
							`<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(line || ' ')}</w:t></w:r></w:p>`
						);
					})
					.join('');

				xml +=
					`<w:tbl><w:tblPr><w:tblW w:w="${state.contentWidthTwips}" w:type="dxa"/>` +
					`<w:tblBorders>` +
					`<w:top w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>` +
					`<w:left w:val="single" w:sz="12" w:space="0" w:color="64748B"/>` +
					`<w:bottom w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>` +
					`<w:right w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>` +
					`</w:tblBorders>` +
					`<w:tblCellMar><w:top w:w="100" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/>` +
					`<w:left w:w="160" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tblCellMar>` +
					`</w:tblPr><w:tblGrid><w:gridCol w:w="${state.contentWidthTwips}"/></w:tblGrid>` +
					`<w:tr><w:tc><w:tcPr><w:tcW w:w="${state.contentWidthTwips}" w:type="dxa"/>` +
					`<w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/></w:tcPr>${cellInner}</w:tc></w:tr></w:tbl>`;
				break;
			}

			case 'blockquote': {
				// Single-cell wrapper omits <w:bidiVisual/> so physical right border always stays on the RIGHT in RTL
				const isRtl = block.direction === 'rtl';
				const accentSide = 'left';
				const otherSide = 'right';
				const inner = renderBlocks(block.children, state, true) || '<w:p/>';
				xml +=
					`<w:tbl><w:tblPr>${isRtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${state.contentWidthTwips}" w:type="dxa"/>` +
					`<w:tblBorders>` +
					`<w:top w:val="none"/><w:bottom w:val="none"/>` +
					`<w:${accentSide} w:val="single" w:sz="18" w:space="0" w:color="94A3B8"/>` +
					`<w:${otherSide} w:val="none"/>` +
					`</w:tblBorders>` +
					`<w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/>` +
					`<w:left w:w="180" w:type="dxa"/><w:right w:w="180" w:type="dxa"/></w:tblCellMar>` +
					`</w:tblPr><w:tblGrid><w:gridCol w:w="${state.contentWidthTwips}"/></w:tblGrid>` +
					`<w:tr><w:tc><w:tcPr><w:tcW w:w="${state.contentWidthTwips}" w:type="dxa"/>` +
					`<w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/></w:tcPr>${inner}</w:tc></w:tr></w:tbl>`;
				break;
			}

			case 'callout': {
				// Single-cell wrapper omits <w:bidiVisual/> so thick colored border is always physically on the RIGHT in RTL
				const style = CALLOUT_STYLES[block.calloutType] || CALLOUT_STYLES.note;
				const isRtl = block.direction === 'rtl';
				const accentSide = 'left';
				const otherSide = 'right';

				const titlePPr = buildParagraphPropsXml(state.settings, block.direction, {
					align: 'start',
					spaceBefore: 0,
					spaceAfter: 60,
					keepNext: true,
				});
				const titleRuns =
					block.title.length > 0
						? renderInlines(block.title, block.direction, state, {
								bold: true,
								color: style.titleColor,
						  })
						: `<w:r>${buildRunPropsXml(state.settings, block.direction, {
								bold: true,
								color: style.titleColor,
						  })}<w:t xml:space="preserve">${escapeXml(isRtl ? style.labelFa : style.labelEn)}</w:t></w:r>`;

				const bodyXml = renderBlocks(block.children, state, true);
				const cellInner = `<w:p>${titlePPr}${titleRuns}</w:p>${bodyXml}`;

				xml +=
					`<w:tbl><w:tblPr>${isRtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${state.contentWidthTwips}" w:type="dxa"/>` +
					`<w:tblBorders>` +
					`<w:top w:val="single" w:sz="4" w:space="0" w:color="${style.border}"/>` +
					`<w:bottom w:val="single" w:sz="4" w:space="0" w:color="${style.border}"/>` +
					`<w:${accentSide} w:val="single" w:sz="24" w:space="0" w:color="${style.border}"/>` +
					`<w:${otherSide} w:val="single" w:sz="4" w:space="0" w:color="${style.border}"/>` +
					`</w:tblBorders>` +
					`<w:tblCellMar><w:top w:w="120" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/>` +
					`<w:left w:w="180" w:type="dxa"/><w:right w:w="180" w:type="dxa"/></w:tblCellMar>` +
					`</w:tblPr><w:tblGrid><w:gridCol w:w="${state.contentWidthTwips}"/></w:tblGrid>` +
					`<w:tr><w:tc><w:tcPr><w:tcW w:w="${state.contentWidthTwips}" w:type="dxa"/>` +
					`<w:shd w:val="clear" w:color="auto" w:fill="${style.fill}"/></w:tcPr>${cellInner}</w:tc></w:tr></w:tbl>`;
				break;
			}

			case 'list': {
				// Allocate a fresh numId for ordered items in this list so each numbered list restarts at 1
				let blockOrderedNumId: number | null = null;
				if (block.items.some((it) => it.ordered && it.checked === undefined)) {
					blockOrderedNumId = state.nextOrderedNumId++;
					state.orderedNumIds.push(blockOrderedNumId);
				}
				for (const item of block.items) {
					const isTask = item.checked !== undefined;
					const numId = isTask ? null : item.ordered ? blockOrderedNumId : 1;
					const level = Math.min(8, Math.max(0, item.indent));

					const pPr = buildParagraphPropsXml(state.settings, item.direction, {
						styleId: 'ListParagraph',
						align: 'start',
						spaceBefore: 0,
						spaceAfter: 60,
						numPrXml: numId ? `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${numId}"/></w:numPr>` : undefined,
						indXml: isTask ? `<w:ind w:left="${540 * (level + 1)}" w:hanging="280"/>` : undefined,
					});

					let prefixXml = '';
					if (isTask) {
						const glyph = item.checked ? '☑ ' : '☐ ';
						const rPr = buildRunPropsXml(state.settings, item.direction, {
							color: item.checked ? '16A34A' : '64748B',
						});
						prefixXml = `<w:r>${rPr}<w:t xml:space="preserve">${glyph}</w:t></w:r>`;
					}

					const runs = renderInlines(item.children, item.direction, state);
					xml += `<w:p>${pPr}${prefixXml}${runs}</w:p>`;
				}
				break;
			}

			case 'table': {
				const colCount = Math.max(1, block.headers.length);
				const colWidth = Math.floor(state.contentWidthTwips / colCount);
				const isRtl = block.direction === 'rtl';

				const mapAlign = (a?: TableAlignment): 'left' | 'center' | 'right' => {
					if (a === 'center') return 'center';
					if (a === 'left') return 'left';
					if (a === 'right') return 'right';
					return 'left';
				};

				const gridCols = Array.from({ length: colCount }, () => `<w:gridCol w:w="${colWidth}"/>`).join('');

				const renderCell = (cellInlines: InlineNode[], colIdx: number, isHeader: boolean): string => {
					const align = mapAlign(block.alignments[colIdx]);
					const pPr = buildParagraphPropsXml(state.settings, block.direction, {
						align,
						spaceBefore: 20,
						spaceAfter: 20,
					});
					const runs = renderInlines(cellInlines, block.direction, state, {
						bold: isHeader,
						color: isHeader ? '0F172A' : undefined,
					});
					const shd = isHeader ? `<w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/>` : '';
					// ECMA-376 CT_Tc always requires at least one <w:p> inside <w:tc>
					return (
						`<w:tc><w:tcPr><w:tcW w:w="${colWidth}" w:type="dxa"/>${shd}</w:tcPr>` +
						`<w:p>${pPr}${runs}</w:p></w:tc>`
					);
				};

				const headerRow =
					`<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>` +
					block.headers.map((h, idx) => renderCell(h, idx, true)).join('') +
					`</w:tr>`;

				const bodyRows = block.rows
					.map(
						(row) =>
							`<w:tr><w:trPr><w:cantSplit/></w:trPr>` +
							row.map((cell, idx) => renderCell(cell, idx, false)).join('') +
							`</w:tr>`,
					)
					.join('');

				// Strict ECMA-376 CT_TblPr order: bidiVisual BEFORE tblW!
				xml +=
					`<w:tbl><w:tblPr>` +
					`${isRtl ? '<w:bidiVisual/>' : ''}` +
					`<w:tblW w:w="${state.contentWidthTwips}" w:type="dxa"/>` +
					`<w:tblBorders>` +
					`<w:top w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>` +
					`<w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
					`<w:bottom w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>` +
					`<w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
					`<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
					`<w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
					`</w:tblBorders>` +
					`<w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/>` +
					`<w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar>` +
					`</w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>${headerRow}${bodyRows}</w:tbl>`;
				break;
			}
		}
	}

	// ECMA-376 requires a trailing <w:p> if a container or body ends with a <w:tbl>
	if (blocks.length > 0 && isTableBackedBlock(blocks[blocks.length - 1])) {
		xml += '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="120" w:lineRule="exact"/></w:pPr></w:p>';
	}

	return xml;
}

// ============================================================================
// OOXML Parts Builders (Footnotes, Styles, Numbering, Header/Footer, Settings)
// ============================================================================

function buildFootnotesXml(footnotes: FootnoteDef[], state: BuildState): string {
	const sepRtl = state.settings.footnoteSeparatorRtl && state.doc.direction === 'rtl';
	const sepPPr = sepRtl
		? `<w:pPr><w:bidi/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>`
		: `<w:pPr><w:bidi w:val="0"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>`;

	const parts: string[] = [
		`<w:footnote w:type="separator" w:id="-1"><w:p>${sepPPr}<w:r><w:separator/></w:r></w:p></w:footnote>`,
		`<w:footnote w:type="continuationSeparator" w:id="0"><w:p>${sepPPr}<w:r><w:continuationSeparator/></w:r></w:p></w:footnote>`,
	];

	for (const fn of footnotes) {
		const paraXml = fn.paragraphs
			.map((para, idx) => {
				const pPr = buildParagraphPropsXml(state.settings, para.direction, {
					styleId: 'FootnoteText',
					align: state.settings.justifyText ? 'both' : 'left',
					spaceBefore: 0,
					spaceAfter: 40,
				});
				const refPrefix =
					idx === 0
						? `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/><w:vertAlign w:val="superscript"/>` +
						  `${para.direction === 'rtl' ? '<w:rtl/>' : '<w:rtl w:val="0"/>'}</w:rPr><w:footnoteRef/></w:r>` +
						  `<w:r>${buildRunPropsXml(state.settings, para.direction, { inFootnote: true })}` +
						  `<w:t xml:space="preserve"> </w:t></w:r>`
						: '';
				const runs = renderInlines(para.children, para.direction, state, { inFootnote: true });
				return `<w:p>${pPr}${refPrefix}${runs}</w:p>`;
			})
			.join('');

		parts.push(`<w:footnote w:id="${fn.id}">${paraXml}</w:footnote>`);
	}

	return `${XML_DECL}\n<w:footnotes xmlns:w="${NS_W}" xmlns:r="${NS_R}">${parts.join('')}</w:footnotes>`;
}

function buildStylesXml(settings: ParsiDocxSettings, docDir: TextDirection, contentWidthTwips: number): string {
	const pf = escapeXml(settings.persianFont || 'B Nazanin');
	const lf = escapeXml(settings.latinFont || 'Calibri');
	const bodyHalfPt = ptToHalfPt(settings.bodyFontSize);
	const fnHalfPt = ptToHalfPt(settings.footnoteFontSize);
	const lineVal = Math.round((settings.lineSpacing || 1.4) * 240);
	const defaultAfterTwips = Math.round(Math.max(0, settings.paragraphSpacingAfterPt ?? 6) * 20);
	const primaryHeadingColor = sanitizeHexColor(settings.headingColor, '1E3A5F');
	const bidiTag = docDir === 'rtl' ? '<w:bidi/>' : '<w:bidi w:val="0"/>';
	const rtlRun = docDir === 'rtl' ? '<w:rtl/>' : '<w:rtl w:val="0"/>';
	const jcDefault = settings.justifyText ? 'both' : 'start';

	const headingDefs = [1, 2, 3, 4, 5, 6]
		.map((lvl) => {
			const extra = [6, 4, 2.5, 1.5, 0.5, 0][lvl - 1];
			const sz = ptToHalfPt(settings.bodyFontSize + extra);
			const hColor = lvl <= 2 ? primaryHeadingColor : '1E293B';
			return (
				`<w:style w:type="paragraph" w:styleId="Heading${lvl}">` +
				`<w:name w:val="heading ${lvl}"/>` +
				`<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>` +
				`<w:qFormat/>` +
				`<w:pPr><w:keepNext/><w:keepLines/>${bidiTag}<w:outlineLvl w:val="${lvl - 1}"/></w:pPr>` +
				`<w:rPr><w:b/><w:bCs/><w:color w:val="${hColor}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>${rtlRun}</w:rPr>` +
				`</w:style>`
			);
		})
		.join('');


	const tocLevelDefs = [1, 2, 3, 4]
		.map((lvl) => {
			const indLeft = (lvl - 1) * 360;
			const szPt = lvl === 1 ? settings.bodyFontSize : lvl === 2 ? Math.max(9.5, settings.bodyFontSize - 0.5) : Math.max(9, settings.bodyFontSize - 1.5);
			const szHalf = ptToHalfPt(szPt);
			const col = lvl === 1 ? primaryHeadingColor : lvl === 2 ? '1E293B' : '475569';
			const boldTag = lvl === 1 ? '<w:b/><w:bCs/>' : '';
			const beforeSp = lvl === 1 ? 140 : 40;
			const afterSp = lvl === 1 ? 60 : 40;
			const indTag = indLeft > 0 ? `<w:ind w:left="${indLeft}"/>` : '';
			return (
				`<w:style w:type="paragraph" w:styleId="TOC${lvl}">` +
				`<w:name w:val="toc ${lvl}"/>` +
				`<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>` +
				`<w:pPr>${bidiTag}<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${contentWidthTwips}"/></w:tabs>` +
				`<w:spacing w:before="${beforeSp}" w:after="${afterSp}" w:line="${lineVal}" w:lineRule="auto"/>${indTag}<w:jc w:val="start"/></w:pPr>` +
				`<w:rPr><w:rFonts w:ascii="${lf}" w:hAnsi="${lf}" w:cs="${pf}" w:eastAsia="${lf}"/>` +
				`${boldTag}<w:color w:val="${col}"/><w:sz w:val="${szHalf}"/><w:szCs w:val="${szHalf}"/>${rtlRun}</w:rPr>` +
				`</w:style>`
			);
		})
		.join('');

	const tocHeadingStyle =
		`<w:style w:type="paragraph" w:styleId="TOCHeading">` +
		`<w:name w:val="TOC Heading"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>` +
		`<w:pPr><w:keepNext/><w:keepLines/>${bidiTag}` +
		`<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="${primaryHeadingColor}"/></w:pBdr>` +
		`<w:spacing w:before="120" w:after="200"/><w:jc w:val="start"/></w:pPr>` +
		`<w:rPr><w:rFonts w:ascii="${lf}" w:hAnsi="${lf}" w:cs="${pf}" w:eastAsia="${lf}"/>` +
		`<w:b/><w:bCs/><w:color w:val="${primaryHeadingColor}"/><w:sz w:val="${ptToHalfPt(settings.bodyFontSize + 5)}"/><w:szCs w:val="${ptToHalfPt(settings.bodyFontSize + 5)}"/>${rtlRun}</w:rPr>` +
		`</w:style>`;

	return (
		`${XML_DECL}\n<w:styles xmlns:w="${NS_W}">` +
		`<w:docDefaults><w:rPrDefault><w:rPr>` +
		`<w:rFonts w:ascii="${lf}" w:hAnsi="${lf}" w:cs="${pf}" w:eastAsia="${lf}"/>` +
		`<w:sz w:val="${bodyHalfPt}"/><w:szCs w:val="${bodyHalfPt}"/>` +
		`<w:lang w:val="en-US" w:bidi="fa-IR"/>` +
		`</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>` +
		`${bidiTag}<w:spacing w:after="${defaultAfterTwips}" w:line="${lineVal}" w:lineRule="auto"/><w:jc w:val="${jcDefault}"/>` +
		`</w:pPr></w:pPrDefault></w:docDefaults>` +
		`<w:style w:type="paragraph" w:default="1" w:styleId="Normal">` +
		`<w:name w:val="Normal"/><w:qFormat/></w:style>` +
		headingDefs +
		tocHeadingStyle +
		tocLevelDefs +
		`<w:style w:type="paragraph" w:styleId="FootnoteText">` +
		`<w:name w:val="footnote text"/><w:basedOn w:val="Normal"/>` +
		`<w:pPr>${bidiTag}<w:spacing w:after="40" w:line="260" w:lineRule="auto"/></w:pPr>` +
		`<w:rPr><w:rFonts w:ascii="${lf}" w:hAnsi="${lf}" w:cs="${pf}"/>` +
		`<w:sz w:val="${fnHalfPt}"/><w:szCs w:val="${fnHalfPt}"/>${rtlRun}</w:rPr>` +
		`</w:style>` +
		`<w:style w:type="paragraph" w:styleId="ListParagraph">` +
		`<w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/>` +
		`<w:pPr>${bidiTag}<w:spacing w:after="60" w:line="${lineVal}" w:lineRule="auto"/><w:jc w:val="start"/></w:pPr>` +
		`</w:style>` +
		`<w:style w:type="character" w:styleId="FootnoteReference">` +
		`<w:name w:val="footnote reference"/>` +
		`<w:rPr><w:vertAlign w:val="superscript"/></w:rPr>` +
		`</w:style>` +
		`</w:styles>`
	);
}

function buildNumberingXml(settings: ParsiDocxSettings, orderedNumIds: number[]): string {
	const pf = escapeXml(settings.persianFont || 'B Nazanin');
	const lf = escapeXml(settings.latinFont || 'Calibri');

	const bulletLevels = [0, 1, 2, 3, 4, 5, 6, 7, 8]
		.map((lvl) => {
			const glyph = ['•', '◦', '▪'][lvl % 3];
			const left = 720 * (lvl + 1);
			return (
				`<w:lvl w:ilvl="${lvl}">` +
				`<w:start w:val="1"/>` +
				`<w:numFmt w:val="bullet"/>` +
				`<w:suff w:val="tab"/>` +
				`<w:lvlText w:val="${glyph}"/>` +
				`<w:lvlJc w:val="left"/>` +
				`<w:pPr><w:tabs><w:tab w:val="num" w:pos="${left}"/></w:tabs><w:ind w:left="${left}" w:hanging="360"/></w:pPr>` +
				`<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr>` +
				`</w:lvl>`
			);
		})
		.join('');

	const decimalLevels = [0, 1, 2, 3, 4, 5, 6, 7, 8]
		.map((lvl) => {
			const left = 720 * (lvl + 1);
			return (
				`<w:lvl w:ilvl="${lvl}">` +
				`<w:start w:val="1"/>` +
				`<w:numFmt w:val="decimal"/>` +
				`<w:suff w:val="tab"/>` +
				`<w:lvlText w:val="%${lvl + 1}."/>` +
				`<w:lvlJc w:val="left"/>` +
				`<w:pPr><w:tabs><w:tab w:val="num" w:pos="${left}"/></w:tabs><w:ind w:left="${left}" w:hanging="360"/></w:pPr>` +
				`<w:rPr><w:rFonts w:ascii="${lf}" w:hAnsi="${lf}" w:cs="${pf}"/></w:rPr>` +
				`</w:lvl>`
			);
		})
		.join('');

	const orderedNums = (orderedNumIds.length > 0 ? orderedNumIds : [2])
		.map(
			(id) =>
				`<w:num w:numId="${id}"><w:abstractNumId w:val="1"/>` +
				`<w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`,
		)
		.join('');

	return (
		`${XML_DECL}\n<w:numbering xmlns:w="${NS_W}">` +
		`<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${bulletLevels}</w:abstractNum>` +
		`<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${decimalLevels}</w:abstractNum>` +
		`<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>` +
		`${orderedNums}` +
		`</w:numbering>`
	);
}

function extractPlainTextFromInlines(nodes: InlineNode[]): string {
	let out = '';
	for (const n of nodes) {
		if (n.type === 'text') out += n.text;
		else if (n.type === 'inlineCode') out += n.code;
		else if ('children' in n && Array.isArray(n.children)) {
			out += extractPlainTextFromInlines(n.children);
		}
	}
	return out.trim();
}

function findFirstHeadingText(blocks: BlockNode[], level: 1 | 2): string | null {
	for (const b of blocks) {
		if (b.type === 'heading' && b.level === level) {
			const txt = extractPlainTextFromInlines(b.children);
			if (txt) return txt;
		}
	}
	return null;
}

function buildWordFieldXml(instr: string, fallbackText: string, rPr: string): string {
	return (
		`<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>` +
		`<w:r>${rPr}<w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r>` +
		`<w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>` +
		`<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(fallbackText)}</w:t></w:r>` +
		`<w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`
	);
}

function buildPageNumberRunsXml(settings: ParsiDocxSettings, docDir: TextDirection, rPr: string): string {
	let runs = buildWordFieldXml('PAGE', docDir === 'rtl' ? '۱' : '1', rPr);
	if (settings.pageNumberFormat === 'pageOfTotal') {
		const ofLabel = docDir === 'rtl' ? ' از ' : ' / ';
		runs +=
			`<w:r>${rPr}<w:t xml:space="preserve">${ofLabel}</w:t></w:r>` +
			buildWordFieldXml('NUMPAGES', docDir === 'rtl' ? '۱' : '1', rPr);
	}
	return runs;
}

interface HeaderContext {
	settings: ParsiDocxSettings;
	docDir: TextDirection;
	contentWidthTwips: number;
	firstH1: string | null;
	firstH2: string | null;
	docTitle: string;
	sectionTitle?: string;
}

interface BookSection {
	title: string;
	firstH1: string | null;
	firstH2: string | null;
	blocks: BlockNode[];
}

function splitBlocksIntoBookSections(blocks: BlockNode[], fallbackTitle: string): BookSection[] {
	const sections: BookSection[] = [];
	let currentBlocks: BlockNode[] = [];
	let currentTitle = fallbackTitle;
	let currentH1: string | null = null;

	for (const block of blocks) {
		if (block.type === 'heading' && block.level === 1) {
			const h1Text = extractPlainTextFromInlines(block.children) || fallbackTitle;
			if (currentBlocks.length > 0) {
				sections.push({
					title: currentTitle,
					firstH1: currentH1,
					firstH2: findFirstHeadingText(currentBlocks, 2),
					blocks: currentBlocks,
				});
				currentBlocks = [];
			}
			currentTitle = h1Text;
			currentH1 = h1Text;
			currentBlocks.push(block);
		} else {
			currentBlocks.push(block);
		}
	}

	if (currentBlocks.length > 0 || sections.length === 0) {
		sections.push({
			title: currentTitle,
			firstH1: currentH1,
			firstH2: findFirstHeadingText(currentBlocks, 2),
			blocks: currentBlocks,
		});
	}

	return sections;
}

function buildEmptyHeaderXml(docDir: TextDirection): string {
	const bidi = docDir === 'rtl' ? '<w:bidi/>' : '<w:bidi w:val="0"/>';
	return `${XML_DECL}
<w:hdr xmlns:w="${NS_W}"><w:p><w:pPr>${bidi}<w:spacing w:before="0" w:after="0"/></w:pPr></w:p></w:hdr>`;
}

function buildProfessionalHeaderXml(ctx: HeaderContext, variant: 'default' | 'even'): string {
	const { settings, docDir, contentWidthTwips, firstH1, firstH2, docTitle } = ctx;
	const isRtl = docDir === 'rtl';
	const bidiTag = isRtl ? '<w:bidi/>' : '<w:bidi w:val="0"/>';
	const style = settings.headerStyle || 'off';
	const hdrFontSize = Math.max(8.5, settings.bodyFontSize - 2.5);
	const primaryHex = sanitizeHexColor(settings.headingColor, '1E3A5F');

	const rPrNormal = buildRunPropsXml(settings, docDir, { color: '475569', fontSizePt: hdrFontSize });
	const rPrBold = buildRunPropsXml(settings, docDir, { bold: true, color: primaryHex, fontSizePt: hdrFontSize });
	const rPrMuted = buildRunPropsXml(settings, docDir, { color: '94A3B8', fontSizePt: hdrFontSize });
	const rPrPage = buildRunPropsXml(settings, docDir, {
		bold: style === 'modern-accent',
		color: style === 'modern-accent' ? primaryHex : '334155',
		fontSizePt: hdrFontSize,
	});

	// Legacy / Simple mode
	if (style === 'off') {
		const staticText = settings.headerText.trim();
		const pPr = `<w:pPr>${bidiTag}<w:jc w:val="center"/></w:pPr>`;
		return (
			`${XML_DECL}
<w:hdr xmlns:w="${NS_W}">` +
			`<w:p>${pPr}<w:r>${rPrNormal}<w:t xml:space="preserve">${escapeXml(staticText)}</w:t></w:r></w:p>` +
			`</w:hdr>`
		);
	}

	const useH1 = Boolean(settings.headerShowH1) && firstH1 !== null;
	const useH2 = Boolean(settings.headerShowH2) && firstH2 !== null;
	const staticTitle = settings.headerText.trim();
	const sepGlyph = isRtl ? '  ‹  ' : '  ›  ';

	const h1Runs =
		settings.headerShowH1 && firstH1 !== null
			? ctx.sectionTitle
				? `<w:r>${rPrBold}<w:t xml:space="preserve">${escapeXml(ctx.sectionTitle)}</w:t></w:r>`
				: buildWordFieldXml('STYLEREF 1', firstH1, rPrBold)
			: '';
	const h2Runs =
		settings.headerShowH2 && firstH2 !== null
			? buildWordFieldXml('STYLEREF 2', firstH2, rPrNormal)
			: '';
	const staticRuns = staticTitle
		? `<w:r>${rPrBold}<w:t xml:space="preserve">${escapeXml(staticTitle)}</w:t></w:r>`
		: '';
	const fallbackTitleRuns = `<w:r>${rPrBold}<w:t xml:space="preserve">${escapeXml(docTitle)}</w:t></w:r>`;

	// Build combined title runs for classic / minimal
	const buildCombinedTitleRuns = (): string => {
		if (useH1 && useH2) {
			return `${h1Runs}<w:r>${rPrMuted}<w:t xml:space="preserve">${sepGlyph}</w:t></w:r>${h2Runs}`;
		}
		if (useH1) {
			return staticRuns
				? `${staticRuns}<w:r>${rPrMuted}<w:t xml:space="preserve">${sepGlyph}</w:t></w:r>${h1Runs}`
				: h1Runs;
		}
		if (useH2) {
			return staticRuns
				? `${staticRuns}<w:r>${rPrMuted}<w:t xml:space="preserve">${sepGlyph}</w:t></w:r>${h2Runs}`
				: h2Runs;
		}
		return staticRuns || fallbackTitleRuns;
	};

	const pageRuns = settings.headerShowPageNumber ? buildPageNumberRunsXml(settings, docDir, rPrPage) : '';

	// Minimal Centered Style
	if (style === 'minimal-center') {
		let runs = buildCombinedTitleRuns();
		if (pageRuns) {
			runs += `<w:r>${rPrMuted}<w:t xml:space="preserve">   |   </w:t></w:r>${pageRuns}`;
		}
		const pPr =
			`<w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="CBD5E1"/></w:pBdr>` +
			`${bidiTag}<w:spacing w:before="0" w:after="60"/><w:jc w:val="center"/></w:pPr>`;
		return `${XML_DECL}
<w:hdr xmlns:w="${NS_W}"><w:p>${pPr}${runs}</w:p></w:hdr>`;
	}

	// Modern Accent Style (3-column tinted bar when both H1 & H2 exist, else 2-column)
	if (style === 'modern-accent') {
		const useThreeCols = useH1 && useH2;
		const colWidths = useThreeCols
			? [
					Math.round(contentWidthTwips * 0.42),
					Math.round(contentWidthTwips * 0.40),
					contentWidthTwips - Math.round(contentWidthTwips * 0.42) - Math.round(contentWidthTwips * 0.40),
			  ]
			: [Math.round(contentWidthTwips * 0.78), contentWidthTwips - Math.round(contentWidthTwips * 0.78)];

		const makeCell = (w: number, align: 'start' | 'center' | 'end', cellRuns: string): string =>
			`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>` +
			`<w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/><w:vAlign w:val="center"/></w:tcPr>` +
			`<w:p><w:pPr>${bidiTag}<w:spacing w:before="0" w:after="0"/><w:jc w:val="${align}"/></w:pPr>${cellRuns}</w:p></w:tc>`;

		const cells = useThreeCols
			? makeCell(colWidths[0], 'start', h1Runs) +
			  makeCell(colWidths[1], 'center', h2Runs) +
			  makeCell(colWidths[2], 'end', pageRuns)
			: makeCell(colWidths[0], 'start', buildCombinedTitleRuns()) +
			  makeCell(colWidths[1], 'end', pageRuns);

		const gridCols = colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join('');
		return (
			`${XML_DECL}
<w:hdr xmlns:w="${NS_W}">` +
			`<w:tbl><w:tblPr>${isRtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${contentWidthTwips}" w:type="dxa"/>` +
			`<w:tblBorders>` +
			`<w:top w:val="none"/><w:left w:val="none"/><w:right w:val="none"/>` +
			`<w:insideH w:val="none"/><w:insideV w:val="none"/>` +
			`<w:bottom w:val="single" w:sz="12" w:space="0" w:color="${primaryHex}"/>` +
			`</w:tblBorders>` +
			`<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/>` +
			`<w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar>` +
			`</w:tblPr><w:tblGrid>${gridCols}</w:tblGrid><w:tr>${cells}</w:tr></w:tbl>` +
			`<w:p><w:pPr>${bidiTag}<w:spacing w:before="0" w:after="0" w:line="40" w:lineRule="exact"/></w:pPr></w:p>` +
			`</w:hdr>`
		);
	}

	// Classic Book & Mirror Book (2-column borderless table with crisp bottom rule)
	const titleW = Math.round(contentWidthTwips * 0.78);
	const pageW = contentWidthTwips - titleW;

	let firstColW = titleW;
	let secondColW = pageW;
	let firstColAlign: 'start' | 'end' = 'start';
	let secondColAlign: 'start' | 'end' = 'end';
	let firstColRuns = '';
	let secondColRuns = '';

	if (style === 'mirror-book') {
		if (variant === 'even') {
			// Even page: Page number on START (outer corner), Book/Part title on END (inner/spine side)
			firstColW = pageW;
			secondColW = titleW;
			firstColAlign = 'start';
			secondColAlign = 'end';
			firstColRuns = pageRuns;
			secondColRuns = staticRuns || h1Runs || fallbackTitleRuns;
		} else {
			// Odd page: Section (H2) or Chapter (H1) on START, Page number on END (outer corner)
			firstColRuns = (useH1 && useH2) ? `${h1Runs}<w:r>${rPrMuted}<w:t xml:space="preserve">${sepGlyph}</w:t></w:r>${h2Runs}` : (h1Runs || h2Runs || staticRuns || fallbackTitleRuns);
			secondColRuns = pageRuns;
		}
	} else {
		// Classic Book: Part/Section on START, Page number on END
		firstColRuns = buildCombinedTitleRuns();
		secondColRuns = pageRuns;
	}

	const makeRuleCell = (w: number, align: 'start' | 'end', cellRuns: string): string =>
		`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:vAlign w:val="bottom"/></w:tcPr>` +
		`<w:p><w:pPr>${bidiTag}<w:spacing w:before="0" w:after="0"/><w:jc w:val="${align}"/></w:pPr>${cellRuns}</w:p></w:tc>`;

	return (
		`${XML_DECL}
<w:hdr xmlns:w="${NS_W}">` +
		`<w:tbl><w:tblPr>${isRtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${contentWidthTwips}" w:type="dxa"/>` +
		`<w:tblBorders>` +
		`<w:top w:val="none"/><w:left w:val="none"/><w:right w:val="none"/>` +
		`<w:insideH w:val="none"/><w:insideV w:val="none"/>` +
		`<w:bottom w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>` +
		`</w:tblBorders>` +
		`<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/>` +
		`<w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>` +
		`</w:tblPr><w:tblGrid><w:gridCol w:w="${firstColW}"/><w:gridCol w:w="${secondColW}"/></w:tblGrid>` +
		`<w:tr>${makeRuleCell(firstColW, firstColAlign, firstColRuns)}${makeRuleCell(secondColW, secondColAlign, secondColRuns)}</w:tr></w:tbl>` +
		`<w:p><w:pPr>${bidiTag}<w:spacing w:before="0" w:after="0" w:line="40" w:lineRule="exact"/></w:pPr></w:p>` +
		`</w:hdr>`
	);
}

function buildFooterXml(settings: ParsiDocxSettings, docDir: TextDirection): string {
	const rPr = buildRunPropsXml(settings, docDir, { color: '64748B', fontSizePt: Math.max(8.5, settings.bodyFontSize - 2) });
	const pPr = `<w:pPr>${docDir === 'rtl' ? '<w:bidi/>' : ''}<w:jc w:val="center"/></w:pPr>`;
	let runs = '';

	if (settings.footerText.trim()) {
		runs += `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(settings.footerText.trim())}</w:t></w:r>`;
		if (settings.includePageNumbers) {
			runs += `<w:r>${rPr}<w:t xml:space="preserve">  —  </w:t></w:r>`;
		}
	}

	if (settings.includePageNumbers) {
		runs += buildPageNumberRunsXml(settings, docDir, rPr);
	}

	return `${XML_DECL}
<w:ftr xmlns:w="${NS_W}"><w:p>${pPr}${runs}</w:p></w:ftr>`;
}

function buildSettingsXml(settings: ParsiDocxSettings, hasFootnotes: boolean, hasEvenOddHeaders: boolean, hasDynamicFields: boolean): string {
	const numRestart = settings.footnoteNumbering === 'eachPage' ? '<w:numRestart w:val="eachPage"/>' : '';
	const fnPr = hasFootnotes
		? `<w:footnotePr>${numRestart}<w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr>`
		: '';
	const evenOdd = hasEvenOddHeaders ? '<w:evenAndOddHeaders/>' : '';
	const updateFields = hasDynamicFields ? '<w:updateFields w:val="true"/>' : '';
	return (
		`${XML_DECL}
<w:settings xmlns:w="${NS_W}">` +
		`<w:zoom w:percent="100"/>` +
		`${evenOdd}` +
		`${fnPr}` +
		`<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>` +
		`${updateFields}` +
		`</w:settings>`
	);
}

function buildRelsXml(rels: RelEntry[]): string {
	const items = rels
		.map(
			(r) =>
				`<Relationship Id="${escapeXml(r.id)}" Type="${escapeXml(r.type)}" Target="${escapeXml(r.target)}"` +
				`${r.targetMode ? ` TargetMode="${r.targetMode}"` : ''}/>`,
		)
		.join('');
	return `${XML_DECL}
<Relationships xmlns="${NS_RELS}">${items}</Relationships>`;
}

function buildContentTypesXml(
	headerPartNames: string[],
	hasFooter: boolean,
	hasFootnotes: boolean,
	mediaFiles: Array<{ ext: string; mime: string }>,
): string {
	const extMap = new Map<string, string>([
		['rels', 'application/vnd.openxmlformats-package.relationships+xml'],
		['xml', 'application/xml'],
	]);
	for (const m of mediaFiles) {
		if (!extMap.has(m.ext)) extMap.set(m.ext, m.mime);
	}

	const defaults = Array.from(extMap.entries())
		.map(([ext, mime]) => `<Default Extension="${escapeXml(ext)}" ContentType="${escapeXml(mime)}"/>`)
		.join('');

	const overrides: string[] = [
		`<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>`,
		`<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>`,
		`<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>`,
		`<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>`,
		`<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>`,
	];
	if (hasFootnotes) {
		overrides.push(
			`<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>`,
		);
	}
	for (const hName of headerPartNames) {
		overrides.push(
			`<Override PartName="/word/${hName}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>`,
		);
	}
	if (hasFooter) {
		overrides.push(
			`<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>`,
		);
	}

	return `${XML_DECL}
<Types xmlns="${NS_CT}">${defaults}${overrides.join('')}</Types>`;
}

function buildCorePropsXml(doc: ParsedDocument): string {
	const nowIso = new Date().toISOString();
	const title = escapeXml(doc.metadata.title || 'Obsidian Export');
	const author = escapeXml(doc.metadata.author || 'Parsi DOCX Exporter');
	return (
		`${XML_DECL}\n<cp:coreProperties ` +
		`xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
		`xmlns:dc="http://purl.org/dc/elements/1.1/" ` +
		`xmlns:dcterms="http://purl.org/dc/terms/" ` +
		`xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
		`<dc:title>${title}</dc:title><dc:creator>${author}</dc:creator>` +
		`<dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>` +
		`<dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>` +
		`</cp:coreProperties>`
	);
}

// ============================================================================
// Public Entry Point
// ============================================================================

function buildTocSdtXml(
	title: string,
	maxLevel: number,
	entries: Array<{ level: number; text: string; bookmarkName: string }>,
	state: BuildState,
	pageBreakBefore: boolean,
): string {
	const { settings, doc, contentWidthTwips } = state;
	const isRtl = doc.direction === 'rtl';
	const bidiTag = isRtl ? '<w:bidi/>' : '<w:bidi w:val="0"/>';
	const primaryHex = sanitizeHexColor(settings.headingColor, '1E3A5F');
	const filtered = entries.filter((e) => e.level <= maxLevel);
	const instr = `TOC \\o "1-${maxLevel}" \\h \\z \\u`;

	// Styled TOC Title Paragraph
	const titlePPr =
		`<w:pPr><w:pStyle w:val="TOCHeading"/><w:keepNext/><w:keepLines/>` +
		`${pageBreakBefore ? '<w:pageBreakBefore/>' : ''}` +
		`<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="${primaryHex}"/></w:pBdr>` +
		`${bidiTag}<w:spacing w:before="80" w:after="200"/><w:jc w:val="start"/></w:pPr>`;
	const titleRPr = buildRunPropsXml(settings, doc.direction, {
		bold: true,
		color: primaryHex,
		fontSizePt: settings.bodyFontSize + 5,
	});
	const titlePara = `<w:p>${titlePPr}<w:r>${titleRPr}<w:t xml:space="preserve">${escapeXml(title)}</w:t></w:r></w:p>`;

	const fieldOpen =
		`<w:r><w:fldChar w:fldCharType="begin"/></w:r>` +
		`<w:r><w:instrText xml:space="preserve"> ${escapeXml(instr)} </w:instrText></w:r>` +
		`<w:r><w:fldChar w:fldCharType="separate"/></w:r>`;
	const fieldClose = `<w:r><w:fldChar w:fldCharType="end"/></w:r>`;

	let bodyParas = '';
	if (filtered.length === 0) {
		bodyParas = `<w:p><w:pPr><w:pStyle w:val="TOC1"/>${bidiTag}</w:pPr>${fieldOpen}${fieldClose}</w:p>`;
	} else {
		filtered.forEach((entry, idx) => {
			const lvl = Math.min(4, Math.max(1, entry.level));
			const indLeft = (lvl - 1) * 360;
			const szPt =
				lvl === 1
					? settings.bodyFontSize
					: lvl === 2
					? Math.max(9.5, settings.bodyFontSize - 0.5)
					: Math.max(9, settings.bodyFontSize - 1.5);
			const col = lvl === 1 ? primaryHex : lvl === 2 ? '1E293B' : '475569';
			const beforeSp = lvl === 1 ? 130 : 35;
			const afterSp = lvl === 1 ? 55 : 35;
			const lineVal = Math.round((settings.lineSpacing || 1.4) * 240);

			const entryPPr =
				`<w:pPr><w:pStyle w:val="TOC${lvl}"/>` +
				`<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${contentWidthTwips}"/></w:tabs>` +
				`${bidiTag}<w:spacing w:before="${beforeSp}" w:after="${afterSp}" w:line="${lineVal}" w:lineRule="auto"/>` +
				`${indLeft > 0 ? `<w:ind w:left="${indLeft}"/>` : ''}` +
				`<w:jc w:val="start"/></w:pPr>`;

			const textRPr = buildRunPropsXml(settings, doc.direction, {
				bold: lvl === 1,
				color: col,
				fontSizePt: szPt,
			});
			const pageRPr = buildRunPropsXml(settings, doc.direction, {
				bold: lvl === 1,
				color: lvl === 1 ? primaryHex : '475569',
				fontSizePt: szPt,
			});

			const displayText = isRtl ? convertDigits(entry.text, settings.digitStyle) : entry.text;
			const pageRef = buildWordFieldXml(
				`PAGEREF ${entry.bookmarkName} \\h`,
				isRtl && settings.digitStyle === 'persian' ? '۱' : '1',
				pageRPr,
			);

			const hyperlinkXml =
				`<w:hyperlink w:anchor="${entry.bookmarkName}" w:history="1">` +
				`<w:r>${textRPr}<w:t xml:space="preserve">${escapeXml(displayText)}</w:t></w:r>` +
				`<w:r>${pageRPr}<w:tab/></w:r>` +
				`${pageRef}` +
				`</w:hyperlink>`;

			const prefix = idx === 0 ? fieldOpen : '';
			const suffix = idx === filtered.length - 1 ? fieldClose : '';
			bodyParas += `<w:p>${entryPPr}${prefix}${hyperlinkXml}${suffix}</w:p>`;
		});
	}

	return (
		`<w:sdt>` +
		`<w:sdtPr><w:docPartObj><w:docPartGallery w:val="Table of Contents"/><w:docPartUnique/></w:docPartObj></w:sdtPr>` +
		`<w:sdtContent>${titlePara}${bodyParas}</w:sdtContent>` +
		`</w:sdt>`
	);
}

export function buildDocxBuffer(
	doc: ParsedDocument,
	settings: ParsiDocxSettings,
	resolvedImages: Map<string, ResolvedImage> = new Map(),
): Uint8Array {
	const pageDim = PAGE_SIZES_MM[settings.pageSize] || PAGE_SIZES_MM.A4;
	const pageWidthTwips = mmToTwips(pageDim.widthMm);
	const pageHeightTwips = mmToTwips(pageDim.heightMm);
	const marginTwips = mmToTwips(Math.max(10, Math.min(50, settings.marginMm || 25)));
	const contentWidthTwips = Math.max(2000, pageWidthTwips - marginTwips * 2);

	const headerStyle = settings.headerStyle || 'off';
	const isProHeader = headerStyle !== 'off';
	const hasHeader = isProHeader || settings.headerText.trim().length > 0;
	const hasEvenOddHeaders = headerStyle === 'mirror-book';
	const hasDifferentFirstPage = isProHeader && Boolean(settings.headerDifferentFirstPage);
	const hasFooter = settings.footerText.trim().length > 0 || settings.includePageNumbers;
	const hasFootnotes = doc.footnotes.length > 0;
	const docTitle = doc.metadata.title || 'Document';

	// Split document into true Word Sections per H1 when bookSectionPerH1 is enabled
	const useBookSections = isProHeader && settings.bookSectionPerH1 !== false;
	const sections: BookSection[] = useBookSections
		? splitBlocksIntoBookSections(doc.blocks, docTitle)
		: [
				{
					title: findFirstHeadingText(doc.blocks, 1) || docTitle,
					firstH1: findFirstHeadingText(doc.blocks, 1),
					firstH2: findFirstHeadingText(doc.blocks, 2),
					blocks: doc.blocks,
				},
		  ];

	const docRels: RelEntry[] = [
		{ id: 'rId1', type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles', target: 'styles.xml' },
		{ id: 'rId2', type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering', target: 'numbering.xml' },
		{ id: 'rId3', type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings', target: 'settings.xml' },
	];

	let nextDocRelNum = 4;
	if (hasFootnotes) {
		docRels.push({
			id: `rId${nextDocRelNum++}`,
			type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes',
			target: 'footnotes.xml',
		});
	}

	let footerRelId = '';
	if (hasFooter) {
		footerRelId = `rId${nextDocRelNum++}`;
		docRels.push({
			id: footerRelId,
			type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer',
			target: 'footer1.xml',
		});
	}

	const headerPartNames: string[] = [];
	const headerFilesToWrite: Array<{ path: string; xml: string }> = [];

	// Shared empty first-page header when headerDifferentFirstPage is enabled
	let headerFirstRelId = '';
	if (hasDifferentFirstPage) {
		headerFirstRelId = `rId${nextDocRelNum++}`;
		const firstPart = 'header_first.xml';
		docRels.push({
			id: headerFirstRelId,
			type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header',
			target: firstPart,
		});
		headerPartNames.push(firstPart);
		headerFilesToWrite.push({ path: `word/${firstPart}`, xml: buildEmptyHeaderXml(doc.direction) });
	}

	// Allocate dedicated header XML file(s) for each section so every part has its own unique running header
	const sectionHeaderRels: Array<{ defaultRelId: string; evenRelId: string }> = [];
	for (let sIdx = 0; sIdx < sections.length; sIdx++) {
		const sec = sections[sIdx];
		let defaultRelId = '';
		let evenRelId = '';

		if (hasHeader) {
			const hCtx: HeaderContext = {
				settings,
				docDir: doc.direction,
				contentWidthTwips,
				firstH1: sec.firstH1 || sec.title,
				firstH2: sec.firstH2,
				docTitle,
				sectionTitle: useBookSections ? sec.title : undefined,
			};

			defaultRelId = `rId${nextDocRelNum++}`;
			const defName = `header${sIdx + 1}.xml`;
			docRels.push({
				id: defaultRelId,
				type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header',
				target: defName,
			});
			headerPartNames.push(defName);
			headerFilesToWrite.push({
				path: `word/${defName}`,
				xml: buildProfessionalHeaderXml(hCtx, 'default'),
			});

			if (hasEvenOddHeaders) {
				evenRelId = `rId${nextDocRelNum++}`;
				const evenName = `header${sIdx + 1}_even.xml`;
				docRels.push({
					id: evenRelId,
					type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header',
					target: evenName,
				});
				headerPartNames.push(evenName);
				headerFilesToWrite.push({
					path: `word/${evenName}`,
					xml: buildProfessionalHeaderXml(hCtx, 'even'),
				});
			}
		}
		sectionHeaderRels.push({ defaultRelId, evenRelId });
	}

	const state: BuildState = {
		doc,
		settings,
		resolvedImages,
		docRels,
		footnoteRels: [],
		nextDocRelNum,
		nextFnRelNum: 1,
		nextDrawingId: 1,
		nextBookmarkId: 1,
		tocEntries: [],
		nextOrderedNumId: 2,
		orderedNumIds: [],
		mediaFiles: [],
		imageRelCache: new Map(),
		contentWidthTwips,
		pageWidthTwips,
		pageHeightTwips,
		marginTwips,
	};

	const buildSectPrXml = (sIdx: number, forceNextPage = false): string => {
		const rels = sectionHeaderRels[sIdx];
		const parts: string[] = [];
		if (rels.defaultRelId) parts.push(`<w:headerReference w:type="default" r:id="${rels.defaultRelId}"/>`);
		if (rels.evenRelId) parts.push(`<w:headerReference w:type="even" r:id="${rels.evenRelId}"/>`);
		if (hasDifferentFirstPage && headerFirstRelId) {
			parts.push(`<w:headerReference w:type="first" r:id="${headerFirstRelId}"/>`);
		}
		if (hasFooter) {
			parts.push(`<w:footerReference w:type="default" r:id="${footerRelId}"/>`);
			if (hasEvenOddHeaders) parts.push(`<w:footerReference w:type="even" r:id="${footerRelId}"/>`);
			if (hasDifferentFirstPage) parts.push(`<w:footerReference w:type="first" r:id="${footerRelId}"/>`);
		}
		if (hasFootnotes && settings.footnoteNumbering === 'eachPage') {
			parts.push(`<w:footnotePr><w:numRestart w:val="eachPage"/></w:footnotePr>`);
		}
		// Sections after the first begin cleanly on a new page
		if (sIdx > 0 || forceNextPage) {
			parts.push('<w:type w:val="nextPage"/>');
		}
		parts.push(`<w:pgSz w:w="${pageWidthTwips}" w:h="${pageHeightTwips}"/>`);
		parts.push(
			`<w:pgMar w:top="${marginTwips}" w:right="${marginTwips}" w:bottom="${marginTwips}" w:left="${marginTwips}" w:header="720" w:footer="720" w:gutter="0"/>`,
		);
		if (hasDifferentFirstPage) {
			parts.push('<w:titlePg/>');
		}
		if (doc.direction === 'rtl') {
			parts.push('<w:bidi/>');
		}
		return `<w:sectPr>${parts.join('')}</w:sectPr>`;
	};

	// Render all content sections first so state.tocEntries collects every heading & bookmark
	const renderedSections: string[] = [];
	for (let sIdx = 0; sIdx < sections.length; sIdx++) {
		renderedSections.push(renderBlocks(sections[sIdx].blocks, state, false) || '<w:p/>');
	}

	// Build Brief and/or Detailed Native Word TOC in its own clean Front-Matter Section
	const tocMode = settings.tocMode || 'none';
	const hasToc = tocMode !== 'none' && state.tocEntries.length > 0;
	let tocFrontMatterXml = '';

	if (hasToc) {
		const isRtl = doc.direction === 'rtl';
		const briefTitle = isRtl ? 'فهرست اجمالی' : 'Brief Contents';
		const detailedTitle = isRtl ? 'فهرست تفصیلی' : 'Table of Contents';
		const briefMax = settings.tocBriefMaxLevel || 1;
		const detailedMax = settings.tocDetailedMaxLevel || 4;

		if (tocMode === 'brief' || tocMode === 'both') {
			tocFrontMatterXml += buildTocSdtXml(briefTitle, briefMax, state.tocEntries, state, false);
		}
		if (tocMode === 'detailed' || tocMode === 'both') {
			tocFrontMatterXml += buildTocSdtXml(
				detailedTitle,
				detailedMax,
				state.tocEntries,
				state,
				tocMode === 'both',
			);
		}

		// Dedicated header for TOC front-matter section
		let tocHdrRelId = '';
		if (hasHeader) {
			tocHdrRelId = `rId${state.nextDocRelNum++}`;
			const tocHdrName = 'header_toc.xml';
			state.docRels.push({
				id: tocHdrRelId,
				type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header',
				target: tocHdrName,
			});
			headerPartNames.push(tocHdrName);
			headerFilesToWrite.push({
				path: `word/${tocHdrName}`,
				xml: buildProfessionalHeaderXml(
					{
						settings,
						docDir: doc.direction,
						contentWidthTwips,
						firstH1: isRtl ? 'فهرست مطالب' : 'Table of Contents',
						firstH2: null,
						docTitle,
						sectionTitle: isRtl ? 'فهرست مطالب' : 'Table of Contents',
					},
					'default',
				),
			});
		}

		const tocSectParts: string[] = [];
		if (tocHdrRelId) {
			tocSectParts.push(`<w:headerReference w:type="default" r:id="${tocHdrRelId}"/>`);
			if (hasEvenOddHeaders) tocSectParts.push(`<w:headerReference w:type="even" r:id="${tocHdrRelId}"/>`);
			if (hasDifferentFirstPage && headerFirstRelId) {
				tocSectParts.push(`<w:headerReference w:type="first" r:id="${headerFirstRelId}"/>`);
			}
		}
		if (hasFooter) {
			tocSectParts.push(`<w:footerReference w:type="default" r:id="${footerRelId}"/>`);
			if (hasEvenOddHeaders) tocSectParts.push(`<w:footerReference w:type="even" r:id="${footerRelId}"/>`);
			if (hasDifferentFirstPage) tocSectParts.push(`<w:footerReference w:type="first" r:id="${footerRelId}"/>`);
		}
		tocSectParts.push(`<w:pgSz w:w="${pageWidthTwips}" w:h="${pageHeightTwips}"/>`);
		tocSectParts.push(
			`<w:pgMar w:top="${marginTwips}" w:right="${marginTwips}" w:bottom="${marginTwips}" w:left="${marginTwips}" w:header="720" w:footer="720" w:gutter="0"/>`,
		);
		if (hasDifferentFirstPage) tocSectParts.push('<w:titlePg/>');
		if (doc.direction === 'rtl') tocSectParts.push('<w:bidi/>');

		tocFrontMatterXml += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:sectPr>${tocSectParts.join('')}</w:sectPr></w:pPr></w:p>`;
	}

	// Assemble final body: [TOC Front-Matter Section] + Content Sections
	let fullBodyXml = tocFrontMatterXml;
	for (let sIdx = 0; sIdx < renderedSections.length; sIdx++) {
		fullBodyXml += renderedSections[sIdx];
		if (sIdx < renderedSections.length - 1) {
			fullBodyXml += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${buildSectPrXml(sIdx, sIdx === 0 && hasToc)}</w:pPr></w:p>`;
		}
	}
	const finalSectPrXml = buildSectPrXml(sections.length - 1, sections.length === 1 && hasToc);

	const footnotesXml = hasFootnotes ? buildFootnotesXml(doc.footnotes, state) : '';

	const documentXml =
		`${XML_DECL}\n<w:document xmlns:w="${NS_W}" xmlns:r="${NS_R}" xmlns:wp="${NS_WP}" xmlns:a="${NS_A}" xmlns:pic="${NS_PIC}">` +
		`<w:body>${fullBodyXml}${finalSectPrXml}</w:body></w:document>`;

	const rootRels: RelEntry[] = [
		{ id: 'rId1', type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument', target: 'word/document.xml' },
		{ id: 'rId2', type: 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', target: 'docProps/core.xml' },
	];

	const hasDynamicFields = isProHeader || settings.includePageNumbers || hasToc;

	const zip = new ZipWriter();
	zip.addFile('[Content_Types].xml', buildContentTypesXml(headerPartNames, hasFooter, hasFootnotes, state.mediaFiles));
	zip.addFile('_rels/.rels', buildRelsXml(rootRels));
	zip.addFile('docProps/core.xml', buildCorePropsXml(doc));
	zip.addFile('word/document.xml', documentXml);
	zip.addFile('word/_rels/document.xml.rels', buildRelsXml(state.docRels));
	zip.addFile('word/styles.xml', buildStylesXml(settings, doc.direction, contentWidthTwips));
	zip.addFile('word/numbering.xml', buildNumberingXml(settings, state.orderedNumIds));
	if (hasFootnotes) {
		zip.addFile('word/footnotes.xml', footnotesXml);
		if (state.footnoteRels.length > 0) {
			zip.addFile('word/_rels/footnotes.xml.rels', buildRelsXml(state.footnoteRels));
		}
	}
	zip.addFile('word/settings.xml', buildSettingsXml(settings, hasFootnotes, hasEvenOddHeaders, hasDynamicFields));
	for (const hf of headerFilesToWrite) {
		zip.addFile(hf.path, hf.xml);
	}
	if (hasFooter) zip.addFile('word/footer1.xml', buildFooterXml(settings, doc.direction));

	for (const media of state.mediaFiles) {
		zip.addFile(media.path, media.data);
	}

	return zip.build();
}
