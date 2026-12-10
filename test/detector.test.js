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

test('double negatives and checkbox classification', () => {
  assert.equal(D.isDoubleNegative('Uncheck this box if you do not wish to not receive offers'), true);
  assert.equal(D.isDoubleNegative('Tick here if you would not prefer not to receive updates'), true);
  assert.equal(D.isDoubleNegative('Do not send me emails'), false);
  assert.equal(D.isDoubleNegative('Sign up for our newsletter'), false);
  assert.deepEqual(D.classifyCheckbox('Sign up for our newsletter', false), [], 'unchecked newsletter is fine');
  assert.deepEqual(D.classifyCheckbox('Sign up for our newsletter', true), ['prechecked']);
  assert.deepEqual(D.classifyCheckbox('Add shipping protection for $2.99', true), ['prechecked']);
  assert.deepEqual(D.classifyCheckbox('I agree to the terms of service', true), []);
});

test('hidden fees', () => {
  assert.equal(D.isHiddenFee('Service fee $3.49'), true);
  assert.equal(D.isHiddenFee('Convenience fee'), true);
  assert.equal(D.isHiddenFee('Processing fee: $1.99'), true);
  assert.equal(D.isHiddenFee('Handling $2.50'), true);
  assert.equal(D.isHiddenFee('No service fees, ever'), false);
  assert.equal(D.isHiddenFee('Free shipping & handling'), false);
  assert.equal(D.isHiddenFee('Subtotal $86.00'), false);
});

test('forced continuity and sneaking and nag text', () => {
  assert.equal(D.isForcedContinuity('After your 30-day free trial you will be charged $12.99/month'), true);
  assert.equal(D.isForcedContinuity('Start your free trial today'), false);
  assert.equal(D.isForcedContinuity('Membership auto-renews monthly'), false);
  assert.equal(D.isSneakItem('Care+ Protection Plan (2 years)'), true);
  assert.equal(D.isSneakItem('Donation to Riverbank Trees'), true);
  assert.equal(D.isSneakItem('Linen tea towels, set of 2'), false);
  assert.equal(D.isNagText('Get 15% off - subscribe to our newsletter'), true);
});

test('contrast ratio math (WCAG)', () => {
  assert.equal(Math.round(D.contrastRatio('#000000', '#ffffff') * 100) / 100, 21);
  assert.equal(D.contrastRatio('#ffffff', '#ffffff'), 1);
  const grey = D.contrastRatio('#777777', '#ffffff');
  assert.ok(grey > 4.4 && grey < 4.6, 'grey #777 on white is about 4.48:1, got ' + grey);
  assert.ok(D.contrastRatio('#d4d4d4', '#ffffff') < 2.5, 'light grey on white is low contrast');
  assert.ok(D.contrastRatio('rgb(0, 0, 0)', 'rgb(255, 255, 255)') > 20);
  assert.ok(D.contrastRatio('rgba(0, 0, 0, 0.1)', '#ffffff') < 1.5, 'alpha blends into the background');
  assert.deepEqual(D.parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.equal(D.parseColor('transparent').a, 0);
});

test('scoring and grades', () => {
  assert.deepEqual(D.computeScore([]), { score: 0, grade: 'Honest' });
  assert.equal(D.gradeFor(10), 'Honest');
  assert.equal(D.gradeFor(25), 'Pushy');
  assert.equal(D.gradeFor(55), 'Manipulative');
  assert.equal(D.gradeFor(90), 'Predatory');
  const one = D.computeScore([{ category: 'fake-urgency', severity: 15 }]);
  assert.deepEqual(one, { score: 15, grade: 'Pushy' });
  const repeated = D.computeScore([
    { category: 'fake-urgency', severity: 10 }, { category: 'fake-urgency', severity: 10 }, { category: 'fake-urgency', severity: 10 }
  ]);
  assert.equal(repeated.score, 18, 'diminishing: 10 + 5 + 2.5');
  const many = Array.from({ length: 40 }, (_, i) => ({ category: Object.keys(D.CATEGORIES)[i % 11], severity: 20 }));
  assert.equal(D.computeScore(many).score, 100, 'capped at 100');
  assert.equal(D.computeScore(many).grade, 'Predatory');
});

test('DOM functions are safe without a DOM', () => {
  assert.deepEqual(D.scan(), []);
  assert.equal(D.getReport().score, 0);
});
