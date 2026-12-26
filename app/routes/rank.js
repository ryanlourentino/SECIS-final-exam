const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');
const { editionReport, editionName, escapeText } = require('../edition-report');

const query = fs.readFileSync(path.join(__dirname, '../queries/rank.sql'), 'utf8');
const reportPath = '/search-by-rank';
const performanceFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function validRank(value) {
  return typeof value === 'string' && /^[0-9]+$/.test(value) && Number(value) >= 1 && Number(value) <= 500;
}

function rankForm(edition, min, max, error) {
  const reset = `${reportPath}?list_id=${edition.list_id}`;
  return `<form class="rank-form" action="${reportPath}" method="get" hx-get="${reportPath}">
    <input type="hidden" name="list_id" value="${edition.list_id}">
    <label>Minimum rank
      <input type="number" name="min" min="1" max="500" step="1" required value="${min}">
    </label>
    <label>Maximum rank
      <input type="number" name="max" min="1" max="500" step="1" required value="${max}">
    </label>
    <button type="submit">Search</button>
    <a href="${reset}" hx-get="${reset}">Reset</a>
    ${error ? `<p role="alert">${error}</p>` : ''}
  </form>`;
}

async function rankTable(edition, min, max) {
  const [rows] = await db.execute(query, [edition.list_id, min, max]);
  if (!rows.length) return '<p>No systems found for this range.</p>';

  const body = rows.map(row => `<tr>
    <th scope="row">${row.rank}</th>
    <td><a class="history-link" href="/ranking-history?system_id=${row.system_id}" hx-boost="true" hx-target="body" hx-swap="innerHTML show:top">${escapeText(row.computer)}</a><small>${escapeText(row.site_name)}</small></td>
    <td data-label="Manufacturer">${escapeText(row.manufacturer)}</td>
    <td data-label="Country">${escapeText(row.country_name)}</td>
    <td data-label="Rₘₐₓ (TFlop/s)">${performanceFormat.format(row.rmax_tflops)}</td>
  </tr>`).join('');
  const range = min === max ? `Rank ${min}` : `Ranks ${min}–${max}`;

  return `<section class="edition ranks">
    <h2 id="rank-list">${editionName(edition)} <span>List ${edition.list_id}</span></h2>
    <p>${range} · ${rows.length} ${rows.length === 1 ? 'supercomputer' : 'supercomputers'}</p>
    <table aria-labelledby="rank-list">
      <thead><tr><th scope="col">Rank</th><th scope="col">Supercomputer</th>
        <th scope="col">Manufacturer</th><th scope="col">Country</th><th scope="col">Rₘₐₓ (TFlop/s)</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </section>`;
}

module.exports = async function rank(req, res) {
  const defaults = req.query.min === undefined && req.query.max === undefined;
  const min = defaults ? '1' : req.query.min;
  const max = defaults ? '10' : req.query.max;
  let error = '';
  if (!validRank(min) || !validRank(max)) {
    error = 'Enter two whole numbers from 1 to 500.';
  } else if (Number(min) > Number(max)) {
    error = 'Minimum rank must be less than or equal to maximum rank.';
  }

  // HTMX needs a successful response to display the inline validation message.
  if (error && req.get('HX-Request') !== 'true') res.status(400);
  const render = editionReport({
    key: 'rank',
    path: reportPath,
    title: 'Supercomputers by Rank',
    description: 'Enter ranks from 1 to 500. Results include both ends of the range.',
    allowAll: false,
    filters: error ? {} : { min: Number(min), max: Number(max) },
    searchForm: edition => rankForm(edition, validRank(min) ? Number(min) : '', validRank(max) ? Number(max) : '', error),
    results: edition => error ? '' : rankTable(edition, Number(min), Number(max))
  });
  return render(req, res);
};
