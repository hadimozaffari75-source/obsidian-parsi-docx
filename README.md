# Parsi DOCX Exporter

A zero-dependency, **no-Pandoc** Obsidian plugin that exports Markdown notes and entire folders directly to native Microsoft Word (`.docx`) files — built with **first-class Persian/Arabic RTL & BiDi support**, separate Persian and Latin fonts, **native Word bottom-of-page footnotes**, and **batch folder export**.

Works on **Desktop (Windows, macOS, Linux)** and **Mobile (iOS, Android)**.

## Key Features

- **Zero Pandoc / Zero External Tools**: Pure TypeScript OOXML + ZIP generator with no Node.js built-ins (`isDesktopOnly: false`).
- **First-Class Persian/Arabic RTL & BiDi**:
  - Automatic per-paragraph direction detection (`w:bidi`) and fine-grained BiDi run splitting (`w:rtl` / `w:rtl w:val="0"`).
  - Separate fonts for Persian/Arabic (`w:cs`, e.g., `B Nazanin`, `Vazirmatn`, `IRLotus`) and Latin (`w:ascii`, e.g., `Times New Roman`, `Calibri`).
  - Optional numeral conversion (Persian `۰-۹`, Arabic-Indic `٠-٩`, or Latin `0-9`) without touching code or URLs.
- **Native Word Footnotes (`word/footnotes.xml`)**:
  - Supports standard Markdown footnotes (`[^1]`, multi-paragraph definitions) and inline footnotes (`^[note]`).
  - Right-aligned RTL footnote separator line and per-page or continuous numbering.
- **Batch Folder Export**:
  - Export all `.md` files in any folder (and optional subfolders) into separate `.docx` files with a progress modal, cancellation support, and summary report.
- **Modern Tabbed Settings with Live Preview**:
  - 4 one-click presets (Scholarly Persian, Vaziri Book Trim, Modern Persian, English LTR), live mini-page preview, one-click font chips, heading accent color picker, H1 page breaks, and `PAGE / NUMPAGES` footer numbering.

## Installation

### Via Community Plugins (once published)
1. Open **Settings → Community plugins → Browse**.
2. Search for **Parsi DOCX Exporter**, click **Install**, then **Enable**.

### Manual / Release Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/hadimozaffari75-source/obsidian-parsi-docx/releases).
2. Place them inside `<YourVault>/.obsidian/plugins/parsi-docx-exporter/`.
3. Reload Obsidian and enable **Parsi DOCX Exporter** in **Settings → Community plugins**.

## Build from Source

```bash
npm install
npm run build
```

---

<div dir="rtl">

# خروجی ورد پارسی (Parsi DOCX Exporter)

پلاگین کاملاً مستقل و **بدون نیاز به Pandoc** برای تبدیل یادداشت‌ها و پوشه‌های آبسیدین به فایل‌های استاندارد Microsoft Word (`.docx`) با **پشتیبانی بومی فارسی/عربی (RTL و BiDi)**، **فونت مجزای فارسی و لاتین**، **پاورقی واقعی پایین صفحه ورد** و **تبدیل گروهی پوشه به فایل‌های مجزا**.

## ویژگی‌های شاخص
- بدون نیاز به Pandoc؛ سازگار با دسکتاپ (ویندوز، مک، لینوکس) و موبایل (اندروید و iOS).
- صفحه تنظیمات حرفه‌ای ۴ تبه همراه با **پیش‌نمایش زنده صفحه Word**، ۴ پروفایل آماده (پژوهشی/حوزوی، کتابی قطع وزیری، مدرن فارسی، انگلیسی) و انتخاب یک‌کلیکی فونت‌های محبوب.
- پاورقی بومی Microsoft Word با خط جداکننده راست‌به‌چپ و شماره‌گذاری صفحه‌به‌صفحه یا پیوسته.
- تبدیل گروهی کل یک پوشه (و زیرپوشه‌ها) به فایل‌های `.docx` جداگانه با کلیک راست روی پوشه.

## نویسنده و لایسنس
توسعه‌یافته توسط **Hadi Mozaffari** تحت لایسنس MIT.

</div>
