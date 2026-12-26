module.exports = function pagination(page, pages, url) {
  if (pages <= 1) return '';
  const link = (value, label) => {
    if (value < 1 || value > pages) return `<span aria-disabled="true">${label}</span>`;
    if (value === page) return `<span aria-current="page">${label}</span>`;
    const href = url(value);
    return `<a href="${href}" hx-get="${href}" hx-swap="outerHTML show:#changes:top">${label}</a>`;
  };
  const items = [link(page - 1, 'Previous')];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(page - n) <= 1) {
      items.push(link(n, n));
    } else if (Math.abs(page - n) === 2) {
      items.push('<span>…</span>');
    }
  }
  items.push(link(page + 1, 'Next'));
  return `<nav class="pager" aria-label="Comparison pages" hx-push-url="true">${items.join('')}</nav>`;
};
