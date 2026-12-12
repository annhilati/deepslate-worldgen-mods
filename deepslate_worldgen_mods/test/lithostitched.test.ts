import test from 'node:test';
import assert from 'node:assert/strict';
import { DensityFunction } from 'deepslate';
import {
    LithostitchedAnchored,
    LithostitchedAtan2,
    LithostitchedCellular,
    LithostitchedRemainder,
} from '../mods/lithostitched/lib.js';
import { DENSITY_FUNCTIONS } from '../mods/lithostitched/index.js';

test('1. LithostitchedAtan2 computes atan2 and preserves range/traversal', () => {
    const fn = LithostitchedAtan2.fromJson({
        type: 'lithostitched:atan2',
        left: 1,
        right: 1,
    });
    assert.ok(Math.abs(fn.compute({ x: 0, y: 0, z: 0 }) - Math.PI / 4) < 1e-12);
    assert.equal(fn.range().min, -Math.PI);
    assert.equal(fn.range().max, Math.PI);
    assert.equal(fn.minValue(), -Math.PI);
    assert.equal(fn.maxValue(), Math.PI);
    assert.ok(DENSITY_FUNCTIONS['lithostitched:atan2']);
});

test('2. LithostitchedRemainder computes JS remainder and range', () => {
    const fn = LithostitchedRemainder.fromJson({
        type: 'lithostitched:remainder',
        left: 17,
        right: 5,
    });
    assert.equal(fn.compute({ x: 0, y: 0, z: 0 }), 2);
    assert.equal(fn.range().min, 0);
    assert.equal(fn.range().max, 5);
    assert.ok(DENSITY_FUNCTIONS['lithostitched:remainder']);
});

test('3. LithostitchedAnchored delegates to input in worldgen context', () => {
    const fn = LithostitchedAnchored.fromJson({
        type: 'lithostitched:anchored',
        anchor: 'relative',
        sample_once: true,
        input: { type: 'minecraft:constant', value: 42 },
    });
    assert.equal(fn.compute({ x: 10, y: 20, z: 30 }), 42);
    assert.equal(fn.range().min, 42);
    assert.equal(fn.range().max, 42);
    assert.ok(DENSITY_FUNCTIONS['lithostitched:anchored']);
});

test('4. LithostitchedCellular supports 2D, 3D, jitter=0 exact grid, and condition fallback', () => {
    // 2D with jitter=0: cell centers are exact grid multiples (gx*16, gz*16)
    const cell2d = LithostitchedCellular.fromJson({
        type: 'lithostitched:cellular',
        grid_dimensions: { horizontal: 16, vertical: 0 },
        metric: 'euclidean',
        jitter: 0,
        return_type: 'distance_1',
        salt: 123,
    });
    assert.equal(cell2d.is2d, true);
    assert.equal(cell2d.compute({ x: 0, y: 100, z: 0 }), 0);
    assert.equal(cell2d.compute({ x: 3, y: 50, z: 4 }), 5);

    // 3D with shorthand integer grid_dimensions
    const cell3d = LithostitchedCellular.fromJson({
        type: 'lithostitched:cellular',
        grid_dimensions: 16,
        metric: 'manhattan',
        jitter: 0,
        return_type: 'distance_1',
        salt: 456,
    });
    assert.equal(cell3d.is2d, false);
    assert.equal(cell3d.compute({ x: 2, y: 3, z: 4 }), 9);

    // cell_value range is [0, 1]
    const cellVal = LithostitchedCellular.fromJson({
        type: 'lithostitched:cellular',
        grid_dimensions: { horizontal: 32 },
        jitter: 0.8,
        return_type: 'cell_value',
        salt: 789,
    });
    const v = cellVal.compute({ x: 12, y: 0, z: -20 });
    assert.ok(v >= 0 && v <= 1);
    assert.equal(cellVal.range().min, 0);
    assert.equal(cellVal.range().max, 1);

    // Condition fallback
    const cellCond = LithostitchedCellular.fromJson({
        type: 'lithostitched:cellular',
        grid_dimensions: { horizontal: 16 },
        jitter: 0,
        return_type: 'distance_1',
        salt: 0,
        condition: {
            function: { type: 'minecraft:constant', value: 10 },
            range: [0, 5],
            fallback_value: -1,
        },
    });
    assert.equal(cellCond.compute({ x: 3, y: 0, z: 4 }), -1);
    assert.equal(cellCond.range().min, -1);

    // mapChildren updates condition function
    const mapped = cellCond.mapAll({
        apply: (df: DensityFunction) =>
            df instanceof DensityFunction.Constant && df.value === 10
                ? new DensityFunction.Constant(2)
                : df,
    });
    assert.equal(mapped.compute({ x: 3, y: 0, z: 4 }), 5);
    assert.ok(DENSITY_FUNCTIONS['lithostitched:cellular']);
});
