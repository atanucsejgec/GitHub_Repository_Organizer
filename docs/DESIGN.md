# Design: GitHub Repository Organizer

Idea: a desk of real folders, one for each language, in the colours GitHub gives those languages.
Visitor and main job: someone with dozens of repositories (or a visitor to their profile) who wants to find one project and open it, download it or look at its files.
Signature: folders drawn as folders. The names of the three repositories pushed last stick out on sheets of paper. On hover the front tips towards you and the sheets rise. Inside a folder, the same colours come back as a row of folder tabs. On a phone the folders stand two in a row with two sheets each.
Assumptions: the dark GitHub look stays the default, because the first version and its README used it. Light mode and "same as the system" are a choice in Settings.

## Type
Display: Mona Sans 700 to 760 | voice: GitHub's own typeface, for a tool that is about GitHub
Text: Mona Sans 400 to 650
File names, paths and the sheets in the folders: Mona Sans Mono
Scale: 12, 13, 14, 16, 20 px, and 28 to 40 px for the title of a page. 15 px for the line about a person, 18 px for the name on a large folder. Nothing is smaller than 12.

## Colour
| Token | Light / dark | From | Job |
|---|---|---|---|
| --bg-frame | #eef4fc / #070a0f | | top bar |
| --bg-page | #f7faff / #101419 | | work area |
| --bg-card | #ffffff / #1c2025 | | cards, file list, dialogs |
| --bg-fill | #e6ecf3 / #282c31 | | everyday buttons, a hovered row |
| --text-strong, --text, --text-soft | | | three levels of importance |
| --accent | #1f6feb / #66a1ff | GitHub's blue | main button, checkboxes |
| --accent-text | #0352c0 / #66a1ff | the same blue, dark enough for text | links, topics |
| --focus | #0352c0 / #66a1ff | | the ring around what has the focus, the selected search result |
| --c | one per folder | github-linguist/linguist | the folder, its tab, its icon in lists and search, the language dot |

A folder's label is black or white, whichever can be read on its colour (`Core.inkOn`, tested for every folder).
Every status has a word or an icon as well as a colour.

## Space and shape
Page edge 16 to 40 px, content up to 1200 px. Mostly steps of 4 px.
Corner: 4 px on labels, 6 px on buttons and fields, 8 px on cards, 10 px on folders and dialogs. A sheet of paper has 3 px.
Layers separate by tone and a thin line. A shadow only under what floats (dialogs, the message at the bottom) and, very faint, where paper lies on paper in a folder.
In the high contrast mode of the system, lines take the place of tones and shadows.

## Pages
| Page | Question it answers | Structure |
|---|---|---|
| Home | What is here, and where is my project? | profile line, folder shelf, all repositories in rows: aligned from 1200 px, below that with room for the whole description |
| Folder | Which one is it? | folder tabs (on more lines if needed, on phones in one line that scrolls), share of each language (also of the projects without one), cards with filter and sort |
| Repository | What is in it, and how do I get it? | name and actions, file list on the left, facts on the right |

Each page has one filled button at most: the way to the finished project, or to GitHub when there is none. A message about a problem may have one of its own.
A list has one button to fold it. It says what the next click does: "Collapse all" or "Expand all".

## Motion
Main moment: the folder opens. It says "this can be opened, and this is inside".
Small answers: buttons change tone, the refresh arrows turn while loading.
Calm version: with "reduce motion" nothing moves. Hover still changes the edge of the folder.

## Icons
GitHub's Octicons in the text colour, 16 px, 12 to 14 px next to small text and 20 px in messages. No emoji.

## Phone
Folders two in a row. Rows become short cards. In a repository the files come before the facts, and a level of the file tree is 12 px deep instead of 24.
Fields have 16 px text on touch screens, because iPhones zoom in on smaller ones.

## Kept on purpose
keep: violet because #a97bff is GitHub's official colour for Kotlin and marks only that folder and that language
keep: near-black because the first version of this app is dark like GitHub itself and its users know it that way
keep: one-radius because 6 px is the corner of GitHub's own buttons and fields, and cards, folders and sheets each have another one
