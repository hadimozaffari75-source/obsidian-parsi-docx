import { Notice, Platform, Plugin, TAbstractFile, TFile, TFolder } from 'obsidian';
import {
	BatchExportOptions,
	BatchExportSummary,
	BatchProgress,
	CancellationToken,
	DEFAULT_SETTINGS,
	ParsiDocxSettings,
} from './types';
import { fmt, getDict } from './i18n';
import { exportFolderBatch, exportSingleFile } from './batch-exporter';
import { ParsiDocxSettingTab } from './settings-tab';
import { BatchExportModal } from './batch-modal';

export default class ParsiDocxPlugin extends Plugin {
	settings: ParsiDocxSettings = { ...DEFAULT_SETTINGS };

	async onload(): Promise<void> {
		await this.loadSettings();

		const t = () => getDict(this.settings.uiLanguage);

		// Ribbon Icon: Quick export current note
		this.addRibbonIcon('file-text', t().cmdExportCurrent, async () => {
			await this.exportActiveNote();
		});

		// Command 1: Export current note to Word (.docx)
		this.addCommand({
			id: 'export-current-note-docx',
			name: t().cmdExportCurrent,
			checkCallback: (checking: boolean) => {
				const active = this.app.workspace.getActiveFile();
				if (active && active.extension === 'md') {
					if (!checking) {
						void this.exportFileWithNotice(active);
					}
					return true;
				}
				return false;
			},
		});

		// Command 2: Batch export folder to separate Word (.docx) files
		this.addCommand({
			id: 'batch-export-folder-docx',
			name: t().cmdBatchExportFolder,
			callback: () => {
				const active = this.app.workspace.getActiveFile();
				const initialFolder = active?.parent ?? this.app.vault.getRoot();
				new BatchExportModal(this.app, this, initialFolder).open();
			},
		});

		// File Explorer context menu (both single .md files AND folders!)
		this.registerEvent(
			this.app.workspace.on('file-menu', (menu, file: TAbstractFile) => {
				if (file instanceof TFile && file.extension.toLowerCase() === 'md') {
					menu.addItem((item) => {
						item
							.setTitle(t().menuExportFile)
							.setIcon('file-text')
							.onClick(async () => {
								await this.exportFileWithNotice(file);
							});
					});
				} else if (file instanceof TFolder) {
					menu.addItem((item) => {
						item
							.setTitle(t().menuExportFolder)
							.setIcon('folder-output')
							.onClick(() => {
								new BatchExportModal(this.app, this, file).open();
							});
					});
				}
			}),
		);

		// Editor context menu
		this.registerEvent(
			this.app.workspace.on('editor-menu', (menu, _editor, view) => {
				const file = view.file;
				if (file && file.extension.toLowerCase() === 'md') {
					menu.addItem((item) => {
						item
							.setTitle(t().menuExportFile)
							.setIcon('file-text')
							.onClick(async () => {
								await this.exportFileWithNotice(file);
							});
					});
				}
			}),
		);

		// Settings Tab
		this.addSettingTab(new ParsiDocxSettingTab(this.app, this));
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<ParsiDocxSettings> | null;
		this.settings = { ...DEFAULT_SETTINGS, ...(loaded ?? {}) };
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	async exportActiveNote(): Promise<void> {
		const t = getDict(this.settings.uiLanguage);
		const file = this.app.workspace.getActiveFile();
		if (!file || file.extension.toLowerCase() !== 'md') {
			new Notice(t.noticeNoActiveFile);
			return;
		}
		await this.exportFileWithNotice(file);
	}

	async exportFileWithNotice(file: TFile): Promise<void> {
		const t = getDict(this.settings.uiLanguage);
		try {
			const outputPath = await exportSingleFile(this.app, file, this.settings);
			new Notice(fmt(t.noticeExportSuccess, { path: outputPath }), 5000);

			if (this.settings.openAfterExport && Platform.isDesktopApp) {
				const openWithDefault = (this.app as unknown as { openWithDefaultApp?: (path: string) => void })
					.openWithDefaultApp;
				if (typeof openWithDefault === 'function') {
					openWithDefault.call(this.app, outputPath);
				}
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			new Notice(fmt(t.noticeExportError, { error: msg }), 7000);
		}
	}

	async exportFolder(
		folder: TFolder,
		options: BatchExportOptions,
		onProgress?: (progress: BatchProgress) => void,
		cancelToken?: CancellationToken,
	): Promise<BatchExportSummary> {
		return exportFolderBatch(this.app, folder, this.settings, options, onProgress, cancelToken);
	}
}
