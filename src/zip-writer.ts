/**
 * Pure TypeScript, zero-dependency ZIP archive writer (STORE method 0).
 * Uses only Uint8Array / DataView / TextEncoder — 100% compatible with
 * Obsidian Desktop, iOS, and Android without Node Buffer or external libs.
 */

export interface ZipEntryInput {
	path: string;
	data: Uint8Array;
	date: Date;
}

interface PreparedZipEntry {
	nameBytes: Uint8Array;
	data: Uint8Array;
	crc32: number;
	dosTime: number;
	dosDate: number;
	localHeaderOffset: number;
}

const UTF8_ENCODER = new TextEncoder();

const SIG_LOCAL_FILE_HEADER = 0x04034b50;
const SIG_CENTRAL_DIR_HEADER = 0x02014b50;
const SIG_END_OF_CENTRAL_DIR = 0x06054b50;

const FLAG_UTF8 = 0x0800;
const METHOD_STORE = 0;
const VERSION_NEEDED = 20;
const VERSION_MADE_BY = 20;

const CRC32_TABLE: Uint32Array = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let c = i;
		for (let bit = 0; bit < 8; bit++) {
			c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[i] = c >>> 0;
	}
	return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) {
		crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
	const year = Math.max(1980, Math.min(2107, date.getFullYear()));
	const month = date.getMonth() + 1;
	const day = date.getDate();
	const hours = date.getHours();
	const minutes = date.getMinutes();
	const seconds = Math.floor(date.getSeconds() / 2);

	const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
	const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
	return { dosTime, dosDate };
}

function normalizeZipPath(rawPath: string): string {
	return rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

export class ZipWriter {
	private readonly entries: ZipEntryInput[] = [];

	get size(): number {
		return this.entries.length;
	}

	addFile(path: string, content: string | Uint8Array, date: Date = new Date()): void {
		const normalizedPath = normalizeZipPath(path);
		if (!normalizedPath) {
			throw new Error('ZipWriter: file path cannot be empty.');
		}
		const data = typeof content === 'string' ? UTF8_ENCODER.encode(content) : content;
		this.entries.push({ path: normalizedPath, data, date });
	}

	build(): Uint8Array {
		const prepared: PreparedZipEntry[] = [];
		let localSectionSize = 0;
		let centralDirSize = 0;

		for (const entry of this.entries) {
			const nameBytes = UTF8_ENCODER.encode(entry.path);
			const crc32 = computeCrc32(entry.data);
			const { dosTime, dosDate } = toDosDateTime(entry.date);

			prepared.push({
				nameBytes,
				data: entry.data,
				crc32,
				dosTime,
				dosDate,
				localHeaderOffset: localSectionSize,
			});

			localSectionSize += 30 + nameBytes.length + entry.data.length;
			centralDirSize += 46 + nameBytes.length;
		}

		const totalSize = localSectionSize + centralDirSize + 22;
		const output = new Uint8Array(totalSize);
		const view = new DataView(output.buffer, output.byteOffset, output.byteLength);

		let offset = 0;

		for (const item of prepared) {
			view.setUint32(offset, SIG_LOCAL_FILE_HEADER, true);
			view.setUint16(offset + 4, VERSION_NEEDED, true);
			view.setUint16(offset + 6, FLAG_UTF8, true);
			view.setUint16(offset + 8, METHOD_STORE, true);
			view.setUint16(offset + 10, item.dosTime, true);
			view.setUint16(offset + 12, item.dosDate, true);
			view.setUint32(offset + 14, item.crc32, true);
			view.setUint32(offset + 18, item.data.length, true);
			view.setUint32(offset + 22, item.data.length, true);
			view.setUint16(offset + 26, item.nameBytes.length, true);
			view.setUint16(offset + 28, 0, true);
			offset += 30;

			output.set(item.nameBytes, offset);
			offset += item.nameBytes.length;

			output.set(item.data, offset);
			offset += item.data.length;
		}

		const centralDirOffset = offset;

		for (const item of prepared) {
			view.setUint32(offset, SIG_CENTRAL_DIR_HEADER, true);
			view.setUint16(offset + 4, VERSION_MADE_BY, true);
			view.setUint16(offset + 6, VERSION_NEEDED, true);
			view.setUint16(offset + 8, FLAG_UTF8, true);
			view.setUint16(offset + 10, METHOD_STORE, true);
			view.setUint16(offset + 12, item.dosTime, true);
			view.setUint16(offset + 14, item.dosDate, true);
			view.setUint32(offset + 16, item.crc32, true);
			view.setUint32(offset + 20, item.data.length, true);
			view.setUint32(offset + 24, item.data.length, true);
			view.setUint16(offset + 28, item.nameBytes.length, true);
			view.setUint16(offset + 30, 0, true);
			view.setUint16(offset + 32, 0, true);
			view.setUint16(offset + 34, 0, true);
			view.setUint16(offset + 36, 0, true);
			view.setUint32(offset + 38, 0, true);
			view.setUint32(offset + 42, item.localHeaderOffset, true);
			offset += 46;

			output.set(item.nameBytes, offset);
			offset += item.nameBytes.length;
		}

		view.setUint32(offset, SIG_END_OF_CENTRAL_DIR, true);
		view.setUint16(offset + 4, 0, true);
		view.setUint16(offset + 6, 0, true);
		view.setUint16(offset + 8, prepared.length, true);
		view.setUint16(offset + 10, prepared.length, true);
		view.setUint32(offset + 12, centralDirSize, true);
		view.setUint32(offset + 16, centralDirOffset, true);
		view.setUint16(offset + 20, 0, true);

		return output;
	}
}
