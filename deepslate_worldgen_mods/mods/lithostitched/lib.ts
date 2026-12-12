import { DensityFunction, Holder, Identifier, LegacyRandom, Registry } from 'deepslate';
import FastNoiseLite from 'fastnoise-lite';
import { Interval, CompatDensityFunction, parseInput, parseLeft, parseRight } from '../../compat/index.js';
import type { InputParser } from '../../types.js';

/** Ensures the custom Registry for FastNoiseConfig exists in Deepslate. */
export function ensureFastNoiseRegistry(): void {
    const key = Identifier.parse('lithostitched:fast_noise_config');
    if (!Registry.REGISTRY.has(key)) {
        const registry = new Registry(key, (obj: any) => obj);
        Registry.REGISTRY.register(registry.key, registry);
    }
}

//======// 1. Sqrt //=============================================================================//

export class LithostitchedSqrt extends CompatDensityFunction {
    constructor(readonly input: DensityFunction) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        return Math.sqrt(Math.max(0, this.input.compute(context)));
    }

    range(): Interval {
        const { min, max } = this.input.range();
        return Interval.of(Math.sqrt(Math.max(0, min)), Math.sqrt(Math.max(0, max)));
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedSqrt(visitor.apply(this.input));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedSqrt {
        return new LithostitchedSqrt(parser(parseInput(obj)));
    }
}

//======// 2. Axis //=============================================================================//

export class LithostitchedAxis extends CompatDensityFunction {
    constructor(readonly axis: 'x' | 'y' | 'z') {
        super();
    }

    compute(context: DensityFunction.Context): number {
        if (this.axis === 'x') return context.x;
        if (this.axis === 'y') return context.y;
        return context.z;
    }

    range(): Interval {
        return this.axis === 'y' ? Interval.of(-4064, 4064) : Interval.INFINITE;
    }

    mapChildren(_visitor: DensityFunction.Visitor): DensityFunction {
        return this;
    }

    static fromJson(obj: any): LithostitchedAxis {
        return new LithostitchedAxis(obj.axis);
    }
}

//======// 3. Ceil //=============================================================================//

export class LithostitchedCeil extends CompatDensityFunction {
    constructor(readonly input: DensityFunction) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        return Math.ceil(this.input.compute(context));
    }

    range(): Interval {
        const { min, max } = this.input.range();
        return Interval.of(Math.ceil(min), Math.ceil(max));
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedCeil(visitor.apply(this.input));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedCeil {
        return new LithostitchedCeil(parser(parseInput(obj)));
    }
}

//======// 4. Floor //============================================================================//

export class LithostitchedFloor extends CompatDensityFunction {
    constructor(readonly input: DensityFunction) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        return Math.floor(this.input.compute(context));
    }

    range(): Interval {
        const { min, max } = this.input.range();
        return Interval.of(Math.floor(min), Math.floor(max));
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedFloor(visitor.apply(this.input));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedFloor {
        return new LithostitchedFloor(parser(parseInput(obj)));
    }
}

//======// 5. Sin //==============================================================================//

export class LithostitchedSin extends CompatDensityFunction {
    constructor(readonly input: DensityFunction) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        return Math.sin(this.input.compute(context));
    }

    range(): Interval {
        return Interval.of(-1, 1);
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedSin(visitor.apply(this.input));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedSin {
        return new LithostitchedSin(parser(parseInput(obj)));
    }
}

//======// 6. Cos //==============================================================================//

export class LithostitchedCos extends CompatDensityFunction {
    constructor(readonly input: DensityFunction) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        return Math.cos(this.input.compute(context));
    }

    range(): Interval {
        return Interval.of(-1, 1);
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedCos(visitor.apply(this.input));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedCos {
        return new LithostitchedCos(parser(parseInput(obj)));
    }
}

//======// 7. Mix //==============================================================================//

export class LithostitchedMix extends CompatDensityFunction {
    constructor(
        readonly input: DensityFunction,
        readonly arg1: DensityFunction,
        readonly arg2: DensityFunction
    ) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        const i = this.input.compute(context);
        if (i <= 0) return this.arg1.compute(context);
        if (i >= 1) return this.arg2.compute(context);
        return this.arg1.compute(context) * (1 - i) + this.arg2.compute(context) * i;
    }

    range(): Interval {
        const r1 = this.arg1.range();
        const r2 = this.arg2.range();
        return Interval.of(Math.min(r1.min, r2.min), Math.max(r1.max, r2.max));
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedMix(
            visitor.apply(this.input),
            visitor.apply(this.arg1),
            visitor.apply(this.arg2)
        );
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedMix {
        return new LithostitchedMix(
            parser(parseInput(obj)),
            parser(obj.argument1 ?? obj.arg1 ?? obj.left),
            parser(obj.argument2 ?? obj.arg2 ?? obj.right)
        );
    }
}

//======// 8. Select //===========================================================================//

export class LithostitchedSelect extends CompatDensityFunction {
    readonly min: number;
    readonly max: number;

    constructor(
        readonly input: DensityFunction,
        readonly fallback: DensityFunction,
        readonly selections: { range: [number, number]; function: DensityFunction }[]
    ) {
        super();
        let curMin = fallback.range().min;
        let curMax = fallback.range().max;
        for (const s of selections) {
            curMin = Math.min(curMin, s.function.range().min);
            curMax = Math.max(curMax, s.function.range().max);
        }
        this.min = curMin;
        this.max = curMax;
    }

    compute(context: DensityFunction.Context): number {
        const val = this.input.compute(context);
        for (const sel of this.selections) {
            if (val >= sel.range[0] && val <= sel.range[1]) {
                return sel.function.compute(context);
            }
        }
        return this.fallback.compute(context);
    }

    range(): Interval {
        return Interval.of(this.min, this.max);
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedSelect(
            visitor.apply(this.input),
            visitor.apply(this.fallback),
            this.selections.map(s => ({ range: s.range, function: visitor.apply(s.function) }))
        );
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedSelect {
        const data = obj.select || obj;
        const selections = (data.selections || []).map((s: any) => {
            let range = s.range;
            if (!Array.isArray(range)) range = [range, range];
            return { range: range as [number, number], function: parser(s.function) };
        });
        return new LithostitchedSelect(parser(parseInput(data)), parser(data.fallback), selections);
    }
}

//======// 9. Shift //============================================================================//

export class LithostitchedShift extends CompatDensityFunction {
    constructor(
        readonly input: DensityFunction,
        readonly shiftX: DensityFunction,
        readonly shiftY: DensityFunction,
        readonly shiftZ: DensityFunction
    ) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        const x = context.x + this.shiftX.compute(context);
        const y = context.y + this.shiftY.compute(context);
        const z = context.z + this.shiftZ.compute(context);
        return this.input.compute({ x, y, z });
    }

    range(): Interval {
        return this.input.range();
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedShift(
            visitor.apply(this.input),
            visitor.apply(this.shiftX),
            visitor.apply(this.shiftY),
            visitor.apply(this.shiftZ)
        );
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedShift {
        return new LithostitchedShift(
            parser(parseInput(obj)),
            parser(obj.shift_x),
            parser(obj.shift_y),
            parser(obj.shift_z)
        );
    }
}

//======// 10. Markers //=========================================================================//

export class LithostitchedMarker extends CompatDensityFunction {
    compute(_context: DensityFunction.Context): number { return 0; }
    range(): Interval { return Interval.of(0, 0); }
    mapChildren(_visitor: DensityFunction.Visitor): DensityFunction { return this; }
    static fromJson(): LithostitchedMarker { return new LithostitchedMarker(); }
}

//======// 11. FastNoise //=======================================================================//

export class LithostitchedFastNoise extends CompatDensityFunction {
    readonly fnl: FastNoiseLite;
    private initializedConfig: any = null;

    constructor(
        readonly configHolder: Holder<any>,
        readonly xzScale: number,
        readonly yScale: number,
        readonly shiftX: DensityFunction,
        readonly shiftY: DensityFunction,
        readonly shiftZ: DensityFunction
    ) {
        super();
        this.fnl = new FastNoiseLite();
    }

    applyConfig(configData: any): void {
        const type = configData.type?.split(':').pop();
        this.fnl.SetFrequency(configData.frequency ?? 0.02);
        if (configData.salt !== undefined) {
            this.fnl.SetSeed(configData.salt);
        }

        if (type === 'cellular') {
            this.fnl.SetNoiseType(FastNoiseLite.NoiseType.Cellular);
            if (configData.distance_function) {
                const df = {
                    'euclidean': FastNoiseLite.CellularDistanceFunction.Euclidean,
                    'euclidean_squared': FastNoiseLite.CellularDistanceFunction.EuclideanSq,
                    'manhattan': FastNoiseLite.CellularDistanceFunction.Manhattan,
                    'hybrid': FastNoiseLite.CellularDistanceFunction.Hybrid
                }[configData.distance_function as string];
                if (df) this.fnl.SetCellularDistanceFunction(df);
            }
            if (configData.return_type) {
                const rt = {
                    'cell_value': FastNoiseLite.CellularReturnType.CellValue,
                    'distance': FastNoiseLite.CellularReturnType.Distance,
                    'distance_2': FastNoiseLite.CellularReturnType.Distance2,
                    'distance_2_add': FastNoiseLite.CellularReturnType.Distance2Add,
                    'distance_2_sub': FastNoiseLite.CellularReturnType.Distance2Sub,
                    'distance_2_mul': FastNoiseLite.CellularReturnType.Distance2Mul,
                    'distance_2_div': FastNoiseLite.CellularReturnType.Distance2Div
                }[configData.return_type as string];
                if (rt) this.fnl.SetCellularReturnType(rt);
            }
            if (configData.jitter !== undefined) {
                this.fnl.SetCellularJitter(configData.jitter);
            }
        } else if (type === 'perlin') {
            this.fnl.SetNoiseType(FastNoiseLite.NoiseType.Perlin);
        } else if (type === 'simplex') {
            this.fnl.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2S);
            if (configData.fractal_type) {
                const ft = {
                    'none': FastNoiseLite.FractalType.None,
                    'fbm': FastNoiseLite.FractalType.FBm,
                    'ridged': FastNoiseLite.FractalType.Ridged,
                    'ping_pong': FastNoiseLite.FractalType.PingPong,
                    'domain_warp_progressive': FastNoiseLite.FractalType.DomainWarpProgressive,
                    'domain_warp_independent': FastNoiseLite.FractalType.DomainWarpIndependent
                }[configData.fractal_type as string];
                if (ft) this.fnl.SetFractalType(ft);
            } else {
                this.fnl.SetFractalType(FastNoiseLite.FractalType.None);
            }
            if (configData.octaves !== undefined) this.fnl.SetFractalOctaves(configData.octaves);
            if (configData.lacunarity !== undefined) this.fnl.SetFractalLacunarity(configData.lacunarity);
            if (configData.gain !== undefined) this.fnl.SetFractalGain(configData.gain);
        }
    }

    compute(context: DensityFunction.Context): number {
        const configData = this.configHolder.value();
        if (this.initializedConfig !== configData) {
            this.initializedConfig = configData;
            this.applyConfig(configData);
        }

        const x = context.x * this.xzScale + this.shiftX.compute(context);
        const y = context.y * this.yScale + this.shiftY.compute(context);
        const z = context.z * this.xzScale + this.shiftZ.compute(context);
        return this.fnl.GetNoise(x, y, z);
    }

    range(): Interval { return Interval.of(-1, 1); }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedFastNoise(
            this.configHolder,
            this.xzScale,
            this.yScale,
            visitor.apply(this.shiftX),
            visitor.apply(this.shiftY),
            visitor.apply(this.shiftZ)
        );
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedFastNoise {
        ensureFastNoiseRegistry();
        const registry = Registry.REGISTRY.get(Identifier.parse('lithostitched:fast_noise_config'));
        const configHolder = Holder.parser(registry!, (o: any) => o)(obj.config);

        return new LithostitchedFastNoise(
            configHolder,
            obj.xz_scale ?? 1.0,
            obj.y_scale ?? 1.0,
            obj.shift_x ? parser(obj.shift_x) : new DensityFunction.Constant(0),
            obj.shift_y ? parser(obj.shift_y) : new DensityFunction.Constant(0),
            obj.shift_z ? parser(obj.shift_z) : new DensityFunction.Constant(0)
        );
    }
}

//======// 12. Atan2 //===========================================================================//

export class LithostitchedAtan2 extends CompatDensityFunction {
    constructor(
        readonly left: DensityFunction,
        readonly right: DensityFunction
    ) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        return Math.atan2(this.left.compute(context), this.right.compute(context));
    }

    range(): Interval {
        return Interval.of(-Math.PI, Math.PI);
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedAtan2(visitor.apply(this.left), visitor.apply(this.right));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedAtan2 {
        return new LithostitchedAtan2(parser(parseLeft(obj)), parser(parseRight(obj)));
    }
}

//======// 13. Remainder //=======================================================================//

export class LithostitchedRemainder extends CompatDensityFunction {
    constructor(
        readonly left: DensityFunction,
        readonly right: DensityFunction
    ) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        return this.left.compute(context) % this.right.compute(context);
    }

    range(): Interval {
        const rightMax = (this.right as any).range
            ? (this.right as any).range().max
            : (this.right as any).maxValue();
        return Interval.of(0, rightMax);
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedRemainder(visitor.apply(this.left), visitor.apply(this.right));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedRemainder {
        return new LithostitchedRemainder(parser(parseLeft(obj)), parser(parseRight(obj)));
    }
}

//======// 14. Anchored //========================================================================//

export type LithostitchedAnchor = 'absolute' | 'relative' | 'random_salted';

export class LithostitchedAnchored extends CompatDensityFunction {
    constructor(
        readonly anchor: LithostitchedAnchor,
        readonly sampleOnce: boolean,
        readonly input: DensityFunction
    ) {
        super();
    }

    compute(context: DensityFunction.Context): number {
        // In standard worldgen sampling without structure-placement ContextMap anchor keys,
        // AnchoredFunction falls back directly to sampling the input at (blockX, blockY, blockZ).
        return this.input.compute(context);
    }

    range(): Interval {
        return (this.input as any).range
            ? (this.input as any).range()
            : Interval.of((this.input as any).minValue(), (this.input as any).maxValue());
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        return new LithostitchedAnchored(this.anchor, this.sampleOnce, visitor.apply(this.input));
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedAnchored {
        return new LithostitchedAnchored(
            (obj.anchor ?? 'absolute') as LithostitchedAnchor,
            Boolean(obj.sample_once ?? false),
            parser(parseInput(obj))
        );
    }
}

//======// 15. Cellular //========================================================================//

export type LithostitchedDistanceMetric = 'euclidean' | 'euclidean_squared' | 'manhattan' | 'chebyshev';
export type LithostitchedCellularReturnType =
    | 'cell_value'
    | 'distance_1'
    | 'distance_2'
    | 'distance_2_add'
    | 'distance_2_sub'
    | 'distance_2_mul'
    | 'distance_2_div';

export interface LithostitchedCellCondition {
    function: DensityFunction;
    min: number;
    max: number;
    fallbackValue: number;
}

function computeCellularDistance(metric: LithostitchedDistanceMetric, dx: number, dy: number, dz: number): number {
    switch (metric) {
        case 'euclidean':
            return Math.sqrt(dx * dx + dy * dy + dz * dz);
        case 'euclidean_squared':
            return dx * dx + dy * dy + dz * dz;
        case 'manhattan':
            return Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
        case 'chebyshev':
            return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
    }
}

function nextIntBetweenZeroAnd(random: LegacyRandom, maxInclusive: number): number {
    if (maxInclusive <= 0) return 0;
    return random.nextInt(maxInclusive + 1);
}

function parseFloatRange(raw: any): [number, number] {
    if (typeof raw === 'number') {
        return [raw, raw];
    }
    if (Array.isArray(raw)) {
        return [Number(raw[0] ?? -Infinity), Number(raw[1] ?? Infinity)];
    }
    if (raw && typeof raw === 'object') {
        return [
            raw.min_inclusive !== undefined ? Number(raw.min_inclusive) : -Infinity,
            raw.max_inclusive !== undefined ? Number(raw.max_inclusive) : Infinity,
        ];
    }
    return [-Infinity, Infinity];
}

export class LithostitchedCellular extends CompatDensityFunction {
    readonly is2d: boolean;

    constructor(
        readonly condition: LithostitchedCellCondition | undefined,
        readonly horizontal: number,
        readonly vertical: number,
        readonly metric: LithostitchedDistanceMetric,
        readonly jitter: number,
        readonly returnType: LithostitchedCellularReturnType,
        readonly salt: number,
        readonly worldSeed: bigint = 0n
    ) {
        super();
        this.is2d = vertical === 0;
    }

    compute(context: DensityFunction.Context): number {
        const blockX = Math.floor(context.x);
        const blockY = Math.floor(context.y);
        const blockZ = Math.floor(context.z);

        const spacedGridX = Math.floor(blockX / this.horizontal);
        const spacedGridZ = Math.floor(blockZ / this.horizontal);

        let pos1X = 0;
        let pos1Y = 0;
        let pos1Z = 0;
        let distance1 = Number.MAX_VALUE;

        let pos2X = 0;
        let pos2Y = 0;
        let pos2Z = 0;
        let distance2 = Number.MAX_VALUE;

        let nearestCellValue = Number.MAX_VALUE;

        const maxJitterH = Math.trunc(this.horizontal * this.jitter);
        const random = new LegacyRandom(0n);

        if (this.is2d) {
            for (let xo = -1; xo <= 1; xo++) {
                const gx = spacedGridX + xo;
                for (let zo = -1; zo <= 1; zo++) {
                    const gz = spacedGridZ + zo;
                    const seed =
                        BigInt(gx) * 341873128712n +
                        BigInt(gz) * 132897987541n +
                        this.worldSeed +
                        BigInt(this.salt);
                    random.setSeed(seed);

                    const targetX = gx * this.horizontal + nextIntBetweenZeroAnd(random, maxJitterH);
                    const targetZ = gz * this.horizontal + nextIntBetweenZeroAnd(random, maxJitterH);
                    const cellValue = random.nextFloat();

                    const distance = computeCellularDistance(this.metric, targetX - blockX, 0, targetZ - blockZ);
                    if (distance < distance2) {
                        if (distance < distance1) {
                            distance2 = distance1;
                            pos2X = pos1X;
                            pos2Z = pos1Z;

                            distance1 = distance;
                            pos1X = targetX;
                            pos1Z = targetZ;

                            nearestCellValue = cellValue;
                        } else {
                            distance2 = distance;
                            pos2X = targetX;
                            pos2Z = targetZ;
                        }
                    }
                }
            }
        } else {
            const spacedGridY = Math.floor(blockY / this.vertical);
            const maxJitterV = Math.trunc(this.vertical * this.jitter);

            for (let xo = -1; xo <= 1; xo++) {
                const gx = spacedGridX + xo;
                for (let yo = -1; yo <= 1; yo++) {
                    const gy = spacedGridY + yo;
                    for (let zo = -1; zo <= 1; zo++) {
                        const gz = spacedGridZ + zo;
                        const seed =
                            BigInt(gx) * 341873128712n +
                            BigInt(gy) * 297845856431n +
                            BigInt(gz) * 132897987541n +
                            this.worldSeed +
                            BigInt(this.salt);
                        random.setSeed(seed);

                        const targetX = gx * this.horizontal + nextIntBetweenZeroAnd(random, maxJitterH);
                        const targetY = gy * this.vertical + nextIntBetweenZeroAnd(random, maxJitterV);
                        const targetZ = gz * this.horizontal + nextIntBetweenZeroAnd(random, maxJitterH);
                        const cellValue = random.nextFloat();

                        const distance = computeCellularDistance(
                            this.metric,
                            targetX - blockX,
                            targetY - blockY,
                            targetZ - blockZ
                        );
                        if (distance < distance2) {
                            if (distance < distance1) {
                                distance2 = distance1;
                                pos2X = pos1X;
                                pos2Y = pos1Y;
                                pos2Z = pos1Z;

                                distance1 = distance;
                                pos1X = targetX;
                                pos1Y = targetY;
                                pos1Z = targetZ;

                                nearestCellValue = cellValue;
                            } else {
                                distance2 = distance;
                                pos2X = targetX;
                                pos2Y = targetY;
                                pos2Z = targetZ;
                            }
                        }
                    }
                }
            }
        }

        let returnValue: number;
        switch (this.returnType) {
            case 'cell_value':
                returnValue = nearestCellValue;
                break;
            case 'distance_1':
                returnValue = distance1;
                break;
            case 'distance_2':
                returnValue = distance2;
                break;
            case 'distance_2_add':
                returnValue = (distance2 + distance1) * 0.5;
                break;
            case 'distance_2_sub':
                returnValue = distance2 - distance1;
                break;
            case 'distance_2_mul':
                returnValue = distance2 * distance1 * 0.5;
                break;
            case 'distance_2_div':
                returnValue = distance1 / distance2;
                break;
        }

        if (this.condition && this.returnType !== 'cell_value') {
            const cond = this.condition;
            if (this.returnType !== 'distance_2') {
                const v1 = cond.function.compute({ x: pos1X, y: pos1Y, z: pos1Z });
                if (v1 < cond.min || v1 > cond.max) {
                    returnValue = cond.fallbackValue;
                }
            }
            if (this.returnType !== 'distance_1') {
                const v2 = cond.function.compute({ x: pos2X, y: pos2Y, z: pos2Z });
                if (v2 < cond.min || v2 > cond.max) {
                    returnValue = cond.fallbackValue;
                }
            }
        }

        return returnValue;
    }

    range(): Interval {
        const base =
            this.returnType === 'cell_value' || this.returnType === 'distance_2_div'
                ? Interval.of(0, 1)
                : Interval.of(0, Infinity);
        if (this.condition) {
            return Interval.encapsulating(base, Interval.ofExact(this.condition.fallbackValue));
        }
        return base;
    }

    mapChildren(visitor: DensityFunction.Visitor): DensityFunction {
        if (!this.condition) {
            return this;
        }
        return new LithostitchedCellular(
            {
                ...this.condition,
                function: visitor.apply(this.condition.function),
            },
            this.horizontal,
            this.vertical,
            this.metric,
            this.jitter,
            this.returnType,
            this.salt,
            this.worldSeed
        );
    }

    static fromJson(obj: any, parser: InputParser = DensityFunction.fromJson): LithostitchedCellular {
        const rawGrid = obj.grid_dimensions;
        const horizontal = typeof rawGrid === 'number' ? rawGrid : Number(rawGrid?.horizontal ?? 1);
        const vertical = typeof rawGrid === 'number' ? rawGrid : Number(rawGrid?.vertical ?? 0);

        let condition: LithostitchedCellCondition | undefined;
        if (obj.condition && typeof obj.condition === 'object') {
            const [min, max] = parseFloatRange(obj.condition.range);
            condition = {
                function: parser(obj.condition.function),
                min,
                max,
                fallbackValue: Number(obj.condition.fallback_value ?? 0),
            };
        }

        return new LithostitchedCellular(
            condition,
            horizontal,
            vertical,
            (obj.metric ?? 'euclidean') as LithostitchedDistanceMetric,
            Number(obj.jitter ?? 1),
            (obj.return_type ?? 'distance_1') as LithostitchedCellularReturnType,
            Number(obj.salt ?? 0)
        );
    }
}
