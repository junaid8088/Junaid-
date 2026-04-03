// ── DOM refs ──────────────────────────────────────────────────────────────────
const form            = document.getElementById('requirementsForm');
const applicationSel  = document.getElementById('application');
const substratesGroup = document.getElementById('substratesGroup');
const environmentsGroup = document.getElementById('environmentsGroup');
const performanceGroup  = document.getElementById('performanceGroup');
const submitBtn       = document.getElementById('submitBtn');
const resultsSection  = document.getElementById('resultsSection');
const resultsGrid     = document.getElementById('resultsGrid');
const resultsSubtitle = document.getElementById('resultsSubtitle');
const noResults       = document.getElementById('noResults');
const errorBanner     = document.getElementById('errorBanner');

// ── Load filter options from server ──────────────────────────────────────────
async function loadOptions() {
  try {
    const res = await fetch('/api/options');
    const data = await res.json();

    populateSelect(applicationSel, data.applications || []);
    populateCheckboxes(substratesGroup,   data.substrates   || [], 'substrates');
    populateCheckboxes(environmentsGroup, data.environments || [], 'environments');
    populateCheckboxes(performanceGroup,  data.performance  || [], 'performance');

    if ((data.applications || []).length === 0) {
      showError('Product database is not loaded yet. Please run the PDF extraction script and restart the server.');
    }
  } catch (err) {
    showError('Could not connect to the server. Make sure it is running on port 3000.');
  }
}

function populateSelect(selectEl, options) {
  options.forEach(opt => {
    const el = document.createElement('option');
    el.value = opt;
    el.textContent = capitalize(opt);
    selectEl.appendChild(el);
  });
}

function populateCheckboxes(container, options, name) {
  if (options.length === 0) {
    container.innerHTML = '<span style="color:#999;font-size:0.85rem">No options available</span>';
    return;
  }
  options.forEach(opt => {
    const label = document.createElement('label');
    label.className = 'checkbox-item';
    label.innerHTML = `
      <input type="checkbox" name="${name}" value="${opt}" />
      <span>${capitalize(opt)}</span>
    `;
    container.appendChild(label);
  });
}

// ── Form submit ───────────────────────────────────────────────────────────────
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();
  hideResults();

  const application  = applicationSel.value;
  const substrates   = getChecked('substrates');
  const environments = getChecked('environments');
  const performance  = getChecked('performance');

  if (!application && substrates.length === 0 && environments.length === 0 && performance.length === 0) {
    showError('Please select at least one requirement before searching.');
    return;
  }

  setLoading(true);

  try {
    const res = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ application, substrates, environments, performance }),
    });

    const data = await res.json();

    if (!res.ok) {
      showError(data.error || 'An error occurred. Please try again.');
      return;
    }

    if (data.results && data.results.length > 0) {
      renderResults(data.results);
    } else {
      noResults.classList.remove('hidden');
    }
  } catch (err) {
    showError('Failed to get recommendations. Please check your connection.');
  } finally {
    setLoading(false);
  }
});

// ── Render results ────────────────────────────────────────────────────────────
function renderResults(results) {
  resultsGrid.innerHTML = '';
  resultsSubtitle.textContent = `${results.length} product${results.length !== 1 ? 's' : ''} found, ranked by match`;

  results.forEach((r, i) => {
    const card = buildProductCard(r, i === 0);
    resultsGrid.appendChild(card);
  });

  resultsSection.classList.remove('hidden');
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function buildProductCard({ product, score, matchReasons }, isBest) {
  const card = document.createElement('div');
  card.className = `product-card${isBest ? ' best-match' : ''}`;

  const scoreClass = score >= 70 ? 'high' : score >= 40 ? 'medium' : '';

  const tags = matchReasons.map(({ category, tag }) =>
    `<span class="tag tag-${category}">${capitalize(tag)}</span>`
  ).join('');

  card.innerHTML = `
    ${isBest ? '<span class="best-badge">Best Match</span>' : ''}
    <div class="product-card-header">
      <div class="product-name">${escHtml(product.name)}</div>
      <div class="score-circle ${scoreClass}">
        <span class="score-num">${score}%</span>
        <span class="score-label">match</span>
      </div>
    </div>
    <p class="product-description">${escHtml(product.description || 'No description available.')}</p>
    ${tags ? `<div class="match-tags">${tags}</div>` : ''}
  `;

  return card;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getChecked(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(el => el.value);
}

function capitalize(str) {
  return str.replace(/\b\w/g, c => c.toUpperCase());
}

function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function setLoading(state) {
  submitBtn.disabled = state;
  submitBtn.classList.toggle('loading', state);
  submitBtn.textContent = state ? 'Searching…' : 'Find Best Products';
}

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.classList.remove('hidden');
}

function clearError() {
  errorBanner.classList.add('hidden');
}

function hideResults() {
  resultsSection.classList.add('hidden');
  noResults.classList.add('hidden');
}

// ── Init ──────────────────────────────────────────────────────────────────────
loadOptions();
