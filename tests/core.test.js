// Run with: node --test
// Needs Node 20 or newer and nothing else. The app itself does not need Node.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Core = require('../core.js');

// A repository as the GitHub API returns it, reduced to the fields the app reads.
const repo = (over = {}) => {
  const { name, owner } = { name: 'demo', owner: { login: 'octocat' }, ...over };
  return {
    name, owner, full_name: `${owner.login}/${name}`, html_url: `https://github.com/${owner.login}/${name}`,
    description: null, homepage: null, language: null, has_pages: false, default_branch: 'main', private: false,
    stargazers_count: 0, pushed_at: '2026-01-01T00:00:00Z', topics: [], ...over,
  };
};

test('a user name, @name, profile link and repo link all give the user', () => {
  for (const text of ['torvalds', '@torvalds', ' https://github.com/torvalds ', 'github.com/torvalds?tab=repositories',
    'https://www.github.com/torvalds/', 'https://github.com/torvalds/linux/tree/master', 'torvalds/linux', 'HTTPS://GitHub.com/torvalds']) {
    assert.equal(Core.parseProfileInput(text), 'torvalds', text);
  }
});

test('an organisation page link gives the organisation', () => {
  assert.equal(Core.parseProfileInput('https://github.com/orgs/microsoft/repositories'), 'microsoft');
});

test('text that cannot be a GitHub user name is not taken for one', () => {
  for (const text of ['telegram drive', '<img src=x onerror=alert(1)>', 'https://example.com/torvalds', 'https://github.com/', 'a'.repeat(40), '-dash', '', null]) {
    assert.equal(Core.parseProfileInput(text), '', String(text));
  }
});

test('a homepage without https:// becomes a full address', () => {
  assert.equal(Core.safeUrl('example.com/demo'), 'https://example.com/demo');
  assert.equal(Core.safeUrl('example.com:8080/x'), 'https://example.com:8080/x');
  assert.equal(Core.safeUrl('//example.com/x'), 'https://example.com/x');
});

test('a normal web address stays as it is', () => {
  assert.equal(Core.safeUrl('https://atanu.tech/web/'), 'https://atanu.tech/web/');
  assert.equal(Core.safeUrl('http://example.com/a?b=c#d'), 'http://example.com/a?b=c#d');
});

test('an address that could run code is dropped', () => {
  for (const bad of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,<script>1</script>', 'vbscript:x', 'mailto:a@b.c', 'not a link', '', null]) {
    assert.equal(Core.safeUrl(bad), '', String(bad));
  }
});

test('repositories go into the folder of their language', () => {
  const cases = { Kotlin: 'Android & Kotlin', HTML: 'Web', JavaScript: 'Web', PHP: 'Web', Python: 'Python', 'C++': 'C++', Batchfile: 'Shell', Haskell: 'Other Projects' };
  for (const [language, folder] of Object.entries(cases)) assert.equal(Core.categoryOf(repo({ language })), folder, language);
  assert.equal(Core.categoryOf(repo({ language: null })), 'README Only / Empty');
});

test('close relatives of a language share its folder', () => {
  assert.equal(Core.categoryOf(repo({ language: 'Jupyter Notebook' })), 'Python');
  assert.equal(Core.categoryOf(repo({ language: 'SCSS' })), 'Web');
});

test('the fullest folder comes first and empty folders are left out', () => {
  const groups = Core.groupRepos([repo({ language: 'Go' }), repo({ language: 'Python' }), repo({ language: 'Python' })]);
  assert.deepEqual([...groups].map(([name, list]) => [name, list.length]), [['Python', 2], ['Go', 1]]);
});

test('a repo without a homepage gets no website link in the lists', () => {
  assert.equal(Core.linkOf(repo({ language: 'JavaScript', has_pages: false })), null);
  assert.equal(Core.linkOf(repo({ language: null, has_pages: false })), null);
  assert.equal(Core.linkOf(repo({ language: 'HTML', has_pages: true })), null);
});

test('the link says what is really behind it', () => {
  const label = over => Core.linkOf(repo(over)).label;
  assert.equal(label({ language: 'HTML', homepage: 'https://atanu.tech/web/' }), 'Website');
  assert.equal(label({ language: 'Kotlin', homepage: 'https://drive.google.com/file/d/1/view' }), 'Download APK');
  assert.equal(label({ language: 'Kotlin', homepage: 'https://github.com/o/r/releases/latest' }), 'Download APK');
  assert.equal(label({ language: 'JavaScript', homepage: 'https://github.com/o/Whatsapp-Locker/releases/latest' }), 'Download');
  assert.equal(label({ language: 'Kotlin', homepage: 'https://atanu.tech/app/' }), 'Website');
  assert.equal(label({ language: 'Kotlin', homepage: 'https://play.google.com/store/apps/details?id=a.b' }), 'Google Play');
});

test('a homepage that could run code gives no link', () => {
  assert.equal(Core.linkOf(repo({ language: 'HTML', homepage: 'javascript:alert(1)' })), null);
});

test('the GitHub Pages address belongs to the owner of the repo', () => {
  assert.equal(Core.pagesUrl(repo({ owner: { login: 'Octo-Org' }, name: 'site' })), 'https://octo-org.github.io/site/');
});

test('the user site repo lives at the root address', () => {
  assert.equal(Core.pagesUrl(repo({ name: 'OctoCat.github.io' })), 'https://octocat.github.io/');
});

test('a Pages address is offered only when the files show a landing page or a build', () => {
  const yes = [['index.html'], ['a.txt', 'index.md'], ['README.md'], ['docs/index.html'], ['package.json', 'src/App.jsx'], ['.github/workflows/pages.yml']];
  const no = [['profile.html'], ['README.MD', 'photo.png'], [], ['src/index.html']];
  for (const files of yes) assert.equal(Core.hasLandingPage(files), true, files.join());
  for (const files of no) assert.equal(Core.hasLandingPage(files), false, files.join());
});

test('addresses in the page link are understood', () => {
  assert.deepEqual(Core.parseRoute(''), { page: 'home' });
  assert.deepEqual(Core.parseRoute('#/'), { page: 'home' });
  assert.deepEqual(Core.parseRoute('#/category/Android%20%26%20Kotlin'), { page: 'category', category: 'Android & Kotlin' });
  assert.deepEqual(Core.parseRoute('#/category/README%20Only%20%2F%20Empty'), { page: 'category', category: 'README Only / Empty' });
  assert.deepEqual(Core.parseRoute('#/repo/linux'), { page: 'repo', owner: '', name: 'linux' });
});

test('a broken % sign in the link does not crash the app', () => {
  assert.deepEqual(Core.parseRoute('#/category/%'), { page: 'category', category: '%' });
  assert.deepEqual(Core.parseRoute('#/repo/%E0%A4%A'), { page: 'repo', owner: '', name: '%E0%A4%A' });
});

test('repos of another owner keep their owner in the link and are found again', () => {
  const mine = repo({ name: 'app' }), shared = repo({ name: 'app', full_name: 'octo-org/app', owner: { login: 'octo-org' } });
  assert.equal(Core.repoHash(mine, 'octocat'), '#/repo/app');
  assert.equal(Core.repoHash(mine, 'OctoCat'), '#/repo/app');
  assert.equal(Core.repoHash(shared, 'octocat'), '#/repo/octo-org/app');
  const repos = [shared, mine];
  assert.equal(Core.findRepo(repos, Core.parseRoute('#/repo/app'), 'octocat'), mine);
  assert.equal(Core.findRepo(repos, Core.parseRoute('#/repo/octo-org/app'), 'octocat'), shared);
  assert.equal(Core.findRepo(repos, Core.parseRoute('#/repo/nope'), 'octocat'), undefined);
  assert.equal(Core.findRepo(repos, Core.parseRoute('#/repo/someone-else/app'), 'octocat'), undefined, 'not one of the same name under another owner');
});

test('the file list is asked from the real owner and branch', () => {
  const r = repo({ name: 'team-app', owner: { login: 'octo-org' }, default_branch: 'release/v2' });
  assert.equal(Core.treePath(r), '/repos/octo-org/team-app/git/trees/release%2Fv2?recursive=1');
});

test('links to files survive #, ?, % and spaces in names', () => {
  const r = repo({ default_branch: 'release/v2' });
  assert.equal(Core.githubUrl(r, 'docs/a#b?c 100%.md', 'blob'), 'https://github.com/octocat/demo/blob/release/v2/docs/a%23b%3Fc%20100%25.md');
  assert.equal(Core.githubUrl(r, 'docs', 'tree'), 'https://github.com/octocat/demo/tree/release/v2/docs');
  assert.equal(Core.zipUrl(r), 'https://github.com/octocat/demo/archive/refs/heads/release/v2.zip');
});

test('the tree puts folders first, then files, by name', () => {
  const tree = Core.buildTree([{ path: 'b.txt', type: 'blob', size: 2 }, { path: 'src', type: 'tree' }, { path: 'src/z.js', type: 'blob', size: 1 }, { path: 'src/a.js', type: 'blob', size: 1 }, { path: 'A.md', type: 'blob', size: 1 }]);
  assert.deepEqual(tree.children.map(c => c.name), ['src', 'A.md', 'b.txt']);
  assert.deepEqual(tree.children[0].children.map(c => c.path), ['src/a.js', 'src/z.js']);
  assert.equal(tree.children[2].size, 2);
  assert.equal(Core.buildTree([{ path: 'lib', type: 'commit' }]).children[0].type, 'commit', 'a submodule stays one');
});

test('files named like built-in object properties do not break the tree', () => {
  const tree = Core.buildTree([{ path: 'constructor', type: 'tree' }, { path: 'constructor/valueOf', type: 'blob', size: 3 }, { path: '__proto__', type: 'tree' }, { path: '__proto__/toString', type: 'blob', size: 9 }]);
  assert.deepEqual(tree.children.map(c => [c.name, c.children.map(f => f.name)]), [['__proto__', ['toString']], ['constructor', ['valueOf']]]);
});

test('folders missing from a cut-off list are filled in', () => {
  const tree = Core.buildTree([{ path: 'deep/er/file.c', type: 'blob', size: 1 }]);
  assert.equal(tree.children[0].children[0].children[0].path, 'deep/er/file.c');
});

test('each GitHub answer is explained by its true cause', () => {
  const headers = o => ({ get: k => o[k.toLowerCase()] ?? null });
  const limited = Core.problemOf(403, headers({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1798455933' }));
  assert.equal(limited.kind, 'rate-limit');
  assert.equal(limited.resetAt, 1798455933000);
  assert.equal(Core.problemOf(429, headers({ 'retry-after': '60' }), 1000).resetAt, 61000);
  assert.equal(Core.problemOf(403, headers({ 'retry-after': '60' }), 1000).resetAt, 61000);
  assert.equal(Core.problemOf(451, headers({})).kind, 'forbidden');
  assert.equal(Core.problemOf(401, headers({})).kind, 'bad-token');
  assert.equal(Core.problemOf(403, headers({ 'x-ratelimit-remaining': '42' })).kind, 'forbidden');
  assert.equal(Core.problemOf(404, headers({})).kind, 'not-found');
  assert.equal(Core.problemOf(409, headers({})).kind, 'empty');
  assert.equal(Core.problemOf(502, headers({})).kind, 'github-down');
});

test('search finds every word, wherever it stands, and puts names first', () => {
  const repos = [repo({ name: 'Notes', description: 'about Telegram and my drive' }), repo({ name: 'Telegram_Drive' }), repo({ name: 'telegram-bot' }), repo({ name: 'x', topics: ['telegram', 'drive'] })];
  assert.deepEqual(Core.searchRepos(repos, ' telegram  drive ').map(r => r.name), ['Telegram_Drive', 'Notes', 'x']);
  assert.deepEqual(Core.searchRepos(repos, ''), []);
  assert.deepEqual(Core.searchRepos(repos, 'TELEGRAM').map(r => r.name), ['Telegram_Drive', 'telegram-bot', 'Notes', 'x'], 'capitals do not matter');
  const by = [repo({ name: 'my-python-notes' }), repo({ name: 'tool', language: 'Python' }), repo({ name: 'Python-quiz' })];
  assert.deepEqual(Core.searchRepos(by, 'python').map(r => r.name), ['Python-quiz', 'my-python-notes', 'tool'], 'first names that begin with it, then other names, then the language');
});

test('repos can be sorted by last push, name and stars', () => {
  const repos = [repo({ name: 'b', pushed_at: '2026-01-02T00:00:00Z', stargazers_count: 5 }), repo({ name: 'A', pushed_at: '2026-01-03T00:00:00Z' }), repo({ name: 'c', pushed_at: '2026-01-01T00:00:00Z', stargazers_count: 9 })];
  assert.deepEqual(Core.sortRepos(repos, 'pushed').map(r => r.name), ['A', 'b', 'c']);
  assert.deepEqual(Core.sortRepos(repos, 'name').map(r => r.name), ['A', 'b', 'c']);
  assert.deepEqual(Core.sortRepos(repos, 'stars').map(r => r.name), ['c', 'b', 'A']);
  assert.deepEqual(repos.map(r => r.name), ['b', 'A', 'c'], 'the list itself is not changed');
});

test('the number of pages comes from the Link header and stops at ten', () => {
  const link = last => `<https://api.github.com/user/1/repos?per_page=100&page=2>; rel="next", <https://api.github.com/user/1/repos?per_page=100&page=${last}>; rel="last"`;
  assert.equal(Core.pagesToLoad(null), 1);
  assert.equal(Core.pagesToLoad(link(4)), 4);
  assert.equal(Core.pagesToLoad(link(75)), 10, 'a huge account must not use up the hourly limit');
});

test('a list from a limited token never hides public repos, and nothing is listed twice', () => {
  const open = [repo({ name: 'a' }), repo({ name: 'b' })];
  const own = [repo({ name: 'b', private: false, description: 'newer' }), repo({ name: 'secret', private: true })];
  assert.deepEqual(Core.mergeRepos(open, own).map(r => r.name), ['a', 'b', 'secret']);
  assert.equal(Core.mergeRepos(open, own)[1].description, 'newer');
});

test('the label on every folder can be read', () => {
  const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const { name, color } of Core.FOLDERS) {
    const [a, b] = [light(color), light(Core.inkOn(color))].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${name}: ${Core.inkOn(color)} on ${color}`);
  }
});

test('folders that hold only one folder are shown as one row', () => {
  const root = Core.buildTree([{ path: 'src/main/java/App.java', type: 'blob', size: 1 }, { path: 'docs/a.md', type: 'blob', size: 1 }]);
  const [docs, src] = root.children.map(Core.compact);
  assert.equal(docs.name, 'docs');
  assert.equal(src.name, 'src/main/java');
  assert.equal(src.path, 'src/main/java');
  assert.deepEqual(src.children.map(c => c.name), ['App.java']);
});

test('the file filter finds every word in the path, names first, and reports how many it left out', () => {
  const files = ['app/src/Main.kt', 'main/readme.md', 'app/build.gradle', 'MainActivity.kt'].map(path => ({ path, type: 'blob' }));
  assert.deepEqual(Core.filterFiles(files, 'main').shown.map(f => f.path), ['app/src/Main.kt', 'MainActivity.kt', 'main/readme.md']);
  assert.deepEqual(Core.filterFiles(files, 'app main').shown.map(f => f.path), ['app/src/Main.kt']);
  assert.deepEqual(Core.filterFiles([...files, { path: 'main', type: 'tree' }], 'main', 2), { shown: [files[0], files[3]], total: 3 });
});

test('opening everything stops at the limit, top levels first', () => {
  const root = Core.buildTree(['a/one/1', 'a/one/2', 'b/3', 'b/4', 'b/5'].map(path => ({ path, type: 'blob' })));
  assert.deepEqual(Core.foldersToOpen(root, 100).folders.map(f => f.path), ['a/one', 'b']);
  assert.equal(Core.foldersToOpen(root, 100).all, true);
  const some = Core.foldersToOpen(root, 4);
  assert.deepEqual(some.folders.map(f => f.path), ['a/one']);
  assert.equal(some.all, false);
});

test('numbers come with the right word', () => {
  assert.equal(Core.count(1, 'repository', 'repositories'), '1 repository');
  assert.equal(Core.count(74, 'repository', 'repositories'), '74 repositories');
  assert.equal(Core.count(71340, 'file'), '71,340 files');
});

test('a folder names the languages that are really in it', () => {
  assert.deepEqual(Core.languagesIn([repo({ language: 'HTML' }), repo({ language: 'JavaScript' }), repo({ language: 'JavaScript' }), repo()]), [['JavaScript', 2], ['HTML', 1], ['No language', 1]], 'the projects without a language are not left out');
});

test('files take the colour of their language', () => {
  assert.equal(Core.fileColor('app.py'), Core.languageColor('Python'));
  assert.equal(Core.fileColor('Dockerfile'), Core.languageColor('Dockerfile'));
  assert.equal(Core.fileColor('constructor'), '#8b949e');
});

test('sizes and dates are short and readable', () => {
  assert.equal(Core.formatSize(0), '0 B');
  assert.equal(Core.formatSize(2048), '2.0 KB');
  assert.equal(Core.formatSize(5 * 1024 * 1024), '5.0 MB');
  assert.equal(Core.formatSize(3 * 1024 ** 3), '3.0 GB');
  assert.equal(Core.timeAgo(null), '');
});

test('dates are told by the calendar, not by periods of 24 hours', () => {
  const seen = (pushed, now) => Core.timeAgo(pushed, Date.parse(now)); // without a Z this is local time, as on the visitor's screen
  assert.equal(seen('2026-12-28T00:10:00', '2026-12-28T23:50:00'), 'today');
  assert.equal(seen('2026-12-27T21:00:00', '2026-12-28T08:00:00'), 'yesterday');
  assert.equal(seen('2026-12-26T21:00:00', '2026-12-28T08:00:00'), '2 days ago');
  assert.equal(seen('2026-12-08T12:00:00', '2026-12-28T12:00:00'), '20 days ago');
  assert.equal(seen('2026-08-28T12:00:00', '2026-12-28T12:00:00'), '4 months ago');
  assert.equal(seen('2026-11-10T12:00:00', '2027-01-05T12:00:00'), '1 month ago', 'November is not "last month" in January');
  assert.equal(seen('2025-08-29T12:00:00', '2027-01-05T12:00:00'), '1 year ago', '2025 is not "last year" in 2027');
  assert.equal(seen('2024-12-01T12:00:00', '2026-12-28T12:00:00'), '2 years ago');
  assert.equal(seen('2026-12-29T00:00:05', '2026-12-28T23:59:50'), 'today', 'the clock of this computer may be a little late');
});

test('Java goes into the Android folder only when the project says it is for Android', () => {
  assert.equal(Core.categoryOf(repo({ language: 'Java', name: 'spring-boot' })), 'Java');
  assert.equal(Core.categoryOf(repo({ language: 'Java', topics: ['android'] })), 'Android & Kotlin');
  assert.equal(Core.categoryOf(repo({ language: 'Java', description: 'An Android widget' })), 'Android & Kotlin');
  for (const name of ['My_Android_App', 'AndroidMusicPlayer', 'SimpleAndroidGame']) assert.equal(Core.categoryOf(repo({ language: 'Java', name })), 'Android & Kotlin', name);
  assert.equal(Core.categoryOf(repo({ language: 'C++', name: 'android' })), 'C++');
  assert.equal(Core.linkOf(repo({ language: 'Java', homepage: 'https://github.com/a/b/releases/latest' })).label, 'Download');
});

test('a fork or a large project without a language is not called empty', () => {
  assert.equal(Core.categoryOf(repo({ language: null, size: 30 })), 'README Only / Empty');
  assert.equal(Core.categoryOf(repo({ language: null, size: 30, fork: true })), 'Other Projects');
  assert.equal(Core.categoryOf(repo({ language: null, size: 540959 })), 'Other Projects');
});

test("GitHub's own pages are not taken for profiles", () => {
  for (const text of ['https://github.com/topics/android', 'github.com/explore', 'https://github.com/settings/tokens', 'https://github.com/marketplace']) {
    assert.equal(Core.parseProfileInput(text), '', text);
  }
});

test('slightly wrong addresses still lead to the right page', () => {
  assert.deepEqual(Core.parseRoute('#/category/Web/'), { page: 'category', category: 'Web' });
  assert.deepEqual(Core.parseRoute('#/category/Web?user=torvalds'), { page: 'category', category: 'Web' });
  assert.deepEqual(Core.parseRoute('#/repo/linux/?user=torvalds'), { page: 'repo', owner: '', name: 'linux' });
  assert.deepEqual(Core.parseRoute('#/?user=torvalds'), { page: 'home' });
  const groups = Core.groupRepos([repo({ language: 'HTML' })]);
  assert.equal(Core.findFolder(groups, 'web'), 'Web');
  assert.equal(Core.findFolder(groups, 'constructor'), undefined);
});

test('a list that GitHub cut off gets its missing top folders back', () => {
  const cut = ['arch', 'arch/a.c', 'drivers', 'drivers/b.c'].map(path => ({ path, type: path.includes('.') ? 'blob' : 'tree' }));
  const top = [{ path: 'Makefile', type: 'blob', size: 3 }, ...['arch', 'drivers', 'kernel'].map(path => ({ path, type: 'tree', sha: `sha-${path}` }))];
  const root = Core.buildTree(Core.mendList(cut, top));
  assert.deepEqual(root.children.map(c => [c.name, c.children.length, c.missing]), [
    ['arch', 1, undefined], ['drivers', 0, 'sha-drivers'], ['kernel', 0, 'sha-kernel'], ['Makefile', 0, undefined],
  ]);
  assert.deepEqual(Core.foldersToOpen(root, 100), { folders: [root.children[0]], all: false }, 'opening everything must not ask GitHub again and again');
});

test('the content of a folder that was asked for later fits into the tree', () => {
  const part = Core.buildTree([{ path: 'kernel/sched', type: 'tree' }, { path: 'kernel/sched/core.c', type: 'blob', size: 1 }, { path: 'kernel/fork.c', type: 'blob', size: 1 }], 'kernel');
  assert.deepEqual(part.children.map(c => c.path), ['kernel/sched', 'kernel/fork.c']);
});

test('a folder can be asked for by its id, with or without everything below it', () => {
  const r = repo({ default_branch: 'main' });
  assert.equal(Core.treePath(r), '/repos/octocat/demo/git/trees/main?recursive=1');
  assert.equal(Core.treePath(r, 'abc123'), '/repos/octocat/demo/git/trees/abc123?recursive=1');
  assert.equal(Core.treePath(r, 'main', false), '/repos/octocat/demo/git/trees/main');
});

test('a submodule links to the folder it is listed in, because GitHub has no page for it', () => {
  const r = repo();
  assert.equal(Core.githubUrl(r, 'vendor/lib', 'commit'), 'https://github.com/octocat/demo/tree/main/vendor');
  assert.equal(Core.githubUrl(r, 'lib', 'commit'), 'https://github.com/octocat/demo/tree/main');
});

test('a link leads to the checked address, not to the text the owner typed', () => {
  const url = homepage => Core.linkOf(repo({ homepage })).url;
  assert.equal(url('example.com'), 'https://example.com/');
  assert.equal(url('www.Example.COM/app.apk'), 'https://www.example.com/app.apk');
});

test('a link to a repository gives its owner and name', () => {
  for (const text of ['torvalds/linux', 'https://github.com/torvalds/linux', ' github.com/torvalds/linux/tree/master/kernel ',
    'https://github.com/torvalds/linux.git', 'git@github.com:torvalds/linux.git', 'https://github.com/torvalds/linux?tab=readme#x']) {
    assert.deepEqual(Core.parseRepoInput(text), { login: 'torvalds', name: 'linux' }, text);
  }
  for (const text of ['torvalds', 'https://github.com/torvalds', 'https://github.com/torvalds/', 'https://github.com/torvalds?tab=a/b', 'github.com/orgs/microsoft/repositories',
    'https://github.com/topics/android', 'https://example.com/torvalds/linux', 'example.com/torvalds/linux', 'torvalds/..', 'window manager', '', null]) {
    assert.equal(Core.parseRepoInput(text), null, String(text));
  }
});

test('GitHub is asked only for repositories with a possible name', () => {
  assert.equal(Core.repoPath('microsoft', 'MS-DOS'), '/repos/microsoft/MS-DOS');
  for (const [owner, name] of [['..', '..'], ['microsoft', '..'], ['microsoft', 'a b'], ['micro.soft', 'x'], ['microsoft', '']]) {
    assert.equal(Core.repoPath(owner, name), '', `${owner}/${name}`);
  }
});

test('the limit of the list is known to the page', () => {
  assert.equal(Core.MAX_REPOS, 1000);
});

// ===== index.html =====
test('the page loads its own files, online and from disk, and can talk to nobody but GitHub', () => {
  const page = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const policy = Object.fromEntries(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(page)[1].split(';').map(rule => {
    const [name, ...sources] = rule.trim().split(/\s+/);
    return [name, sources.join(' ')];
  }));
  assert.equal(policy['default-src'], "'none'");
  assert.equal(policy['script-src'], "'self' file:", 'Firefox does not count files on the disk as \'self\'');
  assert.equal(policy['style-src'], "'self' file:");
  assert.equal(policy['font-src'], "'self' file:");
  assert.equal(policy['img-src'], "'self' file: https://avatars.githubusercontent.com");
  assert.equal(policy['connect-src'], 'https://api.github.com');
  assert.ok(!/<script(?![^>]*\ssrc=)|\son\w+=|\sstyle=/i.test(page), 'the policy would block a script or style written into the page');
});
