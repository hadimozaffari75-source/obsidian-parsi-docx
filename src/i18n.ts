import { UiLanguage } from './types';

export interface I18nDict {
	pluginTitle: string;
	pluginSubtitle: string;
	uiLanguageLabel: string;
	// Tabs
	tabQuick: string;
	tabTypography: string;
	tabFootnotesPage: string;
	tabMarkdownBatch: string;
	// Live Preview
	previewLabel: string;
	previewHeading: string;
	previewBodyFa: string;
	previewBodyEn: string;
	previewFootnoteFa: string;
	previewFootnoteEn: string;
	// Presets & Actions
	presetsHeading: string;
	presetsSubtitle: string;
	presetActiveBadge: string;
	presetApplyHint: string;
	presetAppliedNotice: string;
	resetButton: string;
	resetNotice: string;
	// Typography
	secTypographyTitle: string;
	secTypographyDesc: string;
	directionName: string;
	directionDesc: string;
	directionAuto: string;
	directionRtl: string;
	directionLtr: string;
	persianFontName: string;
	persianFontDesc: string;
	latinFontName: string;
	latinFontDesc: string;
	codeFontName: string;
	codeFontDesc: string;
	bodyFontSizeName: string;
	bodyFontSizeDesc: string;
	lineSpacingName: string;
	lineSpacingDesc: string;
	paraSpacingName: string;
	paraSpacingDesc: string;
	justifyTextName: string;
	justifyTextDesc: string;
	firstLineIndentName: string;
	firstLineIndentDesc: string;
	headingColorName: string;
	headingColorDesc: string;
	digitStyleName: string;
	digitStyleDesc: string;
	digitKeep: string;
	digitPersian: string;
	digitArabic: string;
	digitLatin: string;
	// Footnotes & Page
	secFootnotesTitle: string;
	secFootnotesDesc: string;
	footnoteFontSizeName: string;
	footnoteFontSizeDesc: string;
	footnoteNumberingName: string;
	footnoteNumberingDesc: string;
	numberingContinuous: string;
	numberingEachPage: string;
	footnoteSeparatorRtlName: string;
	footnoteSeparatorRtlDesc: string;
	secLayoutTitle: string;
	secLayoutDesc: string;
	pageSizeName: string;
	pageSizeDesc: string;
	pageSizeA4: string;
	pageSizeA5: string;
	pageSizeVaziri: string;
	pageSizeLetter: string;
	marginMmName: string;
	marginMmDesc: string;
	includePageNumbersName: string;
	includePageNumbersDesc: string;
	pageNumberFormatName: string;
	pageNumberFormatDesc: string;
	pageNumOnly: string;
	pageNumOfTotal: string;
	headerStyleName: string;
	headerStyleDesc: string;
	headerStyleOff: string;
	headerStyleClassic: string;
	headerStyleMirror: string;
	headerStyleModern: string;
	headerStyleMinimal: string;
	headerShowH1Name: string;
	headerShowH1Desc: string;
	headerShowH2Name: string;
	headerShowH2Desc: string;
	headerShowPageNumName: string;
	headerShowPageNumDesc: string;
	headerDiffFirstName: string;
	headerDiffFirstDesc: string;
	bookSectionPerH1Name: string;
	bookSectionPerH1Desc: string;
	secTocTitle: string;
	secTocDesc: string;
	tocModeName: string;
	tocModeDesc: string;
	tocModeBoth: string;
	tocModeBrief: string;
	tocModeDetailed: string;
	tocModeNone: string;
	tocBriefDepthName: string;
	tocBriefDepthDesc: string;
	tocDetailedDepthName: string;
	tocDetailedDepthDesc: string;
	headerTextName: string;
	headerTextDesc: string;
	headerTextPlaceholder: string;
	footerTextName: string;
	footerTextDesc: string;
	footerTextPlaceholder: string;
	// Markdown & Batch
	secMarkdownTitle: string;
	secMarkdownDesc: string;
	includeTitleName: string;
	includeTitleDesc: string;
	pageBreakH1Name: string;
	pageBreakH1Desc: string;
	stripFrontmatterName: string;
	stripFrontmatterDesc: string;
	stripCommentsName: string;
	stripCommentsDesc: string;
	stripBlockIdsName: string;
	stripBlockIdsDesc: string;
	wikilinkModeName: string;
	wikilinkModeDesc: string;
	wikilinkText: string;
	wikilinkKeep: string;
	wikilinkStrip: string;
	embedImagesName: string;
	embedImagesDesc: string;
	renderCalloutsName: string;
	renderCalloutsDesc: string;
	secExportTitle: string;
	secExportDesc: string;
	outputModeName: string;
	outputModeDesc: string;
	outputSameFolder: string;
	outputCustomFolder: string;
	customOutputFolderName: string;
	customOutputFolderDesc: string;
	conflictPolicyName: string;
	conflictPolicyDesc: string;
	conflictRename: string;
	conflictOverwrite: string;
	batchIncludeSubfoldersName: string;
	batchIncludeSubfoldersDesc: string;
	batchPreserveStructureName: string;
	batchPreserveStructureDesc: string;
	openAfterExportName: string;
	openAfterExportDesc: string;
	// Commands & Menus
	cmdExportCurrent: string;
	cmdBatchExportFolder: string;
	menuExportFile: string;
	menuExportFolder: string;
	noticeNoActiveFile: string;
	noticeExportSuccess: string;
	noticeExportError: string;
	// Batch Modal
	batchModalTitle: string;
	batchModalSubtitle: string;
	batchFolderLabel: string;
	batchVaultRoot: string;
	batchFileCountZero: string;
	batchFileCountSome: string;
	batchIncludeSubfoldersLabel: string;
	batchPreserveStructureLabel: string;
	batchMergeBookLabel: string;
	batchMergeBookDesc: string;
	batchDirectionLabel: string;
	batchConflictLabel: string;
	batchOutputModeLabel: string;
	batchStartButton: string;
	batchCancelButton: string;
	batchCancellingButton: string;
	batchCloseButton: string;
	batchExportAnotherButton: string;
	batchProgressStatus: string;
	batchProgressPreparing: string;
	batchSummaryCompleteTitle: string;
	batchSummaryPartialTitle: string;
	batchSummaryCancelledTitle: string;
	batchStatSucceeded: string;
	batchStatFailed: string;
	batchStatElapsed: string;
	batchErrorsToggle: string;
}

const FA: I18nDict = {
	pluginTitle: 'خروجی ورد پارسی (Parsi DOCX)',
	pluginSubtitle: 'تبدیل مستقیم مارک‌داون به Word بدون Pandoc — پشتیبانی بومی فارسی/عربی، پاورقی و تبدیل گروهی',
	uiLanguageLabel: 'زبان رابط',
	tabQuick: 'شروع سریع و پروفایل‌ها',
	tabTypography: 'تایپوگرافی و فارسی',
	tabFootnotesPage: 'پاورقی و صفحه‌آرایی',
	tabMarkdownBatch: 'مارک‌داون و تبدیل گروهی',
	previewLabel: 'پیش‌نمایش زنده ظاهر سند Word',
	previewHeading: 'مقدمه و کلیات پژوهش',
	previewBodyFa: 'این یک متن نمونه برای مشاهده زنده فونت، فاصله خطوط، تورفتگی سطر اول و ترکیب عبارت English در کنار متن فارسی است.',
	previewBodyEn: 'This is a live sample paragraph showing your selected Latin font, line spacing, heading accent color, and footnote layout.',
	previewFootnoteFa: 'پاورقی بومی در پایین صفحه با خط جداکننده راست‌به‌چپ.',
	previewFootnoteEn: 'Native Word footnote anchored cleanly at the bottom of the page.',
	presetsHeading: 'پروفایل‌های آماده (یک‌کلیکی)',
	presetsSubtitle: 'یکی از الگوهای آماده را انتخاب کنید تا تمام تنظیمات تایپوگرافی، قطع صفحه و پاورقی خودکار تنظیم شود.',
	presetActiveBadge: 'فعال',
	presetApplyHint: 'انتخاب',
	presetAppliedNotice: 'پروفایل «{name}» اعمال شد.',
	resetButton: 'بازنشانی به پیش‌فرض',
	resetNotice: 'تمام تنظیمات به حالت پیش‌فرض بازگشت.',
	secTypographyTitle: 'تایپوگرافی و جهت‌بندی RTL / BiDi',
	secTypographyDesc: 'انتخاب سریع فونت‌های پرکاربرد فارسی و لاتین، اندازه قلم و تورفتگی پاراگراف.',
	directionName: 'جهت پیش‌فرض متن',
	directionDesc: 'در حالت خودکار، جهت هر پاراگراف بر اساس حروف فارسی/عربی یا لاتین تشخیص داده می‌شود.',
	directionAuto: 'خودکار (تشخیص هوشمند BiDi)',
	directionRtl: 'راست‌به‌چپ (RTL)',
	directionLtr: 'چپ‌به‌راست (LTR)',
	persianFontName: 'فونت فارسی / عربی',
	persianFontDesc: 'فونت دلخواه را تایپ کنید یا از دکمه‌های سریع زیر انتخاب نمایید.',
	latinFontName: 'فونت لاتین (انگلیسی)',
	latinFontDesc: 'فونت مخصوص کلمات انگلیسی و عبارات لاتین درون متن.',
	codeFontName: 'فونت کد (Monospace)',
	codeFontDesc: 'فونت بلوک‌های کد و کد درون‌خطی.',
	bodyFontSizeName: 'اندازه قلم متن اصلی',
	bodyFontSizeDesc: 'اندازه قلم پاراگراف‌های بدنه بر حسب پوینت (pt).',
	lineSpacingName: 'فاصله بین سطرها',
	lineSpacingDesc: 'ضریب فاصله خطوط (پیشنهاد: ۱.۳۵ تا ۱.۵ برای متون فارسی).',
	paraSpacingName: 'فاصله پس از هر پاراگراف',
	paraSpacingDesc: 'فضای خالی زیر هر پاراگراف (pt) بدون نیاز به زدن اینتر اضافه.',
	justifyTextName: 'تراز دوطرفه (Justify)',
	justifyTextDesc: 'تراز منظم خطوط از هر دو سمت راست و چپ.',
	firstLineIndentName: 'تورفتگی سطر اول پاراگراف',
	firstLineIndentDesc: 'مقدار تورفتگی آغاز هر پاراگراف (۰ = بدون تورفتگی، ۵ تا ۷ = سبک کتابی).',
	headingColorName: 'رنگ تیترهای اصلی (H1 و H2)',
	headingColorDesc: 'رنگ عناوین اصلی در فایل Word خروجی.',
	digitStyleName: 'قالب ارقام در متن فارسی/عربی',
	digitStyleDesc: 'تبدیل خودکار اعداد متن (کدها و آدرس‌های اینترنتی تغییر نمی‌کنند).',
	digitKeep: 'حفظ ارقام اصلی بدون تغییر',
	digitPersian: 'ارقام فارسی (۰۱۲۳۴۵۶۷۸۹)',
	digitArabic: 'ارقام عربی (٠١٢٣٤٥٦٧٨٩)',
	digitLatin: 'ارقام لاتین (0123456789)',
	secFootnotesTitle: 'پاورقی بومی Microsoft Word',
	secFootnotesDesc: 'تبدیل پاورقی‌های مارک‌داون ([^1] و ^[متن]) به پاورقی واقعی پایین هر صفحه.',
	footnoteFontSizeName: 'اندازه قلم پاورقی',
	footnoteFontSizeDesc: 'معمولاً ۲ تا ۳ پوینت کوچک‌تر از متن اصلی انتخاب می‌شود.',
	footnoteNumberingName: 'الگوی شماره‌گذاری پاورقی',
	footnoteNumberingDesc: 'ادامه شماره‌گذاری در کل سند یا شروع مجدد از ۱ در هر صفحه.',
	numberingContinuous: 'پیوسته در کل سند',
	numberingEachPage: 'شروع مجدد در هر صفحه (سبک کتاب)',
	footnoteSeparatorRtlName: 'خط جداکننده پاورقی در سمت راست',
	footnoteSeparatorRtlDesc: 'خط افقی بالای پاورقی‌ها را در اسناد فارسی/عربی در سمت راست قرار می‌دهد.',
	secLayoutTitle: 'صفحه‌آرایی، قطع کاغذ و شماره صفحه',
	secLayoutDesc: 'ابعاد صفحه (از جمله قطع وزیری)، حاشیه‌ها، سرصفحه و پاصفحه.',
	pageSizeName: 'قطع صفحه',
	pageSizeDesc: 'اندازه کاغذ در سند Word خروجی.',
	pageSizeA4: 'A4 (۲۱۰ × ۲۹۷ میلی‌متر)',
	pageSizeA5: 'A5 (۱۴۸ × ۲۱۰ میلی‌متر)',
	pageSizeVaziri: 'وزیری (۱۷۰ × ۲۴۰ میلی‌متر)',
	pageSizeLetter: 'Letter (۲۱۶ × ۲۷۹ میلی‌متر)',
	marginMmName: 'حاشیه چهار طرف صفحه',
	marginMmDesc: 'فاصله متن از لبه‌های کاغذ بر حسب میلی‌متر.',
	includePageNumbersName: 'درج شماره صفحه در پاصفحه',
	includePageNumbersDesc: 'درج شماره صفحه بومی Word در مرکز پاصفحه.',
	pageNumberFormatName: 'قالب شماره صفحه',
	pageNumberFormatDesc: 'نمایش صرف شماره صفحه یا نمایش به صورت «صفحه X از Y».',
	pageNumOnly: 'فقط شماره صفحه (۱)',
	pageNumOfTotal: 'شماره صفحه و کل صفحات (۱ از ۱۰)',
	headerStyleName: 'سبک سرصفحه حرفه‌ای (Running Header)',
	headerStyleDesc: 'تولید خودکار سرصفحه کتابی/پژوهشی با نام قسمت، نام بخش و شماره صفحه در Word.',
	headerStyleOff: 'ساده / غیرفعال (فقط متن ثابت در صورت ورود)',
	headerStyleClassic: 'کتابی کلاسیک — نام قسمت/بخش + شماره صفحه + خط زیر',
	headerStyleMirror: 'چاپ کتاب دوطرفه — سرصفحه مجزای صفحات زوج و فرد',
	headerStyleModern: 'مدرن رنگی — نوار ظریف هماهنگ با رنگ تیترها',
	headerStyleMinimal: 'مینیمال وسط‌چین — نام بخش و شماره صفحه در مرکز',
	headerShowH1Name: 'درج خودکار نام قسمت / فصل (تیتر H1)',
	headerShowH1Desc: 'استفاده از فیلد بومی Word (STYLEREF 1) برای نمایش خودکار عنوان فصل جاری در هر صفحه.',
	headerShowH2Name: 'درج خودکار نام بخش / زیرفصل (تیتر H2)',
	headerShowH2Desc: 'استفاده از فیلد بومی Word (STYLEREF 2) برای نمایش عنوان بخش جاری کنار نام فصل یا در صفحات فرد.',
	headerShowPageNumName: 'نمایش شماره صفحه در سرصفحه',
	headerShowPageNumDesc: 'درج شماره صفحه بومی Word در گوشه سرصفحه (مطابق قالب انتخاب‌شده).',
	headerDiffFirstName: 'حذف سرصفحه در صفحه اول (استاندارد کتاب)',
	headerDiffFirstDesc: 'در صفحه آغازین هر قسمت سرصفحه نمایش داده نمی‌شود تا صفحه عنوان فصل تمیز بماند.',
	bookSectionPerH1Name: 'قسمت‌بندی خودکار کتاب (سرصفحه مستقل برای هر فصل H1)',
	bookSectionPerH1Desc: 'هر تیتر H1 را به‌عنوان یک بخش مستقل (Word Section) در صفحه جدید می‌سازد تا سرصفحه هر قسمت دقیقاً متناسب با موضوع همان قسمت باشد.',
	secTocTitle: 'فهرست مطالب خودکار (بومی Word)',
	secTocDesc: 'تولید فهرست اجمالی و تفصیلی با خط چین، لینک کلیک‌پذیر و قابلیت آپدیت شماره صفحات با دکمه Update Table در Word.',
	tocModeName: 'نوع فهرست مطالب',
	tocModeDesc: 'انتخاب کنید در ابتدای سند فهرست اجمالی، تفصیلی یا هر دو قرار بگیرد.',
	tocModeBoth: 'هر دو (فهرست اجمالی + فهرست تفصیلی)',
	tocModeBrief: 'فقط فهرست اجمالی',
	tocModeDetailed: 'فقط فهرست تفصیلی',
	tocModeNone: 'بدون فهرست مطالب',
	tocBriefDepthName: 'سطح تیترهای فهرست اجمالی',
	tocBriefDepthDesc: 'فهرست اجمالی معمولاً فقط فصل‌های اصلی (H1) یا تا سطح ۲ را نمایش می‌دهد.',
	tocDetailedDepthName: 'سطح تیترهای فهرست تفصیلی',
	tocDetailedDepthDesc: 'حداکثر سطح تیترهایی که در فهرست تفصیلی آورده می‌شوند.',
	headerTextName: 'عنوان ثابت کتاب یا سند در سرصفحه',
	headerTextDesc: 'متن اختیاری بالای صفحات (خالی = بدون سرصفحه).',
	headerTextPlaceholder: 'مثلاً: فصل اول — مبانی پژوهش',
	footerTextName: 'متن پاصفحه (Footer)',
	footerTextDesc: 'متن اختیاری پایین صفحات کنار شماره صفحه.',
	footerTextPlaceholder: 'مثلاً: تهیه‌شده در آبسیدین',
	secMarkdownTitle: 'رفتار مارک‌داون و عناصر آبسیدین',
	secMarkdownDesc: 'مدیریت تیترها، ویکی‌لینک‌ها، Calloutها، تصاویر و پاک‌سازی سینتکس آبسیدین.',
	includeTitleName: 'درج نام فایل به‌عنوان تیتر اول (H1)',
	includeTitleDesc: 'اگر یادداشت با تیتر H1 شروع نشود، نام فایل به ابتدای سند اضافه می‌شود.',
	pageBreakH1Name: 'شروع هر تیتر H1 در صفحه جدید',
	pageBreakH1Desc: 'مناسب جزوه‌ها و کتاب‌های چندفصلی تا هر فصل از سر صفحه آغاز شود.',
	stripFrontmatterName: 'حذف فراداده YAML (Frontmatter)',
	stripFrontmatterDesc: 'حذف بلوک --- بالای یادداشت از فایل Word.',
	stripCommentsName: 'حذف کامنت‌های آبسیدین (%%...%%)',
	stripCommentsDesc: 'پاک کردن یادداشت‌های مخفی داخل %%...%%.',
	stripBlockIdsName: 'حذف شناسه بلوک (^block-id)',
	stripBlockIdsDesc: 'حذف شناسه‌های انتهای خط مثل ^abc123.',
	wikilinkModeName: 'تبدیل ویکی‌لینک‌ها ([[Link]])',
	wikilinkModeDesc: 'نحوه نمایش پیوندهای داخلی آبسیدین در Word.',
	wikilinkText: 'متن ساده (نمایش Alias یا نام یادداشت)',
	wikilinkKeep: 'حفظ براکت‌های [[...]]',
	wikilinkStrip: 'حذف کامل لینک',
	embedImagesName: 'جاسازی تصاویر محلی',
	embedImagesDesc: 'ذخیره مستقیم تصاویر خزانه داخل فایل .docx.',
	renderCalloutsName: 'تبدیل Calloutها به کادر رنگی',
	renderCalloutsDesc: 'تبدیل بلوک‌های [!note]، [!tip] و [!warning] به کادر راست‌به‌چپ.',
	secExportTitle: 'خروجی و تبدیل گروهی پوشه',
	secExportDesc: 'تنظیم مسیر ذخیره فایل‌ها و رفتار پیش‌فرض تبدیل دسته‌جمعی پوشه‌ها.',
	outputModeName: 'محل ذخیره فایل خروجی',
	outputModeDesc: 'ذخیره در کنار فایل اصلی یا داخل یک پوشه خروجی اختصاصی.',
	outputSameFolder: 'کنار فایل اصلی (.md)',
	outputCustomFolder: 'در پوشه خروجی مشخص',
	customOutputFolderName: 'مسیر پوشه خروجی سفارشی',
	customOutputFolderDesc: 'مسیر نسبی درون خزانه (مثلاً Word Exports).',
	conflictPolicyName: 'رفتار هنگام وجود فایل همنام',
	conflictPolicyDesc: 'اقدام مناسب در صورت وجود فایل .docx هم‌نام.',
	conflictRename: 'تغییر نام خودکار — Note (1).docx',
	conflictOverwrite: 'جایگزینی فایل قبلی (Overwrite)',
	batchIncludeSubfoldersName: 'شامل کردن زیرپوشه‌ها (پیش‌فرض)',
	batchIncludeSubfoldersDesc: 'تبدیل فایل‌های مارک‌داون موجود در زیرپوشه‌ها به‌صورت بازگشتی.',
	batchPreserveStructureName: 'حفظ ساختار زیرپوشه‌ها در خروجی',
	batchPreserveStructureDesc: 'بازسازی دقیق درخت پوشه‌ها درون پوشه خروجی سفارشی.',
	openAfterExportName: 'باز کردن خودکار پس از تبدیل تکی (دسکتاپ)',
	openAfterExportDesc: 'باز کردن خودکار فایل Word بلافاصله پس از ذخیره روی دسکتاپ.',
	cmdExportCurrent: 'تبدیل یادداشت فعلی به Word (.docx)',
	cmdBatchExportFolder: 'تبدیل گروهی یک پوشه به فایل‌های Word (.docx)',
	menuExportFile: 'تبدیل به Word (.docx)',
	menuExportFolder: 'تبدیل گروهی پوشه به Word (.docx)…',
	noticeNoActiveFile: 'هیچ فایل مارک‌داونی برای تبدیل باز نیست.',
	noticeExportSuccess: 'فایل Word با موفقیت ساخته شد: {path}',
	noticeExportError: 'خطا در تبدیل فایل: {error}',
	batchModalTitle: 'تبدیل گروهی پوشه به Word (.docx)',
	batchModalSubtitle: 'تبدیل یکجای تمام فایل‌های مارک‌داون یک پوشه به فایل‌های ورد مجزا (بدون Pandoc)',
	batchFolderLabel: 'انتخاب پوشه',
	batchVaultRoot: 'ریشه خزانه (/)',
	batchFileCountZero: 'هیچ فایل مارک‌داونی (.md) یافت نشد',
	batchFileCountSome: '{count} فایل مارک‌داون آماده تبدیل جداگانه',
	batchIncludeSubfoldersLabel: 'شامل زیرپوشه‌ها',
	batchPreserveStructureLabel: 'حفظ ساختار زیرپوشه‌ها',
	batchMergeBookLabel: 'ادغام پوشه در یک کتاب واحد (.docx)',
	batchMergeBookDesc: 'همه فایل‌های پوشه را به ترتیب در یک فایل Word واحد با سرصفحه مجزا برای هر فصل ادغام می‌کند.',
	batchDirectionLabel: 'جهت متن',
	batchConflictLabel: 'تداخل نام فایل',
	batchOutputModeLabel: 'محل ذخیره',
	batchStartButton: 'شروع تبدیل گروهی',
	batchCancelButton: 'توقف عملیات',
	batchCancellingButton: 'در حال توقف…',
	batchCloseButton: 'بستن',
	batchExportAnotherButton: 'تبدیل پوشه دیگر',
	batchProgressStatus: 'در حال تبدیل فایل {current} از {total} ({percent}٪)',
	batchProgressPreparing: 'در حال آماده‌سازی…',
	batchSummaryCompleteTitle: 'تبدیل گروهی با موفقیت انجام شد',
	batchSummaryPartialTitle: 'تبدیل گروهی با چند خطا به پایان رسید',
	batchSummaryCancelledTitle: 'تبدیل گروهی متوقف شد',
	batchStatSucceeded: 'موفق',
	batchStatFailed: 'ناموفق',
	batchStatElapsed: 'زمان کل',
	batchErrorsToggle: 'مشاهده جزئیات خطاها ({count} مورد)',
};

const EN: I18nDict = {
	pluginTitle: 'Parsi DOCX Exporter',
	pluginSubtitle: 'Zero-Pandoc Markdown-to-Word export with native RTL/BiDi, dual fonts, footnotes & batch folders',
	uiLanguageLabel: 'UI Language',
	tabQuick: 'Quick Setup & Presets',
	tabTypography: 'Typography & RTL',
	tabFootnotesPage: 'Footnotes & Page',
	tabMarkdownBatch: 'Markdown & Batch',
	previewLabel: 'Live Word Document Preview',
	previewHeading: 'Introduction & Research Overview',
	previewBodyFa: 'این یک متن نمونه برای مشاهده زنده فونت، فاصله خطوط، تورفتگی سطر اول و ترکیب عبارت English در کنار متن فارسی است.',
	previewBodyEn: 'This is a live sample paragraph showing your selected Latin font, line spacing, heading accent color, and footnote layout.',
	previewFootnoteFa: 'پاورقی بومی در پایین صفحه با خط جداکننده راست‌به‌چپ.',
	previewFootnoteEn: 'Native Word footnote anchored cleanly at the bottom of the page.',
	presetsHeading: 'One-Click Presets',
	presetsSubtitle: 'Choose a ready-made profile to configure typography, page size, and footnotes instantly.',
	presetActiveBadge: 'Active',
	presetApplyHint: 'Apply',
	presetAppliedNotice: 'Preset "{name}" applied.',
	resetButton: 'Reset to Defaults',
	resetNotice: 'All settings restored to defaults.',
	secTypographyTitle: 'Typography & RTL / BiDi',
	secTypographyDesc: 'Quick-pick popular Persian & Latin fonts, fine-tune sizing, spacing, and indentation.',
	directionName: 'Default text direction',
	directionDesc: 'In Auto mode, each paragraph direction is detected from Persian/Arabic vs Latin script.',
	directionAuto: 'Auto (Smart BiDi)',
	directionRtl: 'Right-to-Left (RTL)',
	directionLtr: 'Left-to-Right (LTR)',
	persianFontName: 'Persian / Arabic font',
	persianFontDesc: 'Type any installed font name or pick from the quick chips below.',
	latinFontName: 'Latin font',
	latinFontDesc: 'Font used for English/Latin words inside bilingual documents.',
	codeFontName: 'Code font (Monospace)',
	codeFontDesc: 'Font used for fenced code blocks and inline code.',
	bodyFontSizeName: 'Body font size',
	bodyFontSizeDesc: 'Paragraph text size in points (pt).',
	lineSpacingName: 'Line spacing',
	lineSpacingDesc: 'Line height multiplier (recommended: 1.35–1.5 for Persian).',
	paraSpacingName: 'Space after paragraph',
	paraSpacingDesc: 'Vertical space below each paragraph (pt) without extra blank Enters.',
	justifyTextName: 'Justify paragraphs',
	justifyTextDesc: 'Aligns body paragraphs cleanly along both margins.',
	firstLineIndentName: 'First-line paragraph indent',
	firstLineIndentDesc: 'First-line indent in mm (0 = none, 5–7 mm = classic book style).',
	headingColorName: 'Primary heading color (H1 & H2)',
	headingColorDesc: 'Accent color applied to main document headings.',
	digitStyleName: 'Numerals in RTL text',
	digitStyleDesc: 'Convert digits in Persian/Arabic text runs (code and URLs remain untouched).',
	digitKeep: 'Keep original digits',
	digitPersian: 'Persian digits (۰۱۲۳۴۵۶۷۸۹)',
	digitArabic: 'Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩)',
	digitLatin: 'Latin digits (0123456789)',
	secFootnotesTitle: 'Native Word Footnotes',
	secFootnotesDesc: 'Convert Markdown footnotes ([^1] and ^[inline]) into genuine Word page footnotes.',
	footnoteFontSizeName: 'Footnote font size',
	footnoteFontSizeDesc: 'Typically 2–3 pt smaller than body text.',
	footnoteNumberingName: 'Footnote numbering',
	footnoteNumberingDesc: 'Continue numbering across the document or restart from 1 on every page.',
	numberingContinuous: 'Continuous across document',
	numberingEachPage: 'Restart each page (book style)',
	footnoteSeparatorRtlName: 'Right-aligned footnote separator',
	footnoteSeparatorRtlDesc: 'Anchors the horizontal footnote rule on the right for RTL documents.',
	secLayoutTitle: 'Page Layout & Numbering',
	secLayoutDesc: 'Paper size (including Persian Vaziri book trim), margins, headers, and footers.',
	pageSizeName: 'Page size',
	pageSizeDesc: 'Standard paper dimensions for exported Word files.',
	pageSizeA4: 'A4 (210 × 297 mm)',
	pageSizeA5: 'A5 (148 × 210 mm)',
	pageSizeVaziri: 'Vaziri (170 × 240 mm)',
	pageSizeLetter: 'Letter (216 × 279 mm)',
	marginMmName: 'Page margins',
	marginMmDesc: 'Uniform margin on all four sides in millimeters.',
	includePageNumbersName: 'Include page numbers in footer',
	includePageNumbersDesc: 'Adds native Word page numbering centered in the footer.',
	pageNumberFormatName: 'Page number format',
	pageNumberFormatDesc: 'Show just the page number or "Page X of Y".',
	pageNumOnly: 'Page number only (1)',
	pageNumOfTotal: 'Page X of Y (1 / 10)',
	headerStyleName: 'Professional running header style',
	headerStyleDesc: 'Generates publication-grade Word headers with dynamic part/section titles and page numbers.',
	headerStyleOff: 'Off / Simple (static text only if provided)',
	headerStyleClassic: 'Classic Book — Part/Section + Page Number + Rule',
	headerStyleMirror: 'Mirrored Book — Different Even & Odd Page Headers',
	headerStyleModern: 'Modern Accent — Subtle tinted bar with heading accent',
	headerStyleMinimal: 'Minimal Centered — Centered section & page number',
	headerShowH1Name: 'Auto-insert Part / Chapter name (Heading 1)',
	headerShowH1Desc: 'Uses native Word STYLEREF 1 field to display the current H1 title on every page.',
	headerShowH2Name: 'Auto-insert Section name (Heading 2)',
	headerShowH2Desc: 'Uses native Word STYLEREF 2 field to display the active H2 section title.',
	headerShowPageNumName: 'Show page number in header',
	headerShowPageNumDesc: 'Displays native Word page numbering inside the header corner.',
	headerDiffFirstName: 'Hide header on first page (book standard)',
	headerDiffFirstDesc: 'Keeps the opening page of each part/chapter clean without a running header.',
	bookSectionPerH1Name: 'Auto-section book by H1 (unique header per part)',
	bookSectionPerH1Desc: 'Creates a real Word Section Break at every H1 so each part/chapter gets its own dedicated running header.',
	secTocTitle: 'Automatic Table of Contents (Native Word)',
	secTocDesc: 'Generates updatable Brief and Detailed TOCs with dotted leaders, hyperlinks, and Word Update Table support.',
	tocModeName: 'Table of Contents mode',
	tocModeDesc: 'Choose whether to insert a Brief TOC, Detailed TOC, or both at the start of the document.',
	tocModeBoth: 'Both (Brief TOC + Detailed TOC)',
	tocModeBrief: 'Brief TOC only',
	tocModeDetailed: 'Detailed TOC only',
	tocModeNone: 'No Table of Contents',
	tocBriefDepthName: 'Brief TOC depth',
	tocBriefDepthDesc: 'Heading levels included in the Brief TOC (usually H1 chapters only).',
	tocDetailedDepthName: 'Detailed TOC depth',
	tocDetailedDepthDesc: 'Maximum heading level included in the Detailed TOC.',
	headerTextName: 'Static book / document title in header',
	headerTextDesc: 'Optional text at the top of pages (leave blank to omit).',
	headerTextPlaceholder: 'e.g., Chapter 1 — Foundations',
	footerTextName: 'Footer text',
	footerTextDesc: 'Optional footer text alongside page numbers.',
	footerTextPlaceholder: 'e.g., Exported from Obsidian',
	secMarkdownTitle: 'Markdown & Obsidian Syntax',
	secMarkdownDesc: 'Control headings, wikilinks, callouts, embedded images, and syntax cleanup.',
	includeTitleName: 'Insert filename as H1 title',
	includeTitleDesc: 'Prepends the note filename as Heading 1 if the note does not start with an H1.',
	pageBreakH1Name: 'Page break before each H1',
	pageBreakH1Desc: 'Starts every top-level heading on a new page (ideal for multi-chapter notes).',
	stripFrontmatterName: 'Strip YAML frontmatter',
	stripFrontmatterDesc: 'Removes the leading --- properties block before exporting.',
	stripCommentsName: 'Strip Obsidian comments (%%...%%)',
	stripCommentsDesc: 'Removes hidden %%...%% comments from exported text.',
	stripBlockIdsName: 'Strip block IDs (^block-id)',
	stripBlockIdsDesc: 'Removes trailing ^block-id markers from paragraphs.',
	wikilinkModeName: 'Wikilink handling ([[Link]])',
	wikilinkModeDesc: 'Choose how internal Obsidian wikilinks are exported.',
	wikilinkText: 'Plain text (display alias or note name)',
	wikilinkKeep: 'Keep raw [[brackets]]',
	wikilinkStrip: 'Remove wikilinks',
	embedImagesName: 'Embed local vault images',
	embedImagesDesc: 'Embeds local vault images directly inside the .docx file.',
	renderCalloutsName: 'Render callouts as styled boxes',
	renderCalloutsDesc: 'Converts [!note], [!tip], [!warning] into shaded boxes with RTL/LTR accent borders.',
	secExportTitle: 'Output & Batch Folder Export',
	secExportDesc: 'Configure output location and defaults for batch folder conversions.',
	outputModeName: 'Output location',
	outputModeDesc: 'Save .docx next to the source note or inside a dedicated vault folder.',
	outputSameFolder: 'Same folder as note',
	outputCustomFolder: 'Custom output folder',
	customOutputFolderName: 'Custom output folder path',
	customOutputFolderDesc: 'Vault-relative folder path when Custom output folder is selected.',
	conflictPolicyName: 'File conflict behavior',
	conflictPolicyDesc: 'What to do if a .docx file with the same name already exists.',
	conflictRename: 'Auto-rename — Note (1).docx',
	conflictOverwrite: 'Overwrite existing file',
	batchIncludeSubfoldersName: 'Include subfolders (default)',
	batchIncludeSubfoldersDesc: 'Recursively convert Markdown files inside nested subfolders.',
	batchPreserveStructureName: 'Preserve subfolder hierarchy',
	batchPreserveStructureDesc: 'Mirror the source subfolder structure inside the custom output folder.',
	openAfterExportName: 'Auto-open after single export (Desktop)',
	openAfterExportDesc: 'Automatically opens the exported .docx in Word on desktop.',
	cmdExportCurrent: 'Export current note to Word (.docx)',
	cmdBatchExportFolder: 'Batch export folder to separate Word (.docx) files',
	menuExportFile: 'Export to Word (.docx)',
	menuExportFolder: 'Batch export folder to Word (.docx)…',
	noticeNoActiveFile: 'No active Markdown file to export.',
	noticeExportSuccess: 'Exported Word document: {path}',
	noticeExportError: 'Export failed: {error}',
	batchModalTitle: 'Batch Export Folder to Word (.docx)',
	batchModalSubtitle: 'Convert all Markdown files in a folder into separate .docx files (No Pandoc)',
	batchFolderLabel: 'Source folder',
	batchVaultRoot: 'Vault root (/)',
	batchFileCountZero: 'No Markdown (.md) files found',
	batchFileCountSome: '{count} Markdown files ready for separate export',
	batchIncludeSubfoldersLabel: 'Include subfolders',
	batchPreserveStructureLabel: 'Preserve folder structure',
	batchMergeBookLabel: 'Merge folder into a single book (.docx)',
	batchMergeBookDesc: 'Combines all folder notes in order into one sectioned Word book with a unique header per chapter.',
	batchDirectionLabel: 'Text direction',
	batchConflictLabel: 'If file exists',
	batchOutputModeLabel: 'Output location',
	batchStartButton: 'Start Batch Export',
	batchCancelButton: 'Cancel Export',
	batchCancellingButton: 'Cancelling…',
	batchCloseButton: 'Close',
	batchExportAnotherButton: 'Export Another Folder',
	batchProgressStatus: 'Exporting file {current} of {total} ({percent}%)',
	batchProgressPreparing: 'Preparing files…',
	batchSummaryCompleteTitle: 'Batch export completed successfully',
	batchSummaryPartialTitle: 'Batch export finished with some errors',
	batchSummaryCancelledTitle: 'Batch export cancelled',
	batchStatSucceeded: 'Succeeded',
	batchStatFailed: 'Failed',
	batchStatElapsed: 'Elapsed',
	batchErrorsToggle: 'Show error details ({count})',
};

export function getDict(lang: UiLanguage): I18nDict {
	return lang === 'en' ? EN : FA;
}

export function fmt(template: string, vars: Record<string, string | number>): string {
	let out = template;
	for (const [k, v] of Object.entries(vars)) {
		out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
	}
	return out;
}
