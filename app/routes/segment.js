const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');

const { editionReport, editionName, escapeText } = require('../edition-report');

const query = fs.readFileSync(path.join(__dirname, '../queries/segment.sql'), 'utf8');

module.exports = editionReport({
  key: 'segment',
  path: '/systems-by-segment',
  title: 'Supercomputers by Segment',
  description: 'Each segment describes the type of organization using a supercomputer. Counts include every ranked system in the selected TOP500 edition.',
  allowAll: false,
  async results(edition) {
    const [rows] = await db.execute(query, [edition.list_id]);
    if (!rows.length) return '<p>No segment data found.</p>';

    const total = rows.reduce((sum, row) => sum + Number(row.systems), 0);
    const body = rows.map(row => `<tr>
      <th scope="row">${escapeText(row.segment)}</th>
      <td>${row.systems}</td>
    </tr>`).join('');

    return `<section class="edition">
      <h2 id="segment-edition">${editionName(edition)} <span>List ${edition.list_id}</span></h2>
      <div class="scroll">
        <table aria-labelledby="segment-edition">
          <thead><tr><th scope="col">Segment</th><th scope="col">Supercomputers</th></tr></thead>
          <tbody>${body}</tbody>
          <tfoot><tr><th scope="row">Total</th><td>${total}</td></tr></tfoot>
        </table>
      </div>
    </section>`;
  }
});
