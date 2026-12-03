import { DensityFunction } from 'deepslate';
import { CompatDensityFunction, Interval, parseLeft, parseRight } from '../compat/index.js';
import type { DensityFunctionParser, InputParser } from '../types.js';

export type MulOrAddType = 'add' | 'mul';

const PATCHED_MUL_OR_ADD = Symbol.for('deepslate-worldgen-mods.patched.mul-or-add');

/**
 * Vanilla-parity MulOrAdd transformer that evaluates the dynamic input first
 * before applying a constant addition or multiplication.
 *
 * Fixes misode/deepslate#78 where `0 * invert(0)` short-circuited to `0`
 * instead of propagating `NaN` / non-finite values.
 */
export class PatchedMulOrAdd extends CompatDensityFunction {
    constructor(
        public readonly type: MulOrAddType,
        public readonly input: DensityFunction,
        public readonly value: number
    ) {
        super();
    }

    public compute(context: DensityFunction.Context): number {
        const density = this.input.compute(context);
        switch (this.type) {
            case 'mul':
                return density * this.value;
            case 'add':
                return density + this.value;
        }
    }

    public mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new PatchedMulOrAdd(this.type, visitor.apply(this.input), this.value);
    }

    public range(): Interval {
        const inputRange = (this.input as any).range
            ? (this.input as any).range() as Interval
            : Interval.of((this.input as any).minValue(), (this.input as any).maxValue());

        switch (this.type) {
            case 'add':
                return Interval.of(inputRange.min + this.value, inputRange.max + this.value);
            case 'mul': {
                if (this.value === 0) {
                    return Interval.ofExact(0);
                }
                const a = inputRange.min * this.value;
                const b = inputRange.max * this.value;
                return Interval.between(a, b);
            }
        }
    }
}

function isConstant(fn: DensityFunction): fn is DensityFunction.Constant {
    return fn instanceof DensityFunction.Constant;
}

/**
 * Creates a parser for `minecraft:add` or `minecraft:mul` that mirrors Vanilla's
 * `MulOrAdd` optimization when either operand is a `Constant`.
 */
export function parsePatchedMulOrAdd(type: MulOrAddType): DensityFunctionParser {
    return (obj: any, inputParser: InputParser = DensityFunction.fromJson): DensityFunction => {
        const left = inputParser(parseLeft(obj));
        const right = inputParser(parseRight(obj));

        if (isConstant(left)) {
            return new PatchedMulOrAdd(type, right, left.value);
        }
        if (isConstant(right)) {
            return new PatchedMulOrAdd(type, left, right.value);
        }

        const DF = DensityFunction as any;
        if (DF.Binary) {
            return new DF.Binary(type, left, right);
        }
        if (DF.Ap2) {
            return new DF.Ap2(type, left, right);
        }
        throw new Error(`Unsupported Deepslate version: neither Binary nor Ap2 found for '${type}'.`);
    };
}

function patchClassCompute(
    TargetClass: any,
    leftKey: 'argument1' | 'left',
    rightKey: 'argument2' | 'right'
): void {
    const originalCompute = TargetClass?.prototype?.compute;
    if (typeof originalCompute !== 'function' || originalCompute[PATCHED_MUL_OR_ADD]) {
        return;
    }

    const patchedCompute = function (this: any, context: DensityFunction.Context): number {
        if (this.type === 'mul' && this[leftKey] instanceof DensityFunction.Constant) {
            return this[rightKey].compute(context) * this[leftKey].value;
        }
        return originalCompute.call(this, context);
    };

    (patchedCompute as any)[PATCHED_MUL_OR_ADD] = true;
    TargetClass.prototype.compute = patchedCompute;
}

/**
 * Patches Deepslate's built-in `Ap2` (0.23.6 / 0.26.2) and `Binary` (0.27.x)
 * `compute` methods at runtime so `mul` with a constant `0` evaluates the
 * dynamic operand first and propagates `NaN` / `Infinity` (misode/deepslate#78).
 *
 * Safe and idempotent across all supported Deepslate eras.
 */
export function applyMulOrAddPatch(): void {
    const DF = DensityFunction as any;
    patchClassCompute(DF.Ap2, 'argument1', 'argument2');
    patchClassCompute(DF.Binary, 'left', 'right');
}
