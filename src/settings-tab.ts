import { App, Notice, PluginSettingTab, Setting, SettingDefinitionItem, TextComponent } from 'obsidian';
import type ParsiDocxPlugin from './main';
import { fmt, getDict, I18nDict } from './i18n';
import {
	ConflictPolicy,
	DEFAULT_SETTINGS,
	DigitStyle,
	DirectionSetting,
	FootnoteNumbering,
	HeaderStyle,
	TocMode,
	OutputMode,
	PageNumberFormat,
	PageSize,
	PresetId,
	SETTINGS_PRESETS,
	UiLanguage,
	WikilinkMode,
} from './types';

type SettingsTabId = 'quick' | 'typography' | 'footnotes-page' | 'markdown-batch';

const PERSIAN_FONT_CHIPS = [
	'B Nazanin',
	'Vazirmatn',
	'IRLotus',
	'B Zar',
	'Traditional Arabic',
	'B Mitra',
];

const LATIN_FONT_CHIPS = ['Times New Roman', 'Calibri', 'Georgia', 'Segoe UI'];

export class ParsiDocxSettingTab extends PluginSettingTab {
	plugin: ParsiDocxPlugin;
	private activeTab: SettingsTabId = 'quick';
	private activeHostEl: HTMLElement | null = null;
	private previewRefs: {
		pageEl?: HTMLElement;
		headerEl?: HTMLElement;
		headingEl?: HTMLElement;
		bodyEl?: HTMLElement;
		fnSepEl?: HTMLElement;
		fnTextEl?: HTMLElement;
		metaEl?: HTMLElement;
	} = {};

	constructor(app: App, plugin: ParsiDocxPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const t = getDict(this.plugin.settings.uiLanguage);
		return [
			{
				id: 'parsi-docx-settings-panel',
				name: t.pluginTitle,
				desc: t.pluginSubtitle,
				aliases: [
					t.tabQuick,
					t.tabTypography,
					t.tabFootnotesPage,
					t.tabMarkdownBatch,
					t.persianFontName,
					t.latinFontName,
					t.codeFontName,
					t.directionName,
					t.pageSizeName,
					t.headerStyleName,
					'DOCX',
					'Word',
					'RTL',
					'Persian',
					'Footnote',
					'پاورقی',
					'فونت',
					'خروجی ورد',
				],
				render: (setting) => {
					setting.settingEl.empty();
					setting.settingEl.addClass('parsi-docx-declarative-host');
					this.renderInto(setting.settingEl);
				},
			},
		];
	}

	display(): void {
		this.renderInto(this.containerEl);
	}

	private rerender(): void {
		this.renderInto(this.activeHostEl ?? this.containerEl);
	}

	private renderInto(containerEl: HTMLElement): void {
		this.activeHostEl = containerEl;
		const s = this.plugin.settings;
		const isFa = s.uiLanguage === 'fa';
		const t = getDict(s.uiLanguage);

		this.previewRefs = {};
		containerEl.empty();
		containerEl.addClass('parsi-docx-settings');
		containerEl.toggleClass('parsi-docx-rtl', isFa);
		containerEl.toggleClass('parsi-docx-ltr', !isFa);

		// =====================================================================
		// Top Hero Header with Language Switch & Reset Button
		// =====================================================================
		const header = containerEl.createDiv({ cls: 'parsi-docx-hero' });
		const titleWrap = header.createDiv({ cls: 'parsi-docx-hero-text' });
		new Setting(titleWrap)
			.setName(t.pluginTitle)
			.setDesc(t.pluginSubtitle)
			.setHeading()
			.setClass('parsi-docx-hero-heading');

		const actionsWrap = header.createDiv({ cls: 'parsi-docx-hero-actions' });

		// Compact Language Segmented Switch
		const langSwitch = actionsWrap.createDiv({ cls: 'parsi-docx-lang-switch' });
		const btnFa = langSwitch.createEl('button', {
			text: 'فارسی',
			cls: `parsi-docx-lang-btn ${isFa ? 'is-active' : ''}`,
		});
		const btnEn = langSwitch.createEl('button', {
			text: 'EN',
			cls: `parsi-docx-lang-btn ${!isFa ? 'is-active' : ''}`,
		});
		btnFa.addEventListener('click', () => {
			if (s.uiLanguage === 'fa') return;
			void (async () => {
				s.uiLanguage = 'fa';
				await this.plugin.saveSettings();
				this.rerender();
			})();
		});
		btnEn.addEventListener('click', () => {
			if (s.uiLanguage === 'en') return;
			void (async () => {
				s.uiLanguage = 'en';
				await this.plugin.saveSettings();
				this.rerender();
			})();
		});

		// Reset to Defaults button
		const resetBtn = actionsWrap.createEl('button', {
			text: t.resetButton,
			cls: 'parsi-docx-reset-btn',
		});
		resetBtn.addEventListener('click', () => {
			void (async () => {
				const currentLang: UiLanguage = s.uiLanguage;
				Object.assign(this.plugin.settings, DEFAULT_SETTINGS, { uiLanguage: currentLang });
				await this.plugin.saveSettings();
				new Notice(t.resetNotice);
				this.rerender();
			})();
		});

		// =====================================================================
		// 4-Tab Navigation Bar
		// =====================================================================
		const tabsBar = containerEl.createDiv({ cls: 'parsi-docx-tabs' });
		const tabs: Array<{ id: SettingsTabId; label: string }> = [
			{ id: 'quick', label: t.tabQuick },
			{ id: 'typography', label: t.tabTypography },
			{ id: 'footnotes-page', label: t.tabFootnotesPage },
			{ id: 'markdown-batch', label: t.tabMarkdownBatch },
		];

		for (const tab of tabs) {
			const btn = tabsBar.createEl('button', {
				text: tab.label,
				cls: `parsi-docx-tab-btn ${this.activeTab === tab.id ? 'is-active' : ''}`,
			});
			btn.addEventListener('click', () => {
				if (this.activeTab === tab.id) return;
				this.activeTab = tab.id;
				this.rerender();
			});
		}

		// =====================================================================
		// Active Tab Content
		// =====================================================================
		const content = containerEl.createDiv({ cls: 'parsi-docx-tab-content' });

		if (this.activeTab === 'quick') {
			this.renderQuickTab(content, t, isFa);
		} else if (this.activeTab === 'typography') {
			this.renderTypographyTab(content, t, isFa);
		} else if (this.activeTab === 'footnotes-page') {
			this.renderFootnotesPageTab(content, t);
		} else {
			this.renderMarkdownBatchTab(content, t);
		}
	}

	// =========================================================================
	// Live Visual Word Document Preview
	// =========================================================================

	private renderLivePreview(parent: HTMLElement, t: I18nDict): void {
		const wrapper = parent.createDiv({ cls: 'parsi-docx-preview-wrapper' });

		const topBar = wrapper.createDiv({ cls: 'parsi-docx-preview-topbar' });
		topBar.createSpan({ text: t.previewLabel, cls: 'parsi-docx-preview-label' });
		const metaEl = topBar.createSpan({ cls: 'parsi-docx-preview-meta' });

		const pageEl = wrapper.createDiv({ cls: 'parsi-docx-preview-page' });
		const headerEl = pageEl.createDiv({ cls: 'parsi-docx-preview-header' });
		const headingEl = pageEl.createDiv({ cls: 'parsi-docx-preview-heading', text: t.previewHeading });
		const bodyEl = pageEl.createDiv({ cls: 'parsi-docx-preview-body' });

		const fnArea = pageEl.createDiv({ cls: 'parsi-docx-preview-fn-area' });
		const fnSepEl = fnArea.createDiv({ cls: 'parsi-docx-preview-fn-sep' });
		const fnTextEl = fnArea.createDiv({ cls: 'parsi-docx-preview-fn-text' });

		this.previewRefs = { pageEl, headerEl, headingEl, bodyEl, fnSepEl, fnTextEl, metaEl };
		this.updateLivePreview(t);
	}

	private updateLivePreview(t: I18nDict): void {
		const { pageEl, headerEl, headingEl, bodyEl, fnSepEl, fnTextEl, metaEl } = this.previewRefs;
		if (!pageEl || !headerEl || !headingEl || !bodyEl || !fnSepEl || !fnTextEl || !metaEl) return;

		const s = this.plugin.settings;
		const isDocRtl = s.direction !== 'ltr';
		const fontStack = `"${s.persianFont}", "${s.latinFont}", Tahoma, sans-serif`;

		const accentColor = s.headingColor || '#1E3A5F';
		pageEl.toggleClass('parsi-docx-rtl', isDocRtl);
		pageEl.toggleClass('parsi-docx-ltr', !isDocRtl);
		pageEl.setCssStyles({ fontFamily: fontStack });

		// Live Running Header Preview
		headerEl.empty();
		const hdrStyle = s.headerStyle || 'off';
		headerEl.className = 'parsi-docx-preview-header';
		headerEl.setCssStyles({ borderBottomColor: '' });
		if (hdrStyle === 'off' && !s.headerText.trim()) {
			headerEl.addClass('parsi-docx-hidden');
		} else {
			headerEl.addClass(`is-${hdrStyle}`);
			const h1Sample = s.headerText.trim() || (isDocRtl ? 'فصل اول: مبانی' : 'Chapter 1: Foundations');
			const h2Sample = isDocRtl ? 'بخش ۱: کلیات' : 'Section 1: Overview';
			const pgNum = isDocRtl && s.digitStyle === 'persian'
				? (s.pageNumberFormat === 'pageOfTotal' ? '۲ از ۱۲' : '۲')
				: (s.pageNumberFormat === 'pageOfTotal' ? '2 / 12' : '2');

			if (hdrStyle === 'off') {
				headerEl.addClass('is-hdr-center');
				headerEl.createSpan({ text: s.headerText.trim() });
			} else if (hdrStyle === 'minimal-center') {
				headerEl.addClass('is-hdr-center');
				const parts: string[] = [];
				if (s.headerShowH1) parts.push(h1Sample);
				if (s.headerShowH2) parts.push(h2Sample);
				let txt = parts.join(isDocRtl ? ' ‹ ' : ' › ') || h1Sample;
				if (s.headerShowPageNumber) txt += `  |  ${pgNum}`;
				headerEl.createSpan({ text: txt });
			} else {
				headerEl.addClass('is-hdr-between');
				if (hdrStyle === 'modern-accent') {
					headerEl.setCssStyles({ borderBottomColor: accentColor });
				} else {
					headerEl.addClass('is-hdr-default-border');
				}
				const titleSpan = headerEl.createSpan({ cls: 'parsi-docx-preview-hdr-title' });
				const parts: string[] = [];
				if (s.headerShowH1) parts.push(h1Sample);
				if (s.headerShowH2) parts.push(h2Sample);
				titleSpan.textContent = parts.join(isDocRtl ? '  ‹  ' : '  ›  ') || h1Sample;
				titleSpan.setCssStyles({ color: accentColor });
				if (s.headerShowPageNumber) {
					const pgSpan = headerEl.createSpan({ text: pgNum, cls: 'parsi-docx-preview-hdr-page' });
					if (hdrStyle === 'modern-accent') pgSpan.setCssStyles({ color: accentColor });
				}
			}
		}

		// Heading
		headingEl.textContent = t.previewHeading;
		headingEl.setCssStyles({
			color: accentColor,
			fontSize: `${Math.min(22, Math.max(13, s.bodyFontSize + 3))}px`,
		});

		// Body
		bodyEl.empty();
		const bodyText = isDocRtl ? t.previewBodyFa : t.previewBodyEn;
		bodyEl.appendText(bodyText);
		const sup = bodyEl.createEl('sup', {
			text: isDocRtl && s.digitStyle === 'persian' ? '۱' : '1',
			cls: 'parsi-docx-preview-sup',
		});
		sup.setCssStyles({ color: accentColor });

		bodyEl.toggleClass('is-text-justify', Boolean(s.justifyText));
		bodyEl.toggleClass('is-text-right', !s.justifyText && isDocRtl);
		bodyEl.toggleClass('is-text-left', !s.justifyText && !isDocRtl);
		bodyEl.setCssStyles({
			fontSize: `${Math.min(18, Math.max(10, s.bodyFontSize))}px`,
			lineHeight: String(s.lineSpacing || 1.45),
			textIndent: s.firstLineIndentMm > 0 ? `${Math.round(s.firstLineIndentMm * 2.4)}px` : '0px',
			marginBottom: `${Math.max(6, Math.round((s.paragraphSpacingAfterPt ?? 6) * 1.1))}px`,
		});

		// Footnote separator & text
		const sepAtEnd = isDocRtl && !s.footnoteSeparatorRtl;
		fnSepEl.toggleClass('is-fn-sep-end', sepAtEnd);
		fnSepEl.toggleClass('is-fn-sep-start', !sepAtEnd);

		fnTextEl.textContent = `${isDocRtl && s.digitStyle === 'persian' ? '۱' : '1'}. ${
			isDocRtl ? t.previewFootnoteFa : t.previewFootnoteEn
		}`;
		fnTextEl.setCssStyles({ fontSize: `${Math.min(14, Math.max(9, s.footnoteFontSize))}px` });

		// Live Metadata Strip
		metaEl.textContent = `${s.pageSize} • ${s.persianFont} • ${s.bodyFontSize}pt • ${s.lineSpacing}× • ${s.marginMm}mm`;
	}

	// =========================================================================
	// Tab 1: Quick Setup & Presets
	// =========================================================================

	private renderQuickTab(parent: HTMLElement, t: I18nDict, isFa: boolean): void {
		this.renderLivePreview(parent, t);

		const s = this.plugin.settings;
		const presetSection = this.createSection(parent, t.presetsHeading, t.presetsSubtitle);
		const presetGrid = presetSection.createDiv({ cls: 'parsi-docx-preset-grid' });
		const presetOrder: PresetId[] = ['academic-fa', 'book-vaziri', 'modern-fa', 'english-ltr'];

		for (const pid of presetOrder) {
			const preset = SETTINGS_PRESETS[pid];
			const isActive = s.activePreset === pid;
			const card = presetGrid.createDiv({
				cls: `parsi-docx-preset-card ${isActive ? 'is-active' : ''}`,
			});

			const topRow = card.createDiv({ cls: 'parsi-docx-preset-top' });
			topRow.createDiv({
				text: isFa ? preset.nameFa : preset.nameEn,
				cls: 'parsi-docx-preset-title',
			});
			topRow.createSpan({
				text: isActive ? t.presetActiveBadge : t.presetApplyHint,
				cls: `parsi-docx-badge ${isActive ? 'is-active' : ''}`,
			});

			card.createDiv({
				text: isFa ? preset.subtitleFa : preset.subtitleEn,
				cls: 'parsi-docx-preset-sub',
			});
			card.createDiv({
				text: preset.sample,
				cls: 'parsi-docx-preset-sample',
			});
			card.createDiv({
				text: isFa ? preset.metaFa : preset.metaEn,
				cls: 'parsi-docx-preset-meta',
			});

			card.addEventListener('click', () => {
				void (async () => {
					Object.assign(this.plugin.settings, preset.settings, { activePreset: pid });
					await this.plugin.saveSettings();
					new Notice(fmt(t.presetAppliedNotice, { name: isFa ? preset.nameFa : preset.nameEn }));
					this.rerender();
				})();
			});
		}
	}

	// =========================================================================
	// Tab 2: Typography & RTL/BiDi
	// =========================================================================

	private renderTypographyTab(parent: HTMLElement, t: I18nDict, _isFa: boolean): void {
		this.renderLivePreview(parent, t);

		const s = this.plugin.settings;
		const markCustomAndSave = async () => {
			s.activePreset = 'custom';
			await this.plugin.saveSettings();
			this.updateLivePreview(t);
		};

		const sec = this.createSection(parent, t.secTypographyTitle, t.secTypographyDesc);

		new Setting(sec)
			.setName(t.directionName)
			.setDesc(t.directionDesc)
			.addDropdown((dd) =>
				dd
					.addOption('auto', t.directionAuto)
					.addOption('rtl', t.directionRtl)
					.addOption('ltr', t.directionLtr)
					.setValue(s.direction)
					.onChange(async (val) => {
						s.direction = val as DirectionSetting;
						await markCustomAndSave();
					}),
			);

		// Persian Font + Quick Chips
		let persianInput: TextComponent | null = null;
		new Setting(sec)
			.setName(t.persianFontName)
			.setDesc(t.persianFontDesc)
			.addText((tx) => {
				persianInput = tx;
				tx.setPlaceholder('B Nazanin')
					.setValue(s.persianFont)
					.onChange(async (val) => {
						s.persianFont = val.trim() || 'B Nazanin';
						updatePersianChipStates();
						await markCustomAndSave();
					});
			});
		const persianChipsWrap = sec.createDiv({ cls: 'parsi-docx-font-chips' });
		const persianChipEls: Array<{ name: string; el: HTMLElement }> = [];
		const updatePersianChipStates = () => {
			for (const item of persianChipEls) {
				item.el.toggleClass('is-active', s.persianFont.toLowerCase() === item.name.toLowerCase());
			}
		};
		for (const fontName of PERSIAN_FONT_CHIPS) {
			const chip = persianChipsWrap.createEl('button', {
				text: fontName,
				cls: 'parsi-docx-chip',
			});
			persianChipEls.push({ name: fontName, el: chip });
			chip.addEventListener('click', () => {
				void (async () => {
					s.persianFont = fontName;
					if (persianInput) persianInput.setValue(fontName);
					updatePersianChipStates();
					await markCustomAndSave();
				})();
			});
		}
		updatePersianChipStates();

		// Latin Font + Quick Chips
		let latinInput: TextComponent | null = null;
		new Setting(sec)
			.setName(t.latinFontName)
			.setDesc(t.latinFontDesc)
			.addText((tx) => {
				latinInput = tx;
				tx.setPlaceholder('Times New Roman')
					.setValue(s.latinFont)
					.onChange(async (val) => {
						s.latinFont = val.trim() || 'Times New Roman';
						updateLatinChipStates();
						await markCustomAndSave();
					});
			});
		const latinChipsWrap = sec.createDiv({ cls: 'parsi-docx-font-chips' });
		const latinChipEls: Array<{ name: string; el: HTMLElement }> = [];
		const updateLatinChipStates = () => {
			for (const item of latinChipEls) {
				item.el.toggleClass('is-active', s.latinFont.toLowerCase() === item.name.toLowerCase());
			}
		};
		for (const fontName of LATIN_FONT_CHIPS) {
			const chip = latinChipsWrap.createEl('button', {
				text: fontName,
				cls: 'parsi-docx-chip',
			});
			latinChipEls.push({ name: fontName, el: chip });
			chip.addEventListener('click', () => {
				void (async () => {
					s.latinFont = fontName;
					if (latinInput) latinInput.setValue(fontName);
					updateLatinChipStates();
					await markCustomAndSave();
				})();
			});
		}
		updateLatinChipStates();

		new Setting(sec)
			.setName(t.codeFontName)
			.setDesc(t.codeFontDesc)
			.addText((tx) =>
				tx
					.setPlaceholder('Consolas')
					.setValue(s.codeFont)
					.onChange(async (val) => {
						s.codeFont = val.trim() || 'Consolas';
						await markCustomAndSave();
					}),
			);

		// Sliders with live numeric badges
		this.addSliderSetting(sec, {
			name: t.bodyFontSizeName,
			desc: t.bodyFontSizeDesc,
			min: 8,
			max: 24,
			step: 0.5,
			value: s.bodyFontSize,
			unit: 'pt',
			onChange: async (val) => {
				s.bodyFontSize = val;
				await markCustomAndSave();
			},
		});

		this.addSliderSetting(sec, {
			name: t.lineSpacingName,
			desc: t.lineSpacingDesc,
			min: 1.0,
			max: 2.5,
			step: 0.05,
			value: s.lineSpacing,
			unit: '×',
			onChange: async (val) => {
				s.lineSpacing = Math.round(val * 100) / 100;
				await markCustomAndSave();
			},
		});

		this.addSliderSetting(sec, {
			name: t.paraSpacingName,
			desc: t.paraSpacingDesc,
			min: 0,
			max: 24,
			step: 1,
			value: s.paragraphSpacingAfterPt ?? 6,
			unit: 'pt',
			onChange: async (val) => {
				s.paragraphSpacingAfterPt = val;
				await markCustomAndSave();
			},
		});

		this.addSliderSetting(sec, {
			name: t.firstLineIndentName,
			desc: t.firstLineIndentDesc,
			min: 0,
			max: 20,
			step: 1,
			value: s.firstLineIndentMm,
			unit: 'mm',
			onChange: async (val) => {
				s.firstLineIndentMm = val;
				await markCustomAndSave();
			},
		});

		new Setting(sec)
			.setName(t.justifyTextName)
			.setDesc(t.justifyTextDesc)
			.addToggle((tg) =>
				tg.setValue(s.justifyText).onChange(async (val) => {
					s.justifyText = val;
					await markCustomAndSave();
				}),
			);

		new Setting(sec)
			.setName(t.headingColorName)
			.setDesc(t.headingColorDesc)
			.addColorPicker((cp) =>
				cp.setValue(s.headingColor || '#1E3A5F').onChange(async (val) => {
					s.headingColor = val;
					await markCustomAndSave();
				}),
			);

		new Setting(sec)
			.setName(t.digitStyleName)
			.setDesc(t.digitStyleDesc)
			.addDropdown((dd) =>
				dd
					.addOption('keep', t.digitKeep)
					.addOption('persian', t.digitPersian)
					.addOption('arabic', t.digitArabic)
					.addOption('latin', t.digitLatin)
					.setValue(s.digitStyle)
					.onChange(async (val) => {
						s.digitStyle = val as DigitStyle;
						await markCustomAndSave();
					}),
			);
	}

	// =========================================================================
	// Tab 3: Footnotes & Page Layout
	// =========================================================================

	private renderFootnotesPageTab(parent: HTMLElement, t: I18nDict): void {
		this.renderLivePreview(parent, t);

		const s = this.plugin.settings;
		const markCustomAndSave = async () => {
			s.activePreset = 'custom';
			await this.plugin.saveSettings();
			this.updateLivePreview(t);
		};


		// Table of Contents Section
		const secToc = this.createSection(parent, t.secTocTitle, t.secTocDesc);
		const currentTocMode: TocMode = s.tocMode || 'both';

		new Setting(secToc)
			.setName(t.tocModeName)
			.setDesc(t.tocModeDesc)
			.addDropdown((dd) =>
				dd
					.addOption('both', t.tocModeBoth)
					.addOption('brief', t.tocModeBrief)
					.addOption('detailed', t.tocModeDetailed)
					.addOption('none', t.tocModeNone)
					.setValue(currentTocMode)
					.onChange(async (val) => {
						s.tocMode = val as TocMode;
						await markCustomAndSave();
						this.rerender();
					}),
			);

		if (currentTocMode === 'brief' || currentTocMode === 'both') {
			new Setting(secToc)
				.setName(t.tocBriefDepthName)
				.setDesc(t.tocBriefDepthDesc)
				.addDropdown((dd) =>
					dd
						.addOption('1', 'H1 (فقط فصل‌ها / قسمت‌های اصلی)')
						.addOption('2', 'H1 – H2 (فصل‌ها و بخش‌ها)')
						.setValue(String(s.tocBriefMaxLevel || 1))
						.onChange(async (val) => {
							s.tocBriefMaxLevel = (val === '2' ? 2 : 1);
							await markCustomAndSave();
						}),
				);
		}

		if (currentTocMode === 'detailed' || currentTocMode === 'both') {
			new Setting(secToc)
				.setName(t.tocDetailedDepthName)
				.setDesc(t.tocDetailedDepthDesc)
				.addDropdown((dd) =>
					dd
						.addOption('2', 'H1 – H2')
						.addOption('3', 'H1 – H3')
						.addOption('4', 'H1 – H4')
						.setValue(String(s.tocDetailedMaxLevel || 4))
						.onChange(async (val) => {
							s.tocDetailedMaxLevel = (Number(val) as 2 | 3 | 4) || 4;
							await markCustomAndSave();
						}),
				);
		}

		// Footnotes Section
		const secFn = this.createSection(parent, t.secFootnotesTitle, t.secFootnotesDesc);

		this.addSliderSetting(secFn, {
			name: t.footnoteFontSizeName,
			desc: t.footnoteFontSizeDesc,
			min: 7,
			max: 16,
			step: 0.5,
			value: s.footnoteFontSize,
			unit: 'pt',
			onChange: async (val) => {
				s.footnoteFontSize = val;
				await markCustomAndSave();
			},
		});

		new Setting(secFn)
			.setName(t.footnoteNumberingName)
			.setDesc(t.footnoteNumberingDesc)
			.addDropdown((dd) =>
				dd
					.addOption('eachPage', t.numberingEachPage)
					.addOption('continuous', t.numberingContinuous)
					.setValue(s.footnoteNumbering)
					.onChange(async (val) => {
						s.footnoteNumbering = val as FootnoteNumbering;
						await markCustomAndSave();
					}),
			);

		new Setting(secFn)
			.setName(t.footnoteSeparatorRtlName)
			.setDesc(t.footnoteSeparatorRtlDesc)
			.addToggle((tg) =>
				tg.setValue(s.footnoteSeparatorRtl).onChange(async (val) => {
					s.footnoteSeparatorRtl = val;
					await markCustomAndSave();
				}),
			);

		// Page Layout Section
		const secPage = this.createSection(parent, t.secLayoutTitle, t.secLayoutDesc);

		new Setting(secPage)
			.setName(t.pageSizeName)
			.setDesc(t.pageSizeDesc)
			.addDropdown((dd) =>
				dd
					.addOption('A4', t.pageSizeA4)
					.addOption('Vaziri', t.pageSizeVaziri)
					.addOption('A5', t.pageSizeA5)
					.addOption('Letter', t.pageSizeLetter)
					.setValue(s.pageSize)
					.onChange(async (val) => {
						s.pageSize = val as PageSize;
						await markCustomAndSave();
					}),
			);

		this.addSliderSetting(secPage, {
			name: t.marginMmName,
			desc: t.marginMmDesc,
			min: 10,
			max: 45,
			step: 1,
			value: s.marginMm,
			unit: 'mm',
			onChange: async (val) => {
				s.marginMm = val;
				await markCustomAndSave();
			},
		});

		new Setting(secPage)
			.setName(t.includePageNumbersName)
			.setDesc(t.includePageNumbersDesc)
			.addToggle((tg) =>
				tg.setValue(s.includePageNumbers).onChange(async (val) => {
					s.includePageNumbers = val;
					await markCustomAndSave();
					this.rerender();
				}),
			);

		if (s.includePageNumbers) {
			new Setting(secPage)
				.setName(t.pageNumberFormatName)
				.setDesc(t.pageNumberFormatDesc)
				.addDropdown((dd) =>
					dd
						.addOption('pageOnly', t.pageNumOnly)
						.addOption('pageOfTotal', t.pageNumOfTotal)
						.setValue(s.pageNumberFormat || 'pageOnly')
						.onChange(async (val) => {
							s.pageNumberFormat = val as PageNumberFormat;
							await markCustomAndSave();
						}),
				);
		}

		new Setting(secPage)
			.setName(t.headerStyleName)
			.setDesc(t.headerStyleDesc)
			.addDropdown((dd) =>
				dd
					.addOption('classic-book', t.headerStyleClassic)
					.addOption('mirror-book', t.headerStyleMirror)
					.addOption('modern-accent', t.headerStyleModern)
					.addOption('minimal-center', t.headerStyleMinimal)
					.addOption('off', t.headerStyleOff)
					.setValue(s.headerStyle || 'classic-book')
					.onChange(async (val) => {
						s.headerStyle = val as HeaderStyle;
						await markCustomAndSave();
						this.rerender();
					}),
			);

		if ((s.headerStyle || 'classic-book') !== 'off') {
			new Setting(secPage)
				.setName(t.headerShowH1Name)
				.setDesc(t.headerShowH1Desc)
				.addToggle((tg) =>
					tg.setValue(s.headerShowH1 !== false).onChange(async (val) => {
						s.headerShowH1 = val;
						await markCustomAndSave();
					}),
				);

			new Setting(secPage)
				.setName(t.headerShowH2Name)
				.setDesc(t.headerShowH2Desc)
				.addToggle((tg) =>
					tg.setValue(s.headerShowH2 !== false).onChange(async (val) => {
						s.headerShowH2 = val;
						await markCustomAndSave();
					}),
				);

			new Setting(secPage)
				.setName(t.headerShowPageNumName)
				.setDesc(t.headerShowPageNumDesc)
				.addToggle((tg) =>
					tg.setValue(s.headerShowPageNumber !== false).onChange(async (val) => {
						s.headerShowPageNumber = val;
						await markCustomAndSave();
					}),
				);

			new Setting(secPage)
				.setName(t.bookSectionPerH1Name)
				.setDesc(t.bookSectionPerH1Desc)
				.addToggle((tg) =>
					tg.setValue(s.bookSectionPerH1 !== false).onChange(async (val) => {
						s.bookSectionPerH1 = val;
						await markCustomAndSave();
					}),
				);

			new Setting(secPage)
				.setName(t.headerDiffFirstName)
				.setDesc(t.headerDiffFirstDesc)
				.addToggle((tg) =>
					tg.setValue(Boolean(s.headerDifferentFirstPage)).onChange(async (val) => {
						s.headerDifferentFirstPage = val;
						await markCustomAndSave();
					}),
				);
		}

		new Setting(secPage)
			.setName(t.headerTextName)
			.setDesc(t.headerTextDesc)
			.addText((tx) =>
				tx
					.setPlaceholder(t.headerTextPlaceholder)
					.setValue(s.headerText)
					.onChange(async (val) => {
						s.headerText = val;
						await this.plugin.saveSettings();
						this.updateLivePreview(t);
					}),
			);

		new Setting(secPage)
			.setName(t.footerTextName)
			.setDesc(t.footerTextDesc)
			.addText((tx) =>
				tx
					.setPlaceholder(t.footerTextPlaceholder)
					.setValue(s.footerText)
					.onChange(async (val) => {
						s.footerText = val;
						await this.plugin.saveSettings();
					}),
			);
	}

	// =========================================================================
	// Tab 4: Markdown & Batch Export
	// =========================================================================

	private renderMarkdownBatchTab(parent: HTMLElement, t: I18nDict): void {
		const s = this.plugin.settings;

		// Markdown Section
		const secMd = this.createSection(parent, t.secMarkdownTitle, t.secMarkdownDesc);

		new Setting(secMd)
			.setName(t.includeTitleName)
			.setDesc(t.includeTitleDesc)
			.addToggle((tg) =>
				tg.setValue(s.includeTitleFromFilename).onChange(async (val) => {
					s.includeTitleFromFilename = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secMd)
			.setName(t.pageBreakH1Name)
			.setDesc(t.pageBreakH1Desc)
			.addToggle((tg) =>
				tg.setValue(Boolean(s.pageBreakBeforeH1)).onChange(async (val) => {
					s.pageBreakBeforeH1 = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secMd)
			.setName(t.stripFrontmatterName)
			.setDesc(t.stripFrontmatterDesc)
			.addToggle((tg) =>
				tg.setValue(s.stripFrontmatter).onChange(async (val) => {
					s.stripFrontmatter = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secMd)
			.setName(t.stripCommentsName)
			.setDesc(t.stripCommentsDesc)
			.addToggle((tg) =>
				tg.setValue(s.stripComments).onChange(async (val) => {
					s.stripComments = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secMd)
			.setName(t.stripBlockIdsName)
			.setDesc(t.stripBlockIdsDesc)
			.addToggle((tg) =>
				tg.setValue(s.stripBlockIds).onChange(async (val) => {
					s.stripBlockIds = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secMd)
			.setName(t.wikilinkModeName)
			.setDesc(t.wikilinkModeDesc)
			.addDropdown((dd) =>
				dd
					.addOption('text', t.wikilinkText)
					.addOption('keep', t.wikilinkKeep)
					.addOption('strip', t.wikilinkStrip)
					.setValue(s.wikilinkMode)
					.onChange(async (val) => {
						s.wikilinkMode = val as WikilinkMode;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(secMd)
			.setName(t.embedImagesName)
			.setDesc(t.embedImagesDesc)
			.addToggle((tg) =>
				tg.setValue(s.embedImages).onChange(async (val) => {
					s.embedImages = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secMd)
			.setName(t.renderCalloutsName)
			.setDesc(t.renderCalloutsDesc)
			.addToggle((tg) =>
				tg.setValue(s.renderCallouts).onChange(async (val) => {
					s.renderCallouts = val;
					await this.plugin.saveSettings();
				}),
			);

		// Output & Batch Section
		const secOut = this.createSection(parent, t.secExportTitle, t.secExportDesc);

		new Setting(secOut)
			.setName(t.outputModeName)
			.setDesc(t.outputModeDesc)
			.addDropdown((dd) =>
				dd
					.addOption('same-folder', t.outputSameFolder)
					.addOption('custom-folder', t.outputCustomFolder)
					.setValue(s.outputMode)
					.onChange(async (val) => {
						s.outputMode = val as OutputMode;
						await this.plugin.saveSettings();
						this.rerender();
					}),
			);

		if (s.outputMode === 'custom-folder') {
			new Setting(secOut)
				.setName(t.customOutputFolderName)
				.setDesc(t.customOutputFolderDesc)
				.addText((tx) =>
					tx
						.setPlaceholder('Word Exports')
						.setValue(s.customOutputFolder)
						.onChange(async (val) => {
							s.customOutputFolder = val.trim() || 'Word Exports';
							await this.plugin.saveSettings();
						}),
				);
		}

		new Setting(secOut)
			.setName(t.conflictPolicyName)
			.setDesc(t.conflictPolicyDesc)
			.addDropdown((dd) =>
				dd
					.addOption('rename', t.conflictRename)
					.addOption('overwrite', t.conflictOverwrite)
					.setValue(s.conflictPolicy)
					.onChange(async (val) => {
						s.conflictPolicy = val as ConflictPolicy;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(secOut)
			.setName(t.batchIncludeSubfoldersName)
			.setDesc(t.batchIncludeSubfoldersDesc)
			.addToggle((tg) =>
				tg.setValue(s.batchIncludeSubfolders).onChange(async (val) => {
					s.batchIncludeSubfolders = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secOut)
			.setName(t.batchPreserveStructureName)
			.setDesc(t.batchPreserveStructureDesc)
			.addToggle((tg) =>
				tg.setValue(s.batchPreserveStructure).onChange(async (val) => {
					s.batchPreserveStructure = val;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(secOut)
			.setName(t.openAfterExportName)
			.setDesc(t.openAfterExportDesc)
			.addToggle((tg) =>
				tg.setValue(s.openAfterExport).onChange(async (val) => {
					s.openAfterExport = val;
					await this.plugin.saveSettings();
				}),
			);
	}

	// =========================================================================
	// UI Helpers
	// =========================================================================

	private createSection(parent: HTMLElement, title: string, desc: string): HTMLElement {
		const sec = parent.createDiv({ cls: 'parsi-docx-section' });
		new Setting(sec)
			.setName(title)
			.setDesc(desc)
			.setHeading()
			.setClass('parsi-docx-section-heading');
		return sec;
	}

	private addSliderSetting(
		parent: HTMLElement,
		opts: {
			name: string;
			desc: string;
			min: number;
			max: number;
			step: number;
			value: number;
			unit: string;
			onChange: (val: number) => Promise<void>;
		},
	): void {
		const setting = new Setting(parent).setName(opts.name).setDesc(opts.desc);
		const valBadge = setting.controlEl.createSpan({
			text: `${opts.value} ${opts.unit}`,
			cls: 'parsi-docx-slider-val',
		});
		setting.addSlider((sl) =>
			sl
				.setLimits(opts.min, opts.max, opts.step)
				.setValue(opts.value)
				.onChange(async (val) => {
					valBadge.textContent = `${val} ${opts.unit}`;
					await opts.onChange(val);
				}),
		);
	}
}
