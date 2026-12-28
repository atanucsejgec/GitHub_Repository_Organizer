// Runs before the page is drawn, so someone who chose light mode never sees a dark flash.
const Theme = {
  KEY: 'organizer_mode',
  get() {
    let mode = null;
    try { mode = localStorage.getItem(this.KEY); } catch { /* storage is blocked: use the default */ }
    return mode === 'light' || mode === 'system' ? mode : 'dark';
  },
  set(mode) {
    try { localStorage.setItem(this.KEY, mode); } catch { /* storage is blocked: the choice lasts until reload */ }
    this.show(mode);
  },
  show(mode) {
    const light = mode === 'light' || (mode === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.dataset.mode = mode;
    document.querySelector('meta[name="theme-color"]').content = light ? '#eef4fc' : '#070a0f';
  },
};
Theme.show(Theme.get());
// "Same as the system": the style follows by itself, only the colour of the browser's own bar does not
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => Theme.show(document.documentElement.dataset.mode));
