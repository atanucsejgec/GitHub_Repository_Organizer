// Everything that can be decided without a web page: names, links, folders, file trees, GitHub's answers.
// index.html loads this file before app.js. The tests load the same file in Node.
const Core = (() => {
  'use strict';

  // ===== Folders and colours =====
  // GitHub's own colours: github-linguist/linguist, lib/linguist/languages.yml
  const LANGUAGE_COLORS = new Map(Object.entries({
    Kotlin: '#a97bff', Java: '#b07219', HTML: '#e34c26', CSS: '#663399', SCSS: '#c6538c', Sass: '#a53b70', Less: '#1d365d',
    JavaScript: '#f1e05a', TypeScript: '#3178c6', Vue: '#41b883', Svelte: '#ff3e00', Astro: '#ff5a03', PHP: '#4f5d95',
    CoffeeScript: '#244776', EJS: '#a91e50', Handlebars: '#f7931e', Pug: '#a86454', Blade: '#f7523f', MDX: '#fcb32c',
    Python: '#3572a5', 'Jupyter Notebook': '#da5b0b', 'C++': '#f34b7d', C: '#555555', 'C#': '#7355dd', Go: '#00add8',
    Rust: '#dea584', Ruby: '#701516', Swift: '#f05138', 'Objective-C': '#438eff', Dart: '#00b4ab', Shell: '#89e051',
    PowerShell: '#012456', Batchfile: '#c1f12e', R: '#198ce7', Scala: '#c22d40', Groovy: '#4298b8', Haskell: '#5e5086',
    Elixir: '#8847b9', Erlang: '#b83998', Clojure: '#db5855', OCaml: '#ef7a08', 'F#': '#b845fc', Lua: '#000080', Perl: '#0298c3',
    Julia: '#a270ba', MATLAB: '#e16737', Assembly: '#6e4c13', Makefile: '#427819', CMake: '#da3434', Dockerfile: '#384d54',
    Nix: '#7e7eff', Zig: '#ec915c', Lean: '#3d6ac9', TeX: '#3d6117', Solidity: '#aa6746', GDScript: '#355570', OpenSCAD: '#e5cd45',
    HCL: '#844fba', Markdown: '#083fa1', YAML: '#cb171e', JSON: '#292929', SQL: '#e38c00', TOML: '#9c4221', XML: '#0060ac',
  }));
  const NO_COLOR = '#8b949e';
  const languageColor = language => LANGUAGE_COLORS.get(language) || NO_COLOR;

  // Each language belongs to one folder. A folder has the colour of its first language, or one of its own.
  // The order here does not matter: the page shows the fullest folder first.
  const ANDROID_FOLDER = 'Android & Kotlin';
  const EMPTY_FOLDER = 'README Only / Empty';
  const OTHER_FOLDER = 'Other Projects';
  const FOLDERS = [
    { name: ANDROID_FOLDER, languages: ['Kotlin'] }, // and Java projects for Android, see categoryOf
    { name: 'Java', languages: ['Java'] },
    { name: 'Web', languages: ['HTML', 'CSS', 'JavaScript', 'Vue', 'Svelte', 'Astro', 'PHP', 'SCSS', 'Sass', 'Less', 'CoffeeScript', 'EJS', 'Handlebars', 'Pug', 'Blade', 'MDX'] },
    { name: 'Python', languages: ['Python', 'Jupyter Notebook'] },
    { name: 'TypeScript', languages: ['TypeScript'] },
    { name: 'C++', languages: ['C++'] },
    { name: 'C', languages: ['C'] },
    { name: 'C#', languages: ['C#'] },
    { name: 'Go', languages: ['Go'] },
    { name: 'Rust', languages: ['Rust'] },
    { name: 'Ruby', languages: ['Ruby'] },
    { name: 'Swift', languages: ['Swift'] },
    { name: 'Dart', languages: ['Dart'] },
    { name: 'Shell', languages: ['Shell', 'PowerShell', 'Batchfile'] },
    { name: EMPTY_FOLDER, languages: [] },
    { name: OTHER_FOLDER, color: '#79c0ff', languages: [] },
  ].map(folder => ({ color: languageColor(folder.languages[0]), ...folder }));
  const folderByName = new Map(FOLDERS.map(f => [f.name, f]));
  const folderByLanguage = new Map(FOLDERS.flatMap(f => f.languages.map(l => [l, f.name])));

  const EXTENSIONS = new Map(Object.entries({
    kt: 'Kotlin', kts: 'Kotlin', java: 'Java', html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS', sass: 'Sass', less: 'Less',
    js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript', vue: 'Vue',
    svelte: 'Svelte', astro: 'Astro', php: 'PHP', py: 'Python', ipynb: 'Jupyter Notebook', cpp: 'C++', cc: 'C++', hpp: 'C++', c: 'C',
    h: 'C', cs: 'C#', go: 'Go', rs: 'Rust', rb: 'Ruby', swift: 'Swift', dart: 'Dart', sh: 'Shell', bash: 'Shell', ps1: 'PowerShell',
    bat: 'Batchfile', cmd: 'Batchfile', r: 'R', scala: 'Scala', gradle: 'Groovy', lua: 'Lua', pl: 'Perl', sql: 'SQL', md: 'Markdown',
    mdx: 'MDX', yml: 'YAML', yaml: 'YAML', json: 'JSON', xml: 'XML', toml: 'TOML', dockerfile: 'Dockerfile', makefile: 'Makefile', tex: 'TeX',
  }));
  const fileColor = name => languageColor(EXTENSIONS.get(name.toLowerCase().split('.').pop()));

  // Black or white, whichever can be read on the colour
  function inkOn(color) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255)
      .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
  }

  const folderOf = name => folderByName.get(name);
  const saysAndroid = repo => /android/i.test([repo.name, repo.description, ...(repo.topics || [])].join(' '));

  function categoryOf(repo) {
    // GitHub names no language for a lone README, but also for many forks and for projects it has not looked into
    if (!repo.language) return repo.fork || repo.size >= 1024 ? OTHER_FOLDER : EMPTY_FOLDER;
    if (repo.language === 'Java' && saysAndroid(repo)) return ANDROID_FOLDER;
    return folderByLanguage.get(repo.language) || OTHER_FOLDER;
  }

  // Map of folder name -> repositories, fullest folder first
  function groupRepos(repos) {
    const groups = new Map();
    for (const repo of repos) {
      const name = categoryOf(repo);
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(repo);
    }
    return new Map([...groups].sort((a, b) => b[1].length - a[1].length));
  }
  const findFolder = (groups, name) => [...groups.keys()].find(key => same(key, name));

  // ===== Names and links =====
  const LOGIN = /^[a-z\d][a-z\d_-]{0,38}$/i;
  // github.com/NAME pages that belong to GitHub itself
  const NOT_A_LOGIN = /^(about|apps|collections|contact|customer-stories|dashboard|enterprise|events|explore|features|gist|issues|join|login|logout|marketplace|new|notifications|organizations|orgs|pricing|pulls|search|security|sessions|settings|signup|site|sponsors|stars|team|topics|trending|users|watching)$/i;

  // Takes "torvalds", "@torvalds", "torvalds/linux", a profile link or any link below it.
  // Gives the user name, or '' when the text cannot be one.
  function parseProfileInput(text) {
    const clean = String(text ?? '').trim();
    const link = clean.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/(?:orgs\/)?([^/?#\s]+)/i);
    const name = link ? link[1] : clean.replace(/^@/, '').replace(/[/?#].*$/, '');
    return LOGIN.test(name) && !NOT_A_LOGIN.test(name) ? name : '';
  }

  // The repository in "torvalds/linux", in a link to it or to anything inside it, or in its clone address
  const REPO = /^(?!\.\.?$)[\w.-]{1,100}$/;
  function parseRepoInput(text) {
    const [, login = '', path = ''] = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)?([^/?#\s]+)\/([^/?#\s]+)/i.exec(String(text ?? '').trim()) || [];
    const name = path.replace(/\.git$/i, '');
    return parseProfileInput(login) && REPO.test(name) ? { login, name } : null;
  }

  // Where GitHub tells about one repository, or '' when it allows no such name
  const repoPath = (owner, name) => LOGIN.test(owner) && REPO.test(name) ? `/repos/${owner}/${name}` : '';

  // Only http and https addresses come through. Anyone can put any text into a repository's homepage field, so
  // "javascript:..." must never become a link. "example.com/demo" gets the https:// it needs to work.
  function safeUrl(text) {
    let address = String(text ?? '').trim();
    if (address.startsWith('//')) address = `https:${address}`;
    else if (/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]|$)/i.test(address)) address = `https://${address}`;
    try {
      const url = new URL(address);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
    } catch {
      return '';
    }
  }

  // The link a repository's owner set as its homepage, named after what is behind it
  function linkOf(repo) {
    const url = safeUrl(repo.homepage);
    if (!url) return null;
    const { hostname, pathname } = new URL(url);
    const isApk = /\.apk$/i.test(pathname);
    const isDownload = isApk || hostname === 'drive.google.com' || (hostname === 'github.com' && /\/releases(\/|$)/.test(pathname));
    if (hostname === 'play.google.com') return { url, label: 'Google Play' };
    if (hostname === 'chromewebstore.google.com') return { url, label: 'Chrome Web Store' };
    if (isDownload) return { url, label: isApk || categoryOf(repo) === ANDROID_FOLDER ? 'Download APK' : 'Download' };
    return { url, label: 'Website' };
  }

  function pagesUrl(repo) {
    const host = `${repo.owner.login.toLowerCase()}.github.io`;
    return repo.name.toLowerCase() === host ? `https://${host}/` : `https://${host}/${encodeURIComponent(repo.name)}/`;
  }

  // GitHub says "has pages" also for repositories whose address answers 404, because no file is a start page.
  const hasLandingPage = paths => paths.some(path =>
    /^(docs\/)?(index\.(html?|md)|README\.md)$/.test(path) || path === 'package.json' || path.startsWith('.github/workflows/'));

  const encodePath = path => path.split('/').map(encodeURIComponent).join('/');
  // The address of a file list: of the whole repository, or of one folder by its id. Without "deep" only its first level.
  const treePath = (repo, ref = repo.default_branch, deep = true) =>
    `/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/git/trees/${encodeURIComponent(ref)}${deep ? '?recursive=1' : ''}`;

  function githubUrl(repo, path, type) {
    const parts = [repo.default_branch, ...path.split('/')];
    if (type === 'commit') parts.pop(); // GitHub has no page for a submodule, only a link in the folder it is listed in
    return `${repo.html_url}/${type === 'blob' ? 'blob' : 'tree'}/${parts.map(encodePath).join('/')}`;
  }
  const zipUrl = repo => `${repo.html_url}/archive/refs/heads/${encodePath(repo.default_branch)}.zip`;

  // ===== Addresses inside the app =====
  //   #/                        all folders
  //   #/category/Python         one folder
  //   #/repo/NAME               a repository of the shown user
  //   #/repo/OWNER/NAME         one that belongs to someone else (shared with the token's owner)
  // A "/" or "?user=..." at the end does no harm.
  const decode = text => { try { return decodeURIComponent(text); } catch { return text; } };

  function parseRoute(hash) {
    const [, page, rest] = /^#\/(category|repo)\/([^?]+?)\/*(?:\?.*)?$/.exec(hash || '') || [];
    if (page === 'category') return { page, category: decode(rest) };
    if (page === 'repo') {
      const parts = rest.split('/').filter(Boolean).map(decode);
      return { page, owner: parts.length > 1 ? parts[0] : '', name: parts[parts.length - 1] || '' };
    }
    return { page: 'home' };
  }

  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const categoryHash = name => `#/category/${encodeURIComponent(name)}`;
  const repoHash = (repo, login) => same(repo.owner.login, login)
    ? `#/repo/${encodeURIComponent(repo.name)}`
    : `#/repo/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}`;

  function findRepo(repos, route, login) {
    const named = repos.filter(r => same(r.name, route.name));
    return named.find(r => same(r.owner.login, route.owner || login)) || (route.owner ? undefined : named[0]);
  }

  // ===== File tree =====
  const byName = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;

  // GitHub gives a flat list of paths. This makes folders out of it: { name, path, type, size, children, missing }.
  // "base" is the folder the list belongs to. The lookup is a Map: a plain object would trip over files named
  // "constructor" or "__proto__".
  const lastOf = path => path.slice(path.lastIndexOf('/') + 1);
  const aboveOf = path => path.slice(0, Math.max(0, path.lastIndexOf('/')));

  function buildTree(entries, base = '') {
    const root = { name: '', path: base, type: 'tree', size: 0, children: [] };
    const folders = new Map([[base, root]]);
    const folderAt = path => {
      let folder = folders.get(path);
      if (!folder) {
        folder = { name: lastOf(path), path, type: 'tree', size: 0, children: [] };
        folders.set(path, folder);
        folderAt(aboveOf(path)).children.push(folder);
      }
      return folder;
    };
    for (const { path, type, size, missing } of entries) {
      if (type === 'tree') folderAt(path).missing = missing;
      else folderAt(aboveOf(path)).children.push({ name: lastOf(path), path, type, size: size || 0, children: [] });
    }
    for (const folder of folders.values()) {
      folder.children.sort((a, b) => (b.type === 'tree') - (a.type === 'tree') || byName(a.name, b.name));
    }
    return root;
  }

  // GitHub cuts the list of a very large repository off. Everything before the last top folder in it is complete.
  // The other top folders come from a second, short list. They get "missing": the id to ask for when they are opened.
  function mendList(cut, top) {
    const topOf = path => path.split('/', 1)[0];
    const last = cut.length ? topOf(cut[cut.length - 1].path) : '';
    const whole = cut.filter(entry => topOf(entry.path) !== last);
    const have = new Set(whole.map(entry => entry.path));
    return whole.concat(top.filter(entry => !have.has(entry.path)).map(entry => entry.type === 'tree' ? { ...entry, missing: entry.sha } : entry));
  }

  // A folder that holds nothing but one folder is shown together with it, like on GitHub: "src/main/java"
  function compact(node) {
    let { name } = node;
    while (node.children.length === 1 && node.children[0].type === 'tree') {
      node = node.children[0];
      name += `/${node.name}`;
    }
    return name === node.name ? node : { ...node, name };
  }

  // The folders that can be open together without passing the limit of rows on the page, top levels first
  function foldersToOpen(root, limit) {
    const folders = [];
    const queue = root.children.map(compact);
    let rows = queue.length;
    let all = true;
    for (const node of queue) { // the queue grows while it is read
      if (node.type !== 'tree') continue;
      if (node.missing || rows + node.children.length > limit) { all = false; continue; }
      rows += node.children.length;
      folders.push(node);
      queue.push(...node.children.map(compact));
    }
    return { folders, all };
  }

  const wordsOf = term => term.toLowerCase().split(/\s+/).filter(Boolean);

  function filterFiles(entries, term, limit = 200) {
    const words = wordsOf(term);
    const inName = [], inPath = [];
    for (const entry of entries) {
      if (entry.type === 'tree') continue;
      const path = entry.path.toLowerCase();
      if (!words.every(w => path.includes(w))) continue;
      const name = lastOf(path);
      (words.some(w => name.includes(w)) ? inName : inPath).push(entry);
    }
    return { shown: [...inName, ...inPath].slice(0, limit), total: inName.length + inPath.length };
  }

  // ===== GitHub's answers =====
  // Turns a failed answer into its true cause, so the page can say what to do about it
  function problemOf(status, headers, now = Date.now()) {
    const wait = headers.get('retry-after');
    if (status === 429 || (status === 403 && (wait || headers.get('x-ratelimit-remaining') === '0'))) {
      const reset = Number(headers.get('x-ratelimit-reset'));
      return { kind: 'rate-limit', resetAt: wait ? now + Number(wait) * 1000 : reset * 1000 };
    }
    if (status === 401) return { kind: 'bad-token' };
    if (status === 403 || status === 451) return { kind: 'forbidden' };
    if (status === 404) return { kind: 'not-found' };
    if (status === 409) return { kind: 'empty' };
    return { kind: 'github-down' };
  }

  // GitHub names the last page of a list in its Link header. Some accounts own thousands of repositories, and
  // without a token there are only 60 requests an hour, so the app stops at ten pages of 100.
  const MAX_PAGES = 10;
  const pagesToLoad = link => Math.min(MAX_PAGES, Number(/[?&]page=(\d+)[^>]*>; rel="last"/.exec(link || '')?.[1]) || 1);

  // The token's list has the private repositories, but a limited token leaves some public ones out
  const mergeRepos = (open, own) => [...new Map([...open, ...own].map(r => [r.full_name, r])).values()];

  // ===== Lists =====
  const pushedAt = repo => Date.parse(repo.pushed_at || repo.updated_at) || 0;
  const byPush = (a, b) => pushedAt(b) - pushedAt(a);
  const SORTS = {
    pushed: byPush,
    name: (a, b) => byName(a.name, b.name),
    stars: (a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0) || byPush(a, b),
  };
  const sortRepos = (repos, by) => [...repos].sort(SORTS[by] || SORTS.pushed);

  // Every word must be somewhere in the name, description, language or topics. Matches in the name come first.
  function searchRepos(repos, term) {
    const words = wordsOf(term);
    if (!words.length) return [];
    const rank = repo => {
      const name = repo.name.toLowerCase();
      const all = [name, repo.description, repo.language, ...(repo.topics || [])].join('\n').toLowerCase();
      if (!words.every(w => all.includes(w))) return -1;
      if (name.startsWith(words[0])) return 0;
      return words.every(w => name.includes(w)) ? 1 : 2;
    };
    return repos.map(repo => [rank(repo), repo]).filter(([r]) => r >= 0).sort((a, b) => a[0] - b[0]).map(([, repo]) => repo);
  }

  // [['JavaScript', 16], ['HTML', 14]], most used first
  function languagesIn(repos) {
    const counts = new Map();
    for (const { language } of repos) if (language) counts.set(language, (counts.get(language) || 0) + 1);
    const sorted = [...counts].sort((a, b) => b[1] - a[1]);
    const others = repos.filter(repo => !repo.language).length;
    return others ? [...sorted, ['No language', others]] : sorted;
  }

  // ===== Words =====
  const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

  function formatSize(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes, unit = 0;
    while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++; }
    return unit ? `${size.toFixed(1)} ${units[unit]}` : `${size} B`;
  }

  // Days go by the calendar. Months and years are only counted: in January, "last year" would be wrong for most dates.
  const dayOf = time => { const date = new Date(time); return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5; };
  function timeAgo(date, now = Date.now()) {
    const time = Date.parse(date);
    if (!time) return '';
    const days = Math.max(0, dayOf(now) - dayOf(time));
    if (days < 2) return days ? 'yesterday' : 'today';
    if (days < 31) return `${days} days ago`;
    if (days < 365) return `${count(Math.floor(days / 30.44), 'month')} ago`;
    return `${count(Math.floor(days / 365.25) || 1, 'year')} ago`;
  }

  return {
    FOLDERS, folderOf, categoryOf, groupRepos, findFolder, languageColor, fileColor, inkOn, languagesIn,
    parseProfileInput, parseRepoInput, repoPath, safeUrl, linkOf, pagesUrl, hasLandingPage, treePath, githubUrl, zipUrl,
    parseRoute, categoryHash, repoHash, findRepo, same, buildTree, mendList, compact, foldersToOpen, filterFiles,
    problemOf, pagesToLoad, MAX_REPOS: MAX_PAGES * 100, mergeRepos, sortRepos, searchRepos, count, formatSize, timeAgo,
  };
})();

if (typeof module === 'object' && module.exports) module.exports = Core;
