const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');

const template = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const query = fs.readFileSync(path.join(__dirname, '../queries/region.sql'), 'utf8');
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const numberFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function editionName(edition) {
  return dateFormat.format(new Date(edition.year, edition.month - 1));
}

function escapeText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function editionTable(rows) {
  const edition = rows[0];
  const total = rows.reduce((sum, row) => sum + Number(row.total_rmax), 0);
  const body = rows.map(row => {
    const share = total ? Number(row.total_rmax) / total * 100 : 0;
    const percent = share > 0 && share < 0.1 ? '&lt;0.1' : share.toFixed(1);
    return `<tr>
      <th scope="row">${escapeText(row.region)}</th>
      <td>${row.systems}</td>
      <td>${numberFormat.format(row.total_rmax)}</td>
      <td><div class="share"><meter min="0" max="100" value="${share}" aria-hidden="true"></meter>${percent}%</div></td>
    </tr>`;
  }).join('');

  return `<section class="edition">
    <h2 id="edition-${edition.list_id}">${editionName(edition)} <span>List ${edition.list_id}</span></h2>
    <div class="scroll">
      <table aria-labelledby="edition-${edition.list_id}">
        <thead><tr><th scope="col">Region</th><th scope="col">Systems</th>
          <th scope="col">Total Rₘₐₓ (TFlop/s)</th><th scope="col">Share of Rₘₐₓ</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </section>`;
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long' });
const reportPath = '/rmax-by-region';

function filterLink(label, href, active) {
  return `<a href="${href}" hx-get="${href}"${active ? ' aria-current="true"' : ''}>${label}</a>`;
}

function reportPanel(editions, year, selected, results) {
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

  return `<div id="report" hx-target="#report" hx-swap="outerHTML" hx-sync="#report:replace">
    <header class="report-header">
      <div class="report-intro">
        <h1>Performance by Region</h1>
        <p><strong>Rmax</strong> is the performance a supercomputer achieved on the LINPACK benchmark. This report adds those measurements by region for each TOP500 edition. Values are shown as supplied in the exam dataset.</p>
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
        <div class="all-editions">${filterLink('All editions', reportPath, !selected)}</div>
      </div>
    </header>
    <div id="results" aria-live="polite">${results}</div>
  </div>`;
}

module.exports = async function region(req, res) {
  const [editions] = await db.query('SELECT list_id, year, month FROM list_edition ORDER BY year DESC, month DESC');
  const listId = req.query.list_id ?? '';
  const requestedYear = req.query.year ?? '';
  const selected = listId !== ''
    ? editions.find(edition => String(edition.list_id) === listId)
    : editions.find(edition => String(edition.year) === requestedYear);
  const year = selected?.year ?? editions[0]?.year;
  let results;
  if ((listId !== '' || requestedYear !== '') && !selected) {
    res.status(400);
    results = '<p role="alert">Unknown list edition. Choose an available year and edition.</p>';
  } else {
    const id = selected?.list_id ?? null;
    const [rows] = await db.execute(query, [id, id]);
    const groups = Map.groupBy(rows, row => row.list_id);
    results = Array.from(groups.values(), editionTable).join('') || '<p>No regional data found.</p>';
  }

  const panel = reportPanel(editions, year, selected, results);
  res.vary('HX-Request');
  if (req.get('HX-Request') === 'true') return res.send(panel);

  res.send(template.replace('<!-- report -->', () => panel));
};
