const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const masthead = $('.masthead');
const menuButton = $('.toggle');
const motion = $('.motion');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const language = $('.language');
const copy = $('.copy');
const filters = $('.filters');
const translations = $$('[data-en]');
const content = new Map();

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem('zl-' + key);
    localStorage.setItem('zl-' + key, value);
  } catch { /* Storage is optional. */ }
}

let english = preference('lang') === 'en';
const label = (zh, en) => english ? en : zh;
translations.forEach(el => { el.dataset.zh = el.textContent; });

function setMenu(open) {
  masthead.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
}

menuButton.addEventListener('click', () => setMenu(!masthead.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menuButton.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && masthead.classList.contains('open')) {
    setMenu(false);
    menuButton.focus();
  }
});
masthead.addEventListener('focusout', event => {
  if (!masthead.contains(event.relatedTarget)) setMenu(false);
});

const links = $$('#menu a, .tools .contact');
const sections = [...new Set(links.map(link => $(link.hash)))];
function indicateSection() {
  masthead.classList.toggle('solid', scrollY > 16);
  const last = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  let current = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top < innerHeight * .34) current = section;
  }
  if (last) current = location.hash === '#contact' ? $('#contact') : $('#awards');
  for (const link of links) {
    const active = link.hash === '#' + current.id;
    if (active === link.hasAttribute('aria-current')) continue;
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

window.addEventListener('scroll', indicateSection, { passive: true });
window.addEventListener('hashchange', indicateSection);
window.addEventListener('resize', () => {
  if (innerWidth > 760) setMenu(false);
  indicateSection();
});

// Points anchored to the engraved skyline, orbital paths and river reflections.
const lights = $('.lights');
function addLights(points, kind) {
  points.forEach(([x, y], i) => {
    const dot = document.createElement('i');
    dot.className = kind;
    dot.style.left = (x / 1881 * 100) + '%';
    dot.style.top = (y / 836 * 100) + '%';
    dot.style.animationDelay = (-i * 1.73) + 's';
    lights.append(dot);
  });
}
addLights([[195,107],[67,307],[396,115],[547,209],[708,149],[813,103],[858,233],
  [945,305],[1189,14],[1425,105],[1664,47],[1788,159],[1752,91],[1032,204],
  [784,375],[632,356],[1324,720],[1259,749],[1492,759]], 'star');
addLights([[1166,149],[1586,101],[1790,286],[995,432]], 'beacon');
addLights([[992,654],[1124,684],[1161,716],[1105,612],[1285,629],[823,653],
  [750,695],[1291,705],[1164,663],[1226,759],[1354,679],[944,741]], 'glint');

function setMotion(paused) {
  $('.hero').classList.toggle('paused', paused);
  motion.title = paused ? label('播放动效', 'Play animation') : label('暂停动效', 'Pause animation');
  motion.setAttribute('aria-label', motion.title);
}
let paused = reducedMotion.matches || preference('motion') === 'off';
motion.hidden = false;
motion.addEventListener('click', () => {
  paused = !paused;
  preference('motion', paused ? 'off' : 'on');
  setMotion(paused);
});
reducedMotion.addEventListener('change', event => {
  paused = event.matches || preference('motion') === 'off';
  setMotion(paused);
});
new IntersectionObserver(([entry]) => {
  entry.target.classList.toggle('offscreen', !entry.isIntersecting);
}).observe($('.hero'));

let messageTimeout;
copy.hidden = !navigator.clipboard;
copy.addEventListener('click', async () => {
  const email = $('[data-email]');
  try {
    await navigator.clipboard.writeText(email.textContent);
    $('.confirmation').textContent = label('邮箱已复制', 'Email copied');
  } catch {
    window.getSelection().selectAllChildren(email);
    $('.confirmation').textContent = label('已选中邮箱，请手动复制', 'Address selected. Copy it manually.');
  }
  clearTimeout(messageTimeout);
  messageTimeout = setTimeout(() => { $('.confirmation').textContent = ''; }, 3000);
});

async function read(file) {
  if (content.has(file)) return content.get(file);
  const response = await fetch('contents/' + file + '?v=2');
  if (!response.ok) throw new Error(file + ' ' + response.status);
  const text = await response.text();
  content.set(file, text);
  return text;
}

async function configure() {
  const config = jsyaml.load(await read('config.yml'));
  document.title = config.title;
  $$('[data-name]').forEach(el => { el.textContent = config['page-top-title']; });
  $('#copyright-text').textContent = config['copyright-text'];
  $('[data-email]').href = 'mailto:' + config.email;
  $('[data-email]').textContent = config.email;
  $('[data-cv]').href = config.cv;
}

const groups = {
  'Published': 'published',
  'Submitted': 'submitted',
  'Working Paper': 'working',
  'Work in Progress': 'progress'
};
function renderPapers(container) {
  const articles = [];
  for (const heading of container.querySelectorAll('h4')) {
    const group = groups[heading.textContent];
    const list = heading.nextElementSibling;
    // Keep the original Markdown visible if a new section has a different format.
    if (!group || list?.tagName !== 'UL') return;
    for (const item of list.children) {
      const lines = (item.querySelector('p') || item).innerHTML.split(/<br\s*\/?>/i);
      if (lines.length !== 3) return;
      const article = document.createElement('article');
      article.dataset.groups = group;
      if (group === 'submitted' && /working paper/i.test(lines[2])) article.dataset.groups += ' working';
      article.innerHTML = '<div><h3>' + lines[0] + '</h3><p>' + lines[1] +
        '</p><p class="venue">' + lines[2] + '</p></div>';
      const title = article.querySelector('h3');
      article.lang = /[\u4e00-\u9fff]/.test(title.textContent) ? 'zh-CN' : 'en';
      const link = title.querySelector('a');
      if (link) {
        link.target = '_blank';
        link.rel = 'noopener';
        article.insertAdjacentHTML('beforeend',
          '<span class="read" aria-hidden="true"><span></span><svg><use href="#external"/></svg></span>');
      }
      articles.push(article);
    }
  }
  if (articles.length) {
    container.replaceChildren(...articles);
    filters.hidden = false;
    translatePaperLinks();
  }
}
function translatePaperLinks() {
  $$('.read span').forEach(el => { el.textContent = label('阅读原文', 'Paper'); });
}
filters.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const group = button.dataset.filter;
  for (const el of filters.children) el.setAttribute('aria-pressed', String(el === button));
  $$('article').forEach(el => { el.hidden = group !== 'all' && !el.dataset.groups.split(' ').includes(group); });
  indicateSection();
});

marked.use({ mangle: false, headerIds: false });
async function renderSection(name) {
  const el = $('#' + name + '-md');
  const file = name + (english && name !== 'publications' ? '.en' : '') + '.md';
  el.dataset.file = file;
  el.setAttribute('aria-busy', 'true');
  try {
    const markdown = await read(file);
    if (el.dataset.file !== file) return;
    el.innerHTML = marked.parse(markdown);
    if (name === 'publications') renderPapers(el);
    else {
      // Group the label separately so dates align even with wrapped degree names.
      el.querySelectorAll('li').forEach(li => {
        const date = li.querySelector('time');
        if (!date) return;
        date.remove();
        const text = document.createElement('span');
        text.append(...li.childNodes);
        if (name === 'home') li.replaceChildren(text, date);
        else li.replaceChildren(date, text);
      });
    }
    if (/\$[^$]+\$|\\\(|\\\[|\\begin\{/.test(markdown)) typeset(el);
  } catch (error) {
    if (el.dataset.file !== file) return;
    console.error(error);
    const retry = document.createElement('button');
    retry.className = 'retry';
    retry.textContent = label('加载失败，点击重试', 'Could not load. Retry');
    retry.onclick = () => renderSection(name);
    el.replaceChildren(retry);
  } finally {
    if (el.dataset.file === file) el.setAttribute('aria-busy', 'false');
  }
}

let mathReady;
function typeset(element) {
  if (!mathReady) {
    window.MathJax = { tex: { inlineMath: [['$', '$'], ['\\(', '\\)']] }, startup: { typeset: false } };
    mathReady = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'static/js/tex-svg.js';
      script.onload = () => resolve(window.MathJax.startup.promise);
      script.onerror = reject;
      document.head.append(script);
    });
  }
  mathReady = mathReady.then(() => window.MathJax.typesetPromise([element])).catch(console.error);
}

function translate() {
  document.documentElement.lang = label('zh-CN', 'en');
  translations.forEach(el => { el.textContent = english ? el.dataset.en : el.dataset.zh; });
  language.querySelector('span').textContent = label('EN', '中文');
  language.setAttribute('aria-label', label('Switch to English', '切换到中文'));
  copy.title = label('复制邮箱', 'Copy email');
  copy.setAttribute('aria-label', copy.title);
  $('.confirmation').textContent = '';
  translatePaperLinks();
  setMotion(paused);
  return Promise.all([renderSection('home'), renderSection('awards')]);
}
language.addEventListener('click', async () => {
  const section = [...sections].reverse().find(el => el.getBoundingClientRect().top <= masthead.offsetHeight + 1);
  const top = section?.getBoundingClientRect().top;
  english = !english;
  preference('lang', label('zh', 'en'));
  await translate();
  if (section) window.scrollBy({ top: section.getBoundingClientRect().top - top, behavior: 'instant' });
  indicateSection();
});

Promise.allSettled([configure(), renderSection('publications'), translate(), document.fonts.ready]).then(() => {
  const anchor = document.getElementById(location.hash.slice(1));
  if (anchor) anchor.scrollIntoView({ behavior: 'instant' });
  indicateSection();
});
