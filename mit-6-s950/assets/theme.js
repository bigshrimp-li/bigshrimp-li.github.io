(function (jtd, undefined) {

// Event handling

jtd.addEvent = function(el, type, handler) {
  if (el.attachEvent) el.attachEvent('on'+type, handler); else el.addEventListener(type, handler);
}
jtd.removeEvent = function(el, type, handler) {
  if (el.detachEvent) el.detachEvent('on'+type, handler); else el.removeEventListener(type, handler);
}
jtd.onReady = function(ready) {
  // in case the document is already rendered
  if (document.readyState!='loading') ready();
  // modern browsers
  else if (document.addEventListener) document.addEventListener('DOMContentLoaded', ready);
  // IE <= 8
  else document.attachEvent('onreadystatechange', function(){
      if (document.readyState=='complete') ready();
  });
}

// Show/hide mobile menu

function initNav() {
  jtd.addEvent(document, 'click', function(e){
    var target = e.target;
    while (target && !(target.classList && target.classList.contains('nav-list-expander'))) {
      target = target.parentNode;
    }
    if (target) {
      e.preventDefault();
      target.ariaExpanded = target.parentNode.classList.toggle('active');
    }
  });

  const siteNav = document.getElementById('site-nav');
  const mainHeader = document.getElementById('main-header');
  const menuButton = document.getElementById('menu-button');

  disableHeadStyleSheets();

  jtd.addEvent(menuButton, 'click', function(e){
    e.preventDefault();

    if (menuButton.classList.toggle('nav-open')) {
      siteNav.classList.add('nav-open');
      mainHeader.classList.add('nav-open');
      menuButton.ariaExpanded = true;
    } else {
      siteNav.classList.remove('nav-open');
      mainHeader.classList.remove('nav-open');
      menuButton.ariaExpanded = false;
    }
  });
}

// The <head> element is assumed to include the following stylesheets:
// - a <link> to /assets/css/just-the-docs-head-nav.css,
//             with id 'jtd-head-nav-stylesheet'
// - a <style> containing the result of _includes/css/activation.scss.liquid.
// To avoid relying on the order of stylesheets (which can change with HTML
// compression, user-added JavaScript, and other side effects), stylesheets
// are only interacted with via ID

function disableHeadStyleSheets() {
  const headNav = document.getElementById('jtd-head-nav-stylesheet');
  if (headNav) {
    headNav.disabled = true;
  }

  const activation = document.getElementById('jtd-nav-activation');
  if (activation) {
    activation.disabled = true;
  }
}
// Site search

// Keep the original course index and ranking for English searches. All files
// needed to search, including the translated previews, are embedded for file://.
function initSearch() {
  const docs = window.s950data;
  for(const doc of Object.values(docs)){
    const [path,id]=doc.relUrl.split('#');
    const target=path.substring(1)+(location.protocol==='file:' && path.endsWith('/')?'index.html':'');
    doc.url=(document.body.dataset.page===path ? '#'+(id||'top') : document.body.dataset.root+target+(id?'#'+id:''));
  }
  lunr.tokenizer.separator = /[\s\-/]+/;
  const index = lunr(function () {
    this.ref('id');
    this.field('title', {boost: 200});
    this.field('content', {boost: 2});
    this.field('relUrl');
    this.metadataWhitelist = ['position'];
    for (const [id, doc] of Object.entries(docs)) {
      this.add({id, title: doc.enTitle, content: doc.enContent, relUrl: doc.relUrl});
    }
  });
  searchLoaded(index, docs);
}

// Chinese words have no required spaces between them. Keep the offset in
// the displayed text when matching e.g. “第3讲” to “第 3 讲”.
function positionsIn(text, terms) {
  const hits = [];
  for (const term of terms) {
    if (!term) continue;
    const escaped = [...term].map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*');
    const expression = new RegExp(escaped, 'giu');
    for (const match of text.matchAll(expression)) hits.push([match.index, match[0].length]);
  }
  hits.sort((a,b) => a[0] - b[0] || b[1] - a[1]);
  const disjoint = [];
  let end = 0;
  for (const hit of hits) {
    if (hit[0] < end) continue;
    end = hit[0] + hit[1];
    disjoint.push(hit);
  }
  return disjoint;
}

function chineseResults(docs, input) {
  const results = [];
  const clean = input.trim().replace(/\s+/g, '');
  const terms = [...new Set(input.trim().split(/\s+/))];
  for (const [ref,doc] of Object.entries(docs)) {
    const title = positionsIn(doc.title, [clean]);
    const content = positionsIn(doc.content, [clean]);
    let score = (title.length ? 200 : 0) + (content.length ? 2 : 0);
    if (title.length && doc.title.replace(/\s+/g,'').length === clean.length) score += 100;
    if (!score && terms.length > 1) {
      const hits = terms.filter(t => positionsIn(doc.title + ' ' + doc.content, [t]).length);
      if (hits.length === terms.length) score = 1;
    }
    if (score) results.push({ref, score, terms: title.length || content.length ? [clean] : terms});
  }
  return results.sort((a,b) => b.score - a.score);
}

const keywords = {
  syllabus:'课程大纲', grading:'评分标准', grade:'分', schedule:'课程安排', learning:'学习',
  objectives:'目标', goals:'目标', lecture:'讲', lec:'讲', lab:'实验', labs:'实验', module:'模块',
  reading:'阅读', writing:'写作', checkoff:'验收', checkoffs:'验收', judge:'评判',
  agents:'智能体', agent:'智能体', harness:'运行框架', spec:'规格说明', data:'数据',
  evals:'评估', evaluation:'评估', results:'结果', model:'模型', models:'模型',
  project:'项目', projects:'项目', portfolio:'作品集', skill:'技能', skills:'技能',
  checkpoint:'期中检查', claim:'主张', evidence:'证据', limits:'局限', support:'支持',
  home:'首页', credits:'致谢', install:'安装', setup:'配置', repository:'代码仓库',
  paper:'论文', papers:'论文', predict:'预测', september:'9月', october:'10月',
  november:'11月', december:'12月', sep:'9月', oct:'10月', nov:'11月', dec:'12月'
};

function translatedMatches(doc, result, input) {
  const terms = result.terms || input.toLowerCase().trim().split(/[\s\-/]+/).flatMap(term =>
    Object.hasOwn(keywords,term) ? [term,keywords[term]] : [term]);
  const hits = {title:{position:[]},content:{position:[]}};
  for (const field of ['title', 'content']) {
    const originals = result.matchData
      ? Object.values(result.matchData.metadata).flatMap(m => m[field] ? m[field].position : [])
      : [];
    if (result.matchData && !originals.length) continue;
    const matches = positionsIn(doc[field], terms);
    if (matches.length) {
      hits[field].position = matches;
    } else if (originals.length && doc[field].length) {
      if (field === 'title') hits.title.position.push([0,doc.title.length]);
      else {
        // English inflections and fuzzy matches need not have a literal
        // equivalent in Chinese. Show the corresponding part of the preview.
        const offset = Math.round(originals[0][0] * doc.content.length / doc.enContent.length);
        hits.content.position.push([offset,0]);
      }
    }
  }
  return {matches:hits};
}

function previewRange(text, pos) {
  let start = Math.max(0, pos[0]-22);
  let end = Math.min(text.length, pos[0]+pos[1]+38);
  const boundary = /[。！？|]/;
  for (let i = pos[0]-1; i >= start; i--) {
    if (boundary.test(text[i])) { start = i+1; break; }
  }
  for (let i = pos[0]+pos[1]; i < end; i++) {
    if (boundary.test(text[i])) { end = text[i] === '|' ? i : i+1; break; }
  }
  if (/[\uDC00-\uDFFF]/.test(text.charAt(start))) start--;
  if (/[\uD800-\uDBFF]/.test(text.charAt(end-1))) end++;
  return {highlight:pos, previewStart:start, previewEnd:end,
    ellipsesBefore:start > 0 && !boundary.test(text[start-1]),
    ellipsesAfter:end < text.length && !boundary.test(text[end-1]) && text[end] !== '|'};
}

function searchLoaded(index, docs) {
  var index = index;
  var docs = docs;
  var searchInput = document.getElementById('search-input');
  var searchResults = document.getElementById('search-results');
  var mainHeader = document.getElementById('main-header');
  var currentInput;
  var currentSearchIndex = 0;

  function showSearch() {
    document.documentElement.classList.add('search-active');
  }

  function hideSearch() {
    document.documentElement.classList.remove('search-active');
  }

  function update() {


    var input = searchInput.value;
    if (input === '') {
      hideSearch();
    } else {
      showSearch();
      // scroll search input into view, workaround for iOS Safari
      window.scroll(0, -1);
      setTimeout(function(){ window.scroll(0, 0); }, 0);
    }
    if (input === currentInput) {
      return;
    }
    currentSearchIndex++;
    currentInput = input;
    searchResults.innerHTML = '';
    if (input === '') {
      return;
    }

    const chinese = /[\u3400-\u9fff]/.test(input);
    var results = chinese ? chineseResults(docs,input) : index.query(function (query) {
      var tokens = lunr.tokenizer(input)
      query.term(tokens, {
        boost: 10
      });
      query.term(tokens, {
        wildcard: lunr.Query.wildcard.TRAILING
      });
    });

    if (!chinese && (results.length == 0) && (input.length > 2)) {
      var tokens = lunr.tokenizer(input).filter(function(token, i) {
        return token.str.length < 20;
      })
      if (tokens.length > 0) {
        results = index.query(function (query) {
          query.term(tokens, {
            editDistance: Math.round(Math.sqrt(input.length / 2 - 1))
          });
        });
      }
    }

    if (results.length == 0) {
      var noResultsDiv = document.createElement('div');
      noResultsDiv.classList.add('search-no-result');
      noResultsDiv.innerText = '未找到相关结果';
      searchResults.appendChild(noResultsDiv);

    } else {
      var resultsList = document.createElement('ul');
      resultsList.classList.add('search-results-list');
      searchResults.appendChild(resultsList);

      addResults(resultsList, results, 0, 10, 100, currentSearchIndex);
    }

    function addResults(resultsList, results, start, batchSize, batchMillis, searchIndex) {
      if (searchIndex != currentSearchIndex) {
        return;
      }
      for (var i = start; i < (start + batchSize); i++) {
        if (i == results.length) {
          return;
        }
        addResult(resultsList, results[i]);
      }
      setTimeout(function() {
        addResults(resultsList, results, start + batchSize, batchSize, batchMillis, searchIndex);
      }, batchMillis);
    }

    function addResult(resultsList, result) {
      var doc = docs[result.ref];

      var resultsListItem = document.createElement('li');
      resultsListItem.classList.add('search-results-list-item');
      resultsList.appendChild(resultsListItem);

      var resultLink = document.createElement('a');
      resultLink.classList.add('search-result');
      resultLink.setAttribute('href', doc.url);
      resultsListItem.appendChild(resultLink);

      var resultTitle = document.createElement('div');
      resultTitle.classList.add('search-result-title');
      resultLink.appendChild(resultTitle);

      // note: the SVG svg-doc is only loaded as a Jekyll include if site.search_enabled is true; see _includes/icons/icons.html
      var resultDoc = document.createElement('div');
      resultDoc.classList.add('search-result-doc');
      resultDoc.innerHTML = '<svg viewBox="0 0 24 24" class="search-result-icon" aria-hidden="true"><use xlink:href="#svg-doc"></use></svg>';
      resultTitle.appendChild(resultDoc);

      var resultDocTitle = document.createElement('div');
      resultDocTitle.classList.add('search-result-doc-title');
      resultDocTitle.textContent = doc.doc;
      resultDoc.appendChild(resultDocTitle);
      var resultDocOrSection = resultDocTitle;

      if (doc.doc != doc.title) {
        resultDoc.classList.add('search-result-doc-parent');
        var resultSection = document.createElement('div');
        resultSection.classList.add('search-result-section');
        resultSection.textContent = doc.title;
        resultTitle.appendChild(resultSection);
        resultDocOrSection = resultSection;
      }

      var metadata = translatedMatches(doc, result, input);
      var titlePositions = [];
      var contentPositions = [];
      for (var j in metadata) {
        var meta = metadata[j];
        if (meta.title) {
          var positions = meta.title.position;
          for (var k in positions) {
            titlePositions.push(positions[k]);
          }
        }
        if (meta.content) {
          var positions = meta.content.position;
          for (var k in positions) {
            var position = positions[k];
            contentPositions.push(previewRange(doc.content,position));
          }
        }
      }

      if (titlePositions.length > 0) {
        titlePositions.sort(function(p1, p2){ return p1[0] - p2[0] });
        resultDocOrSection.innerHTML = '';
        addHighlightedText(resultDocOrSection, doc.title, 0, doc.title.length, titlePositions);
      }

      if (contentPositions.length > 0) {
        contentPositions.sort(function(p1, p2){ return p1.highlight[0] - p2.highlight[0] });
        var contentPosition = contentPositions[0];
        var previewPosition = {
          highlight: [contentPosition.highlight],
          previewStart: contentPosition.previewStart, previewEnd: contentPosition.previewEnd,
          ellipsesBefore: contentPosition.ellipsesBefore, ellipsesAfter: contentPosition.ellipsesAfter
        };
        var previewPositions = [previewPosition];
        for (var j = 1; j < contentPositions.length; j++) {
          contentPosition = contentPositions[j];
          if (previewPosition.previewEnd < contentPosition.previewStart) {
            previewPosition = {
              highlight: [contentPosition.highlight],
              previewStart: contentPosition.previewStart, previewEnd: contentPosition.previewEnd,
              ellipsesBefore: contentPosition.ellipsesBefore, ellipsesAfter: contentPosition.ellipsesAfter
            }
            previewPositions.push(previewPosition);
          } else {
            previewPosition.highlight.push(contentPosition.highlight);
            previewPosition.previewEnd = contentPosition.previewEnd;
            previewPosition.ellipsesAfter = contentPosition.ellipsesAfter;
          }
        }

        var resultPreviews = document.createElement('div');
        resultPreviews.classList.add('search-result-previews');
        resultLink.appendChild(resultPreviews);

        var content = doc.content;
        for (var j = 0; j < Math.min(previewPositions.length, 3); j++) {
          var position = previewPositions[j];

          var resultPreview = document.createElement('div');
          resultPreview.classList.add('search-result-preview');
          resultPreviews.appendChild(resultPreview);

          if (position.ellipsesBefore) {
            resultPreview.appendChild(document.createTextNode('... '));
          }
          addHighlightedText(resultPreview, content, position.previewStart, position.previewEnd, position.highlight);
          if (position.ellipsesAfter) {
            resultPreview.appendChild(document.createTextNode(' ...'));
          }
        }
      }
      var resultRelUrl = document.createElement('span');
      resultRelUrl.classList.add('search-result-rel-url');
      resultRelUrl.innerText = doc.relUrl;
      resultTitle.appendChild(resultRelUrl);
    }

    function addHighlightedText(parent, text, start, end, positions) {
      var index = start;
      for (var i in positions) {
        var position = positions[i];
        var span = document.createElement('span');
        span.textContent = text.substring(index, position[0]);
        parent.appendChild(span);
        index = position[0] + position[1];
        var highlight = document.createElement('span');
        highlight.classList.add('search-result-highlight');
        highlight.textContent = text.substring(position[0], index);
        parent.appendChild(highlight);
      }
      var span = document.createElement('span');
      span.textContent = text.substring(index, end);
      parent.appendChild(span);
    }
  }

  jtd.addEvent(searchInput, 'focus', function(){
    setTimeout(update, 0);
  });

  // When the search bar is *not* focused, it should be hidden. This code
  // manages that - which is a bit tricky given that we can't just rely on
  // focusout, since we could be re-focusing within the search itself.
  const updateSearchFocus = function(evt) {
    const nextFocusedElement = evt.relatedTarget;

    // Re-focusing on search bar - "keep focus"
    if (!nextFocusedElement || nextFocusedElement.id === 'search-input') return;

    // Re-focusing on the next search result element - "keep focus"
    if (nextFocusedElement.classList.contains('search-result')) return;

    // Otherwise, we're not focused on the search bar anymore. Hide!
    hideSearch();
  }

  searchInput.addEventListener('focusout', updateSearchFocus);
  searchResults.addEventListener('focusout', updateSearchFocus);

  jtd.addEvent(searchInput, 'input', function(e){ if (!e.isComposing) update(); });
  jtd.addEvent(searchInput, 'compositionend', update);
  jtd.addEvent(searchInput, 'keyup', function(e){
    if (e.isComposing) return;
    switch (e.keyCode) {
      case 27: // When esc key is pressed, hide the results and clear the field
        searchInput.value = '';
        break;
      case 38: // arrow up
      case 40: // arrow down
      case 13: // enter
        e.preventDefault();
        return;
    }
    update();
  });

  jtd.addEvent(searchInput, 'keydown', function(e){
    if (e.isComposing || e.keyCode === 229) return;
    switch (e.keyCode) {
      case 38: // arrow up
        e.preventDefault();
        var active = document.querySelector('.search-result.active');
        if (active) {
          active.classList.remove('active');
          if (active.parentElement.previousSibling) {
            var previous = active.parentElement.previousSibling.querySelector('.search-result');
            previous.classList.add('active');
          }
        }
        return;
      case 40: // arrow down
        e.preventDefault();
        var active = document.querySelector('.search-result.active');
        if (active) {
          if (active.parentElement.nextSibling) {
            var next = active.parentElement.nextSibling.querySelector('.search-result');
            active.classList.remove('active');
            next.classList.add('active');
          }
        } else {
          var next = document.querySelector('.search-result');
          if (next) {
            next.classList.add('active');
          }
        }
        return;
      case 13: // enter
        e.preventDefault();
        var active = document.querySelector('.search-result.active');
        if (active) {
          active.click();
        } else {
          var first = document.querySelector('.search-result');
          if (first) {
            first.click();
          }
        }
        return;
    }
  });

  jtd.addEvent(document, 'click', function(e){
    if (e.target != searchInput) {
      hideSearch();
    }
  });
}

// Mark the current page, regardless of the local filename.
function navLink() {
  return document.querySelector('#site-nav a[data-current]');
}

// Scroll site-nav to ensure the link to the current page is visible

function scrollNav() {
  const targetLink = navLink();
  if (targetLink) {
    targetLink.scrollIntoView({ block: "center" });
    targetLink.removeAttribute('href');
  }
}

// Find the nav-list-link that refers to the current page
// then make it and all enclosing nav-list-item elements active.

function activateNav() {
  var target = navLink();
  if (target) {
    target.classList.toggle('active', true);
  }
  while (target) {
    while (target && !(target.classList && target.classList.contains('nav-list-item'))) {
      target = target.parentNode;
    }
    if (target) {
      target.classList.toggle('active', true);
      target = target.parentNode;
    }
  }
}

// Document ready

jtd.onReady(function(){
  if (document.getElementById('site-nav')) {
    initNav();
    activateNav();
    scrollNav();
  }
  initSearch();
});

// Accessibility: set tabindex=0 on each code highlight block, so screenreaders
// can focus over (particularly important if there's horizontal scroll)
// see: https://dequeuniversity.com/rules/axe/4.9/scrollable-region-focusable?application=axeAPI

jtd.onReady(() => {
  document
    .querySelectorAll("div.highlight")
    .forEach(codeBlock => codeBlock.setAttribute("tabindex", "0"));
});

// Copy button on code

jtd.onReady(function(){

  if (!window.isSecureContext) {
    console.log('Window does not have a secure context, therefore code clipboard copy functionality will not be available. For more details see https://web.dev/async-clipboard/#security-and-permissions');
    return;
  }

  var codeBlocks = document.querySelectorAll('div.highlighter-rouge, div.listingblock > div.content, figure.highlight');

  // note: the SVG svg-copied and svg-copy is only loaded as a Jekyll include if site.enable_copy_code_button is true; see _includes/icons/icons.html
  var svgCopied =  '<svg viewBox="0 0 24 24" class="copy-icon"><use xlink:href="#svg-copied"></use></svg>';
  var svgCopy =  '<svg viewBox="0 0 24 24" class="copy-icon"><use xlink:href="#svg-copy"></use></svg>';

  codeBlocks.forEach(codeBlock => {
    var copyButton = document.createElement('button');
    var timeout = null;
    copyButton.type = 'button';
    copyButton.ariaLabel = '复制代码到剪贴板';
    copyButton.innerHTML = svgCopy;
    codeBlock.append(copyButton);

    copyButton.addEventListener('click', function () {
      if(timeout === null) {
        var code = (codeBlock.querySelector('pre:not(.lineno, .highlight)') || codeBlock.querySelector('code')).innerText;
        window.navigator.clipboard.writeText(code);

        copyButton.innerHTML = svgCopied;

        var timeoutSetting = 4000;

        timeout = setTimeout(function () {
          copyButton.innerHTML = svgCopy;
          timeout = null;
        }, timeoutSetting);
      }
    });
  });

});

})(window.jtd = window.jtd || {});



document.addEventListener('click', function (e) {
    var btn = e.target.closest('.copy-bibtex');
    if (!btn) return;
    var src = document.getElementById(btn.dataset.target);
    if (!src || !navigator.clipboard) return;
    navigator.clipboard.writeText(src.textContent).then(function () {
      var was = btn.textContent;
      btn.textContent = '已复制';
      setTimeout(function () { btn.textContent = was; }, 1500);
    });
  });
  // Staff-note role labels: a paragraph opening with bold "Expect.", "Accept.",
  // or "Ask." becomes a tagged, ruled paragraph (styles in lab-preview.css).
  document.addEventListener('DOMContentLoaded', function () {
    var roles = { expect: 'Expect', accept: 'Accept', ask: 'Ask' };
    document.querySelectorAll('.lab-preview p > strong:first-child').forEach(function (b) {
      var word = b.textContent.trim().replace(/[.:]$/, '').toLowerCase();
      if (!roles[word]) return;
      var p = b.parentNode;
      p.classList.add('role', 'role-' + word);
      var tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = roles[word];
      p.replaceChild(tag, b);
      if (p.firstChild === tag && tag.nextSibling && tag.nextSibling.nodeType === 3) {
        tag.nextSibling.textContent = tag.nextSibling.textContent.replace(/^\s+/, '');
      }
    });
  });
  // Pasteable blocks on every lab page: a copy button in the corner of each
  // code block copies it, commands and prompts alike.
  var COPY_GLYPH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none"' +
    ' stroke="currentColor" stroke-width="2" stroke-linecap="round"' +
    ' stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="9" width="12" height="12" rx="2"></rect>' +
    '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
  var DONE_GLYPH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none"' +
    ' stroke="currentColor" stroke-width="2" stroke-linecap="round"' +
    ' stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M20 6 9 17l-5-5"></path></svg>';
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lab-preview pre').forEach(function (pre) {
      var wrap = document.createElement('div');
      wrap.className = 'copy-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
      var mark = document.createElement('span');
      mark.className = 'copy-mark';
      mark.setAttribute('role', 'button');
      mark.setAttribute('tabindex', '0');
      mark.setAttribute('data-label', '复制');
      mark.setAttribute('aria-label', '复制此段文字');
      mark.innerHTML = COPY_GLYPH;
      wrap.appendChild(mark);
    });
  });
  document.addEventListener('click', function (e) {
    var mark = e.target.closest('.copy-mark');
    if (!mark || !navigator.clipboard) return;
    var pre = mark.parentNode.querySelector('pre');
    navigator.clipboard.writeText(pre.textContent).then(function () {
      mark.innerHTML = DONE_GLYPH;
      mark.setAttribute('data-label', '已复制');
      mark.classList.add('copied');
      setTimeout(function () {
        mark.innerHTML = COPY_GLYPH;
        mark.setAttribute('data-label', '复制');
        mark.classList.remove('copied');
      }, 1500);
    });
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('copy-mark')) {
      e.preventDefault();
      e.target.click();
    }
  });
