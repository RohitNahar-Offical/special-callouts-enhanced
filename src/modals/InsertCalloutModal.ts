import { App, Editor, Notice } from 'obsidian';
import { SpecialCalloutsSettings, CalloutStyle } from '../types';
import { DEFAULT_STANDARD_STYLES } from '../constants';
import { serializeMetadata, parseMetadata, extractMetadata } from '../parser';
import { findCalloutBlockAtCursor, TOP_CALLOUT_HEADER_RE } from '../utils';
import { renderUnifiedCalloutNode } from '../ui/UIComponents';
import { BaseScModal, UniversalCalloutDraft } from './BaseScModal';
import { MultiColumnBuilderModal, SavePresetDialogModal } from './MultiColumnBuilderModal';

export class InsertCalloutModal extends BaseScModal {
    private settings: SpecialCalloutsSettings;
    private editor: Editor;
    private selectedText: string;
    private liveCalloutWrapper: HTMLElement | null = null;

    // Existing Callout Detection State
    private existingRange: { from: { line: number; ch: number }; to: { line: number; ch: number } } | null = null;
    private isEditingExisting: boolean = false;

    // Form State
    private calloutType: string = 'note';
    private titleText: string = 'Note';
    private contentText: string = '';
    private iconName: string = 'pencil';
    private iconColor: string = '';
    private titleColor: string = '';
    private bgColor: string = '#448aff';
    private borderColor: string = '#448aff';
    private textColor: string = '';
    private linkColor: string = '';
    private gradient: string = '';
    private font: string = '';
    private fontSize: number = 3;
    private borderWidth: string = '1px';
    private borderStyle: string = 'solid';
    private borderRadius: string = '8px';
    private neon: string = '';
    private colCount: number | null = null;
    private compact: boolean = false;
    private center: boolean = false;
    private titleCenter: boolean = false;
    private noIcon: boolean = false;

    constructor(app: App, settings: SpecialCalloutsSettings, editor: Editor) {
        super(app);
        this.settings = settings;
        this.editor = editor;
        this.selectedText = editor.getSelection().trim();

        // Check if cursor or selection is inside an existing single callout
        const detected = this.findCalloutAtCursor();
        if (detected && this.parseExistingCallout(detected.text)) {
            this.existingRange = { from: detected.from, to: detected.to };
            this.isEditingExisting = true;
        } else {
            this.contentText = this.selectedText || 'Callout content goes here...';

            // Default new single callouts in Studio to Obsidian Glass
            const glassPreset = (this.settings.customStyles || []).find(
                s => s.name.toLowerCase() === 'obsidian-glass'
            );
            this.calloutType = glassPreset ? glassPreset.name : 'note';
            this.titleText = glassPreset ? 'Obsidian Glass' : 'Note';
            this.bgColor = glassPreset?.bg || '#1e1b4b';
            this.borderColor = glassPreset?.border || '#818cf8';
            this.titleColor = glassPreset?.titleColor || '#c7d2fe';
            this.textColor = glassPreset?.text || '#e2e8f0';
            this.linkColor = glassPreset?.link || '#a5b4fc';
            this.iconName = glassPreset?.icon || 'sparkles';
            this.iconColor = glassPreset?.iconColor || '#c084fc';
            this.gradient = glassPreset?.gradient || 'linear-gradient(135deg, rgba(99, 102, 241, 0.16) 0%, rgba(168, 85, 247, 0.10) 100%)';
            this.borderWidth = glassPreset?.borderWidth || '1px';
            this.borderStyle = glassPreset?.borderStyle || 'solid';
            this.borderRadius = glassPreset?.borderRadius || '14px';
            this.titleCenter = glassPreset?.titleCenter ?? true;

            if (this.settings.universalDefaults) {
                const u = this.settings.universalDefaults;
                if (u.borderWidth !== undefined && u.borderWidth !== '') this.borderWidth = u.borderWidth;
                if (u.borderStyle !== undefined && u.borderStyle !== '') this.borderStyle = u.borderStyle;
                if (u.borderRadius !== undefined && u.borderRadius !== '') this.borderRadius = u.borderRadius;
                if (u.col && u.col > 1) this.colCount = u.col;
                if (u.compact !== undefined) this.compact = u.compact;
                if (u.center !== undefined) this.center = u.center;
                if (u.titleCenter !== undefined) this.titleCenter = u.titleCenter;
                if (u.noIcon !== undefined) this.noIcon = u.noIcon;
            }
        }
    }

    private findCalloutAtCursor(): { text: string; from: { line: number; ch: number }; to: { line: number; ch: number } } | null {
        const selection = this.editor.getSelection();
        if (selection && /^\s*>\s*\[!([a-zA-Z0-9_-]+)(?:\|[^\]]+)?\]/m.test(selection)) {
            const cursorFrom = this.editor.getCursor('from');
            const cursorTo = this.editor.getCursor('to');
            return { text: selection, from: cursorFrom, to: cursorTo };
        }

        return findCalloutBlockAtCursor(this.editor, TOP_CALLOUT_HEADER_RE);
    }

    private parseExistingCallout(markdown: string): boolean {
        const lines = markdown.split('\n');
        if (lines.length === 0) return false;

        const headerLine = lines[0];
        const headMatch = headerLine.match(/^\s*>\s*\[!([a-zA-Z0-9_-]+)(?:\|([^\]]+))?\]\s*(.*)$/);
        if (!headMatch) return false;

        const rawType = headMatch[1].trim();
        if (rawType.toLowerCase() === 'multi-callout') {
            return false;
        }

        this.calloutType = rawType;
        const pipeMeta = headMatch[2] ? headMatch[2].trim() : '';
        let rawTitle = headMatch[3] ? headMatch[3].trim() : '';

        // Extract metadata span in title if present: e.g. "(bg:red, link:yellow) My Title" or "My Title (bg:red)"
        let metaStr = pipeMeta;
        const extracted = extractMetadata(rawTitle, (this.settings.customLayouts || []).map(l => l.name));
        if (extracted) {
            metaStr = metaStr ? `${metaStr}, ${extracted.content}` : extracted.content;
            rawTitle = extracted.title;
        }

        this.titleText = rawTitle || this.calloutType.charAt(0).toUpperCase() + this.calloutType.slice(1);

        // Extract clean body lines (strip leading > and optional space)
        const bodyLines = lines.slice(1).map(l => l.replace(/^\s*>\s?/, ''));
        this.contentText = bodyLines.join('\n');

        // Apply metadata if found
        if (metaStr) {
            const parsed = parseMetadata(
                metaStr,
                this.settings.standardColors,
                this.settings.customColors,
                (this.settings.customLayouts || []).map(l => l.name)
            );
            const cfg = parsed.config;
            if (cfg.bg) this.bgColor = cfg.bg;
            if (cfg.border) this.borderColor = cfg.border;
            if (cfg.text) this.textColor = cfg.text;
            if (cfg.link) this.linkColor = cfg.link;
            if (cfg.titleColor) this.titleColor = cfg.titleColor;
            if (cfg.iconColor) this.iconColor = cfg.iconColor;
            if (cfg.icon) this.iconName = cfg.icon;
            if (cfg.font) this.font = cfg.font;
            if (cfg.fontSize) this.fontSize = cfg.fontSize;
            if (cfg.borderWidth) this.borderWidth = cfg.borderWidth;
            if (cfg.borderStyle) this.borderStyle = cfg.borderStyle;
            if (cfg.radius) this.borderRadius = cfg.radius;
            if (cfg.neon) this.neon = cfg.neon;
            if (cfg.gradient) this.gradient = cfg.gradient;
            if (cfg.col) this.colCount = cfg.col;
            if (cfg.compact !== undefined) this.compact = cfg.compact;
            if (cfg.center !== undefined) this.center = cfg.center;
            if (cfg.titleCenter !== undefined) this.titleCenter = cfg.titleCenter;
            if (cfg.noIcon !== undefined) this.noIcon = cfg.noIcon;
        } else {
            const std = DEFAULT_STANDARD_STYLES[this.calloutType.toLowerCase()];
            if (std) {
                this.bgColor = std.bg;
                this.borderColor = std.border;
                this.iconName = std.icon;
            }
            const custom = this.settings.customStyles.find(s => s.name.toLowerCase() === this.calloutType.toLowerCase());
            if (custom) {
                this.bgColor = custom.bg || '#448aff';
                this.borderColor = custom.border || '#448aff';
                this.textColor = custom.text || '';
                this.linkColor = custom.link || '';
                this.titleColor = custom.titleColor || '';
                this.iconColor = custom.iconColor || '';
                this.iconName = custom.icon || 'pencil';
                this.font = custom.font || '';
                this.fontSize = custom.fontSize ?? 3;
                this.borderWidth = custom.borderWidth || '1px';
                this.borderStyle = custom.borderStyle || 'solid';
                this.borderRadius = custom.borderRadius || '8px';
                this.neon = custom.neon || '';
                this.gradient = custom.gradient || '';
                this.compact = !!custom.compact;
                this.center = !!custom.center;
                this.titleCenter = !!custom.titleCenter;
                this.noIcon = !!custom.noIcon;
            }
        }

        return true;
    }

    onOpen(): void {
        this.modalEl.addClass('sc-inserter-modal', 'sc-bento-modal');
        this.renderModal();
    }

    private renderModal(): void {
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass('special-callouts-ui', 'sc-bento-shell');

        this.closeSuggesters();

        // 1. Unified Studio Header + Sticky Live Preview
        const header = this.renderStudioHeader(contentEl, {
            icon: this.iconName || 'sparkles',
            title: this.isEditingExisting ? 'Edit Callout' : 'Special Callout Studio',
            subtitle: `Type: [!${this.calloutType}]`,
            badge: this.isEditingExisting ? 'Editing' : undefined,
            activeMode: 'single',
            onSwitchMode: (mode) => {
                if (mode === 'multi') {
                    this.closeSuggesters();
                    this.close();
                    new MultiColumnBuilderModal(this.app, this.settings, this.editor, {
                        initialDraft: this.toDraft(),
                        existingRange: this.existingRange
                    }).open();
                }
            }
        });

        const previewWrap = header.createDiv({ cls: 'sc-bento-preview-strip' });
        this.liveCalloutWrapper = previewWrap.createDiv({ cls: 'sc-live-preview-wrap' });
        this.updateLivePreview();

        // 2. Two-Column Universal Bento Body
        const body = contentEl.createDiv({ cls: 'sc-bento-body' });
        const grid = body.createDiv({ cls: 'sc-bento-grid' });
        const draft = this.toDraft();
        this.renderUniversalCalloutBento(grid, draft, {
            settings: this.settings,
            editorRows: 4,
            contentPlaceholder: 'Type callout content, [[links]], #tags, or lists...',
            onChange: () => {
                this.syncFromDraft(draft);
                this.updateLivePreview();
            },
            onTypeChange: (val, d) => {
                this.applyPresetToDraft(d, val, this.settings, { updateTitle: true });
                this.syncFromDraft(d);
                this.renderModal();
            }
        });

        // 3. Unified Studio Footer
        this.renderStudioFooter(contentEl, {
            leftBtn: {
                label: 'Save as Preset',
                icon: 'bookmark-plus',
                onClick: () => {
                    const defaultName = this.calloutType && !['note', 'tip', 'info', 'warning', 'danger', 'success', 'question', 'quote', 'bug', 'example', 'summary', 'important', 'caution', 'todo'].includes(this.calloutType.toLowerCase())
                        ? this.calloutType
                        : '';
                    new SavePresetDialogModal(
                        this.app,
                        defaultName,
                        async (name) => {
                            await this.saveCurrentAsPreset(name);
                        },
                        {
                            title: 'Save Callout Style Preset',
                            desc: 'Enter a name for this custom callout style to reuse it via > [!your-preset] and in settings.',
                            placeholder: 'my-custom-style'
                        }
                    ).open();
                }
            },
            primaryLabel: this.isEditingExisting ? 'Update Callout' : 'Insert Into Note',
            onCancel: () => this.close(),
            onPrimary: () => {
                this.insertCallout();
                this.close();
            }
        });
    }

    private async saveCurrentAsPreset(name: string): Promise<void> {
        const cleanName = name.trim().toLowerCase().replace(/\s+/g, '-');
        if (!cleanName) {
            new Notice('Please enter a valid preset name.');
            return;
        }

        const newStyle: CalloutStyle = {
            name: cleanName,
            bg: this.bgColor,
            border: this.borderColor,
            text: this.textColor || '',
            link: this.linkColor || '',
            titleColor: this.titleColor || '',
            iconColor: this.iconColor || '',
            icon: this.iconName || 'pencil',
            font: this.font || '',
            fontSize: this.fontSize,
            borderWidth: this.borderWidth,
            borderStyle: this.borderStyle,
            borderRadius: this.borderRadius,
            neon: this.neon || '',
            gradient: this.gradient || '',
            compact: !!this.compact,
            center: !!this.center,
            titleCenter: !!this.titleCenter,
            noIcon: !!this.noIcon,
            showInCommandPalette: false
        };

        if (!this.settings.customStyles) {
            this.settings.customStyles = [];
        }

        const existingIdx = this.settings.customStyles.findIndex(s => s.name.toLowerCase() === cleanName);
        if (existingIdx >= 0) {
            this.settings.customStyles[existingIdx] = newStyle;
            new Notice(`Updated custom style preset "${cleanName}"!`);
        } else {
            this.settings.customStyles.push(newStyle);
            new Notice(`Saved custom style preset "${cleanName}"!`);
        }

        const appWithPlugins = this.app as unknown as {
            plugins?: { getPlugin?: (id: string) => { saveSettings?: () => Promise<void> } | undefined };
        };
        const plugin = appWithPlugins.plugins?.getPlugin?.('special-callouts');
        if (plugin && typeof plugin.saveSettings === 'function') {
            await plugin.saveSettings();
        }

        this.calloutType = cleanName;
        this.updateLivePreview();
        this.renderModal();
    }

    private toDraft(): UniversalCalloutDraft {
        return {
            type: this.calloutType,
            title: this.titleText,
            content: this.contentText,
            bgColor: this.bgColor,
            borderColor: this.borderColor,
            titleColor: this.titleColor,
            iconColor: this.iconColor,
            textColor: this.textColor,
            linkColor: this.linkColor,
            neon: this.neon,
            gradient: this.gradient,
            iconName: this.iconName,
            font: this.font,
            fontSize: this.fontSize,
            borderWidth: this.borderWidth,
            borderStyle: this.borderStyle,
            borderRadius: this.borderRadius,
            colCount: this.colCount,
            compact: this.compact,
            center: this.center,
            titleCenter: this.titleCenter,
            noIcon: this.noIcon
        };
    }

    private syncFromDraft(d: UniversalCalloutDraft): void {
        this.calloutType = d.type;
        this.titleText = d.title;
        this.contentText = d.content;
        this.bgColor = d.bgColor;
        this.borderColor = d.borderColor;
        this.titleColor = d.titleColor;
        this.iconColor = d.iconColor;
        this.textColor = d.textColor;
        this.linkColor = d.linkColor;
        this.neon = d.neon;
        this.gradient = d.gradient;
        this.iconName = d.iconName;
        this.font = d.font;
        this.fontSize = d.fontSize;
        this.borderWidth = d.borderWidth;
        this.borderStyle = d.borderStyle;
        this.borderRadius = d.borderRadius;
        this.colCount = d.colCount ?? null;
        this.compact = d.compact;
        this.center = d.center;
        this.titleCenter = d.titleCenter;
        this.noIcon = d.noIcon;
    }

    private updateLivePreview(): void {
        if (!this.liveCalloutWrapper) return;
        this.liveCalloutWrapper.empty();

        renderUnifiedCalloutNode({
            app: this.app,
            component: this.resetPreviewComponent(),
            container: this.liveCalloutWrapper,
            style: this.draftToCalloutStyle(this.toDraft()),
            type: this.calloutType,
            title: this.titleText,
            content: this.contentText,
            col: this.colCount
        });
    }

    private insertCallout(): void {
        const serialized = serializeMetadata(this.draftToCalloutConfig(this.toDraft()));
        const metaStr = serialized ? ` (${serialized})` : '';
        const header = `> [!${this.calloutType}]${metaStr} ${this.titleText}\n`;
        const body = this.contentText
            .split('\n')
            .map(l => `> ${l}`)
            .join('\n');

        const fullBlock = `${header}${body}\n`;
        if (this.existingRange) {
            this.editor.replaceRange(fullBlock.trimEnd() + '\n', this.existingRange.from, this.existingRange.to);
            new Notice('Callout updated!');
        } else {
            this.editor.replaceSelection(fullBlock);
            new Notice('Inserted Callout!');
        }
    }

    onClose(): void {
        this.liveCalloutWrapper = null;
        super.onClose();
    }
}
