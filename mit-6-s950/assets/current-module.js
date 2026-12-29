(function () {
  const modules = [
    
    
    { url: "/module-1/", endsAt: "2026-09-29T14:20:00-04:00", lastWeekAt: "2026-09-22T14:20:00-04:00" },
    
    { url: "/module-2/", endsAt: "2026-11-03T14:20:00-05:00", lastWeekAt: "2026-10-27T14:20:00-04:00" },
    
    { url: "/module-3/", endsAt: "2026-12-01T14:20:00-05:00", lastWeekAt: "2026-11-24T14:20:00-05:00" },
    
    { url: "/module-4/", endsAt: "2026-12-08T16:00:00-05:00", lastWeekAt: "2026-12-08T14:20:00-05:00" }
    
  ];

  const now = Date.now();
  // The module in progress is the first whose end has not passed: the next
  // module's first class, or for the last module its own last class. Once the
  // last class is over, none is in progress and every module starts folded.
  const index = modules.findIndex(function (module) { return Date.parse(module.endsAt) > now; });

  // The module in progress opens. The one after it joins once the current
  // module's last week begins, so the next stretch is in view just before it
  // starts. A page from any other module opens only its own module instead;
  // the theme marks the page's link active just before this runs. Every other
  // module closes. The theme also removes href from the current page's link
  // then, so the items are found first.
  const nextOpen = index >= 0 && index + 1 < modules.length && Date.parse(modules[index].lastWeekAt) <= now;
  const items = modules.map(function (module) {
    const link = document.querySelector('#site-nav a[data-path="' + module.url + '"]');
    return link && link.closest('.nav-list-item');
  });

  // A module's name folds and unfolds its pages, as its arrow does, instead of
  // opening the module's own page.
  items.forEach(function (item) {
    if (!item) return;
    const name = item.querySelector(':scope > .nav-list-link');
    const arrow = item.querySelector(':scope > .nav-list-expander');
    if (!name || !arrow) return;
    name.addEventListener('click', function (event) {
      event.preventDefault();
      arrow.setAttribute('aria-expanded', String(item.classList.toggle('active')));
    });
  });

  document.addEventListener('DOMContentLoaded', function () {
    const scheduled = items.map(function (item, position) {
      return position === index || (nextOpen && position === index + 1);
    });
    const pageModule = items.findIndex(function (item) {
      return item && item.querySelector('.nav-list-link.active') !== null;
    });
    const elsewhere = pageModule >= 0 && !scheduled[pageModule];
    // The theme shows a section's pages through the item's active class; the
    // expander attribute only turns the arrow.
    items.forEach(function (item, position) {
      if (!item) return;
      const open = elsewhere ? position === pageModule : scheduled[position];
      item.classList.toggle('active', open);
      item.querySelector('.nav-list-expander')?.setAttribute('aria-expanded', String(open));
    });
  });
})();
