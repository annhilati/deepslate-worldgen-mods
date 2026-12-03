import { DensityFunction } from 'deepslate';
import { CompatDensityFunction, Interval } from '../compat/index.js';
import type { DensityFunctionParser } from '../types.js';
export type MulOrAddType = 'add' | 'mul';
/**
 * Vanilla-parity MulOrAdd transformer that evaluates the dynamic input first
 * before applying a constant addition or multiplication.
 *
 * Fixes misode/deepslate#78 where `0 * invert(0)` short-circuited to `0`
 * instead of propagating `NaN` / non-finite values.
 */
export declare class PatchedMulOrAdd extends CompatDensityFunction {
    readonly type: MulOrAddType;
    readonly input: DensityFunction;
    readonly value: number;
    constructor(type: MulOrAddType, input: DensityFunction, value: number);
    compute(context: DensityFunction.Context): number;
    mapChildren(visitor: DensityFunction.Visitor): DensityFunction;
    range(): Interval;
}
/**
 * Creates a parser for `minecraft:add` or `minecraft:mul` that mirrors Vanilla's
 * `MulOrAdd` optimization when either operand is a `Constant`.
 */
export declare function parsePatchedMulOrAdd(type: MulOrAddType): DensityFunctionParser;
/**
 * Patches Deepslate's built-in `Ap2` (0.23.6 / 0.26.2) and `Binary` (0.27.x)
 * `compute` methods at runtime so `mul` with a constant `0` evaluates the
 * dynamic operand first and propagates `NaN` / `Infinity` (misode/deepslate#78).
 *
 * Safe and idempotent across all supported Deepslate eras.
 */
export declare function applyMulOrAddPatch(): void;
//# sourceMappingURL=mul-or-add.d.ts.map