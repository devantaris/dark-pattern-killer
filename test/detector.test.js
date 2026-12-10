'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/detector.js');

test('module exports and global', () => {
  assert.equal(typeof D.isConfirmshaming, 'function');
  assert.equal(typeof globalThis.DarkPatternKiller, 'object');
});

test('confirmshaming vs neutral decline', () => {
  assert.equal(D.isConfirmshaming("No thanks, I don't like saving money"), true);
  assert.equal(D.isConfirmshaming('No thanks, I prefer paying full price'), true);
  assert.equal(D.isConfirmshaming("No, I don't want to be healthy"), true);
  assert.equal(D.isConfirmshaming("I'd rather stay uninformed"), true);
  assert.equal(D.isConfirmshaming('No thanks'), false);
  assert.equal(D.isConfirmshaming('No, thanks.'), false);
  assert.equal(D.isConfirmshaming('Cancel'), false);
  assert.equal(D.isConfirmshaming('Not now'), false);
  assert.equal(D.isConfirmshaming('Maybe later'), false);
  assert.equal(D.isConfirmshaming("No thanks, I'm good"), false);
  assert.equal(D.isConfirmshaming('Sign up for our newsletter'), false);
});

test('decline and cancel text', () => {
  assert.equal(D.isDeclineText('No thanks'), true);
  assert.equal(D.isDeclineText('Cancel'), true);
  assert.equal(D.isDeclineText('Add to cart'), false);
  assert.equal(D.isCancelText('Cancel membership'), true);
  assert.equal(D.isCancelText('Unsubscribe'), true);
  assert.equal(D.isCancelText('Continue shopping'), false);
});

test('scarcity and social proof', () => {
  assert.equal(D.isScarcity('Only 3 left in stock'), true);
  assert.equal(D.isScarcity('Only 2 rooms left!'), true);
  assert.equal(D.isScarcity('Selling fast'), true);
  assert.equal(D.isScarcity('Only available in blue'), false);
  assert.equal(D.isScarcity('In stock and ready to ship'), false);
  assert.equal(D.isSocialProof('27 people are viewing this'), true);
  assert.equal(D.isSocialProof('14 bought in the last hour'), true);
  assert.equal(D.isSocialProof('Someone in Leeds just bought this'), true);
  assert.equal(D.isSocialProof('Trusted by customers since 1998'), false);
});

test('urgency and countdowns', () => {
  assert.equal(D.isUrgency('Hurry! Offer ends in'), true);
  assert.equal(D.isUrgency('Sale ends tonight'), true);
  assert.equal(D.isUrgency('Free returns within 30 days'), false);
  assert.equal(D.hasTimePattern('00:14:59'), true);
  assert.equal(D.hasTimePattern('2h 14m 09s'), true);
  assert.equal(D.hasTimePattern('Aspect ratio 16:9'), false);
  assert.equal(D.parseDuration('01:02:03'), 3723);
  assert.equal(D.parseDuration('14:59'), 899);
  assert.equal(D.isCountdownTick('00:10:00', '00:09:59'), true);
  assert.equal(D.isCountdownTick('0:01', '0:02'), false, 'counting up (video) is not a countdown');
  assert.equal(D.isTimerText('02:14:33', 'Offer ends in 02:14:33'), true);
  assert.equal(D.isTimerText('9:30', 'Open daily 9:30'), false);
});

