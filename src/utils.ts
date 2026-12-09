/**
 * Special Callouts - Utility Functions
 * Reusable helper functions
 */

/**
 * Debounce: Controls frequently called functions
 * Waits until the specified time has passed since the last call
 */
export function debounce<T extends (...args: unknown[]) => void>(
    func: T,
    wait: number
): T {
    // window.setTimeout yields a number; @types/node would otherwise infer NodeJS.Timeout
    let timeout: number | null = null;
    return ((...args: Parameters<T>) => {
        if (timeout !== null) window.clearTimeout(timeout);
        timeout = window.setTimeout(() => func(...args), wait);
    }) as T;
}

/**
 * Throttle: Ensures function runs at most once per interval
 */
export function throttle<T extends (...args: unknown[]) => void>(
    func: T,
    limit: number
): T {
    let inThrottle = false;
    return ((...args: Parameters<T>) => {
        if (!inThrottle) {
            func(...args);
            inThrottle = true;
            window.setTimeout(() => inThrottle = false, limit);
        }
    }) as T;
}

const HEX_REGEX = /^#?([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
const NUMERIC_REGEX = /^-?\d*\.?\d+$/;

/**
 * Validates hex color code
 * @param hex - Color code to validate
 * @returns true if valid hex code
 */
export function isValidHex(hex: string): boolean {
    return HEX_REGEX.test(hex.trim());
}

/**
 * Normalizes hex code - converts 3-char to 6-char format
 * @param hex - Color code to normalize
 * @returns 6-character uppercase hex code
 */
export function normalizeHex(hex: string): string {
    if (!hex.startsWith('#')) hex = '#' + hex;
    if (hex.length === 4) {
        hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
    }
    return hex.toUpperCase();
}

/**
 * Resolves color value from name or hex
 * @param value - Color name or hex value
 * @param standardColors - Standard color palette
 * @param customColors - Custom user colors
 * @returns Resolved hex color
 */
export function resolveColor(
    value: string,
    standardColors: Record<string, string>,
    customColors: Array<{ name: string; hex: string }>
): string {
    // Check standard color name
    const std = standardColors[value.toLowerCase()];
    if (std) return std;

    // Check custom color name
    const custom = customColors.find(c => c.name.toLowerCase() === value.toLowerCase());
    if (custom) return custom.hex;

    // Return as-is (assume hex code)
    return value;
}

const transparentBgCache = new Map<string, string>();

/**
 * Creates transparent background using CSS color-mix with micro-caching
 * @param color - Base color
 * @param opacity - Opacity percentage (default 10)
 */
export function createTransparentBg(color: string, opacity: number = 10): string {
    const key = `${color}::${opacity}`;
    const cached = transparentBgCache.get(key);
    if (cached) {
        transparentBgCache.delete(key);
        transparentBgCache.set(key, cached);
        return cached;
    }

    const result = `color-mix(in srgb, ${color} ${opacity}%, transparent)`;
    if (transparentBgCache.size >= 200) {
        for (const firstKey of transparentBgCache.keys()) {
            transparentBgCache.delete(firstKey);
            break;
        }
    }
    transparentBgCache.set(key, result);
    return result;
}

/**
 * True when a value is already a finished CSS gradient function.
 *
 * A saved style stores the composed `linear-gradient(90deg, …)` in its `bg` field, while
 * inline metadata writes the `c1-c2` shorthand. The two have to be told apart before the
 * value is used: treating the finished form as a colour mixes it into `color-mix()`, which
 * is invalid and drops the background, and splitting it on '-' tears the function name in
 * half.
 */
export function isCssGradient(value: string): boolean {
    return /^(repeating-)?(linear|radial|conic)-gradient\(/i.test(value.trim());
}

/**
 * Resolves any gradient string (full CSS function or hyphen-separated stops like `red-blue`
 * or `purple-pink-blue`) into a valid CSS gradient declaration, mapping palette names when provided.
 */
export function resolveGradientCss(
    gradient: string,
    standardColors: Record<string, string> = {},
    customColors: { name: string; hex: string }[] = []
): string | null {
    const trimmed = (gradient || '').trim();
    if (!trimmed) return null;
    if (isCssGradient(trimmed)) return trimmed;

    const parts = trimmed.split('-').map(s => s.trim()).filter(Boolean);
    if (parts.length < 2) return null;

    const resolved = parts.map(c => resolveColor(c, standardColors, customColors));
    return `linear-gradient(90deg, ${resolved.join(', ')})`;
}

/**
 * Normalizes a length to a CSS px value.
 *
 * Inline metadata is written unitless (`radius:20`) while saved presets may hold either
 * form. Every caller used to append 'px' on its own, which turned a preset storing '4px'
 * into '4pxpx' and dropped the declaration. Routing both paths through here keeps the
 * two notations interchangeable.
 *
 * @param value - Unitless number or a value that already carries a unit
 * @returns Value with 'px' appended when it is purely numeric, otherwise unchanged
 */
export function toPx(value: string | number): string {
    const raw = String(value).trim();
    if (!raw) return '';
    return NUMERIC_REGEX.test(raw) ? `${raw}px` : raw;
}

const neonCache = new Map<string, Record<string, string>>();

/**
 * Builds the CSS custom properties for the neon border and glow with caching.
 *
 * The glow used to be built by concatenating '40' and '20' onto the color string, which
 * only yields valid CSS for a 6-digit hex — a 3-digit hex or a bare CSS keyword silently
 * lost its glow while keeping its border. color-mix handles any color notation.
 *
 * Inline metadata and saved presets both call this, so a given color can no longer render
 * two different ways depending on which route applied it.
 *
 * @param color - Any CSS color
 */
export function neonStyles(color: string): Record<string, string> {
    const cached = neonCache.get(color);
    if (cached) {
        neonCache.delete(color);
        neonCache.set(color, cached);
        return cached;
    }

    const glow = (percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;
    const result = {
        '--sc-neon-border': `2px solid ${color}`,
        // 25% / 12% match the alpha the old hex suffixes produced (0x40, 0x20)
        '--sc-neon-shadow': `0 0 8px 2px ${glow(25)}, inset 0 0 8px 2px ${glow(12)}`
    };

    if (neonCache.size >= 100) {
        for (const firstKey of neonCache.keys()) {
            neonCache.delete(firstKey);
            break;
        }
    }
    neonCache.set(color, result);
    return result;
}

/**
 * Smart split: splits by comma but not inside parentheses (Zero-allocation slice scanner)
 * @param str - String to split
 * @returns Array of split parts
 */
export function smartSplit(str: string): string[] {
    const result: string[] = [];
    const len = str.length;
    let start = 0;
    let depth = 0;

    for (let i = 0; i < len; i++) {
        const charCode = str.charCodeAt(i);
        if (charCode === 40) { // '('
            depth++;
        } else if (charCode === 41) { // ')'
            depth = Math.max(0, depth - 1);
        } else if (charCode === 44 && depth === 0) { // ','
            const segment = str.slice(start, i).trim();
            if (segment) result.push(segment);
            start = i + 1;
        }
    }

    if (start < len) {
        const segment = str.slice(start).trim();
        if (segment) result.push(segment);
    }

    return result;
}

/**
 * Applies text stroke border for readability
 * @param element - Target HTML element
 * @param borderType - 'dark-border' or 'light-border'
 */
export function applyTextBorder(element: HTMLElement, borderType: string): void {
    const strokeColor = borderType === 'dark-border'
        ? 'rgba(0,0,0,0.8)'
        : 'rgba(255,255,255,0.8)';
    // Use CSS custom property + data attribute; actual rule lives in styles.css
    element.setAttribute('data-sc-text-border', borderType);
    element.setCssProps({ '--sc-text-border-color': strokeColor });
}

/**
 * Clears cached transparent backgrounds and neon style computations
 */
export function clearUtilsCaches(): void {
    transparentBgCache.clear();
    neonCache.clear();
}

export interface EditorCursorPos {
    line: number;
    ch: number;
}

export interface EditorLike {
    getSelection(): string;
    getCursor(which?: 'from' | 'to'): EditorCursorPos;
    lineCount(): number;
    getLine(line: number): string;
}

export const MULTI_CALLOUT_HEADER_RE = /^\s*>\s*\[!multi-callout(?:\|[^\]]+)?\]/i;
export const TOP_CALLOUT_HEADER_RE = /^\s*>\s*\[!([a-zA-Z0-9_-]+)(?:\|[^\]]+)?\]/i;
export const SUB_CALLOUT_HEADER_RE = /^(?:\s*>)+\s*\[!([a-zA-Z0-9_-]+)(?:\|([^\]]+))?\]\s*(.*)$/;

/**
 * Locates the contiguous blockquote callout block around the cursor matching `headerRe`.
 */
export function findCalloutBlockAtCursor(
    editor: EditorLike,
    headerRe: RegExp,
    startCursorLine?: number
): { text: string; from: EditorCursorPos; to: EditorCursorPos } | null {
    const cursorLine = startCursorLine ?? editor.getCursor().line;
    const totalLines = editor.lineCount();
    if (cursorLine < 0 || cursorLine >= totalLines) return null;

    // A markdown callout never spans across a non-blockquote line
    if (!/^\s*>/.test(editor.getLine(cursorLine))) return null;

    let startLine = -1;
    for (let l = cursorLine; l >= 0; l--) {
        const line = editor.getLine(l);
        if (headerRe.test(line)) {
            startLine = l;
            break;
        }
        if (!/^\s*>/.test(line)) {
            break;
        }
    }

    if (startLine === -1) return null;

    let endLine = startLine;
    for (let l = startLine + 1; l < totalLines; l++) {
        if (/^\s*>/.test(editor.getLine(l))) {
            endLine = l;
        } else {
            break;
        }
    }

    if (cursorLine < startLine || cursorLine > endLine) return null;

    const blockLines: string[] = [];
    for (let l = startLine; l <= endLine; l++) {
        blockLines.push(editor.getLine(l));
    }

    return {
        text: blockLines.join('\n'),
        from: { line: startLine, ch: 0 },
        to: { line: endLine, ch: editor.getLine(endLine).length }
    };
}

/**
 * Returns true if the current selection or cursor sits anywhere inside a `[!multi-callout]` block.
 */
export function isCursorInMultiCallout(editor: EditorLike): boolean {
    const selection = editor.getSelection();
    if (selection && /\[!multi-callout/i.test(selection)) {
        return true;
    }
    return findCalloutBlockAtCursor(editor, MULTI_CALLOUT_HEADER_RE) !== null;
}

/**
 * Strips up to two blockquote markers (`>> ` or `> > `) from a nested multi-callout content line.
 * Returns null for outer single-`>` separator lines so blank separators don't leak into box content.
 */
export function stripMultiCalloutContentLine(line: string): string | null {
    if (/^\s*>\s*$/.test(line)) {
        return null;
    }
    const stripped = line.replace(/^\s*(?:>\s?){1,2}/, '');
    return stripped;
}

function parseSmilTimeSec(val: string): number | null {
    const m = /^([+-]?\d*\.?\d+)(ms|s)?$/i.exec(val.trim());
    if (!m) return null;
    const num = parseFloat(m[1]);
    if (!Number.isFinite(num)) return null;
    return m[2]?.toLowerCase() === 'ms' ? num / 1000 : num;
}

function formatSmilTimeSec(sec: number): string {
    const rounded = Math.max(0.05, Math.round(sec * 1000) / 1000);
    return `${rounded}s`;
}

/**
 * Scales SMIL animation timings (`dur` and `begin` offsets) inside an SVG for smoother playback.
 * Returns true if the SVG contains SMIL animation elements or SVG `<style>` animations.
 */
export function normalizeSmilAnimation(svg: SVGElement, speed = 0.35): boolean {
    const anims = svg.querySelectorAll<SVGAnimationElement>('animate, animateTransform, animateMotion, set');
    const styleTags = svg.querySelectorAll('style');
    const hasCssAnim = Array.from(styleTags).some((s) => /animation(?:-duration)?\s*:|@keyframes/i.test(s.textContent || ''));
    if (anims.length === 0 && !hasCssAnim) return false;

    if (svg.getAttribute('data-sc-smil-scaled') === '1' || speed <= 0 || speed === 1) {
        return true;
    }

    for (let i = 0; i < anims.length; i++) {
        const anim = anims[i];
        const rawDur = anim.getAttribute('dur');
        if (rawDur) {
            const parsedDur = parseSmilTimeSec(rawDur);
            if (parsedDur !== null && parsedDur > 0) {
                anim.setAttribute('dur', formatSmilTimeSec(parsedDur / speed));
            }
        }

        const rawBegin = anim.getAttribute('begin');
        if (rawBegin && !rawBegin.includes('.click')) {
            const parts = rawBegin.split(';').map(p => p.trim()).filter(Boolean);
            const scaledParts: string[] = [];
            for (let j = 0; j < parts.length; j++) {
                const part = parts[j];
                const numTime = parseSmilTimeSec(part);
                if (numTime !== null) {
                    scaledParts.push(`${Math.round((numTime / speed) * 1000) / 1000}s`);
                    continue;
                }
                const syncMatch = /^([a-z0-9_-]+\.(?:begin|end))([+-]\d*\.?\d+(?:ms|s)?)?$/i.exec(part);
                if (syncMatch && syncMatch[2]) {
                    const off = parseSmilTimeSec(syncMatch[2]);
                    if (off !== null) {
                        const scaledOff = Math.round((off / speed) * 1000) / 1000;
                        const sign = scaledOff >= 0 ? '+' : '';
                        scaledParts.push(`${syncMatch[1]}${sign}${scaledOff}s`);
                        continue;
                    }
                }
                scaledParts.push(part);
            }
            if (scaledParts.length > 0) {
                anim.setAttribute('begin', scaledParts.join(';'));
            }
        }
    }

    // Scale inline SVG <style> animation durations if present
    for (let i = 0; i < styleTags.length; i++) {
        const styleTag = styleTags[i];
        const cssText = styleTag.textContent || '';
        if (cssText && /\d*\.?\d+(?:ms|s)/i.test(cssText)) {
            styleTag.textContent = cssText.replace(
                /(animation(?:-duration)?\s*:[^;{}]*?)(\d*\.?\d+)(ms|s)/gi,
                (_m, prefix: string, numStr: string, unit: string) => {
                    const sec = parseSmilTimeSec(`${numStr}${unit}`);
                    if (sec === null || sec <= 0) return _m;
                    return `${prefix}${formatSmilTimeSec(sec / speed)}`;
                }
            );
        }
    }

    svg.setAttribute('data-sc-smil-scaled', '1');
    return true;
}
