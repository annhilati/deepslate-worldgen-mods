import { DensityFunction } from 'deepslate';
import { CompatDensityFunction, Interval, parseLeft, parseRight } from '../compat/index.js';
const PATCHED_MUL_OR_ADD = Symbol.for('deepslate-worldgen-mods.patched.mul-or-add');
/**
 * Vanilla-parity MulOrAdd transformer that evaluates the dynamic input first
 * before applying a constant addition or multiplication.
 *
 * Fixes misode/deepslate#78 where `0 * invert(0)` short-circuited to `0`
 * instead of propagating `NaN` / non-finite values.
 */
export class PatchedMulOrAdd extends CompatDensityFunction {
    type;
    input;
    value;
    constructor(type, input, value) {
        super();
        this.type = type;
        this.input = input;
        this.value = value;
    }
    compute(context) {
        const density = this.input.compute(context);
        switch (this.type) {
            case 'mul':
                return density * this.value;
            case 'add':
                return density + this.value;
        }
    }
    mapChildren(visitor) {
        return new PatchedMulOrAdd(this.type, visitor.apply(this.input), this.value);
    }
    range() {
        const inputRange = this.input.range
            ? this.input.range()
            : Interval.of(this.input.minValue(), this.input.maxValue());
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
function isConstant(fn) {
    return fn instanceof DensityFunction.Constant;
}
/**
 * Creates a parser for `minecraft:add` or `minecraft:mul` that mirrors Vanilla's
 * `MulOrAdd` optimization when either operand is a `Constant`.
 */
export function parsePatchedMulOrAdd(type) {
    return (obj, inputParser = DensityFunction.fromJson) => {
        const left = inputParser(parseLeft(obj));
        const right = inputParser(parseRight(obj));
        if (isConstant(left)) {
            return new PatchedMulOrAdd(type, right, left.value);
        }
        if (isConstant(right)) {
            return new PatchedMulOrAdd(type, left, right.value);
        }
        const DF = DensityFunction;
        if (DF.Binary) {
            return new DF.Binary(type, left, right);
        }
        if (DF.Ap2) {
            return new DF.Ap2(type, left, right);
        }
        throw new Error(`Unsupported Deepslate version: neither Binary nor Ap2 found for '${type}'.`);
    };
}
function patchClassCompute(TargetClass, leftKey, rightKey) {
    const originalCompute = TargetClass?.prototype?.compute;
    if (typeof originalCompute !== 'function' || originalCompute[PATCHED_MUL_OR_ADD]) {
        return;
    }
    const patchedCompute = function (context) {
        if (this.type === 'mul' && this[leftKey] instanceof DensityFunction.Constant) {
            return this[rightKey].compute(context) * this[leftKey].value;
        }
        return originalCompute.call(this, context);
    };
    patchedCompute[PATCHED_MUL_OR_ADD] = true;
    TargetClass.prototype.compute = patchedCompute;
}
/**
 * Patches Deepslate's built-in `Ap2` (0.23.6 / 0.26.2) and `Binary` (0.27.x)
 * `compute` methods at runtime so `mul` with a constant `0` evaluates the
 * dynamic operand first and propagates `NaN` / `Infinity` (misode/deepslate#78).
 *
 * Safe and idempotent across all supported Deepslate eras.
 */
export function applyMulOrAddPatch() {
    const DF = DensityFunction;
    patchClassCompute(DF.Ap2, 'argument1', 'argument2');
    patchClassCompute(DF.Binary, 'left', 'right');
}
//# sourceMappingURL=mul-or-add.js.map