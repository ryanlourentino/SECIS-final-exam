const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');

const { editionReport, editionName, escapeText } = require('../edition-report');

const query = fs.readFileSync(path.join(__dirname, '../queries/region.sql'), 'utf8');
const numberFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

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

module.exports = editionReport({
  key: 'region',
  path: '/rmax-by-region',
  title: 'Performance by Region',
  description: '<strong>Rmax</strong> is the performance a supercomputer achieved on the LINPACK benchmark. This report adds those measurements by region for each TOP500 edition. Values are shown as supplied in the exam dataset.',
  allowAll: true,
  async results(selected) {
    const id = selected?.list_id ?? null;
    const [rows] = await db.execute(query, [id, id]);
    const groups = Map.groupBy(rows, row => row.list_id);
    return Array.from(groups.values(), editionTable).join('') || '<p>No regional data found.</p>';
  }
});
