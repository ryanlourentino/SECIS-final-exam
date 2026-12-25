const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

const template = fs.readFileSync(path.join(__dirname, './public/index.html'), 'utf8');
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

function editionName(edition) {
  return dateFormat.format(new Date(edition.year, edition.month - 1));
}

function escapeText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long' });

function filterLink(label, href, active) {
  return `<a href="${href}" hx-get="${href}"${active ? ' aria-current="true"' : ''}>${label}</a>`;
}

function reportPanel(report, editions, year, selected, results) {
  const reportPath = report.path;
  const years = [...new Set(editions.map(edition => edition.year))];
  const options = years.map(value =>
    `<option value="${value}"${value === year ? ' selected' : ''}>${value}</option>`
  ).join('');
  const months = editions.filter(edition => edition.year === year)
    .slice().sort((a, b) => a.month - b.month)
    .map(edition => filterLink(
      monthFormat.format(new Date(edition.year, edition.month - 1)),
      `${reportPath}?list_id=${edition.list_id}`,
      edition === selected
    )).join('');

  return `<div id="report" hx-target="#report" hx-swap="outerHTML" hx-sync="body:replace">
    <header class="report-header">
      <div class="report-intro">
        <h1>${report.title}</h1>
        <p>${report.description}</p>
      </div>
      <div class="edition-picker">
        <form action="${reportPath}" method="get" hx-get="${reportPath}" hx-trigger="change, submit">
          <label for="edition-year">Year</label>
          <select id="edition-year" name="year">${options}</select>
          <noscript><button type="submit">Apply year</button></noscript>
        </form>
        <div class="month-control">
          <span id="edition-label">Edition</span>
          <div class="month-options" role="group" aria-labelledby="edition-label">${months}</div>
        </div>
        ${report.allowAll ? `<div class="all-editions">${filterLink('All editions', reportPath, !selected)}</div>` : ''}
      </div>
    </header>
    <div id="results" aria-live="polite">${results}</div>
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

    const panel = reportPanel(report, editions, year, selected, results);
    res.vary('HX-Request');
    res.vary('HX-Boosted');
    res.vary('HX-History-Restore-Request');
    // Navigation and history need the full page, including the active sidebar link.
    if (req.get('HX-Request') === 'true' && !req.get('HX-Boosted') && !req.get('HX-History-Restore-Request')) {
      return res.send(panel);
    }

    res.send(template
      .replace('<!-- title -->', report.title)
      .replace(`data-report="${report.key}"`, 'aria-current="page"')
      .replace('<!-- report -->', () => panel));
  };
}

module.exports = { editionReport, editionName, escapeText };
