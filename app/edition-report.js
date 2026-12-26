const db = require('./db');
const { sendReport, escapeText } = require('./report');

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

function editionName(edition) {
  return dateFormat.format(new Date(edition.year, edition.month - 1));
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long' });

function filterLink(label, href, active) {
  return `<a href="${href}" hx-get="${href}"${active ? ' aria-current="true"' : ''}>${label}</a>`;
}

function editionControls(report, editions, year, selected) {
  const reportPath = report.path;
  // Carry the applied filters through both month links and year changes.
  const filters = Object.entries(report.filters ?? {});
  const params = filters.map(([key, value]) => `&amp;${key}=${encodeURIComponent(value)}`).join('');
  const hidden = filters.map(([key, value]) =>
    `<input type="hidden" name="${key}" value="${escapeText(String(value))}">`
  ).join('');
  const years = [...new Set(editions.map(edition => edition.year))];
  const options = years.map(value =>
    `<option value="${value}"${value === year ? ' selected' : ''}>${value}</option>`
  ).join('');
  const months = editions.filter(edition => edition.year === year)
    .slice().sort((a, b) => a.month - b.month)
    .map(edition => filterLink(
      monthFormat.format(new Date(edition.year, edition.month - 1)),
      `${reportPath}?list_id=${edition.list_id}${params}`,
      edition === selected
    )).join('');

  return `<div class="edition-picker"${report.pushUrl ? ' hx-push-url="true"' : ''}>
  ${report.extraControls ? report.extraControls(selected) : ''}
  <form action="${reportPath}" method="get" hx-get="${reportPath}" hx-trigger="change, submit">
    ${hidden}
    <label for="edition-year">Year</label>
    <select id="edition-year" name="year">${options}</select>
    <noscript><button type="submit">Apply year</button></noscript>
  </form>
  <div class="month-control">
    <span id="edition-label">Edition</span>
    <div class="month-options" role="group" aria-labelledby="edition-label">${months}</div>
  </div>
  ${report.allowAll ? `<div class="all-editions">${filterLink('All editions', reportPath, !selected)}</div>` : ''}
</div>`;
}

function editionReport(report) {
  return async function (req, res) {
    const [editions] = await db.query('SELECT list_id, year, month FROM list_edition ORDER BY year DESC, month DESC');
    const listId = req.query.list_id ?? '';
    const requestedYear = req.query.year ?? '';
    const requested = listId !== ''
      ? editions.find(edition => String(edition.list_id) === listId)
      : editions.find(edition => String(edition.year) === requestedYear);
    const hasFilter = listId !== '' || requestedYear !== '';
    const selected = hasFilter || report.allowAll ? requested : editions[0];
    const year = selected?.year ?? editions[0]?.year;
    let results;
    if (!editions.length) {
      results = '<p>No editions available.</p>';
    } else if (hasFilter && !selected) {
      res.status(400);
      results = '<p role="alert">Unknown list edition. Choose an available year and edition.</p>';
    } else {
      results = await report.results(selected);
    }

    let controls = editionControls(report, editions, year, selected);
    if (selected && report.searchForm) controls += report.searchForm(selected);
    sendReport(req, res, report, controls, results);
  };
}

module.exports = { editionReport, editionName, escapeText };
