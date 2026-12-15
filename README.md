<p align="center">
  <img src="docs/hero.svg" alt="GitHub Repository Organizer: it loads every public repository of a GitHub user through the GitHub API and sorts them into language folders (Android and Kotlin 23, Web 30, Python 9, README only 11); opening Python and then Jarvis-gemini-api-py shows its file tree like VS Code; a Ctrl+K search for tele finds Telegram.com and Telegram_Drive" width="100%">
</p>

<div align="center">

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![GitHub API](https://img.shields.io/badge/GitHub_REST_API-v3-181717?style=for-the-badge&logo=github&logoColor=white)](https://docs.github.com/en/rest)
[![No build](https://img.shields.io/badge/Build_step-none-3FB950?style=for-the-badge)](https://atanu.tech/GitHub_Repository_Organizer/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

**GitHub Repository Organizer: see any GitHub user's repositories as language folders, browse each repo's file tree like VS Code, and search them all in one place, right in your browser**

<a href="https://atanu.tech/GitHub_Repository_Organizer/"><img src="docs/website.svg" alt="Visit the GitHub Repository Organizer website" width="266"></a>

[🌐 Visit Website](https://atanu.tech/GitHub_Repository_Organizer/) • [🐛 Report Bug](https://github.com/atanucsejgec/GitHub_Repository_Organizer/issues/new) • [💡 Request Feature](https://github.com/atanucsejgec/GitHub_Repository_Organizer/issues/new)

</div>

---

## 🎯 Why Repository Organizer?

GitHub shows your repositories as one long list. This app turns it into a file manager: it fetches the repos with the GitHub REST API and groups them into folders by language (Android & Kotlin, Web, Python, C++, TypeScript, Rust, Go…). It runs **100% in your browser**, with no backend.

<table>
  <tr>
    <td align="center">📁</td>
    <td><b>Categorized Folder View</b></td>
    <td>Automatically groups repositories into intuitive folders based on primary language (Android & Kotlin, Web, Python, C++, TypeScript, Go, Rust, and more).</td>
  </tr>
  <tr>
    <td align="center">🌳</td>
    <td><b>VS Code-Style Tree Explorer</b></td>
    <td>Inspect recursive directory trees and file sizes of any repository live inside the browser without cloning code locally.</td>
  </tr>
  <tr>
    <td align="center">⚡</td>
    <td><b>Instant Search & Filtering</b></td>
    <td>Filter across repository names, descriptions, primary languages, and file trees in real time with instant UI feedback.</td>
  </tr>
  <tr>
    <td align="center">🔑</td>
    <td><b>GitHub PAT Integration</b></td>
    <td>Add a GitHub Personal Access Token via the Settings modal to browse private repositories and increase API limits from 60 to 5,000 requests/hr. Stored safely in <code>localStorage</code>.</td>
  </tr>
  <tr>
    <td align="center">🔗</td>
    <td><b>Direct Live Demos & APKs</b></td>
    <td>Instant access links to GitHub Pages deployments, web app hostings, and release binaries per repository card.</td>
  </tr>
  <tr>
    <td align="center">📊</td>
    <td><b>Dynamic Analytics Bar</b></td>
    <td>Header statistics bar detailing total repositories, public vs. private counts, star counts, and category metrics.</td>
  </tr>
  <tr>
    <td align="center">🎨</td>
    <td><b>Modern Glassmorphic Dark UI</b></td>
    <td>Rich dark aesthetics with custom glowing accents, smooth hover micro-animations, language color tags, and responsive layouts.</td>
  </tr>
  <tr>
    <td align="center">🚀</td>
    <td><b>Zero Dependencies & No Build Step</b></td>
    <td>Runs directly as a static Single Page Application (SPA) using pure Vanilla HTML5, CSS3, and ES6+ JavaScript.</td>
  </tr>
</table>

---

## ✨ Features

### 🔎 Any profile

<p align="center"><img src="docs/switch.svg" alt="Paste https://github.com/torvalds into the Ctrl+K search: the app takes the username torvalds, puts ?user=torvalds in the page URL so the link can be shared, and loads that user's repositories into folders" width="100%"></p>

### 🔑 Private repos with a token

<p align="center"><img src="docs/token.svg" alt="Without a token the app shows public repositories through /users/user/repos; with a personal access token saved in Settings it calls /user/repos with an Authorization Bearer header, so private repositories appear; the token stays in this browser's localStorage" width="100%"></p>

### 🧰 Everything else

<table>
  <tr>
    <td>📁 <b>Automatic Language Grouping</b></td>
    <td>Categorizes repos into Android & Kotlin, Web, Python, TypeScript, C++, C, C#, Go, Rust, Ruby, Swift, Dart, Shell, and Empty/README categories</td>
  </tr>
  <tr>
    <td>🌳 <b>Recursive Git File Explorer</b></td>
    <td>Fetch and render repository file trees using the GitHub Git Trees API with expand/collapse folder capabilities and human-readable file sizes</td>
  </tr>
  <tr>
    <td>🔎 <b>Instant Multi-Field Search</b></td>
    <td>Real-time client-side search filtering repository titles, descriptions, and file nodes</td>
  </tr>
  <tr>
    <td>🔐 <b>PAT Authentication & Rate Limit Expansion</b></td>
    <td>Bypass public API rate limits (up to 5,000 req/hr) and inspect private repositories using a Personal Access Token stored securely in browser <code>localStorage</code></td>
  </tr>
  <tr>
    <td>🧭 <b>Hash SPA Router & Breadcrumb Navigation</b></td>
    <td>Seamless back/forward browser navigation using hash routes (<code>#/</code>, <code>#/category/:name</code>, <code>#/repo/:name</code>) and dynamic breadcrumbs</td>
  </tr>
  <tr>
    <td>📊 <b>Header Metrics & Statistics Chips</b></td>
    <td>Dynamic counters summarizing total repos, public/private breakdown, total stars earned, and category counts</td>
  </tr>
  <tr>
    <td>🏷️ <b>Language-Specific Iconography & Colors</b></td>
    <td>Color-coded language tags matching official GitHub language color definitions and custom extension icons for files</td>
  </tr>
  <tr>
    <td>⚡ <b>Lazy Loading & Response Caching</b></td>
    <td>Trees are fetched only on demand when inspecting a repository and cached in memory to save network bandwidth and rate limit quota</td>
  </tr>
</table>

---

## ⚙️ Setup

Nothing to install: open the [website](https://atanu.tech/GitHub_Repository_Organizer/). To run your own copy:

```bash
git clone https://github.com/atanucsejgec/GitHub_Repository_Organizer.git
cd GitHub_Repository_Organizer
```

Optional: a GitHub [personal access token](https://github.com/settings/tokens) (classic, `repo` scope) to see your private repos and get a higher API rate limit.

---

## 🛠️ Build / Run

There is no build step and no `npm install`. Open `index.html` in a browser, or serve the folder:

```bash
python -m http.server 8000   # then open http://localhost:8000
# or
npx serve .
```

To show someone else's repos by default, change `DEFAULT_USER` at the top of `app.js`, or open the page with `?user=<name>`.

---

## 🏗️ Tech Stack

<div align="center">

[![My Skills](https://skillicons.dev/icons?i=html,css,js,github,git&theme=dark)](https://skillicons.dev)

</div>

| Category | Technology |
|---|---|
| 🏗️ Structure | HTML5 (Semantic Single-Page Application Layout) |
| 🎨 Styling | Vanilla CSS3 (Custom CSS Properties, Glassmorphism, Flexbox, Responsive Grid) |
| ⚡ Application Logic | Vanilla JavaScript (ES6 Modules, Hash Router, Fetch API, DOM Manipulation) |
| ✈️ API Integration | [GitHub REST API v3](https://docs.github.com/en/rest) (Users, Repositories, Git Trees) |
| 💾 Local State | Browser `localStorage` engine for GitHub Personal Access Tokens |

---

## 🗺️ Architecture

Everything runs on the client: no server in between, no build step.

### 📐 Application Flow

```mermaid
graph TB
    subgraph UI["🎨 UI Layer (index.html & style.css)"]
        HEADER[Header & Breadcrumb Nav]
        STATS[Stats & Analytics Bar]
        GRID[Folder Category Grid]
        TREE[VS Code Style File Tree Explorer]
        MODAL[Settings PAT Modal]
    end

    subgraph Logic["⚡ Application Engine (app.js)"]
        ROUTER[Hash SPA Router #/, #/category, #/repo]
        CATEGORIZER[Language Categorization Engine]
        STATE[State & Tree Cache Manager]
        SEARCH[Client-Side Search Filter]
    end

    subgraph Storage["💾 Client Browser Storage"]
        LS[localStorage - github_pat Token]
    end

    subgraph GitHub["☁️ GitHub REST API v3"]
        REPOS_API["/users/:user/repos or /user/repos"]
        TREE_API["/repos/:user/:repo/git/trees/:branch"]
    end

    UI --> Logic
    ROUTER --> CATEGORIZER
    CATEGORIZER -->|Fetch Repositories| REPOS_API
    TREE -->|Fetch Git Tree on Demand| TREE_API
    MODAL -->|Save Token| LS
    LS -->|Authorization Header| REPOS_API
    LS -->|Authorization Header| TREE_API
    STATE -->|Cache Tree Objects| TREE
```

### 🔄 Data Hydration & Tree Explorer Pipeline

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant Router as 🧭 SPA Router (app.js)
    participant Engine as ⚡ Categorizer & State
    participant API as ☁️ GitHub REST API
    participant LS as 💾 localStorage

    User->>Router: Load Application (index.html)
    Router->>LS: Check for github_pat token
    LS-->>Engine: Return Token / Empty
    Engine->>API: GET /users/atanucsejgec/repos (or /user/repos)
    API-->>Engine: Return JSON Repository List
    Engine->>Engine: Run categorizeRepos() by primary language
    Engine->>User: Render Stats Bar & Folder Grid (Page 1)

    User->>Router: Click Repository Card (#/repo/RepoName)
    Router->>Engine: Call fetchRepoTree(RepoName)
    alt Tree cached in memory
        Engine-->>User: Render file tree from treeCache
    else Tree not cached
        Engine->>API: GET /repos/atanucsejgec/RepoName/git/trees/main?recursive=1
        API-->>Engine: Return Git Tree JSON
        Engine->>Engine: Save response to treeCache[RepoName]
        Engine-->>User: Render recursive File Explorer View
    end
```

---

## 📁 Project Structure

```text
GitHub_Repository_Organizer/
├── index.html    # the page: header, stats, search modal, token modal
├── app.js        # GitHub API calls, hash router, categories, file tree
├── style.css     # dark theme, folder grid, explorer
└── docs/         # README pictures (animated SVG)
```

---

## 🚀 How to Use

1. Open the [website](https://atanu.tech/GitHub_Repository_Organizer/): it starts with `atanucsejgec`'s repos
2. Click a language folder, then a repository, to see its file tree
3. Press `Ctrl+K` and type to search repos, or paste a username / profile URL (e.g. `https://github.com/torvalds`) to switch users
4. Use the quick-switch chips (`@torvalds`, `@gaearon`…) in the search box
5. Click ⚙ to add a GitHub token for private repos; click ⟳ to reload
6. Share the page link: it keeps `?user=<name>`

---

## 📌 Roadmap

| Status | Feature |
|---|---|
| ✅ Done | Pure Vanilla HTML/CSS/JS architecture with zero framework overhead |
| ✅ Done | Automatic categorization into language folders (Python, Web, Kotlin, C++, etc.) |
| ✅ Done | IDE-style recursive file tree viewer using GitHub Git Trees API |
| ✅ Done | Personal Access Token (PAT) support via Settings modal for private repos |
| ✅ Done | Client-side Hash Router (`#/`, `#/category/:id`, `#/repo/:name`) with breadcrumbs |
| ✅ Done | Header stats bar displaying total repos, public/private counts, and star totals |
| ✅ Done | Instant search bar filtering repos, descriptions, and file nodes |
| ✅ Done | Open any GitHub user by username or profile URL, shareable `?user=` link |
| 📋 Planned | Syntax-highlighted code & Markdown file preview modal |
| 📋 Planned | IndexedDB caching engine for offline tree browsing |
| 📋 Planned | One-click export of repository portfolio as Markdown / JSON |

---

## ❓ FAQ

**Q: I see "Invalid token or rate limited".**
GitHub allows 60 anonymous API requests an hour. Wait, or add a token in ⚙ Settings (5,000 an hour).

**Q: Is my token safe?**
It is saved only in your browser's `localStorage` (`github_pat`) and sent only to `api.github.com`. Delete it any time with **Delete Token**.

**Q: Why do private repos show only on my own profile?**
`/user/repos` lists the token owner's repositories. For other users the app uses the public `/users/<name>/repos`.

**Q: A repo is in "README Only / Empty". Why?**
GitHub found no main language in it (for example, only a README).

---

## 🤝 Contributing

Contributions, bug reports and ideas are welcome! Fork the repo, create a branch (`git checkout -b feature/AmazingFeature`), commit, push and open a Pull Request.

- Keep it **Vanilla JavaScript**: no frameworks, no build step.
- Use the CSS variables in `style.css`.
- Use conventional commits (`feat:`, `fix:`, `docs:`, `style:`).

---

## 👨‍💻 Developer

<div align="center">

**Atanu Biswas**

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/atanucsejgec)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/atanu-biswas-58aa0b28b/)
[![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/atanubiswas7450/)

</div>

---

## 👥 Contributors

<div align="center">

[![Contributors](https://contrib.rocks/image?repo=atanucsejgec/GitHub_Repository_Organizer)](https://github.com/atanucsejgec/GitHub_Repository_Organizer/graphs/contributors)

</div>

---

## 📄 License

Released under the [MIT License](LICENSE).

---

## 🙏 Acknowledgements

* [GitHub REST API](https://docs.github.com/en/rest)
* [skillicons.dev](https://skillicons.dev), [capsule-render](https://github.com/kyechan99/capsule-render), [contrib.rocks](https://contrib.rocks)

---

<div align="center">

⭐ If GitHub Repository Organizer helps you, please star the repository! ⭐

[🌐 Visit Website](https://atanu.tech/GitHub_Repository_Organizer/) • [🐛 Report Bug](https://github.com/atanucsejgec/GitHub_Repository_Organizer/issues/new)

</div>

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:A97BFF,100:58A6FF&height=120&section=footer&animation=fadeIn" width="100%"/>
</p>
