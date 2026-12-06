import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HistoryStack,
  IDENTITY_TRANSFORM,
  adjustCropRectByHandle,
  applyFlipHorizontal,
  applyFlipVertical,
  applyRotateClockwise,
  applyRotateCounterClockwise,
  buildImageOutputFilename,
  calculateResizeDimensions,
  calculateSavingsPercent,
  clampCropRect,
  computeRelativePreviewLayout,
  detectImageFormat,
  fitCropRectToAspect,
  getAspectRatioValue,
  getDefaultConvertFormat,
  getFormatDisplayLabel,
  getTransformedDimensions,
  transformCropRect,
  type CropHandle,
  type TransformOp,
  type TransformState,
} from '../../src/operations/image/image-math.ts';

type Mat2 = readonly [number, number, number, number];

function mulMat2(a: Mat2, b: Mat2): Mat2 {
  return [
    a[0] * b[0] + a[1] * b[2] || 0,
    a[0] * b[1] + a[1] * b[3] || 0,
    a[2] * b[0] + a[3] * b[2] || 0,
    a[2] * b[1] + a[3] * b[3] || 0,
  ];
}

function stateToMatrix(t: TransformState): Mat2 {
  const rotMat: Mat2 =
    t.rotation === 0
      ? [1, 0, 0, 1]
      : t.rotation === 90
        ? [0, -1, 1, 0]
        : t.rotation === 180
          ? [-1, 0, 0, -1]
          : [0, 1, -1, 0];
  const scaleMat: Mat2 = [t.flipHorizontal ? -1 : 1, 0, 0, t.flipVertical ? -1 : 1];
  return mulMat2(scaleMat, rotMat);
}

function opToMatrix(op: TransformOp): Mat2 {
  switch (op) {
    case 'cw':
      return [0, -1, 1, 0];
    case 'ccw':
      return [0, 1, -1, 0];
    case 'flipH':
      return [-1, 0, 0, 1];
    case 'flipV':
      return [1, 0, 0, -1];
  }
}

function applyOp(state: TransformState, op: TransformOp): TransformState {
  switch (op) {
    case 'cw':
      return applyRotateClockwise(state);
    case 'ccw':
      return applyRotateCounterClockwise(state);
    case 'flipH':
      return applyFlipHorizontal(state);
    case 'flipV':
      return applyFlipVertical(state);
  }
}

test('dihedral rotate/flip algebra matches sequential 2x2 screen-space matrix composition', () => {
  const ops: readonly TransformOp[] = ['cw', 'ccw', 'flipH', 'flipV'];
  const sequences: TransformOp[][] = [
    ['flipH', 'cw'],
    ['flipV', 'cw'],
    ['flipH', 'ccw'],
    ['cw', 'flipH', 'cw'],
    ['cw', 'cw', 'cw', 'cw'],
    ['flipH', 'flipH'],
    ['flipV', 'flipV'],
    ['ccw', 'flipV', 'cw', 'flipH', 'cw'],
  ];

  // Exhaustive length-3 sequences
  for (const a of ops) {
    for (const b of ops) {
      for (const c of ops) {
        sequences.push([a, b, c]);
      }
    }
  }

  for (const seq of sequences) {
    let state = { ...IDENTITY_TRANSFORM };
    let oracle: Mat2 = [1, 0, 0, 1];

    for (const op of seq) {
      state = applyOp(state, op);
      oracle = mulMat2(opToMatrix(op), oracle);
      assert.deepEqual(
        stateToMatrix(state),
        oracle,
        `Mismatch after sequence ${seq.join(' -> ')}`
      );
    }
  }
});

test('getTransformedDimensions swaps width and height for 90° and 270°', () => {
  assert.deepEqual(getTransformedDimensions(320, 200, 0), { width: 320, height: 200 });
  assert.deepEqual(getTransformedDimensions(320, 200, 90), { width: 200, height: 320 });
  assert.deepEqual(getTransformedDimensions(320, 200, 180), { width: 320, height: 200 });
  assert.deepEqual(getTransformedDimensions(320, 200, 270), { width: 200, height: 320 });
});

test('transformCropRect preserves crop region across cw, ccw, flipH, and flipV', () => {
  const rect = { x: 20, y: 10, width: 100, height: 60 };
  const cw = transformCropRect(rect, 320, 200, 'cw');
  assert.deepEqual(cw, { x: 130, y: 20, width: 60, height: 100 });
  // Rotating back ccw in new 200x320 bounds restores original rect
  assert.deepEqual(transformCropRect(cw, 200, 320, 'ccw'), rect);

  const flipH = transformCropRect(rect, 320, 200, 'flipH');
  assert.deepEqual(flipH, { x: 200, y: 10, width: 100, height: 60 });
  assert.deepEqual(transformCropRect(flipH, 320, 200, 'flipH'), rect);

  const flipV = transformCropRect(rect, 320, 200, 'flipV');
  assert.deepEqual(flipV, { x: 20, y: 130, width: 100, height: 60 });
  assert.deepEqual(transformCropRect(flipV, 320, 200, 'flipV'), rect);
});

test('clampCropRect and fitCropRectToAspect handle presets cleanly within bounds', () => {
  assert.deepEqual(
    clampCropRect({ x: -20, y: 190, width: 500, height: 50 }, 320, 200, 16),
    { x: 0, y: 184, width: 320, height: 16 }
  );

  const square = fitCropRectToAspect(320, 200, '1:1');
  assert.deepEqual(square, { x: 60, y: 0, width: 200, height: 200 });

  const fourThree = fitCropRectToAspect(320, 200, '4:3');
  assert.equal(fourThree.height, 200);
  assert.equal(fourThree.width, 267);
  assert.ok(fourThree.x >= 0 && fourThree.x + fourThree.width <= 320);

  const sixteenNine = fitCropRectToAspect(320, 200, '16:9');
  assert.equal(sixteenNine.width, 320);
  assert.equal(sixteenNine.height, 180);
  assert.deepEqual(sixteenNine, { x: 0, y: 10, width: 320, height: 180 });

  const threeTwo = fitCropRectToAspect(320, 200, '3:2');
  assert.equal(threeTwo.height, 200);
  assert.equal(threeTwo.width, 300);
  assert.deepEqual(threeTwo, { x: 10, y: 0, width: 300, height: 200 });
});

test('adjustCropRectByHandle supports all 9 handles in free and aspect-locked modes', () => {
  const start = { x: 60, y: 40, width: 160, height: 100 };
  const handles: readonly CropHandle[] = ['move', 'n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

  for (const handle of handles) {
    const freeRes = adjustCropRectByHandle(start, handle, 20, -10, 320, 200, null, 16);
    assert.ok(freeRes.x >= 0 && freeRes.y >= 0);
    assert.ok(freeRes.x + freeRes.width <= 320);
    assert.ok(freeRes.y + freeRes.height <= 200);
    assert.ok(freeRes.width >= 16 && freeRes.height >= 16);

    const aspect = getAspectRatioValue('1:1');
    const squareStart = { x: 60, y: 40, width: 100, height: 100 };
    const lockedRes = adjustCropRectByHandle(squareStart, handle, -25, 15, 320, 200, aspect, 16);
    assert.ok(lockedRes.x >= 0 && lockedRes.y >= 0);
    assert.ok(lockedRes.x + lockedRes.width <= 320);
    assert.ok(lockedRes.y + lockedRes.height <= 200);
    assert.ok(lockedRes.width >= 16 && lockedRes.height >= 16);
    assert.equal(lockedRes.width, lockedRes.height, `Expected 1:1 lock for handle ${handle}`);
  }

  // Clamp move against edges
  assert.deepEqual(adjustCropRectByHandle(start, 'move', 500, 500, 320, 200, null, 16), {
    x: 160,
    y: 100,
    width: 160,
    height: 100,
  });
});

test('calculateResizeDimensions preserves aspect ratio when locked and allows free dims when unlocked', () => {
  assert.deepEqual(
    calculateResizeDimensions(320, 200, {
      mode: 'pixels',
      width: 160,
      height: 200,
      changedAxis: 'width',
      keepAspectRatio: true,
    }),
    { width: 160, height: 100 }
  );

  assert.deepEqual(
    calculateResizeDimensions(320, 200, {
      mode: 'pixels',
      width: 320,
      height: 50,
      changedAxis: 'height',
      keepAspectRatio: true,
    }),
    { width: 80, height: 50 }
  );

  assert.deepEqual(
    calculateResizeDimensions(320, 200, {
      mode: 'pixels',
      width: 150,
      height: 90,
      changedAxis: 'width',
      keepAspectRatio: false,
    }),
    { width: 150, height: 90 }
  );

  assert.deepEqual(
    calculateResizeDimensions(320, 200, {
      mode: 'percent',
      percent: 50,
    }),
    { width: 160, height: 100 }
  );

  assert.deepEqual(
    calculateResizeDimensions(100, 100, {
      mode: 'percent',
      percent: 0,
    }),
    { width: 1, height: 1 }
  );
});

test('format detection, defaults, filenames, and savings math', () => {
  assert.equal(detectImageFormat('image/png', 'photo.jpg'), 'image/png');
  assert.equal(detectImageFormat('', 'photo.webp'), 'image/webp');
  assert.equal(detectImageFormat('', 'photo.jpeg'), 'image/jpeg');

  assert.equal(getDefaultConvertFormat('image/png'), 'image/jpeg');
  assert.equal(getDefaultConvertFormat('image/jpeg'), 'image/webp');
  assert.equal(getDefaultConvertFormat('image/webp'), 'image/png');

  assert.equal(getFormatDisplayLabel('image/jpeg'), 'JPG');
  assert.equal(getFormatDisplayLabel('image/png'), 'PNG');
  assert.equal(getFormatDisplayLabel('image/webp'), 'WebP');

  assert.equal(buildImageOutputFilename('my.vacation.png', 'cropped', 'image/webp'), 'my.vacation-cropped.webp');
  assert.equal(calculateSavingsPercent(1000, 250), 75);
  assert.equal(calculateSavingsPercent(1000, 1200), -20);
});

test('HistoryStack supports push, undo, redo, branching, revert, and max cap', () => {
  const stack = new HistoryStack({ step: 0 }, undefined, 4);
  assert.equal(stack.canUndo, false);
  assert.equal(stack.canRedo, false);
  assert.equal(stack.canRevert, false);

  stack.push({ step: 1 });
  stack.push({ step: 2 });
  assert.equal(stack.current.step, 2);
  assert.equal(stack.canUndo, true);
  assert.equal(stack.canRedo, false);

  const undone = stack.undo();
  assert.deepEqual(undone, { step: 1 });
  assert.equal(stack.canRedo, true);

  // Branch after undo clears redo future
  stack.push({ step: 99 });
  assert.equal(stack.canRedo, false);
  assert.deepEqual(stack.current, { step: 99 });

  // Revert pushes initial state so it can still be undone
  const reverted = stack.revert();
  assert.deepEqual(reverted, { step: 0 });
  assert.deepEqual(stack.undo(), { step: 99 });

  // Max entries retains initial state at index 0
  stack.push({ step: 3 });
  stack.push({ step: 4 });
  stack.push({ step: 5 });
  assert.deepEqual(stack.initial, { step: 0 });
});

test('computeRelativePreviewLayout scales original and target proportionally and detects stretch', () => {
  const down = computeRelativePreviewLayout(320, 200, 160, 100, 500, 300);
  assert.equal(down.originalWidth, 480);
  assert.equal(down.originalHeight, 300);
  assert.equal(down.targetWidth, 240);
  assert.equal(down.targetHeight, 150);
  assert.equal(down.widthPercent, 50);
  assert.equal(down.heightPercent, 50);
  assert.equal(down.isStretched, false);

  const up = computeRelativePreviewLayout(320, 200, 480, 300, 500, 300);
  assert.equal(up.originalWidth, 320);
  assert.equal(up.originalHeight, 200);
  assert.equal(up.targetWidth, 480);
  assert.equal(up.targetHeight, 300);
  assert.equal(up.widthPercent, 150);
  assert.equal(up.heightPercent, 150);
  assert.equal(up.isStretched, false);

  const stretched = computeRelativePreviewLayout(320, 200, 150, 180, 400, 240);
  assert.equal(stretched.isStretched, true);
  assert.equal(stretched.widthPercent, 47);
  assert.equal(stretched.heightPercent, 90);
  assert.ok(stretched.stageWidth <= 400 && stretched.stageHeight <= 240);

  const huge = computeRelativePreviewLayout(320, 200, 5000, 5000, 400, 300);
  assert.ok(huge.originalWidth >= 2 && huge.originalHeight >= 2);
  assert.ok(huge.stageWidth <= 400 && huge.stageHeight <= 300);
});
