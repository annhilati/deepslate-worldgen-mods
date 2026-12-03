import type { DensityFunctionMap, DensityFunctionRegistry } from '../types.js';
export * from './mul-or-add.js';
export declare const PATCH_DENSITY_FUNCTIONS: DensityFunctionMap;
/**
 * Applies all runtime bugfix patches to Deepslate's built-in classes.
 * Idempotent and safe to call multiple times across all Deepslate eras.
 */
export declare function applyPatches(): void;
/**
 * Applies runtime patches and registers patched built-in density function
 * parsers into the provided registry.
 */
export declare function registerPatches(registry: DensityFunctionRegistry): void;
export default applyPatches;
//# sourceMappingURL=index.d.ts.map