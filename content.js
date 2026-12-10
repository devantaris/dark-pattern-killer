/* Dark Pattern Killer - content script glue. detector.js is injected before this file. */
(function () {
  'use strict';
  if (window.__dpkContentLoaded) return;
  window.__dpkContentLoaded = true;
  var DPK = globalThis.DarkPatternKiller;
  if (!DPK || !document.body) return;

  function send(report) {
    try {
      chrome.runtime.sendMessage({ type: 'dpk:report', score: report.score, grade: report.grade, total: report.total }, function () {
        void chrome.runtime.lastError; // worker may be asleep; ignore
      });
    } catch (e) { /* extension reloaded */ }
  }

  chrome.storage.local.get({ defuse: true }, function (res) {
    DPK.start({ defuse: !!res.defuse, onUpdate: send });
  });

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === 'local' && changes.defuse) DPK.setDefuse(!!changes.defuse.newValue);
  });

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg) return;
    if (msg.type === 'dpk:getReport') { sendResponse(DPK.getReport()); return; }
    if (msg.type === 'dpk:rescan') { sendResponse(DPK.rescan()); return; }
    if (msg.type === 'dpk:focus') {
      var f = DPK.getFinding(msg.id);
      if (f && f.element && f.element.scrollIntoView) f.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      sendResponse({ ok: !!f });
    }
  });
})();
