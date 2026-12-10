/* Dark Pattern Killer - popup */
'use strict';
var $ = function (id) { return document.getElementById(id); };
var tabId = null;

function toneColor(score) {
  if (score >= 70) return '#e5484d';
  if (score >= 40) return '#f5a524';
  if (score >= 15) return '#d9b13b';
  return '#3ccf91';
}

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function render(r) {
  var ring = $('ring');
  ring.style.setProperty('--p', r.score);
  ring.style.setProperty('--c', toneColor(r.score));
  $('score').textContent = r.score;
  $('grade').textContent = r.grade;
  $('summary').textContent = r.total === 0 ? 'No dark patterns found.' :
    r.total + ' finding' + (r.total === 1 ? '' : 's') + ' in ' + Object.keys(r.byCategory).length + ' categor' + (Object.keys(r.byCategory).length === 1 ? 'y' : 'ies') + '.';
  var list = $('list');
  list.textContent = '';
  if (!r.total) { list.appendChild(el('div', 'empty', 'Nothing manipulative detected on this page.')); return; }
  Object.keys(r.byCategory).sort(function (a, b) { return r.byCategory[b].count - r.byCategory[a].count; }).forEach(function (key, i) {
    var cat = r.byCategory[key];
    var d = el('details'); if (i < 3) d.open = true;
    var s = el('summary');
    s.appendChild(el('span', 'dot'));
    s.appendChild(el('span', null, cat.label));
    s.appendChild(el('span', 'count', String(cat.count)));
    d.appendChild(s);
    var ul = el('ul');
    cat.findings.forEach(function (f) {
      var li = el('li');
      li.tabIndex = 0;
      li.title = 'Scroll to this element';
      li.appendChild(el('q', null, f.text || f.badge));
      li.appendChild(el('p', null, f.explanation));
      if (f.defused) li.appendChild(el('span', 'state', 'Defused'));
      li.addEventListener('click', function () { if (tabId != null) chrome.tabs.sendMessage(tabId, { type: 'dpk:focus', id: f.id }, function () { void chrome.runtime.lastError; }); });
      ul.appendChild(li);
    });
    d.appendChild(ul);
    list.appendChild(d);
  });
}

function unavailable() {
  $('grade').textContent = 'Not available';
  $('summary').textContent = 'This page cannot be scanned (browser pages, the web store, or it is still loading).';
  $('score').textContent = '-';
  $('list').textContent = '';
}

function load(type) {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    var tab = tabs && tabs[0];
    if (!tab) return unavailable();
    tabId = tab.id;
    chrome.tabs.sendMessage(tab.id, { type: type || 'dpk:getReport' }, function (report) {
      if (chrome.runtime.lastError || !report) return unavailable();
      render(report);
    });
  });
}

chrome.storage.local.get({ defuse: true }, function (res) { $('defuse').checked = !!res.defuse; });
$('defuse').addEventListener('change', function () {
  chrome.storage.local.set({ defuse: $('defuse').checked }, function () { setTimeout(load, 250); });
});
$('rescan').addEventListener('click', function () { load('dpk:rescan'); });
load();
