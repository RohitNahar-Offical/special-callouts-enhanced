/**
 * Special Callouts - Main Plugin Entry Point
 * Advanced callout styling with grid layouts, custom colors, gradients, glow effects, and multi-column support
 * 
 * IMPORTANT: Before modifying this file, read RULES.md for mandatory protocols.
 * 
 * @author ROHIT-NAHAR
 * @license MIT
 */

import { Plugin, Editor, Menu, requestUrl } from 'obsidian';
import { SpecialCalloutsSettings, CustomLayoutBoxPreset } from './src/types';
import { DEFAULT_SETTINGS } from './src/constants';
import { CalloutProcessor } from './src/processor';
import { clearMetadataCache, serializeMetadata } from './src/parser';
import { isCursorInMultiCallout } from './src/utils';
import { SpecialCalloutsSettingTab } from './src/settings/SettingsTab';
import { InsertCalloutModal } from './src/modals/InsertCalloutModal';
import { MultiColumnBuilderModal } from './src/modals/MultiColumnBuilderModal';
import { ChangelogModal } from './src/modals/ChangelogModal';

/**
 * Formats the "Default Callout Metadata" setting into the parenthesised form the renderer
 * actually parses. Tolerates the user typing their own parentheses around it.
 *
 * Returns a leading-space-prefixed block ready to append after `]`, or '' when unset.
 */
function formatMetadata(raw: string | undefined): string {
    const meta = (raw || '').trim();
    if (!meta) return '';
    const inner = meta.startsWith('(') && meta.endsWith(')') ? meta.slice(1, -1).trim() : meta;
    return inner ? ` (${inner})` : '';
}

/**
 * Main plugin class
 */
export default class SpecialCallouts extends Plugin {
    settings: SpecialCalloutsSettings;
    private processor: CalloutProcessor;
    private registeredStyleCommands: Set<string> = new Set();

    async onload(): Promise<void> {
        await this.loadSettings();

        // Initialize callout processor
        this.processor = new CalloutProcessor(this.settings);

        // Add settings tab
        this.addSettingTab(new SpecialCalloutsSettingTab(this.app, this));

        // Register commands
        this.registerCommands();

        // Register markdown post processor for callouts
        this.registerMarkdownPostProcessor((element) => {
            if (element.classList?.contains('callout')) {
                this.processor.processCallout(element);
            }
            const nested = element.querySelectorAll<HTMLElement>('.callout');
            for (let i = 0; i < nested.length; i++) {
                this.processor.processCallout(nested[i]);
            }
        });

        // Live Preview (Editing Mode) observer for dynamic CodeMirror 6 widget additions with debounced RAF batching
        const pendingNodes: Set<HTMLElement> = new Set();
        let rafId: number | null = null;

        const processPendingNodes = () => {
            rafId = null;
            if (pendingNodes.size === 0) return;

            for (const el of pendingNodes) {
                if (!el.isConnected) continue;

                if (el.classList.contains('callout')) {
                    this.processor.processCallout(el);
                } else {
                    const callouts = el.querySelectorAll<HTMLElement>('.callout');
                    const len = callouts.length;
                    for (let j = 0; j < len; j++) {
                        this.processor.processCallout(callouts[j]);
                    }
                }
            }
            pendingNodes.clear();
        };

        const livePreviewObserver = new MutationObserver((mutations) => {
            let queued = false;
            for (let i = 0; i < mutations.length; i++) {
                const mutation = mutations[i];
                for (let j = 0; j < mutation.addedNodes.length; j++) {
                    const node = mutation.addedNodes[j];
                    if (node.nodeType === 1) {
                        const el = node as HTMLElement;
                        const cls = (typeof el.className === "string" ? el.className : (typeof (el.className as unknown as { baseVal?: string })?.baseVal === "string" ? (el.className as unknown as { baseVal?: string }).baseVal : "")) || "";
                        // Early fast-path exit for non-editor structural UI nodes
                        if (cls && (
                            cls.includes('tree-item') ||
                            cls.includes('nav-folder') ||
                            cls.includes('workspace-ribbon') ||
                            cls.includes('status-bar') ||
                            cls.includes('menu') ||
                            cls.includes('tooltip') ||
                            cls.includes('suggestion')
                        )) {
                            continue;
                        }

                        if (el.classList.contains('callout')) {
                            pendingNodes.add(el);
                            queued = true;
                        } else if (el.childElementCount > 0 && (
                            cls.includes('cm-embed-block') ||
                            cls.includes('cm-callout') ||
                            cls.includes('cm-content') ||
                            cls.includes('markdown-rendered') ||
                            cls.includes('workspace-leaf') ||
                            cls.includes('view-content')
                        )) {
                            pendingNodes.add(el);
                            queued = true;
                        }
                    }
                }
            }

            if (queued && rafId === null) {
                rafId = window.requestAnimationFrame(processPendingNodes);
            }
        });

        const targetContainer = this.app.workspace.containerEl || activeDocument.body;
        livePreviewObserver.observe(targetContainer, { childList: true, subtree: true });
        this.register(() => {
            if (rafId !== null) window.cancelAnimationFrame(rafId);
            livePreviewObserver.disconnect();
        });

        // Register right-click context menu in editor
        this.registerEvent(
            this.app.workspace.on('editor-menu', (menu: Menu, editor: Editor) => {
                menu.addItem((item) => {
                    item
                        .setTitle('Special Callout Studio (Create / Edit)...')
                        .setIcon('layout-grid')
                        .onClick(() => this.openStudioForEditor(editor));
                });
            })
        );

        // Process already-mounted callouts & defer changelog check until layout is ready
        this.app.workspace.onLayoutReady(() => {
            this.processor.reprocessContainer(this.app.workspace.containerEl);

            const delayedScanTimer = window.setTimeout(() => {
                this.processor.reprocessContainer(this.app.workspace.containerEl);
            }, 1200);
            this.register(() => window.clearTimeout(delayedScanTimer));

            const changelogTimer = window.setTimeout(() => {
                void this.checkVersionChangelog();
            }, 1000);
            this.register(() => window.clearTimeout(changelogTimer));
        });
    }

    private openStudioForEditor(editor: Editor): void {
        if (isCursorInMultiCallout(editor)) {
            new MultiColumnBuilderModal(this.app, this.settings, editor).open();
        } else {
            new InsertCalloutModal(this.app, this.settings, editor).open();
        }
    }

    /**
     * Registers core and custom plugin commands
     */
    private registerCommands(): void {
        // Unified Special Callout Studio (Create / Edit Single & Multi)
        this.addCommand({
            id: 'open-special-callout-studio',
            name: 'Special Callout Studio (Create / Edit Single & Multi)...',
            editorCallback: (editor) => this.openStudioForEditor(editor)
        });

        this.addCommand({
            id: 'view-changelog',
            name: "View What's New / Changelog",
            callback: () => {
                void this.openChangelogModal();
            }
        });

        this.registerStyleCommands();
    }

    /**
     * Registers one insert command per saved custom style.
     */
    private registerStyleCommands(): void {
        this.settings.customStyles
            .filter((style) => style.showInCommandPalette === true)
            .forEach((style) => {
                const id = `insert-${style.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
                if (this.registeredStyleCommands.has(id)) return;
                this.registeredStyleCommands.add(id);

                this.addCommand({
                    id,
                    name: `Insert "${style.name}" Callout`,
                    editorCallback: (editor) => this.insertCalloutTemplate(editor, style.name)
                });
            });

        (this.settings.customLayouts || [])
            .filter((layout) => layout.showInCommandPalette === true)
            .forEach((layout) => {
                const id = `insert-layout-${layout.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
                if (this.registeredStyleCommands.has(id)) return;
                this.registeredStyleCommands.add(id);

                this.addCommand({
                    id,
                    name: `Insert "${layout.name}" Layout`,
                    editorCallback: (editor) => {
                        let template = `> [!multi-callout] (${layout.name})\n>\n`;
                        if (layout.boxes && layout.boxes.length > 0) {
                            layout.boxes.forEach((box: CustomLayoutBoxPreset, idx: number) => {
                                const meta = serializeMetadata({
                                    bg: box.bgColor,
                                    border: box.borderColor,
                                    text: box.textColor,
                                    link: box.linkColor,
                                    titleColor: box.titleColor,
                                    iconColor: box.iconColor,
                                    icon: box.iconName,
                                    font: box.font,
                                    fontSize: box.fontSize !== undefined && box.fontSize !== 3 ? box.fontSize : null,
                                    borderWidth: box.borderWidth && box.borderWidth !== '1px' ? box.borderWidth : '',
                                    borderStyle: box.borderStyle && box.borderStyle !== 'solid' ? box.borderStyle : '',
                                    radius: box.borderRadius && box.borderRadius !== '8px' ? box.borderRadius : '',
                                    neon: box.neon,
                                    gradient: box.gradient,
                                    col: box.col ?? null,
                                    compact: Boolean(box.compact),
                                    center: Boolean(box.center),
                                    titleCenter: Boolean(box.titleCenter),
                                    noIcon: Boolean(box.noIcon)
                                });
                                const metaPart = meta ? ` (${meta})` : '';
                                const boxType = box.type || 'note';
                                const boxTitle = box.title || `Panel ${idx + 1}`;
                                const boxLines = (box.content || 'Content')
                                    .split('\n')
                                    .map((line) => `>> ${line}`)
                                    .join('\n');
                                template += `>> [!${boxType}]${metaPart} ${boxTitle}\n${boxLines}\n>\n`;
                            });
                        } else {
                            for (let i = 1; i <= layout.cols; i++) {
                                template += `>> [!note] Panel ${i}\n>> Content\n>\n`;
                            }
                        }
                        editor.replaceRange(template, editor.getCursor());
                    }
                });
            });
    }

    /**
     * Helper to insert a callout template with default metadata
     */
    private insertCalloutTemplate(editor: Editor, type: string): void {
        const cursor = editor.getCursor();
        const calloutText = `> [!${type}]${formatMetadata(this.settings.defaultMetadata)}\n> `;
        editor.replaceRange(calloutText, cursor);
        editor.setCursor({ line: cursor.line + 1, ch: 2 });
    }

    onunload(): void {
        this.processor.cleanup();
    }

    /**
     * Checks if the plugin was freshly installed or updated and shows the changelog modal once.
     */
    private async checkVersionChangelog(): Promise<void> {
        const currentVersion = this.manifest.version;
        if (!this.settings.lastVersion || this.settings.lastVersion !== currentVersion) {
            this.settings.lastVersion = currentVersion;
            await this.saveSettings();
            await this.openChangelogModal();
        }
    }

    /**
     * Fetches version.md from GitHub (main, with dev fallback) and displays the ChangelogModal.
     */
    async openChangelogModal(): Promise<void> {
        try {
            const currentVersion = this.manifest.version;
            let content = '';

            try {
                const mainUrl = 'https://raw.githubusercontent.com/RohitNahar-Offical/special-callouts-enhanced/main/version.md';
                const response = await requestUrl({ url: mainUrl });
                if (response.status === 200 && response.text) {
                    content = response.text;
                }
            } catch {
                // Network or branch unreachable
            }

            if (!content || !content.includes(currentVersion)) {
                try {
                    const devUrl = 'https://raw.githubusercontent.com/RohitNahar-Offical/special-callouts-enhanced/dev/version.md';
                    const devResponse = await requestUrl({ url: devUrl });
                    if (devResponse.status === 200 && devResponse.text) {
                        content = devResponse.text;
                    }
                } catch {
                    // Fallback failed
                }
            }

            if (content && content.trim().length > 0) {
                new ChangelogModal(this.app, content, currentVersion).open();
            }
        } catch (err) {
            console.error('Special Callouts Enhanced: failed to display changelog', err as Error);
        }
    }

    /**
     * Loads settings, filling in defaults the saved file predates.
     */
    async loadSettings(): Promise<void> {
        const saved = ((await this.loadData()) || {}) as Partial<SpecialCalloutsSettings>;

        this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
        this.settings.customStyles = Array.isArray(saved.customStyles) ? saved.customStyles : (DEFAULT_SETTINGS.customStyles || []);
        this.settings.customColors = Array.isArray(saved.customColors) ? saved.customColors : (DEFAULT_SETTINGS.customColors || []);
        this.settings.customLayouts = Array.isArray(saved.customLayouts) ? saved.customLayouts : (DEFAULT_SETTINGS.customLayouts || []);
        this.settings.standardStyles = Object.assign({}, DEFAULT_SETTINGS.standardStyles, saved.standardStyles);
        this.settings.standardColors = Object.assign({}, DEFAULT_SETTINGS.standardColors, saved.standardColors);
        this.settings.universalDefaults = Object.assign({}, DEFAULT_SETTINGS.universalDefaults, saved.universalDefaults);
    }

    async saveSettings(): Promise<void> {
        await this.saveData(this.settings);
        this.registerStyleCommands();
        clearMetadataCache();
        if (this.processor) {
            this.processor.updateSettings(this.settings);
        }
    }
}

