/**
 * The style form's save/load round-trip, checked against the source.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '..', 'src', 'settings', 'SettingsTab.ts'), 'utf8');
const multiSource = readFileSync(join(here, '..', 'src', 'modals', 'MultiColumnBuilderModal.ts'), 'utf8');

describe('style form structure', () => {
    test('StyleEditorModal initializes with full clone of existing style', () => {
        assert.ok(
            source.includes('this.style = existingStyle ? { ...existingStyle } :'),
            'StyleEditorModal should clone existing style object directly'
        );
    });

    test('StyleEditorModal saves style into plugin settings', () => {
        assert.ok(
            source.includes('this.plugin.settings.customStyles'),
            'StyleEditorModal should update customStyles array on save'
        );
    });

    test('MultiColumnBuilderModal saves and restores box colors and styles in layout presets', () => {
        assert.ok(
            multiSource.includes('boxes: CustomLayoutBoxPreset[]') &&
            multiSource.includes('if (area.bgColor) box.bgColor = area.bgColor;') &&
            multiSource.includes('if (area.gradient) box.gradient = area.gradient;'),
            'saveCurrentAsPreset should persist per-box colors, gradients, and styling into CustomLayout.boxes'
        );
        assert.ok(
            multiSource.includes('saved?.bgColor') &&
            multiSource.includes('saved?.borderColor') &&
            multiSource.includes('saved?.gradient') &&
            multiSource.includes('saved?.neon'),
            'applyCustomLayout should restore saved per-box colors and styling from CustomLayout.boxes'
        );
    });
});
