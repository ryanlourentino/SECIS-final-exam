const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');
const { editionReport, editionName, escapeText } = require('../edition-report');

const countriesQuery = fs.readFileSync(path.join(__dirname, '../queries/all-countries.sql'), 'utf8');
const sitesQuery = fs.readFileSync(path.join(__dirname, '../queries/sites.sql'), 'utf8');
const reportPath = '/systems-by-site';

function countryPicker(countries, country, edition) {
  const options = countries.map(row =>
    `<option value="${row.country_id}"${row === country ? ' selected' : ''}>${escapeText(row.country_name)}</option>`
  ).join('');

  return `<form action="${reportPath}" method="get" hx-get="${reportPath}" hx-trigger="change, submit">
    ${edition ? `<input type="hidden" name="list_id" value="${edition.list_id}">` : ''}
    <label for="site-country">Country</label>
    <select id="site-country" name="country_id">${options}</select>
    <noscript><button type="submit">Apply country</button></noscript>
  </form>`;
}

async function siteTable(country, edition) {
  const [rows] = await db.execute(sitesQuery, [edition.list_id, country.country_id]);
  const heading = `<h2 id="site-list">${escapeText(country.country_name)}
    <span>${editionName(edition)} · List ${edition.list_id}</span></h2>`;
  if (!rows.length) {
    return `<section class="edition sites">${heading}
      <p>No supercomputers were listed for this country in this edition.</p>
    </section>`;
  }

  const total = rows.reduce((sum, row) => sum + Number(row.systems), 0);
  const body = rows.map(row => `<tr>
    <td>${row.site_id}</td>
    <th scope="row">${escapeText(row.site_name)}</th>
    <td>${row.systems}</td>
  </tr>`).join('');

  return `<section class="edition sites">${heading}
    <p>${rows.length} ${rows.length === 1 ? 'site' : 'sites'} · ${total} ${total === 1 ? 'supercomputer' : 'supercomputers'}</p>
    <div class="scroll">
      <table aria-labelledby="site-list">
        <thead><tr><th scope="col">Site ID</th><th scope="col">Site</th><th scope="col">Supercomputers</th></tr></thead>
        <tbody>${body}</tbody>
        <tfoot><tr><th scope="row" colspan="2">Total</th><td>${total}</td></tr></tfoot>
      </table>
    </div>
  </section>`;
}

module.exports = async function site(req, res) {
  const [countries] = await db.query(countriesQuery);
  const country = req.query.country_id === undefined
    ? countries.find(row => row.country_name === 'United States') ?? countries[0]
    : countries.find(row => String(row.country_id) === req.query.country_id);
  if (!country) {
    return res.status(400).send('Unknown country. <a href="/systems-by-site">Choose a country</a>');
  }

  const render = editionReport({
    key: 'site',
    path: reportPath,
    title: 'Supercomputers by Site',
    description: 'See how many ranked systems each site hosts. Site IDs distinguish sites with the same name.',
    allowAll: false,
    filters: { country_id: country.country_id },
    extraControls: edition => countryPicker(countries, country, edition),
    results: edition => siteTable(country, edition)
  });
  return render(req, res);
};
