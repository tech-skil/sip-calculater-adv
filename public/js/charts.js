/**
 * charts.js — Two-colour SVG donut chart
 *
 * Uses two overlapping circles with stroke-dasharray/dashoffset:
 * - Blue circle: invested portion (from 0 to investedDash)
 * - Green circle: returns portion (from investedDash to circumference)
 *   achieved with stroke-dashoffset = -(investedDash)
 *
 * Both circles are in an SVG rotated -90deg, so arcs start from 12 o'clock.
 */

const CIRCUMFERENCE = 2 * Math.PI * 40; // 251.327...

function updateDonutChart(investedArcId, returnsArcId, investedPctId, returnsPctId, returnsPctLegId, totalValue, totalInvested) {
  const investedArc = document.getElementById(investedArcId);
  const returnsArc = document.getElementById(returnsArcId);
  const returnsPctEl = document.getElementById(returnsPctId);
  const investedPctEl = document.getElementById(investedPctId);
  const returnsPctLegEl = document.getElementById(returnsPctLegId);
  
  if (!investedArc || !returnsArc || totalValue <= 0) return;
  
  const investedPct = (totalInvested / totalValue) * 100;
  const returnsPct = 100 - investedPct;
  
  const investedDash = (investedPct / 100) * CIRCUMFERENCE;
  const returnsDash = (returnsPct / 100) * CIRCUMFERENCE;
  
  // Blue arc: covers invested portion from start (dashoffset 0)
  investedArc.setAttribute('stroke-dasharray', `${investedDash.toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`);
  investedArc.setAttribute('stroke-dashoffset', '0');
  
  // Green arc: covers returns portion, starting AFTER invested portion
  // Negative dashoffset shifts the pattern forward by investedDash units
  returnsArc.setAttribute('stroke-dasharray', `${returnsDash.toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`);
  returnsArc.setAttribute('stroke-dashoffset', (-investedDash).toFixed(2));
  
  // Update labels
  if (returnsPctEl) returnsPctEl.textContent = returnsPct.toFixed(1) + '%';
  if (investedPctEl) investedPctEl.textContent = investedPct.toFixed(1) + '%';
  if (returnsPctLegEl) returnsPctLegEl.textContent = returnsPct.toFixed(1) + '%';
}
