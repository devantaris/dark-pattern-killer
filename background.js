/* Dark Pattern Killer - service worker: mirrors each tab's score onto the toolbar badge. */
'use strict';

function colorFor(score) {
  if (score >= 70) return '#e5484d';
  if (score >= 40) return '#f5a524';
  if (score >= 15) return '#c9a227';
  return '#2fae7a';
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || msg.type !== 'dpk:report' || !sender.tab) return;
  var tabId = sender.tab.id;
  var score = Math.max(0, Math.min(100, Number(msg.score) || 0));
  chrome.action.setBadgeText({ tabId: tabId, text: String(score) });
  chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: colorFor(score) });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ tabId: tabId, color: '#ffffff' });
  chrome.action.setTitle({ tabId: tabId, title: 'Dark Pattern Killer: ' + score + '/100 (' + msg.grade + '), ' + msg.total + ' finding(s)' });
  sendResponse({ ok: true });
});
