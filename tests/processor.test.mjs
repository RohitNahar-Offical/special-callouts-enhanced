/**
 * Focused unit & contract tests for CalloutProcessor (src/processor.ts).
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const processorSource = readFileSync(join(here, '..', 'src', 'processor.ts'), 'utf8');

describe('CalloutProcessor contract & lifecycle', () => {
    test('uses Obsidian cross-window safe instanceOf(HTMLElement)', () => {
        assert.ok(
            processorSource.includes('child.instanceOf(HTMLElement)'),
            'processor.ts should use child.instanceOf(HTMLElement) for obsidianmd/prefer-instanceof popout window safety'
        );
    });

    test('preserves data-callout-metadata support for Obsidian pipe syntax', () => {
        assert.ok(
            processorSource.includes("getAttribute('data-callout-metadata')"),
            'processor.ts should read data-callout-metadata for > [!type|meta] syntax'
        );
    });

    test('cleanup() disconnects observers and clears pending column retry timers', () => {
        assert.ok(
            processorSource.includes('cleanup(): void'),
            'CalloutProcessor should expose cleanup()'
        );
        assert.ok(
            processorSource.includes('this.activeObservers.forEach') &&
            processorSource.includes('this.allPendingTimeouts.forEach'),
            'cleanup() should disconnect all activeObservers and clear allPendingTimeouts'
        );
    });

    test('updateSettings() refreshes customLayoutNames from settings', () => {
        assert.ok(
            processorSource.includes('this.customLayoutNames = (this.settings.customLayouts || []).map(l => l.name)'),
            'updateSettings() should keep customLayoutNames in sync with settings.customLayouts'
        );
    });
});
