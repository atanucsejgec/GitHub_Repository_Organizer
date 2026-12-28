// The page: loads repositories from GitHub, draws the pages, and runs search and settings.
// Everything that can be decided without a page is in core.js.
//
// Names, descriptions and file names come from strangers. They only ever go into the page as text, through h().
'use strict';

const DEFAULT_USER = 'atanucsejgec';
const SUGGESTED_USERS = [DEFAULT_USER, 'cathrynlavery', 'torvalds', 'gaearon'];
const TOKEN_KEY = 'github_pat';

const SMALL_TREE = 400;     // up to this many files and folders, every folder starts open
const MOST_ROWS = 2000;     // "Expand all" stops here, because more rows make the browser slow
const ROWS_AT_ONCE = 1000;  // a single folder with more entries than this shows them in steps
const MOST_RESULTS = 50;

// ===== Building blocks =====
const $ = selector => document.querySelector(selector);

// Makes an element. Children are text, elements, lists of them, or nothing.
function h(tag, attributes, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else if (name === 'style') Object.entries(value).forEach(([key, v]) => element.style.setProperty(key, v));
    else element.setAttribute(name, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) if (child || child === 0) element.append(child);
  return element;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

const newTab = { target: '_blank', rel: 'noopener noreferrer' };
const button = (label, onclick, look = '') => h('button', { class: `button ${look}`, type: 'button', onclick }, label);
// Lets a long name wrap after _ - and . instead of in the middle of a word
const wrapping = name => name.split(/(?<=[_.-])(?=.)/).flatMap((part, i) => i ? [h('wbr'), part] : part);
const repositories = n => Core.count(n, 'repository', 'repositories');
const longDate = date => new Date(date).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });

let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').classList.add('on');
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), Math.max(4000, message.length * 70)); // time to read it
}

// Tells people who use a screen reader what changed on the page
const say = message => { $('#said').textContent = message; };

// ===== Token =====
// It stays with the tab, unless the visitor wants it remembered. Every page at the same web address can read what is
// remembered, for example all GitHub Pages sites of one user.
function getToken() {
  try { return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}

function isRemembered() {
  try { return Boolean(localStorage.getItem(TOKEN_KEY)); } catch { return false; }
}

// Gives false when the browser does not allow storage
function setToken(token, remember = false) {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
    return true;
  } catch {
    return false;
  }
}

// ===== GitHub =====
class Problem extends Error {
  constructor(details) {
    super(details.kind);
    Object.assign(this, details);
  }
}

let requestsLeft = null; // { left, limit } as GitHub reported it last
const refusedTokens = new Set();

async function ask(path, { fresh = false, token = getToken() } = {}) {
  try {
    const answer = await fetch(`https://api.github.com${path}`, {
      cache: fresh ? 'no-cache' : 'default',
      headers: { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) },
    });
    if (answer.headers.has('x-ratelimit-remaining')) {
      requestsLeft = { left: Number(answer.headers.get('x-ratelimit-remaining')), limit: Number(answer.headers.get('x-ratelimit-limit')) };
    }
    if (answer.status === 401) refusedTokens.add(token);
    else refusedTokens.delete(token);
    if (!answer.ok) throw new Problem(Core.problemOf(answer.status, answer.headers));
    return { data: await answer.json(), link: answer.headers.get('link') };
  } catch (error) {
    throw error instanceof Problem ? error : new Problem({ kind: 'offline' });
  }
}

// All pages of a list. The first answer tells how many there are.
async function askAll(path, options) {
  const page = n => ask(`${path}?per_page=100&sort=pushed&page=${n}`, options);
  const first = await page(1);
  const others = await Promise.all(Array.from({ length: Core.pagesToLoad(first.link) - 1 }, (_, i) => page(i + 2)));
  return [first, ...others].flatMap(answer => answer.data);
}

// Whose token is it? Only that person's page may show the token's private list.
let tokenOwner = { token: '', login: '' };
async function askTokenOwner() {
  const token = getToken();
  if (token === tokenOwner.token) return tokenOwner.login;
  const login = token ? (await ask('/user', { token })).data.login : '';
  if (token === getToken()) tokenOwner = { token, login };
  return login;
}

// ===== What the page shows =====
// One entry for each profile opened so far, so Back does not ask GitHub again.
// { login, profile, repos, groups, problem, loading, token }. An answer is always written into the entry it was asked
// for, so a slow one can never end up under another name.
const entries = new Map();
let shown = null;
let sortBy = 'pushed';
const closedFolders = new Set();
const fileLists = new Map(); // full repository name -> promise of its file list
const strays = new Map(); // address of a repository that is not in the list -> { repo } or { problem }, empty while asking

async function load(entry, fresh = false) {
  if (entry.loading) return;
  Object.assign(entry, { loading: true, token: getToken() });
  showBusy();
  say(`Loading the repositories of @${entry.login}`);
  const path = `/users/${encodeURIComponent(entry.login)}`;
  let result = '';
  try {
    if (Core.parseProfileInput(entry.login) !== entry.login) throw new Problem({ kind: 'not-found' }); // GitHub allows no such name
    const [profile, open, owner] = await Promise.all([ask(path, { fresh }), askAll(`${path}/repos`, { fresh }), askTokenOwner()]);
    const own = owner && Core.same(owner, entry.login) ? await askAll('/user/repos', { fresh }) : [];
    const repos = Core.mergeRepos(open, own);
    Object.assign(entry, { login: profile.data.login, profile: profile.data, repos, groups: Core.groupRepos(repos), problem: null });
    if (fresh) {
      fileLists.clear();
      strays.clear();
      result = `Up to date: ${repositories(repos.length)}`;
      const route = Core.parseRoute(location.hash);
      const repo = entry === shown && route.page === 'repo' && Core.findRepo(repos, route, entry.login);
      if (repo) await filesOf(repo).catch(() => {}); // the old page stays until its files are here too, so nothing jumps
    }
  } catch (problem) {
    if (!(problem instanceof Problem)) console.error(problem);
    if (entry.repos) result = `Not updated. ${explain(problem, entry.login).title}.`;
    else entry.problem = problem;
  }
  entry.loading = false;
  if (entry !== shown) return;
  showBusy();
  draw();
  if (result) toast(result);
  else say(entry.problem ? explain(entry.problem, entry.login).title : `${repositories(entry.repos.length)} in ${Core.count(entry.groups.size, 'folder')}`);
  if ($('#search').open) drawResults();
}

function showBusy() {
  const busy = Boolean(shown && shown.loading);
  $('#refresh').classList.toggle('busy', busy);
  $('#main').setAttribute('aria-busy', busy);
}

// The file list of a repository, or of one folder in it by its id. GitHub cuts very long lists off. Then the first
// level is asked for on its own, so that no top folder is missing. "fresh", because the page keeps what it has itself.
async function askFiles(repo, ref) {
  const { data } = await ask(Core.treePath(repo, ref), { fresh: true });
  if (!data.truncated) return { entries: data.tree, cut: false };
  const top = await ask(Core.treePath(repo, ref, false), { fresh: true });
  return { entries: Core.mendList(data.tree, top.data.tree), cut: true };
}

function filesOf(repo) {
  const key = repo.full_name;
  if (!fileLists.has(key)) {
    fileLists.set(key, askFiles(repo).catch(problem => {
      fileLists.delete(key);
      throw problem;
    }));
  }
  return fileLists.get(key);
}

function filesIn(list) {
  const folders = list.entries.filter(e => e.type === 'tree').length;
  return `${list.cut ? 'Over ' : ''}${Core.count(list.entries.length - folders, 'file')}${folders ? ` in ${Core.count(folders, 'folder')}` : ''}`;
}

// The repository in the address. When it is not in the list, GitHub is asked for it once: the list may end before it,
// or the repository has a new name.
function lookUp(route) {
  const { login, repos } = shown;
  const repo = Core.findRepo(repos, route, login);
  if (repo) return { repo };
  const path = Core.repoPath(login, route.name);
  if (!path || (route.owner && !Core.same(route.owner, login))) return { problem: { kind: 'not-found' } };
  if (!strays.has(path)) {
    const here = location.href;
    const stray = {};
    strays.set(path, stray);
    ask(path).then(({ data }) => { stray.repo = data; }, problem => { stray.problem = problem; }).then(() => {
      if (location.href === here && strays.get(path) === stray) draw();
    });
  }
  return strays.get(path);
}

// ===== Problems, in words =====
// The true cause, and what to do about it. "again" is what "Try again" does.
function explain({ kind, resetAt }, login = '', again = reload) {
  const retry = ['Try again', again];
  const time = resetAt ? new Date(resetAt).toLocaleTimeString([], { timeStyle: 'short' }) : 'an hour from now';
  switch (kind) {
    case 'rate-limit':
      return getToken()
        ? { title: 'This hour’s requests are used up', text: `GitHub answers again at ${time}.`, actions: [retry] }
        : {
          title: 'This hour’s requests are used up',
          text: `Without a token GitHub answers 60 requests an hour from one network. It answers again at ${time}. With a token you get 5,000 an hour.`,
          actions: [['Add a token', openSettings], retry],
        };
    case 'bad-token':
      return {
        title: 'GitHub did not accept the token',
        text: 'It may have expired or been deleted. Use a new one, or go on without it and see public repositories only.',
        actions: [['Change the token', openSettings], ['Go on without it', removeToken]],
      };
    case 'forbidden':
      return {
        title: 'GitHub does not allow this',
        text: getToken() ? 'The token may be missing a permission, or the organisation has not approved it.' : 'GitHub has blocked access to this content.',
        actions: [retry],
      };
    case 'not-found':
      return login
        ? { title: `GitHub has no profile called “${login}”`, text: 'Check the spelling, or look for another one.', actions: [['Open another profile', openSearch]] }
        : { title: 'GitHub cannot find these files', text: 'The repository may have been renamed, deleted or made private since the list was loaded.', actions: [['Load the list again', reload]] };
    case 'empty':
      return { title: 'This repository is empty', text: 'Nothing has been pushed to it yet.', isEmpty: true };
    case 'offline':
      return { title: 'No connection to GitHub', text: 'Check your internet connection. A blocker in the browser can also stop requests to api.github.com.', actions: [retry] };
    default:
      return { title: 'GitHub is having trouble right now', text: 'It answered with an error. This usually passes within minutes.', actions: [retry] };
  }
}

function notice({ title, text, actions = [], isEmpty = false }, level = 'h1') {
  return h('div', { class: isEmpty ? 'notice' : 'notice problem' },
    icon(isEmpty ? 'folder' : 'alert'),
    h('div', null,
      h(level, { tabindex: '-1' }, title),
      h('p', null, text),
      actions.length > 0 && h('div', { class: 'actions' }, actions.map(([label, act], i) => button(label, act, i ? '' : 'main')))));
}

// ===== Pieces used on several pages =====
const homeHash = '#/';
const colors = name => ({ '--c': Core.folderOf(name).color, '--ink': Core.inkOn(Core.folderOf(name).color) });

const dot = language => h('span', { class: 'dot', style: { '--c': Core.languageColor(language) }, 'aria-hidden': 'true' });

function badges(repo) {
  const list = [
    repo.private && ['lock', 'Private'],
    repo.archived && ['archive', 'Archived'],
    repo.fork && ['fork', 'Fork'],
    repo.is_template && ['template', 'Template'],
    !Core.same(repo.owner.login, shown.login) && [repo.owner.type === 'Organization' ? 'org' : 'person', repo.owner.login],
  ];
  return list.filter(Boolean).flatMap(([name, label]) => [' ', h('span', { class: 'badge' }, icon(name), label)]);
}

// Language, stars and last push, as small text
function facts(repo) {
  const pushed = repo.pushed_at || repo.updated_at;
  return h('div', { class: 'facts' },
    h('span', null, repo.language && [dot(repo.language), repo.language]),
    h('span', null, repo.stargazers_count > 0 && [icon('star'), repo.stargazers_count.toLocaleString('en'), h('span', { class: 'unseen' }, repo.stargazers_count === 1 ? ' star' : ' stars')]),
    h('time', { datetime: pushed, title: `Last push: ${longDate(pushed)}` }, Core.timeAgo(pushed)));
}

function outside(repo, look = '') {
  const link = Core.linkOf(repo);
  return link && h('a', { class: `button ${look}`, href: link.url, ...newTab }, icon(link.label.startsWith('Download') ? 'download' : 'out'), link.label);
}

// One button folds and unfolds a list. It names what the next click does.
const foldLabel = isOpen => isOpen ? 'Collapse all' : 'Expand all';

function sortField(redraw) {
  const options = [['pushed', 'Last push'], ['name', 'Name'], ['stars', 'Stars']];
  return h('label', { class: 'sort' }, 'Sort by',
    h('select', { onchange: event => { sortBy = event.target.value; redraw(); } },
      options.map(([value, label]) => h('option', { value, selected: value === sortBy }, label))));
}

function crumbs(links, here) {
  return h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' },
    h('ol', null,
      links.map(([label, href]) => h('li', null, h('a', { href }, label))),
      h('li', { 'aria-current': 'page' }, wrapping(here))));
}

// ===== Page: home =====
function homePage() {
  const { login, profile, repos, groups } = shown;
  const secret = repos.filter(r => r.private).length;
  const stars = repos.reduce((sum, r) => sum + r.stargazers_count, 0);
  const about = profile.bio || profile.company;
  const you = tokenOwner.login;

  const head = h('header', { class: 'profile' },
    profile.avatar_url ? h('img', { class: 'avatar', src: profile.avatar_url, alt: '', width: 72, height: 72 }) : h('span', { class: 'avatar' }, icon('person')),
    h('div', null,
      h('h1', { tabindex: '-1' }, profile.name || login),
      about && h('p', { class: 'about' }, about),
      h('p', { class: 'totals' },
        h('span', null, `@${login}`),
        h('span', null, repositories(repos.length)),
        secret > 0 && h('span', null, `${secret} private`),
        stars > 0 && h('span', null, Core.count(stars, 'star')))),
    h('div', { class: 'actions' },
      you && !Core.same(you, login) && h('a', { class: 'button', ...profileLink(you) }, icon('person'), 'My repositories'),
      h('a', { class: 'button', href: `https://github.com/${login}`, ...newTab }, icon('github'), 'GitHub profile'),
      h('button', { class: 'button', type: 'button', onclick: openSearch }, icon('search'), 'Open another profile')));

  if (!repos.length) {
    return { title: `@${login}`, content: [head, notice({ title: `@${login} has no public repositories`, text: 'When there are some, they show up here in folders.', isEmpty: true }, 'h2')] };
  }

  const list = h('div', { class: 'list' });
  const anyOpen = () => Boolean(list.querySelector('details[open]'));
  const fold = button('', () => {
    const open = !anyOpen();
    for (const details of list.children) details.open = open;
  }, 'fold');
  const nameFold = () => { fold.textContent = foldLabel(anyOpen()); };
  list.addEventListener('toggle', nameFold, true); // "toggle" does not bubble
  function drawList() {
    list.replaceChildren(...[...groups].map(([name, all]) => folderList(name, all)));
    nameFold();
  }
  drawList();

  const content = [
    head,
    h('nav', { class: 'shelf', 'aria-label': 'Folders by language' }, [...groups].map(([name, all]) => folder(name, all))),
    h('section', { 'aria-labelledby': 'all' },
      h('div', { class: 'section-head' },
        h('h2', { id: 'all' }, 'All repositories'),
        h('div', { class: 'tools' }, sortField(drawList), fold)),
      profile.public_repos > repos.length && repos.length >= Core.MAX_REPOS
        && h('p', { class: 'soft' }, `Shown are the ${repos.length.toLocaleString('en')} with the latest pushes, out of ${profile.public_repos.toLocaleString('en')}.`),
      list),
  ];
  return { title: `${profile.name || login} (@${login})`, content };
}

// A real folder: the repositories pushed last stick out of it on sheets of paper
function folder(name, repos) {
  const sheets = Core.sortRepos(repos, 'pushed').slice(0, 3).reverse();
  return h('a', { class: 'folder', href: Core.categoryHash(name), style: colors(name) },
    h('span', { class: 'folder-back', 'aria-hidden': 'true' },
      sheets.map((r, i) => h('span', { class: 'sheet', style: { '--i': i + 3 - sheets.length } }, r.name))),
    h('span', { class: 'folder-front' },
      h('strong', null, name),
      h('span', null, repositories(repos.length))));
}

function folderList(name, repos) {
  const remember = event => event.target.open ? closedFolders.delete(name) : closedFolders.add(name);
  return h('details', { open: !closedFolders.has(name), ontoggle: remember, style: colors(name) },
    h('summary', null, icon('chevron'), h('span', { class: 'mini-folder' }, icon('folder')), h('h3', null, name), h('span', { class: 'soft' }, repos.length)),
    h('ul', null, Core.sortRepos(repos, sortBy).map(repo =>
      h('li', { class: 'row' },
        h('div', { class: 'row-name' }, h('a', { class: 'cover', href: Core.repoHash(repo, shown.login) }, wrapping(repo.name)), badges(repo)),
        h('p', null, repo.description),
        facts(repo),
        h('div', { class: 'row-link' }, outside(repo, 'small'))))));
}

// ===== Page: one folder =====
function categoryPage(route, filterText) {
  const { login, groups } = shown;
  const category = Core.findFolder(groups, route.category);
  if (!category) {
    return {
      title: 'Folder not found',
      content: [crumbs([[`@${login}`, homeHash]], 'Not found'),
        notice({ title: `@${login} has no folder “${route.category}”`, text: 'A folder shows up as soon as one repository belongs in it.', actions: [['Show all folders', () => { location.hash = homeHash; }]] })],
    };
  }

  const repos = groups.get(category);
  const languages = Core.languagesIn(repos);
  const cards = h('ul', { class: 'cards' });
  const many = h('p', { class: 'soft', role: 'status' });
  const none = h('p', { class: 'soft' });
  const filter = h('input', { type: 'search', placeholder: `Filter ${category}`, 'aria-label': `Filter ${category}`, spellcheck: 'false', autocomplete: 'off', oninput: drawCards });
  filter.value = filterText;

  function drawCards() {
    const term = filter.value.trim();
    const matches = term ? Core.searchRepos(repos, term) : repos;
    cards.replaceChildren(...Core.sortRepos(matches, sortBy).map(card));
    many.textContent = (term ? `${matches.length.toLocaleString('en')} of ` : '') + repositories(repos.length);
    none.textContent = matches.length ? '' : `Nothing in this folder matches “${term}”.`;
  }
  drawCards();

  const content = [
    crumbs([[`@${login}`, homeHash]], category),
    h('nav', { class: 'tabs', 'aria-label': 'Folders by language', style: colors(category) },
      [...groups].map(([name, all]) =>
        h('a', { class: 'tab', href: Core.categoryHash(name), style: colors(name), 'aria-current': name === category && 'page' }, name, h('span', null, all.length)))),
    h('div', { class: 'section-head' },
      h('div', null,
        h('h1', { tabindex: '-1' }, category),
        many),
      h('div', { class: 'tools' }, filter, sortField(drawCards))),
    languages.length > 1 && h('div', { class: 'share' },
      h('div', { class: 'share-bar', 'aria-hidden': 'true' }, languages.map(([name, n]) => h('span', { style: { '--c': Core.languageColor(name), 'flex-grow': n } }))),
      h('ul', null, languages.map(([name, n]) => h('li', null, dot(name), name, h('strong', null, n))))),
    none,
    cards,
  ];
  return { title: `${category} by @${login}`, content };
}

function card(repo) {
  return h('li', { class: 'card' },
    h('div', { class: 'card-name' }, h('a', { class: 'cover', href: Core.repoHash(repo, shown.login) }, wrapping(repo.name)), badges(repo)),
    h('p', null, repo.description || h('span', { class: 'soft' }, 'No description')),
    h('div', { class: 'card-foot' }, facts(repo), outside(repo, 'small')));
}

// ===== Page: one repository =====
function repoPage(route, filterText) {
  const { login, groups } = shown;
  const { repo, problem } = lookUp(route);
  if (!repo) return noRepoPage(route, problem);

  const category = Core.categoryOf(repo);
  const main = outside(repo, 'main');
  const zip = h('a', { class: 'button', href: Core.zipUrl(repo), ...newTab }, icon('download'), 'Source code (ZIP)');
  const actions = h('div', { class: 'actions' },
    main,
    h('a', { class: `button ${main ? '' : 'main'}`, href: repo.html_url, ...newTab }, icon('github'), 'Open on GitHub'),
    zip);

  const files = h('section', { class: 'files', 'aria-label': 'Files' }, h('p', { class: 'files-wait soft' }, 'Loading the file list…'));
  filesOf(repo).then(list => {
    if (!files.isConnected) return; // another page is open by now
    if (!list.drawn) {
      list.drawn = fileList(repo, list, filterText);
      say(filesIn(list));
    }
    files.replaceChildren(...list.drawn); // with the folders as they were left
    // GitHub says "has pages" also for repositories whose address leads nowhere. The files show whether there is a start page.
    if (!main && repo.has_pages && Core.hasLandingPage(list.entries.map(e => e.path))) {
      actions.append(h('a', { class: 'button', href: Core.pagesUrl(repo), ...newTab }, icon('out'), 'GitHub Pages'));
    }
  }, problem => {
    if (!files.isConnected) return;
    const details = explain(problem, '', () => draw());
    files.replaceChildren(notice(details, 'h2'));
    say(details.title);
    if (problem.kind === 'empty') zip.remove(); // there is nothing to download
  });

  const content = [
    crumbs([[`@${login}`, homeHash], ...(groups.has(category) ? [[category, Core.categoryHash(category)]] : [])], repo.name),
    h('header', { class: 'repo-head' },
      h('div', null,
        h('h1', { tabindex: '-1' }, wrapping(repo.name), badges(repo)),
        repo.description && h('p', null, repo.description)),
      actions),
    h('div', { class: 'repo-body' }, files, repoFacts(repo)),
  ];
  return { title: `${repo.name} by @${repo.owner.login}`, content };
}

// While GitHub is asked for a repository that is not in the list, and when there is none
function noRepoPage(route, problem) {
  const page = (title, here, content) => ({ title, content: [crumbs([[`@${shown.login}`, homeHash]], here), content] });
  if (!problem) {
    return page(route.name, route.name, h('header', { class: 'repo-head' },
      h('div', null, h('h1', { tabindex: '-1' }, wrapping(route.name)), h('p', { class: 'soft' }, 'Looking for this repository…'))));
  }
  if (problem.kind !== 'not-found') {
    const details = explain(problem, '', () => { strays.clear(); draw(); });
    return page(details.title, route.name, notice(details));
  }
  return page('Repository not found', 'Not found', notice({
    title: `“${route.name}” is not in this list`,
    text: getToken() ? 'It may have been renamed, deleted or made private.' : 'It may have been renamed or deleted. A private repository needs a token.',
    actions: [['Show all repositories', () => { location.hash = homeHash; }]],
  }));
}

function repoFacts(repo) {
  const license = repo.license && (repo.license.spdx_id === 'NOASSERTION' ? 'Own terms' : repo.license.spdx_id);
  const list = [
    ['Language', repo.language && [dot(repo.language), repo.language]],
    ['Last push', repo.pushed_at && h('time', { datetime: repo.pushed_at, title: longDate(repo.pushed_at) }, Core.timeAgo(repo.pushed_at))],
    ['Created', repo.created_at && longDate(repo.created_at)],
    ['Stars', repo.stargazers_count.toLocaleString('en')],
    ['Forks', repo.forks_count.toLocaleString('en')],
    ['License', license],
    ['Size', repo.size > 0 && Core.formatSize(repo.size * 1024)],
    ['Branch', h('code', null, repo.default_branch)],
  ];
  return h('aside', { class: 'about-repo', 'aria-label': 'About this repository' },
    h('dl', null, list.filter(([, value]) => value).map(([label, value]) => h('div', null, h('dt', null, label), h('dd', null, value)))),
    repo.topics && repo.topics.length > 0 && h('ul', { class: 'topics', 'aria-label': 'Topics' }, repo.topics.map(topic => h('li', null, topic))));
}

// ===== File list =====
// A folder's rows are made when it is first opened. The list for Linux has 71,000 entries: all at once would freeze
// the browser.
function fileList(repo, list, filterText) {
  const root = Core.buildTree(list.entries);
  const hasFolders = list.entries.some(e => e.type === 'tree');
  const folders = new Map(); // row -> { node, level, group }
  const rows = new Map();    // path of a folder -> its row

  function item(node, level) {
    const isFolder = node.children.length > 0 || Boolean(node.missing);
    const url = Core.githubUrl(repo, node.path, node.type);
    const symbol = { commit: 'submodule', tree: 'folder' }[node.type] || 'file';
    const look = h('span', { class: 'leaf-icon', style: symbol === 'file' && { '--c': Core.fileColor(node.name) } }, icon(symbol));
    const detail = { blob: Core.formatSize(node.size), commit: 'submodule' }[node.type];
    const row = h('li', { role: 'treeitem', tabindex: '-1', 'aria-level': level, 'aria-label': [node.name, detail].filter(Boolean).join(', '), 'aria-expanded': isFolder && 'false' },
      h('div', { class: 'leaf' },
        isFolder ? icon('chevron') : h('span', { class: 'no-chevron' }),
        look,
        isFolder ? h('span', { class: 'leaf-name' }, wrapping(node.name)) : h('a', { class: 'leaf-name', href: url, tabindex: '-1', ...newTab }, wrapping(node.name)),
        isFolder && h('a', { class: 'leaf-out', href: url, tabindex: '-1', title: 'Open this folder on GitHub', 'aria-label': `Open ${node.name} on GitHub`, ...newTab }, icon('out')),
        detail && h('span', { class: 'leaf-size' }, detail)));
    if (isFolder) {
      folders.set(row, { node, level, group: null });
      rows.set(node.path, row);
    }
    return row;
  }

  // Puts the entries of a folder into its list, 1,000 at a time
  function fill(group, nodes, level, from = 0) {
    const rest = nodes.length - from - ROWS_AT_ONCE;
    for (const node of nodes.slice(from, from + ROWS_AT_ONCE)) group.append(item(Core.compact(node), level));
    if (rest > 0) {
      const more = h('li', { role: 'treeitem', tabindex: '-1', 'aria-level': level, class: 'more' }, h('div', { class: 'leaf' }, h('span', { class: 'leaf-name' }, `Show more (${rest.toLocaleString('en')} left)`)));
      folders.set(more, {
        more: () => {
          const last = more.previousElementSibling;
          more.remove();
          fill(group, nodes, level, from + ROWS_AT_ONCE);
          moveTo(last.nextElementSibling);
        },
      });
      group.append(more);
    }
  }

  // A folder that was missing in GitHub's list. What comes back also joins the list, for "Find a file".
  async function fetchMissing(node) {
    const { entries } = await askFiles(repo, node.missing);
    const inside = entries.map(entry => ({ ...entry, path: `${node.path}/${entry.path}` }));
    list.entries = list.entries.map(entry => entry.path === node.path ? { ...entry, missing: undefined } : entry).concat(inside);
    node.children = Core.buildTree(inside, node.path).children;
    node.missing = undefined;
    drawFound();
  }

  async function setOpen(row, open) {
    const entry = folders.get(row);
    if (open && entry.node.missing) {
      if (row.hasAttribute('aria-busy')) return;
      row.setAttribute('aria-busy', 'true');
      try {
        await fetchMissing(entry.node);
      } catch (problem) {
        const { title, text } = explain(problem);
        toast(`${title}. ${text}`);
        return;
      } finally {
        row.removeAttribute('aria-busy');
      }
    }
    if (open && !entry.group) {
      entry.group = h('ul', { role: 'group' });
      fill(entry.group, entry.node.children, entry.level + 1);
      row.append(entry.group);
    }
    if (!open && entry.group?.querySelector('[tabindex="0"]')) setStop(row);
    if (entry.group) entry.group.hidden = !open;
    row.setAttribute('aria-expanded', open);
    fold.textContent = foldLabel(anyOpen());
  }

  function openAll(limit) {
    const { folders: nodes, all } = Core.foldersToOpen(root, limit);
    for (const node of nodes) for (let row = rows.get(node.path); row; row = parentOf(row)) setOpen(row, true);
    return all;
  }

  function closeAll() {
    for (const [row, entry] of folders) if (entry.group) setOpen(row, false);
  }

  // A folder inside a closed one is out of sight, so only the first level counts
  const anyOpen = () => Boolean(view.querySelector(':scope > [aria-expanded="true"]'));
  const fold = button(foldLabel(false), () => {
    if (anyOpen()) closeAll();
    else if (!openAll(MOST_ROWS)) toast('This repository is too large to open everything. The largest folders stay closed.');
  }, 'small fold');
  fold.hidden = !hasFolders;

  function activate(row) {
    const entry = folders.get(row);
    if (!entry) row.querySelector('a').click();
    else if (entry.more) entry.more();
    else setOpen(row, !isOpen(row));
  }

  // Moving with the arrow keys, as in a file manager
  const isOpen = row => row.getAttribute('aria-expanded') === 'true';
  const parentOf = row => row.parentElement.closest('[role=treeitem]');
  const lastInside = row => isOpen(row) ? lastInside(folders.get(row).group.lastElementChild) : row;
  const before = row => row.previousElementSibling ? lastInside(row.previousElementSibling) : parentOf(row);
  function after(row) {
    if (isOpen(row)) return folders.get(row).group.firstElementChild;
    while (row && !row.nextElementSibling) row = parentOf(row);
    return row && row.nextElementSibling;
  }
  // The Tab key stops at one row only, the one used last, and at the link of that row if it is a folder
  function setStop(row) {
    for (const old of view.querySelectorAll('[tabindex="0"]')) old.setAttribute('tabindex', '-1');
    row.setAttribute('tabindex', '0');
    row.querySelector(':scope > .leaf > .leaf-out')?.setAttribute('tabindex', '0');
  }
  function moveTo(row) {
    if (!row) return;
    setStop(row);
    row.focus({ preventScroll: true });
    row.firstElementChild.scrollIntoView({ block: 'nearest' }); // the row alone: an open folder may be taller than the window
  }

  const view = h('ul', {
    class: 'tree', role: 'tree', 'aria-label': `Files of ${repo.name}`,
    onclick: event => {
      const row = event.target.closest('[role=treeitem]');
      if (!row || event.target.closest('a')) return;
      moveTo(row);
      activate(row);
    },
    onkeydown: event => {
      const row = event.target.closest('[role=treeitem]');
      if (!row || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target !== row && /^(Enter| )$/.test(event.key)) return; // on a link these belong to the browser
      const step = {
        ArrowDown: () => moveTo(after(row)),
        ArrowUp: () => moveTo(before(row)),
        ArrowRight: () => isOpen(row) ? moveTo(after(row)) : folders.get(row)?.node && setOpen(row, true),
        ArrowLeft: () => isOpen(row) ? setOpen(row, false) : moveTo(parentOf(row)),
        Home: () => moveTo(view.firstElementChild),
        End: () => moveTo(lastInside(view.lastElementChild)),
        Enter: () => activate(row),
        ' ': () => activate(row),
      }[event.key];
      if (!step) return;
      event.preventDefault();
      step();
    },
  });
  fill(view, root.children, 1);
  if (view.firstElementChild) setStop(view.firstElementChild);
  if (list.entries.length <= SMALL_TREE) openAll(SMALL_TREE);

  // Filter: a plain list of matching files with their whole path
  const found = h('ul', { class: 'found', hidden: true });
  const status = h('p', { class: 'files-count', role: 'status' });

  function drawFound() {
    const term = filter.value.trim();
    const { shown: matches, total: n } = term ? Core.filterFiles(list.entries, term) : { shown: [], total: 0 };
    found.replaceChildren(...matches.map(entry => {
      const cut = entry.path.lastIndexOf('/') + 1;
      return h('li', null, h('a', { class: 'leaf', href: Core.githubUrl(repo, entry.path, entry.type), ...newTab },
        h('span', { class: 'leaf-icon', style: { '--c': Core.fileColor(entry.path.slice(cut)) } }, icon(entry.type === 'blob' ? 'file' : 'submodule')),
        h('span', { class: 'leaf-name' }, h('span', { class: 'soft' }, entry.path.slice(0, cut)), entry.path.slice(cut))));
    }));
    view.hidden = Boolean(term);
    found.hidden = !term;
    fold.hidden = Boolean(term) || !hasFolders;
    status.textContent = !term ? filesIn(list) : n > matches.length ? `First ${matches.length} of ${Core.count(n, 'match', 'matches')}` : n ? Core.count(n, 'match', 'matches') : 'No file matches';
  }
  const filter = h('input', { type: 'search', placeholder: 'Find a file', 'aria-label': 'Find a file', spellcheck: 'false', autocomplete: 'off', oninput: drawFound });
  filter.value = filterText;
  drawFound();

  return [
    h('div', { class: 'files-head' }, status, fold, filter),
    list.cut && h('p', { class: 'files-note' }, icon('alert'), 'This repository is too large for one list. Some folders load when you open them, and “Find a file” looks through what is loaded.'),
    view,
    found,
  ].filter(Boolean);
}

// ===== Page: loading and problems =====
function waitingPage() {
  const block = (name, n) => Array.from({ length: n }, () => h('span', { class: name }));
  return {
    title: `@${shown.login}`,
    content: [
      h('h1', { class: 'unseen', tabindex: '-1' }, `Loading @${shown.login}`),
      h('div', { class: 'waiting', 'aria-hidden': 'true' },
        h('div', { class: 'profile' }, h('span', { class: 'avatar' }), h('div', null, h('span', { class: 'bone wide' }), h('span', { class: 'bone' }))),
        h('div', { class: 'shelf' }, block('folder', 5)),
        h('div', { class: 'list' }, block('bone row', 6))),
    ],
  };
}

function problemPage() {
  const details = explain(shown.problem, shown.login);
  return { title: details.title, content: [notice(details)] };
}

// ===== Drawing and addresses =====
const PAGES = { home: homePage, category: categoryPage, repo: repoPage };

// Where someone is on the page: how far it is scrolled, what has the focus, and the text in the filter. Drawing makes
// new elements, so the one with the focus is found again by its link or its words.
function nameOf(element) {
  const link = element.closest('a') || element.querySelector('a');
  return element.localName + (link?.getAttribute('href') || element.getAttribute('aria-label') || element.textContent);
}
const placeNow = () => ({
  top: scrollY,
  focus: $('#main').contains(document.activeElement) ? nameOf(document.activeElement) : '',
  filter: $('#main input[type="search"]')?.value || '',
});

function draw(place = placeNow()) {
  const route = Core.parseRoute(location.hash);
  const { title, content } = shown.problem ? problemPage() : shown.repos ? PAGES[route.page](route, place.filter) : waitingPage();
  $('#main').replaceChildren(...content.filter(Boolean));
  document.title = `${title} | Repository Organizer`;
  const tab = $('.tab[aria-current]');
  if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;

  // Only after this function a file list that is already known joins the page and gives it its full height
  queueMicrotask(() => {
    scrollTo(0, place.top);
    if (!place.focus) return;
    const all = [...$('#main').querySelectorAll('a, button, input, select, summary, [tabindex]')];
    (all.find(element => nameOf(element) === place.focus) || $('#main h1'))?.focus({ preventScroll: true });
  });
}

// What cannot be a name stays as it is. Then the page says that there is no such profile.
function userIn(query) {
  const values = new URLSearchParams(query);
  const text = (values.get('user') || values.get('profile') || '').trim();
  return Core.parseProfileInput(text) || text;
}

// The default profile has no name in its address. Everyone else gets ?user=NAME, which can be shared.
const profileLink = (login, hash = homeHash) => ({
  href: `${location.pathname}${Core.same(login, DEFAULT_USER) ? '' : `?user=${encodeURIComponent(login)}`}${hash}`,
  'data-profile': login,
});

function openAddress(address) {
  if (new URL(address, location.href).href === location.href) return;
  history.pushState(null, '', address);
  followAddress();
}

// Back and Forward return to the same place on the page
history.scrollRestoration = 'manual';
const places = new Map(); // history entry -> place
let entryNow = 0;

let address = '';
function followAddress() {
  if (location.href === address) return;
  const first = !address;
  if (!first) document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  // ".../#/?user=NAME" is an easy mistake. The name belongs before the "#", or the next click loses it.
  const [page, query] = location.hash.split('?');
  if (userIn(query)) history.replaceState(history.state, '', `${location.pathname}?user=${encodeURIComponent(userIn(query))}${page}`);
  address = location.href;
  places.set(entryNow, placeNow()); // nothing is drawn yet, so this is still the page being left
  if (!history.state?.id) history.replaceState({ id: Date.now() }, '');
  entryNow = history.state.id;

  const login = userIn(location.search) || DEFAULT_USER;
  if (!shown || !Core.same(login, shown.login)) {
    const key = login.toLowerCase();
    if (!entries.has(key)) entries.set(key, { login });
    shown = entries.get(key);
    shown.problem = null; // a new visit is a new try
  }
  const place = places.get(entryNow) || { top: 0, focus: '', filter: '' };
  draw({ ...place, focus: place.focus || (first ? '' : 'h1') });
  showBusy();
  if (!shown.repos && !shown.problem) load(shown);
}

function reload() {
  if (shown.repos) return load(shown, true);
  shown.problem = null;
  draw();
  return load(shown);
}

// After a change of the token everything has to be asked again
function startOver() {
  entries.clear();
  fileLists.clear();
  strays.clear();
  shown = null;
  address = '';
  followAddress();
}

// ===== Search =====
let activeOption = null;

function openSearch() {
  $('#search-input').value = '';
  drawResults();
  $('#search').showModal();
  $('#search-input').focus();
}

function setActive(option) {
  activeOption?.setAttribute('aria-selected', 'false');
  activeOption = option || null;
  activeOption?.setAttribute('aria-selected', 'true');
  activeOption?.scrollIntoView({ block: 'nearest' });
  if (activeOption) $('#search-input').setAttribute('aria-activedescendant', activeOption.id);
  else $('#search-input').removeAttribute('aria-activedescendant');
}

function drawResults() {
  const term = $('#search-input').value.trim();
  const { login, repos, problem } = shown;
  const matches = term ? Core.searchRepos(repos || [], term) : Core.sortRepos(repos || [], 'pushed').slice(0, 6);
  const options = matches.slice(0, MOST_RESULTS).map(repo => h('a', { href: Core.repoHash(repo, login) },
    h('span', { class: 'mini-folder', style: colors(Core.categoryOf(repo)) }, icon('folder')),
    h('span', { class: 'option-name' }, wrapping(repo.name), badges(repo)),
    h('span', { class: 'option-text' }, repo.description),
    h('span', { class: 'soft' }, Core.categoryOf(repo))));

  // A link or an @name says what to open, so it comes first. So does "owner/name", unless a repository in the list
  // matches it: "html/css". A plain word may be a profile too, but comes last.
  const other = (link, symbol, name, text) => h('a', link, icon(symbol), h('span', { class: 'option-name' }, wrapping(name)), h('span', { class: 'option-text' }, text));
  const pasted = Core.parseRepoInput(term);
  const user = Core.parseProfileInput(term);
  const isAddress = /^@|github\.com[/:]/i.test(term) ? Boolean(pasted || user) : Boolean(pasted) && !matches.length;
  const others = [];
  if (pasted) others.push(other(profileLink(pasted.login, `#/repo/${encodeURIComponent(pasted.name)}`), 'github', `${pasted.login}/${pasted.name}`, 'Open this repository'));
  if (user && (isAddress || !Core.same(user, login))) others.push(other(profileLink(user), 'person', `@${user}`, 'Open this GitHub profile'));
  if (isAddress) options.unshift(...others);
  else options.push(...others);

  options.forEach((option, i) => {
    option.id = `option-${i}`;
    option.className = 'option';
    option.tabIndex = -1;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
  });
  $('#search-results').replaceChildren(...options);
  $('#search-input').setAttribute('aria-expanded', options.length > 0);
  $('#search-note').textContent = problem ? explain(problem, login).title
    : !repos ? `The repositories of @${login} are still loading`
    : !term ? (matches.length ? 'Pushed last' : '')
    : matches.length > MOST_RESULTS ? `First ${MOST_RESULTS} of ${repositories(matches.length)}`
    : matches.length ? repositories(matches.length)
    : isAddress ? ''
    : repos.length < Core.MAX_REPOS ? `No repository of @${login} matches “${term}”`
    : `“${term}” is not among the ${repositories(repos.length)} of @${login} pushed last`;
  setActive(repos || isAddress ? options[0] : null); // without a list, Enter must not open a stranger's profile
}

function searchKeys(event) {
  const step = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[event.key];
  if (step) {
    event.preventDefault();
    const edge = event.key === 'ArrowDown' ? 'firstElementChild' : 'lastElementChild';
    setActive(activeOption?.[step] || $('#search-results')[edge]);
  } else if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    activeOption?.click();
  }
}

// ===== Settings =====
function openSettings() {
  $('#token-form').reset();
  $('#token-error').textContent = '';
  $('#token-remember').checked = isRemembered();
  drawTokenState();
  $(`#mode input[value="${document.documentElement.dataset.mode}"]`).checked = true;
  $('#settings').showModal();
}

function drawTokenState() {
  const token = getToken();
  const refused = refusedTokens.has(token);
  const whose = tokenOwner.token === token && tokenOwner.login ? ` It belongs to @${tokenOwner.login}.` : '';
  const left = requestsLeft ? ` ${requestsLeft.left.toLocaleString('en')} of ${requestsLeft.limit.toLocaleString('en')} requests are left this hour.` : '';
  const state = !token ? 'No token is in use.'
    : refused ? 'GitHub did not accept this token.'
    : isRemembered() ? 'A token is remembered in this browser.' : 'A token is in use in this tab.';
  $('#token-state').replaceChildren(icon(!token ? 'lock' : refused ? 'alert' : 'check'), h('span', null, state + whose + left));
  $('#token-state').className = `token-state ${!token ? '' : refused ? 'problem' : 'good'}`;
  $('#token-remove').hidden = !token;
}

// The tick counts at once for the token in use. With a new one in the field it waits for "Use token".
function changeRemember(event) {
  if (!getToken() || $('#token-input').value) return;
  setToken(getToken(), event.target.checked);
  drawTokenState();
}

// A token is tried out first, so a wrong one is never kept. An empty field tries the one in use.
async function saveToken(event) {
  event.preventDefault();
  const before = getToken();
  const token = $('#token-input').value.trim() || before;
  const complain = message => {
    $('#token-error').textContent = message;
    $('#token-input').focus();
  };
  $('#token-error').textContent = '';
  if (!token) return complain('Paste a token first.');
  if (!/^[\x21-\x7e]+$/.test(token)) return complain('A token has no spaces or special letters. Copy it again from GitHub.');

  const save = $('#token-save');
  save.disabled = true;
  save.textContent = 'Checking…';
  try {
    const { login } = (await ask('/user', { token })).data;
    if (getToken() !== before) return; // removed or changed while GitHub was asked
    if (!setToken(token, $('#token-remember').checked)) return complain('This browser does not let the page store anything, so the token cannot be used.');
    tokenOwner = { token, login };
    $('#settings').close();
    toast(`The token works. It belongs to @${login}.`);
    startOver();
  } catch (problem) {
    complain(problem.kind === 'bad-token' ? 'GitHub does not accept this token. Check that all of it was copied and that it has not expired.' : `Not checked. ${explain(problem).title}.`);
  } finally {
    save.disabled = false;
    save.textContent = 'Use token';
  }
}

function removeToken() {
  setToken('');
  tokenOwner = { token: '', login: '' };
  $('#settings').close();
  toast('Token removed. Only public repositories are shown.');
  startOver();
}

// Another tab can remove or change a remembered token, also while this page waits behind the Back button
function followToken() {
  if (shown.token !== getToken()) startOver();
}

// ===== Start =====
function start() {
  $('#search-key').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  $('#search-profiles').append(...SUGGESTED_USERS.map(login => h('a', { class: 'chip', ...profileLink(login) }, `@${login}`)));

  $('#open-search').addEventListener('click', openSearch);
  $('#open-settings').addEventListener('click', openSettings);
  $('#refresh').addEventListener('click', reload);
  $('#skip').addEventListener('click', event => { event.preventDefault(); $('#main').focus(); });

  $('#search-input').addEventListener('input', drawResults);
  $('#search-input').addEventListener('keydown', searchKeys);
  $('#search').addEventListener('click', event => { if (event.target.closest('a') && !event.ctrlKey && !event.metaKey) $('#search').close(); });

  $('#token-form').addEventListener('submit', saveToken);
  $('#token-remove').addEventListener('click', removeToken);
  $('#token-remember').addEventListener('change', changeRemember);
  addEventListener('storage', event => { if (event.key === TOKEN_KEY || event.key === null) followToken(); });
  addEventListener('pageshow', event => { if (event.persisted) followToken(); });
  $('#mode').addEventListener('change', event => Theme.set(event.target.value));

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('mousedown', event => {
      const box = dialog.getBoundingClientRect();
      const beside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === dialog && beside) dialog.close();
    });
  }

  // Links to another profile change the address without loading the page again
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-profile]');
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openAddress(link.href);
  });

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if ($('#settings').open) $('#settings').close();
      if (!$('#search').open) openSearch();
    }
  });

  addEventListener('popstate', followAddress);
  addEventListener('hashchange', followAddress);
  followAddress();
}

start();
