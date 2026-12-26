module.exports = function rankChange(movement) {
  if (movement === null) return '<span title="No rank in the preceding edition">N/A</span>';
  if (movement === 0) return '<span title="Unchanged">—</span>';
  return movement > 0
    ? `<span class="gain">↑ ${movement}</span>`
    : `<span class="loss">↓ ${Math.abs(movement)}</span>`;
};
