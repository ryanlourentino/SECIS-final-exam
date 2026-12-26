const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');
const { sendReport, escapeText } = require('../report');
const { editionName } = require('../edition-report');
const rankChange = require('../components/rank-change');
const pagination = require('../components/pagination');

const sql = name => fs.readFileSync(path.join(__dirname, '../queries', name + '.sql'), 'utf8');
const pairs = sql('comparison-pairs');
const summaryQuery = pairs + sql('comparison-summary');
const resultsQuery = pairs + sql('edition-comparison');
const pageSize = 25;
const labels = {
  all: 'All', improved: 'Improved', declined: 'Declined',
  unchanged: 'Unchanged', entered: 'Entered', exited: 'Exited'
};
const report = {
  key: 'comparison',
  title: 'Edition Comparison',
  description: 'Compare rankings and see which systems entered or exited the TOP500 between two editions.'
};

function selector(editions, selected, key, title) {
  const years = [...new Set(editions.map(e => e.year))];
  const options = years.map(year =>
    `<option${year === selected.year ? ' selected' : ''}>${year}</option>`
  ).join('');
  const months = [6, 11].map(month => `<label>
    <input type="radio" name="${key}_month" value="${month}"${month === selected.month ? ' checked' : ''}>
    <span>${month === 6 ? 'June' : 'November'}</span>
  </label>`).join('');
  return `<fieldset><legend>${title} edition</legend>
    <div><select name="${key}_year" aria-label="${title} year">${options}</select>
    <div class="compare-months">${months}</div></div>
  </fieldset>`;
}

function form(editions, earlier, later) {
  return `<form class="compare-form" action="/edition-comparison" method="get"
      hx-get="/edition-comparison" hx-push-url="true">
    ${selector(editions, earlier, 'earlier', 'Earlier')}
    ${selector(editions, later, 'later', 'Later')}
    <button type="submit">Compare Editions</button>
  </form>`;
}

function cards(counts) {
  const retained = counts.improved + counts.declined + counts.unchanged;
  const values = [
    ['Entered', counts.entered, 'M12 5v14M5 12h14'],
    ['Exited', counts.exited, 'M5 12h14'],
    ['Retained', retained, 'M5 12l5 5 9-10']
  ];
  return `<div class="metrics">${values.map(([title, count, icon]) =>
    `<div class="metric"><svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/><path d="${icon}"/></svg>
      <div><span>${title}</span><div class="metric-value"><strong>${count}</strong></div></div>
    </div>`).join('')}</div>`;
}

function resultTable(rows, earlier, later) {
  if (!rows.length) return '<p class="compare-message">No systems match this filter for these editions.</p>';
  const body = rows.map(row => {
    const change = row.movement === null
      ? `<span class="${row.category}">${labels[row.category]}</span>`
      : rankChange(row.movement);
    return `<tr>
      <th scope="row"><a class="history-link" href="/ranking-history?system_id=${row.system_id}&amp;list_id=${row.new_rank === null ? earlier.list_id : later.list_id}"
        hx-boost="true" hx-target="body" hx-swap="innerHTML show:top"
        title="${escapeText(row.computer)}">${escapeText(row.computer.split(',')[0])}</a>
        <small>System ${row.system_id}</small></th>
      <td>${escapeText(row.country_name)}</td>
      <td>${row.old_rank ?? '—'}</td><td>${row.new_rank ?? '—'}</td><td>${change}</td>
    </tr>`;
  }).join('');
  return `<div class="scroll"><table aria-labelledby="changes">
    <thead><tr><th scope="col">Supercomputer</th><th scope="col">Country</th>
      <th scope="col">${editionName(earlier)}</th><th scope="col">${editionName(later)}</th>
      <th scope="col">Change</th></tr></thead><tbody>${body}</tbody>
  </table></div>`;
}

module.exports = async function comparison(req, res) {
  const [editions] = await db.query('SELECT list_id, year, month FROM list_edition ORDER BY year DESC, month DESC');
  if (editions.length < 2) {
    return sendReport(req, res, report, '', '<p>Two editions are required for comparison.</p>');
  }
  const q = req.query;
  function findEdition(key) {
    return editions.find(e => String(e.year) === q[key + '_year'] && String(e.month) === q[key + '_month']);
  }
  const defaults = !['earlier_year', 'earlier_month', 'later_year', 'later_month'].some(key => key in q);
  const earlier = defaults ? editions[1] : findEdition('earlier');
  const later = defaults ? editions[0] : findEdition('later');
  const controls = form(editions, earlier ?? editions[1], later ?? editions[0]);
  const status = q.status ?? 'all';
  const requested = q.page ?? '1';
  function invalid(message) {
    if (req.get('HX-Request') === 'true' && !req.get('HX-Boosted')) {
      res.set('HX-Push-Url', 'false');
    } else {
      res.status(400);
    }
    return sendReport(req, res, report, controls, `<p class="compare-error" role="alert">${message}</p>`);
  }
  if (!earlier || !later) return invalid('Choose two available editions.');
  if (editions.indexOf(earlier) <= editions.indexOf(later)) {
    return invalid('The earlier edition must come before the later edition.');
  }
  if (typeof status !== 'string' || !Object.hasOwn(labels, status)) return invalid('Choose a valid status.');
  if (typeof requested !== 'string' || !/^[1-9][0-9]*$/.test(requested)) return invalid('Choose a valid page.');

  const ids = [earlier.list_id, later.list_id];
  const [summary] = await db.execute(summaryQuery, ids);
  const counts = Object.fromEntries(Object.keys(labels).map(key => [key, 0]));
  for (const row of summary) {
    counts[row.category] = Number(row.systems);
    counts.all += Number(row.systems);
  }
  const page = Number(requested);
  const total = counts[status];
  const pages = Math.ceil(total / pageSize);
  if (page > Math.max(1, pages)) return invalid('This page is outside the available results.');
  const offset = (page - 1) * pageSize;
  const [rows] = await db.query(resultsQuery, [...ids, ...ids, status, status, pageSize, offset]);

  function url(filter, n) {
    const params = new URLSearchParams({
      earlier_year: earlier.year, earlier_month: earlier.month,
      later_year: later.year, later_month: later.month, status: filter, page: n
    });
    return '/edition-comparison?' + escapeText(params.toString());
  }
  const filters = Object.entries(labels).map(([key, name]) => {
    const href = url(key, 1);
    return `<a href="${href}" hx-get="${href}"${key === status ? ' aria-current="true"' : ''}>
      ${name} <span>${counts[key]}</span></a>`;
  }).join('');
  const footer = total ? `<div class="compare-footer">
    <span>Showing ${offset + 1}–${offset + rows.length} of ${total}</span>
    ${pagination(page, pages, n => url(status, n))}
  </div>` : '';
  const results = `${cards(counts)}
    <section class="edition">
      <h2 id="changes">Ranking Changes</h2>
      <div class="status-links" hx-push-url="true">${filters}</div>
      ${resultTable(rows, earlier, later)}
      ${footer}
    </section>`;
  sendReport(req, res, report, controls, results);
};
