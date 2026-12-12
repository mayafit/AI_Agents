'use strict';
const assert = require('assert');
const { test } = require('node:test');
const { amountCents } = require('../src/index');

test('amountCents rounds to integer cents', () => {
  assert.strictEqual(amountCents(1.005), 101);
});
