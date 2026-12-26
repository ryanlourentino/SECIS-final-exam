const fs = require('node:fs');
const path = require('node:path');

const template = fs.readFileSync(path.join(__dirname, './public/index.html'), 'utf8');

function escapeText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function sendReport(req, res, report, controls, results) {
  const panel = `<div id="report" class="${report.key}-page" hx-target="#report" hx-swap="outerHTML" hx-sync="body:replace">
    <header class="report-header">
      <div class="report-intro">
        <h1>${report.title}</h1>
        ${report.description ? `<p>${report.description}</p>` : ''}
      </div>
      ${controls}
    </header>
    <div id="results" aria-live="polite">${results}</div>
  </div>`;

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
}

module.exports = { sendReport, escapeText };
