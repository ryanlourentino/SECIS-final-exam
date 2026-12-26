const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');
const { sendReport, escapeText } = require('../report');
const { editionName } = require('../edition-report');
const systemDetails = require('../components/system-details');
const rankingChart = require('../components/ranking-chart');
const rankChange = require('../components/rank-change');

const query = name => fs.readFileSync(path.join(__dirname, '../queries', name), 'utf8');
const searchQuery = query('search-systems.sql');
const summaryQuery = query('system-summary.sql');
const detailsQuery = query('system-details.sql');
const historyQuery = query('system-history.sql');
const number = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const report = {
  key: 'history',
  title: 'Ranking History',
  description: 'Explore specifications and rankings across TOP500 editions. Rank 1 is the highest position.'
};

const searchBox = `<div class="system-search">
  <label for="find-system">Search supercomputers</label>
  <input type="search" id="find-system" name="q" autocomplete="off" maxlength="255"
    placeholder="System ID, computer, manufacturer or site"
    hx-get="/ranking-history/search" hx-trigger="input changed delay:300ms"
    hx-target="#matches" hx-swap="innerHTML" aria-controls="matches">
  <div id="matches" aria-live="polite"></div>
</div>`;

async function search(req, res) {
  const term = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!term) return res.send('');
  if (term.length < 2) return res.send('<p>Type at least two characters.</p>');
  if (term.length > 255) return res.status(400).send('Search is limited to 255 characters.');
  const [rows] = await db.execute(searchQuery, [term, term]);
  if (!rows.length) return res.send('<p>No matching systems. Try a different name or ID.</p>');

  res.send(rows.map(row => `<a href="/ranking-history?system_id=${row.system_id}" hx-boost="true"
    hx-target="body" hx-swap="innerHTML show:top">
    <strong>${escapeText(row.computer)}</strong>
    <small>System ${row.system_id} · ${escapeText(row.manufacturer)} · ${escapeText(row.site_name)}</small>
  </a>`).join(''));
}

function summary(system) {
  const first = editionName({ year: system.first_year, month: system.first_month });
  return `<section class="edition system-info">
    <h2>${escapeText(system.computer)}</h2>
    <p>System ${system.system_id} · Latest listing (${editionName(system)}) · ${escapeText(system.site_name)} · ${escapeText(system.country_name)}</p>
    <dl>
      <div><dt>Best rank</dt><dd>#${system.best_rank}</dd></div>
      <div><dt>Latest rank</dt><dd>#${system.rank}</dd><small>${editionName(system)}</small></div>
      <div><dt>Appearances</dt><dd>${system.appearances}</dd></div>
      <div><dt>First listed</dt><dd>${first}</dd></div>
    </dl>
  </section>`;
}

function historyTable(appearances, id) {
  const body = appearances.map(row => {
    const href = `/ranking-history?system_id=${id}&amp;list_id=${row.list_id}`;
    return `<tr>
    <th scope="row"><a class="history-link" href="${href}#system-details" hx-get="${href}"
      hx-target="#system-details" hx-swap="outerHTML show:#system-details:top"
      hx-push-url="true">${editionName(row)}</a></th><td>#${row.rank}</td><td>${rankChange(row.movement)}</td>
    <td>${number.format(row.rmax_tflops)}</td><td>${number.format(row.rpeak_tflops)}</td>
    <td>${row.total_cores.toLocaleString('en-US')}</td>
  </tr>`;
  }).join('');
  return `<section class="edition history-table">
    <h2 id="appearances">Results by Edition</h2>
    <div class="scroll"><table aria-labelledby="appearances">
      <thead><tr><th scope="col">Edition</th><th scope="col">Rank</th><th scope="col">Change</th>
        <th scope="col">Rₘₐₓ (TFlop/s)</th><th scope="col">Rₚₑₐₖ (TFlop/s)</th><th scope="col">Cores</th>
      </tr></thead><tbody>${body}</tbody>
    </table></div>
  </section>`;
}

async function history(req, res) {
  const id = req.query.system_id ?? '180047';
  if (typeof id !== 'string' || !/^[0-9]{1,10}$/.test(id)) {
    return sendReport(req, res.status(400), report, searchBox, '<p role="alert">Enter a numeric System ID.</p>');
  }
  const [[system]] = await db.execute(summaryQuery, [Number(id)]);
  if (!system) {
    return sendReport(req, res.status(404), report, searchBox, '<p role="alert">System not found. Search for another name or ID.</p>');
  }
  const [rows] = await db.execute(historyQuery, [Number(id)]);
  const appearances = rows.filter(row => row.rank !== null).reverse();
  const list = req.query.list_id ?? String(system.list_id);
  if (!appearances.some(row => String(row.list_id) === list)) {
    return sendReport(req, res.status(400), report, searchBox,
      '<p role="alert">Choose an edition in which this system appears.</p>');
  }

  const [[entry]] = await db.execute(detailsQuery, [system.system_id, Number(list)]);
  const details = systemDetails(entry, appearances, system);
  // Only the details card changes. Direct links and history restores need the entire page.
  res.vary('HX-Target').vary('HX-Request').vary('HX-History-Restore-Request').vary('HX-Boosted');
  if (req.get('HX-Request') === 'true' && req.get('HX-Target') === 'system-details'
      && !req.get('HX-History-Restore-Request') && !req.get('HX-Boosted')) {
    return res.send(details);
  }
  sendReport(req, res, report, searchBox,
    summary(system) + details + rankingChart(rows) + historyTable(appearances, system.system_id));
}

module.exports = { history, search };
