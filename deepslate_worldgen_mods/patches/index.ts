import type { DensityFunctionMap, DensityFunctionRegistry } from '../types.js';
import { registerFunctions } from '../types.js';
import { applyMulOrAddPatch, parsePatchedMulOrAdd } from './mul-or-add.js';

export * from './mul-or-add.js';

export const PATCH_DENSITY_FUNCTIONS: DensityFunctionMap = {
    'minecraft:add': parsePatchedMulOrAdd('add'),
    'minecraft:mul': parsePatchedMulOrAdd('mul'),
};

/**
 * Applies all runtime bugfix patches to Deepslate's built-in classes.
 * Idempotent and safe to call multiple times across all Deepslate eras.
 */
export function applyPatches(): void {
    applyMulOrAddPatch();
}

/**
 * Applies runtime patches and registers patched built-in density function
 * parsers into the provided registry.
 */
export function registerPatches(registry: DensityFunctionRegistry): void {
    applyPatches();
    registerFunctions(registry, PATCH_DENSITY_FUNCTIONS);
}

export default applyPatches;
