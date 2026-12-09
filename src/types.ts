export type TextDirection = 'rtl' | 'ltr';
export type DirectionSetting = 'auto' | 'rtl' | 'ltr';
export type DigitStyle = 'keep' | 'persian' | 'arabic' | 'latin';
export type PageSize = 'A4' | 'A5' | 'Vaziri' | 'Letter';
export type FootnoteNumbering = 'continuous' | 'eachPage';
export type PageNumberFormat = 'pageOnly' | 'pageOfTotal';
export type HeaderStyle = 'off' | 'classic-book' | 'mirror-book' | 'modern-accent' | 'minimal-center';
export type TocMode = 'none' | 'brief' | 'detailed' | 'both';
export type WikilinkMode = 'text' | 'keep' | 'strip';
export type OutputMode = 'same-folder' | 'custom-folder';
export type ConflictPolicy = 'rename' | 'overwrite';
export type UiLanguage = 'fa' | 'en';
export type PresetId = 'academic-fa' | 'modern-fa' | 'book-vaziri' | 'english-ltr';

export interface ParsiDocxSettings {
	uiLanguage: UiLanguage;
	activePreset: PresetId | 'custom';
	// Typography & RTL/BiDi
	direction: DirectionSetting;
	persianFont: string;
	latinFont: string;
	codeFont: string;
	bodyFontSize: number;
	lineSpacing: number;
	paragraphSpacingAfterPt: number;
	justifyText: boolean;
	firstLineIndentMm: number;
	headingColor: string;
	digitStyle: DigitStyle;
	// Native Word Footnotes
	footnoteFontSize: number;
	footnoteNumbering: FootnoteNumbering;
	footnoteSeparatorRtl: boolean;
	// Page Layout
	pageSize: PageSize;
	marginMm: number;
	includePageNumbers: boolean;
	pageNumberFormat: PageNumberFormat;
	headerStyle: HeaderStyle;
	headerShowH1: boolean;
	headerShowH2: boolean;
	headerShowPageNumber: boolean;
	headerDifferentFirstPage: boolean;
	bookSectionPerH1: boolean;
	tocMode: TocMode;
	tocBriefMaxLevel: 1 | 2;
	tocDetailedMaxLevel: 2 | 3 | 4;
	headerText: string;
	footerText: string;
	// Markdown & Obsidian
	includeTitleFromFilename: boolean;
	pageBreakBeforeH1: boolean;
	stripFrontmatter: boolean;
	stripComments: boolean;
	stripBlockIds: boolean;
	wikilinkMode: WikilinkMode;
	embedImages: boolean;
	renderCallouts: boolean;
	// Export & Batch
	outputMode: OutputMode;
	customOutputFolder: string;
	conflictPolicy: ConflictPolicy;
	openAfterExport: boolean;
	batchIncludeSubfolders: boolean;
	batchPreserveStructure: boolean;
}

export const DEFAULT_SETTINGS: ParsiDocxSettings = {
	uiLanguage: 'fa',
	activePreset: 'academic-fa',
	direction: 'auto',
	persianFont: 'B Nazanin',
	latinFont: 'Times New Roman',
	codeFont: 'Consolas',
	bodyFontSize: 13,
	lineSpacing: 1.45,
	paragraphSpacingAfterPt: 6,
	justifyText: true,
	firstLineIndentMm: 0,
	headingColor: '#1E3A5F',
	digitStyle: 'persian',
	footnoteFontSize: 10,
	footnoteNumbering: 'eachPage',
	footnoteSeparatorRtl: true,
	pageSize: 'A4',
	marginMm: 25,
	includePageNumbers: true,
	pageNumberFormat: 'pageOnly',
	headerStyle: 'classic-book',
	headerShowH1: true,
	headerShowH2: true,
	headerShowPageNumber: true,
	headerDifferentFirstPage: false,
	bookSectionPerH1: true,
	tocMode: 'both',
	tocBriefMaxLevel: 1,
	tocDetailedMaxLevel: 4,
	headerText: '',
	footerText: '',
	includeTitleFromFilename: true,
	pageBreakBeforeH1: false,
	stripFrontmatter: true,
	stripComments: true,
	stripBlockIds: true,
	wikilinkMode: 'text',
	embedImages: true,
	renderCallouts: true,
	outputMode: 'same-folder',
	customOutputFolder: 'Word Exports',
	conflictPolicy: 'rename',
	openAfterExport: false,
	batchIncludeSubfolders: true,
	batchPreserveStructure: true,
};

export interface SettingsPreset {
	id: PresetId;
	nameFa: string;
	nameEn: string;
	subtitleFa: string;
	subtitleEn: string;
	metaFa: string;
	metaEn: string;
	sample: string;
	settings: Partial<ParsiDocxSettings>;
}

export const SETTINGS_PRESETS: Record<PresetId, SettingsPreset> = {
	'academic-fa': {
		id: 'academic-fa',
		nameFa: 'پژوهشی / حوزوی — B Nazanin',
		nameEn: 'Scholarly Persian — B Nazanin',
		subtitleFa: 'مناسب مقالات علمی، تقریرات درس و پایان‌نامه‌های فارسی/عربی',
		subtitleEn: 'Ideal for scholarly papers, lecture notes, and Persian/Arabic theses',
		metaFa: 'B Nazanin • ۱۳pt • A4 • پاورقی صفحه‌به‌صفحه',
		metaEn: 'B Nazanin • 13pt • A4 • Per-page footnotes',
		sample: 'بِسمِ اللهِ الرَّحمنِ الرَّحیم — پژوهش و تحقیق',
		settings: {
			activePreset: 'academic-fa',
			direction: 'rtl',
			persianFont: 'B Nazanin',
			latinFont: 'Times New Roman',
			codeFont: 'Consolas',
			bodyFontSize: 13,
			footnoteFontSize: 10,
			lineSpacing: 1.45,
			paragraphSpacingAfterPt: 6,
			justifyText: true,
			firstLineIndentMm: 5,
			headingColor: '#1E3A5F',
			digitStyle: 'persian',
			pageSize: 'A4',
			marginMm: 25,
			includePageNumbers: true,
			pageNumberFormat: 'pageOnly',
			headerStyle: 'classic-book',
			tocMode: 'both',
			tocBriefMaxLevel: 1,
			tocDetailedMaxLevel: 4,
			headerShowH1: true,
			headerShowH2: true,
			headerShowPageNumber: true,
			headerDifferentFirstPage: false,
			footnoteNumbering: 'eachPage',
			footnoteSeparatorRtl: true,
		},
	},
	'book-vaziri': {
		id: 'book-vaziri',
		nameFa: 'کتابی / قطع وزیری — IRLotus',
		nameEn: 'Persian Book — Vaziri Trim',
		subtitleFa: 'چیدمان استاندارد چاپ کتاب در قطع وزیری (۱۷×۲۴ سانتی‌متر)',
		subtitleEn: 'Standard Iranian book layout in Vaziri (170 × 240 mm) trim size',
		metaFa: 'IRLotus • ۱۳.۵pt • وزیری • تورفتگی ۶mm',
		metaEn: 'IRLotus • 13.5pt • Vaziri • 6mm indent',
		sample: 'فصل اول: مبانی روش‌شناسی و ساختار کتاب',
		settings: {
			activePreset: 'book-vaziri',
			direction: 'rtl',
			persianFont: 'IRLotus',
			latinFont: 'Times New Roman',
			codeFont: 'Consolas',
			bodyFontSize: 13.5,
			footnoteFontSize: 10,
			lineSpacing: 1.4,
			paragraphSpacingAfterPt: 4,
			justifyText: true,
			firstLineIndentMm: 6,
			headingColor: '#0F172A',
			digitStyle: 'persian',
			pageSize: 'Vaziri',
			marginMm: 22,
			headerStyle: 'mirror-book',
			tocMode: 'both',
			tocBriefMaxLevel: 1,
			tocDetailedMaxLevel: 4,
			headerShowH1: true,
			headerShowH2: true,
			headerShowPageNumber: true,
			headerDifferentFirstPage: false,
			includePageNumbers: true,
			pageNumberFormat: 'pageOnly',
			footnoteNumbering: 'eachPage',
			footnoteSeparatorRtl: true,
		},
	},
	'modern-fa': {
		id: 'modern-fa',
		nameFa: 'مدرن فارسی — Vazirmatn',
		nameEn: 'Modern Persian — Vazirmatn',
		subtitleFa: 'مناسب گزارش‌های مدیریتی، مستندات فنی و یادداشت‌های روزمره',
		subtitleEn: 'Ideal for modern reports, technical docs, and everyday Persian notes',
		metaFa: 'Vazirmatn • ۱۱.۵pt • A4 • تشخیص خودکار BiDi',
		metaEn: 'Vazirmatn • 11.5pt • A4 • Auto BiDi direction',
		sample: 'مستندسازی مدرن و خوانا با فونت وزیرمتن',
		settings: {
			activePreset: 'modern-fa',
			direction: 'auto',
			persianFont: 'Vazirmatn',
			latinFont: 'Calibri',
			codeFont: 'Consolas',
			bodyFontSize: 11.5,
			footnoteFontSize: 9.5,
			lineSpacing: 1.4,
			paragraphSpacingAfterPt: 6,
			justifyText: true,
			firstLineIndentMm: 0,
			headingColor: '#1D4ED8',
			digitStyle: 'persian',
			pageSize: 'A4',
			marginMm: 25,
			includePageNumbers: true,
			pageNumberFormat: 'pageOfTotal',
			headerStyle: 'modern-accent',
			headerShowH1: true,
			headerShowH2: true,
			headerShowPageNumber: true,
			headerDifferentFirstPage: false,
			footnoteNumbering: 'continuous',
			footnoteSeparatorRtl: true,
		},
	},
	'english-ltr': {
		id: 'english-ltr',
		nameFa: 'انگلیسی استاندارد — LTR',
		nameEn: 'Standard English — LTR',
		subtitleFa: 'مناسب اسناد انگلیسی و بین‌المللی چپ‌به‌راست',
		subtitleEn: 'Clean left-to-right typography for English and international documents',
		metaFa: 'Calibri • 11pt • A4 • چپ‌به‌راست (LTR)',
		metaEn: 'Calibri • 11pt • A4 • Left-to-Right (LTR)',
		sample: 'Clean, native Word typography for English docs',
		settings: {
			activePreset: 'english-ltr',
			direction: 'ltr',
			persianFont: 'Vazirmatn',
			latinFont: 'Calibri',
			codeFont: 'Consolas',
			bodyFontSize: 11,
			footnoteFontSize: 9.5,
			lineSpacing: 1.3,
			paragraphSpacingAfterPt: 6,
			justifyText: false,
			firstLineIndentMm: 0,
			headingColor: '#1E3A5F',
			digitStyle: 'latin',
			pageSize: 'A4',
			marginMm: 25,
			includePageNumbers: true,
			pageNumberFormat: 'pageOfTotal',
			footnoteNumbering: 'continuous',
			footnoteSeparatorRtl: false,
		},
	},
};

export interface DocumentMetadata {
	title?: string;
	subtitle?: string;
	author?: string;
	direction?: DirectionSetting;
	raw: Record<string, string>;
}

export interface BidiSegment {
	text: string;
	direction: TextDirection;
}

export type TableAlignment = 'left' | 'center' | 'right' | 'none';

export interface ImageRef {
	id: string;
	source: string;
	alt: string;
	isWikilink: boolean;
	widthPx?: number;
	heightPx?: number;
}

export interface ResolvedImage {
	id: string;
	source: string;
	alt: string;
	data: Uint8Array;
	mimeType: string;
	extension: string;
	widthPx: number;
	heightPx: number;
	requestedWidthPx?: number;
	requestedHeightPx?: number;
}

export type InlineNode =
	| { type: 'text'; text: string; runs: BidiSegment[] }
	| { type: 'strong'; children: InlineNode[] }
	| { type: 'emphasis'; children: InlineNode[] }
	| { type: 'strikethrough'; children: InlineNode[] }
	| { type: 'highlight'; children: InlineNode[] }
	| { type: 'underline'; children: InlineNode[] }
	| { type: 'superscript'; children: InlineNode[] }
	| { type: 'subscript'; children: InlineNode[] }
	| { type: 'inlineCode'; code: string }
	| { type: 'link'; url: string; children: InlineNode[] }
	| { type: 'footnoteRef'; id: number; originalKey?: string }
	| { type: 'image'; image: ImageRef }
	| { type: 'lineBreak' };

export interface ListItemNode {
	children: InlineNode[];
	indent: number;
	ordered: boolean;
	checked?: boolean;
	direction: TextDirection;
}

export type BlockNode =
	| { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: InlineNode[]; direction: TextDirection }
	| { type: 'paragraph'; children: InlineNode[]; direction: TextDirection; indentLevel?: number }
	| { type: 'code'; language: string; code: string }
	| { type: 'callout'; calloutType: string; title: InlineNode[]; children: BlockNode[]; direction: TextDirection }
	| { type: 'blockquote'; children: BlockNode[]; direction: TextDirection }
	| { type: 'table'; alignments: TableAlignment[]; headers: InlineNode[][]; rows: InlineNode[][][]; direction: TextDirection }
	| { type: 'list'; ordered: boolean; items: ListItemNode[]; direction: TextDirection }
	| { type: 'hr' }
	| { type: 'image'; image: ImageRef };

export interface FootnoteDef {
	id: number;
	originalKey?: string;
	paragraphs: Array<{ children: InlineNode[]; direction: TextDirection }>;
	direction: TextDirection;
}

export interface ParsedDocument {
	metadata: DocumentMetadata;
	direction: TextDirection;
	blocks: BlockNode[];
	footnotes: FootnoteDef[];
	images: ImageRef[];
}

export interface CancellationToken {
	cancelled: boolean;
}

export interface BatchProgress {
	current: number;
	total: number;
	currentFilePath: string;
	succeeded: number;
	failed: number;
	percent: number;
	cancelled: boolean;
}

export interface BatchExportOptions {
	includeSubfolders: boolean;
	preserveStructure: boolean;
	directionOverride?: DirectionSetting;
	outputMode: OutputMode;
	customOutputFolder: string;
	conflictPolicy: ConflictPolicy;
	mergeToSingleBook?: boolean;
}

export interface BatchFileResult {
	sourcePath: string;
	outputPath?: string;
	success: boolean;
	error?: string;
	durationMs: number;
}

export interface BatchExportSummary {
	folderPath: string;
	totalFiles: number;
	succeededCount: number;
	failedCount: number;
	cancelled: boolean;
	elapsedMs: number;
	outputPaths: string[];
	results: BatchFileResult[];
	failed: Array<{ sourcePath: string; error: string }>;
}
