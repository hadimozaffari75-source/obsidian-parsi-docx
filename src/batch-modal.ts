import { App, Modal, Setting, TFolder } from 'obsidian';
import type ParsiDocxPlugin from './main';
import { fmt, getDict } from './i18n';
import {
	BatchExportOptions,
	BatchExportSummary,
	BatchProgress,
	CancellationToken,
	ConflictPolicy,
	DirectionSetting,
	OutputMode,
} from './types';
import { collectMarkdownFilesInFolder } from './batch-exporter';

export class BatchExportModal extends Modal {
	private plugin: ParsiDocxPlugin;
	private selectedFolder: TFolder;
	private includeSubfolders: boolean;
	private preserveStructure: boolean;
	private mergeToSingleBook = false;
	private directionOverride: DirectionSetting;
	private outputMode: OutputMode;
	private conflictPolicy: ConflictPolicy;
	private isRunning = false;
	private cancelToken: CancellationToken = { cancelled: false };

	private fileCountBadgeEl?: HTMLElement;
	private startBtnEl?: HTMLButtonElement;
	private progressContainerEl?: HTMLElement;
	private progressFillEl?: HTMLElement;
	private progressTextEl?: HTMLElement;
	private progressFileEl?: HTMLElement;
	private summaryContainerEl?: HTMLElement;
	private configContainerEl?: HTMLElement;

	constructor(app: App, plugin: ParsiDocxPlugin, initialFolder?: TFolder) {
		super(app);
		this.plugin = plugin;
		this.selectedFolder = initialFolder ?? app.vault.getRoot();
		this.includeSubfolders = plugin.settings.batchIncludeSubfolders;
		this.preserveStructure = plugin.settings.batchPreserveStructure;
		this.directionOverride = plugin.settings.direction;
		this.outputMode = plugin.settings.outputMode;
		this.conflictPolicy = plugin.settings.conflictPolicy;
	}

	onOpen(): void {
		const { contentEl } = this;
		const isFa = this.plugin.settings.uiLanguage === 'fa';
		const t = getDict(this.plugin.settings.uiLanguage);

		contentEl.empty();
		contentEl.addClass('parsi-docx-modal');
		contentEl.toggleClass('parsi-docx-rtl', isFa);
		contentEl.toggleClass('parsi-docx-ltr', !isFa);

		// Header
		const header = contentEl.createDiv({ cls: 'parsi-docx-modal-header' });
		header.createEl('h2', { text: t.batchModalTitle });
		header.createEl('p', { text: t.batchModalSubtitle, cls: 'parsi-docx-muted' });

		// Config Section
		this.configContainerEl = contentEl.createDiv({ cls: 'parsi-docx-modal-config' });

		const allFolders = this.getAllVaultFolders();
		new Setting(this.configContainerEl)
			.setName(t.batchFolderLabel)
			.addDropdown((dd) => {
				for (const folder of allFolders) {
					const label = folder.path === '/' || folder.path === '' ? t.batchVaultRoot : folder.path;
					dd.addOption(folder.path, label);
				}
				dd.setValue(this.selectedFolder.path);
				dd.onChange((val) => {
					const found = allFolders.find((f) => f.path === val);
					if (found) {
						this.selectedFolder = found;
						this.updateFileCountPreview();
					}
				});
			});

		// Live file count preview badge
		this.fileCountBadgeEl = this.configContainerEl.createDiv({ cls: 'parsi-docx-count-badge' });

		new Setting(this.configContainerEl)
			.setName(t.batchMergeBookLabel)
			.setDesc(t.batchMergeBookDesc)
			.addToggle((tg) =>
				tg.setValue(this.mergeToSingleBook).onChange((val) => {
					this.mergeToSingleBook = val;
				}),
			);

		new Setting(this.configContainerEl)
			.setName(t.batchIncludeSubfoldersLabel)
			.addToggle((tg) =>
				tg.setValue(this.includeSubfolders).onChange((val) => {
					this.includeSubfolders = val;
					this.updateFileCountPreview();
				}),
			);

		new Setting(this.configContainerEl)
			.setName(t.batchOutputModeLabel)
			.addDropdown((dd) =>
				dd
					.addOption('same-folder', t.outputSameFolder)
					.addOption('custom-folder', t.outputCustomFolder)
					.setValue(this.outputMode)
					.onChange((val) => {
						this.outputMode = val as OutputMode;
					}),
			);

		new Setting(this.configContainerEl)
			.setName(t.batchPreserveStructureLabel)
			.addToggle((tg) =>
				tg.setValue(this.preserveStructure).onChange((val) => {
					this.preserveStructure = val;
				}),
			);

		new Setting(this.configContainerEl)
			.setName(t.batchDirectionLabel)
			.addDropdown((dd) =>
				dd
					.addOption('auto', t.directionAuto)
					.addOption('rtl', t.directionRtl)
					.addOption('ltr', t.directionLtr)
					.setValue(this.directionOverride)
					.onChange((val) => {
						this.directionOverride = val as DirectionSetting;
					}),
			);

		new Setting(this.configContainerEl)
			.setName(t.batchConflictLabel)
			.addDropdown((dd) =>
				dd
					.addOption('rename', t.conflictRename)
					.addOption('overwrite', t.conflictOverwrite)
					.setValue(this.conflictPolicy)
					.onChange((val) => {
						this.conflictPolicy = val as ConflictPolicy;
					}),
			);

		const actionRow = this.configContainerEl.createDiv({ cls: 'parsi-docx-modal-actions' });
		this.startBtnEl = actionRow.createEl('button', {
			text: t.batchStartButton,
			cls: 'mod-cta parsi-docx-btn-primary',
		});
		this.startBtnEl.addEventListener('click', () => {
			void this.runBatchExport();
		});

		const closeBtn = actionRow.createEl('button', { text: t.batchCloseButton });
		closeBtn.addEventListener('click', () => this.close());

		// Progress Section (hidden initially)
		this.progressContainerEl = contentEl.createDiv({ cls: 'parsi-docx-progress-box parsi-docx-hidden' });
		this.progressTextEl = this.progressContainerEl.createDiv({ cls: 'parsi-docx-progress-status' });
		const track = this.progressContainerEl.createDiv({ cls: 'parsi-docx-progress-track' });
		this.progressFillEl = track.createDiv({ cls: 'parsi-docx-progress-fill' });
		this.progressFileEl = this.progressContainerEl.createDiv({ cls: 'parsi-docx-progress-file' });

		const cancelRow = this.progressContainerEl.createDiv({ cls: 'parsi-docx-modal-actions' });
		const cancelBtn = cancelRow.createEl('button', {
			text: t.batchCancelButton,
			cls: 'mod-warning',
		});
		cancelBtn.addEventListener('click', () => {
			this.cancelToken.cancelled = true;
			cancelBtn.setText(t.batchCancellingButton);
			cancelBtn.disabled = true;
		});

		// Summary Section (hidden initially)
		this.summaryContainerEl = contentEl.createDiv({ cls: 'parsi-docx-summary-box parsi-docx-hidden' });

		this.updateFileCountPreview();
	}

	onClose(): void {
		if (this.isRunning) {
			this.cancelToken.cancelled = true;
		}
		this.contentEl.empty();
	}

	private getAllVaultFolders(): TFolder[] {
		const folders: TFolder[] = [];
		const walk = (folder: TFolder) => {
			folders.push(folder);
			const sub = folder.children
				.filter((c): c is TFolder => c instanceof TFolder)
				.sort((a, b) => a.path.localeCompare(b.path, 'fa'));
			for (const child of sub) {
				walk(child);
			}
		};
		walk(this.app.vault.getRoot());
		return folders;
	}

	private updateFileCountPreview(): void {
		const t = getDict(this.plugin.settings.uiLanguage);
		const files = collectMarkdownFilesInFolder(this.selectedFolder, this.includeSubfolders);
		if (this.fileCountBadgeEl) {
			this.fileCountBadgeEl.toggleClass('is-empty', files.length === 0);
			this.fileCountBadgeEl.setText(
				files.length === 0
					? t.batchFileCountZero
					: fmt(t.batchFileCountSome, { count: files.length }),
			);
		}
		if (this.startBtnEl) {
			this.startBtnEl.disabled = files.length === 0;
		}
	}

	private async runBatchExport(): Promise<void> {
		if (this.isRunning) return;
		this.isRunning = true;
		this.cancelToken = { cancelled: false };

		const t = getDict(this.plugin.settings.uiLanguage);

		this.configContainerEl?.addClass('parsi-docx-hidden');
		this.summaryContainerEl?.addClass('parsi-docx-hidden');
		this.progressContainerEl?.removeClass('parsi-docx-hidden');
		this.progressTextEl?.setText(t.batchProgressPreparing);
		this.progressFillEl?.setCssStyles({ width: '0%' });

		const options: BatchExportOptions = {
			includeSubfolders: this.includeSubfolders,
			preserveStructure: this.preserveStructure,
			directionOverride: this.directionOverride,
			outputMode: this.outputMode,
			customOutputFolder: this.plugin.settings.customOutputFolder,
			conflictPolicy: this.conflictPolicy,
			mergeToSingleBook: this.mergeToSingleBook,
		};

		const onProgress = (p: BatchProgress) => {
			if (this.progressFillEl) {
				this.progressFillEl.setCssStyles({ width: `${p.percent}%` });
			}
			this.progressTextEl?.setText(
				fmt(t.batchProgressStatus, {
					current: p.current,
					total: p.total,
					percent: p.percent,
				}),
			);
			this.progressFileEl?.setText(p.currentFilePath || '');
		};

		try {
			const summary = await this.plugin.exportFolder(
				this.selectedFolder,
				options,
				onProgress,
				this.cancelToken,
			);
			this.renderSummary(summary);
		} finally {
			this.isRunning = false;
		}
	}

	private renderSummary(summary: BatchExportSummary): void {
		const t = getDict(this.plugin.settings.uiLanguage);
		this.progressContainerEl?.addClass('parsi-docx-hidden');
		if (!this.summaryContainerEl) return;

		this.summaryContainerEl.empty();
		this.summaryContainerEl.removeClass('parsi-docx-hidden');

		const title = summary.cancelled
			? t.batchSummaryCancelledTitle
			: summary.failedCount > 0
			? t.batchSummaryPartialTitle
			: t.batchSummaryCompleteTitle;

		this.summaryContainerEl.createEl('h3', {
			text: title,
			cls: summary.failedCount > 0 || summary.cancelled ? 'is-warning' : 'is-success',
		});

		const stats = this.summaryContainerEl.createDiv({ cls: 'parsi-docx-stats-grid' });
		this.addStat(stats, t.batchStatSucceeded, String(summary.succeededCount), 'is-success');
		this.addStat(stats, t.batchStatFailed, String(summary.failedCount), summary.failedCount > 0 ? 'is-error' : '');
		this.addStat(stats, t.batchStatElapsed, `${(summary.elapsedMs / 1000).toFixed(1)}s`, '');

		if (summary.failed.length > 0) {
			const details = this.summaryContainerEl.createEl('details', { cls: 'parsi-docx-errors' });
			details.createEl('summary', {
				text: fmt(t.batchErrorsToggle, { count: summary.failed.length }),
			});
			const list = details.createEl('ul');
			for (const f of summary.failed) {
				list.createEl('li', { text: `${f.sourcePath}: ${f.error}` });
			}
		}

		const actions = this.summaryContainerEl.createDiv({ cls: 'parsi-docx-modal-actions' });
		const againBtn = actions.createEl('button', {
			text: t.batchExportAnotherButton,
			cls: 'mod-cta',
		});
		againBtn.addEventListener('click', () => {
			this.summaryContainerEl?.addClass('parsi-docx-hidden');
			this.configContainerEl?.removeClass('parsi-docx-hidden');
			this.updateFileCountPreview();
		});

		const closeBtn = actions.createEl('button', { text: t.batchCloseButton });
		closeBtn.addEventListener('click', () => this.close());
	}

	private addStat(parent: HTMLElement, label: string, value: string, extraCls: string): void {
		const card = parent.createDiv({ cls: `parsi-docx-stat-card ${extraCls}` });
		card.createDiv({ text: value, cls: 'parsi-docx-stat-value' });
		card.createDiv({ text: label, cls: 'parsi-docx-stat-label' });
	}
}
