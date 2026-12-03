import test from 'node:test';
import assert from 'node:assert/strict';
import { DensityFunction } from 'deepslate';
import {
    PatchedMulOrAdd,
    PATCH_DENSITY_FUNCTIONS,
    applyPatches,
    registerPatches,
} from '../patches/index.js';

test('1. PatchedMulOrAdd propagates NaN and Infinity when multiplied by 0', () => {
    const inf = new DensityFunction.Unary('reciprocal', new DensityFunction.Constant(0));
    const mulZeroInf = new PatchedMulOrAdd('mul', inf, 0);
    const addFive = new PatchedMulOrAdd('add', mulZeroInf, 5);

    const ctx = { x: 0, y: 0, z: 0 };
    assert.ok(Number.isNaN(mulZeroInf.compute(ctx)), '0 * Infinity must be NaN');
    assert.ok(Number.isNaN(addFive.compute(ctx)), '0 * invert(0) + 5 must be NaN');

    const mulZeroFive = new PatchedMulOrAdd('mul', new DensityFunction.Constant(5), 0);
    assert.equal(mulZeroFive.compute(ctx), 0);

    const addZeroInf = new PatchedMulOrAdd('add', inf, 0);
    assert.equal(addZeroInf.compute(ctx), Infinity);
});

test('2. PatchedMulOrAdd supports range(), minValue(), maxValue(), and mapAll() across eras', () => {
    const c = new DensityFunction.Constant(4);
    const mul = new PatchedMulOrAdd('mul', c, -2);

    assert.equal(mul.range().min, -8);
    assert.equal(mul.range().max, -8);
    assert.equal(mul.minValue(), -8);
    assert.equal(mul.maxValue(), -8);

    // 0.27+ visitor (.apply)
    const mapped27 = mul.mapAll({
        apply: (fn: DensityFunction) => (fn === c ? new DensityFunction.Constant(10) : fn),
    });
    assert.equal(mapped27.compute({ x: 0, y: 0, z: 0 }), -20);

    // 0.23.6 visitor (.map)
    const mapped23 = mul.mapAll({
        map: (fn: DensityFunction) => (fn === c ? new DensityFunction.Constant(10) : fn),
    });
    assert.equal(mapped23.compute({ x: 0, y: 0, z: 0 }), -20);
});

test('3. PATCH_DENSITY_FUNCTIONS parses both 0.23.6/0.26.2 and 0.27+ schemas', () => {
    const parseMul = PATCH_DENSITY_FUNCTIONS['minecraft:mul'];
    const parseAdd = PATCH_DENSITY_FUNCTIONS['minecraft:add'];

    // 0.23.6 / 0.26.2 style (argument1 / argument2)
    const mulOld = parseMul(
        {
            type: 'minecraft:mul',
            argument1: 0,
            argument2: { type: 'minecraft:reciprocal', argument: 0 },
        },
        DensityFunction.fromJson
    );
    assert.ok(mulOld instanceof PatchedMulOrAdd);
    assert.ok(Number.isNaN(mulOld.compute({ x: 0, y: 0, z: 0 })));

    // 0.27+ style (left / right), constant on right
    const addNew = parseAdd(
        {
            type: 'minecraft:add',
            left: { type: 'minecraft:constant', value: 3 },
            right: 7,
        },
        DensityFunction.fromJson
    );
    assert.ok(addNew instanceof PatchedMulOrAdd);
    assert.equal(addNew.compute({ x: 0, y: 0, z: 0 }), 10);
});

test('4. applyPatches() fixes Deepslate Binary (0.27.x) and simulated Ap2 (0.23.6/0.26.2) at runtime', () => {
    const ctx = { x: 0, y: 0, z: 0 };

    // Simulate 0.23.6 / 0.26.2 Ap2 class with the original short-circuit bug
    class MockAp2 extends DensityFunction {
        constructor(
            public readonly type: string,
            public readonly argument1: DensityFunction,
            public readonly argument2: DensityFunction
        ) {
            super();
        }
        compute(context: DensityFunction.Context): number {
            const a = this.argument1.compute(context);
            switch (this.type) {
                case 'add':
                    return a + this.argument2.compute(context);
                case 'mul':
                    return a === 0 ? 0 : a * this.argument2.compute(context);
                default:
                    return 0;
            }
        }
        mapChildren(): DensityFunction {
            return this;
        }
        range() {
            return DensityFunction.Constant.ZERO.range();
        }
    }

    (DensityFunction as any).Ap2 = MockAp2;

    const ap2Buggy = new MockAp2(
        'mul',
        new DensityFunction.Constant(0),
        new DensityFunction.Unary('reciprocal', new DensityFunction.Constant(0))
    );

    const binaryFromJson = DensityFunction.fromJson({
        type: 'minecraft:add',
        left: {
            type: 'minecraft:mul',
            left: 0,
            right: {
                type: 'minecraft:reciprocal',
                input: 0,
            },
        },
        right: 5,
    });

    // Before patching: Deepslate 0.27.2 Binary (unsimplified) and 0.23.6/0.26.2 Ap2 both return wrong values
    assert.equal(ap2Buggy.compute(ctx), 0);
    assert.equal(binaryFromJson.compute(ctx), 5);

    // Apply patches (and verify idempotency with a second call)
    applyPatches();
    applyPatches();

    // After patching: both evaluate to NaN
    assert.ok(Number.isNaN(ap2Buggy.compute(ctx)), 'Patched Ap2 must return NaN for 0 * Infinity');
    assert.ok(Number.isNaN(binaryFromJson.compute(ctx)), 'Patched Binary must return NaN for 0 * invert(0) + 5');

    // Finite multiplication still returns 0
    const ap2Finite = new MockAp2('mul', new DensityFunction.Constant(0), new DensityFunction.Constant(42));
    assert.equal(ap2Finite.compute(ctx), 0);

    // Clean up mock
    delete (DensityFunction as any).Ap2;
});

test('5. registerPatches() registers patched parsers and applies runtime patches', () => {
    const registry = new Map<string, any>();
    registerPatches(registry);

    assert.ok(registry.has('minecraft:add'));
    assert.ok(registry.has('minecraft:mul'));
});
