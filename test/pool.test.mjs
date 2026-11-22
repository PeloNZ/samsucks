import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPool, gridMove } from '../app/js/ui/pool.js';

function recorder(size) {
  const log = [];
  const pool = createPool(size, {
    onAssign: (slot, index) => log.push(['assign', slot, index]),
    onHide: slot => log.push(['hide', slot]),
  });
  return { pool, log };
}

test('show(0, 5) on size 5 assigns slots 0 to 4', () => {
  const { pool, log } = recorder(5);
  pool.show(0, 5);
  assert.deepEqual(log, [
    ['assign', 0, 0],
    ['assign', 1, 1],
    ['assign', 2, 2],
    ['assign', 3, 3],
    ['assign', 4, 4],
  ]);
});

test('show(1, 6) after show(0, 5) assigns only slot 0 to index 5', () => {
  const { pool, log } = recorder(5);
  pool.show(0, 5);
  log.length = 0;
  pool.show(1, 6);
  assert.deepEqual(log, [['assign', 0, 5]]);
});

test('the same range twice fires nothing', () => {
  const { pool, log } = recorder(5);
  pool.show(0, 5);
  log.length = 0;
  pool.show(0, 5);
  assert.deepEqual(log, []);
});

test('a slot that leaves the range fires onHide once', () => {
  const { pool, log } = recorder(5);
  pool.show(0, 5);
  log.length = 0;
  pool.show(1, 5);
  pool.show(1, 5);
  assert.deepEqual(log, [['hide', 0]]);
});

test('invalidate() re-assigns every slot on the next show', () => {
  const { pool, log } = recorder(3);
  pool.show(0, 3);
  log.length = 0;
  pool.invalidate();
  pool.show(0, 3);
  assert.deepEqual(log, [
    ['assign', 0, 0],
    ['assign', 1, 1],
    ['assign', 2, 2],
  ]);
});

test('invalidate() hides slots that the next show does not cover', () => {
  const { pool, log } = recorder(3);
  pool.show(0, 3);
  log.length = 0;
  pool.invalidate();
  pool.show(0, 1);
  assert.deepEqual(log, [
    ['assign', 0, 0],
    ['hide', 1],
    ['hide', 2],
  ]);
});

test('gridMove returns -1 when there is no move', () => {
  assert.equal(gridMove(6, 1, 0, 20, 7), -1, 'right at the last column');
  assert.equal(gridMove(7, -1, 0, 20, 7), -1, 'left at column 0');
  assert.equal(gridMove(3, 0, -1, 20, 7), -1, 'up from row 0');
  assert.equal(gridMove(15, 0, 1, 20, 7), -1, 'down from the last row');
  assert.equal(gridMove(0, 1, 0, 0, 7), -1, 'total 0');
  assert.equal(gridMove(0, 0, 1, 0, 7), -1, 'total 0, down');
});

test('gridMove down into a short last row lands on the last item', () => {
  // 17 items, 7 cols: last row holds indices 14 to 16.
  assert.equal(gridMove(6, 0, 1, 17, 7), 13);
  assert.equal(gridMove(13, 0, 1, 17, 7), 16);
  assert.equal(gridMove(12, 0, 1, 15, 7), 14);
});

test('gridMove plain moves give index +-1 or +-cols', () => {
  assert.equal(gridMove(8, 1, 0, 30, 7), 9);
  assert.equal(gridMove(8, -1, 0, 30, 7), 7);
  assert.equal(gridMove(8, 0, 1, 30, 7), 15);
  assert.equal(gridMove(8, 0, -1, 30, 7), 1);
});
