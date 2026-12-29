function setReadingPair(panel, focusTab) {
  var group = panel.closest('.reading-pairs');
  group.querySelectorAll('[role="tab"]').forEach(function (tab) {
    var selected = tab.getAttribute('aria-controls') === panel.id;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focusTab) tab.focus();
  });
  group.querySelectorAll('.reading-pair-panel').forEach(function (item) {
    item.hidden = item !== panel;
  });
}
function selectReadingPair(panel, focusTab) {
  setReadingPair(panel, focusTab);
  var group = panel.closest('.reading-pairs');
  var scope = group.closest('[data-tab-group]');
  if (!scope) return;
  var index = Array.from(group.querySelectorAll('.reading-pair-panel')).indexOf(panel);
  document.querySelectorAll('.reading-pairs').forEach(function (other) {
    if (other === group) return;
    var otherScope = other.closest('[data-tab-group]');
    if (!otherScope || otherScope.dataset.tabGroup !== scope.dataset.tabGroup) return;
    var matchingPanel = other.querySelectorAll('.reading-pair-panel')[index];
    if (matchingPanel) setReadingPair(matchingPanel, false);
  });
}
document.querySelectorAll('.reading-pairs').forEach(function (group) {
  var tabs = Array.from(group.querySelectorAll('[role="tab"]'));
  if (!tabs.length) return;
  group.querySelector('[role="tablist"]').hidden = false;
  selectReadingPair(document.getElementById(tabs[0].getAttribute('aria-controls')), false);
  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      selectReadingPair(document.getElementById(tab.getAttribute('aria-controls')), false);
    });
    tab.addEventListener('keydown', function (event) {
      var next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      selectReadingPair(document.getElementById(tabs[next].getAttribute('aria-controls')), true);
    });
  });
});
function openLinkedSection() {
  if (!location.hash) return;
  var anchor = decodeURIComponent(location.hash.slice(1));
  var target = document.getElementById(anchor) || document.getElementById('lab-' + anchor);
  if (!target) return;
  var panel = target.closest('.reading-pair-panel');
  if (panel) selectReadingPair(panel, false);
  for (var node = target; node; node = node.parentElement) {
    if (node.tagName === 'DETAILS') node.open = true;
  }
  requestAnimationFrame(function () { target.scrollIntoView({behavior: 'instant', block: 'start'}); });
}
window.addEventListener('hashchange', openLinkedSection);
window.addEventListener('load', openLinkedSection);
document.querySelector('.lab-preview')?.addEventListener('click', function (event) {
  var link = event.target.closest('a[href^="#"]');
  if (link && link.hash === location.hash) openLinkedSection();
});
openLinkedSection();
// A closed fold hides its text on paper, so printing opens every fold and closes them again afterwards.
window.addEventListener('beforeprint', function () {
  document.querySelectorAll('.lab-preview details:not([open])').forEach(function (fold) {
    fold.open = true;
    fold.dataset.printOpened = '';
  });
});
window.addEventListener('afterprint', function () {
  document.querySelectorAll('.lab-preview details[data-print-opened]').forEach(function (fold) {
    fold.open = false;
    delete fold.dataset.printOpened;
  });
});
