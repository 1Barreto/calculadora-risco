/* ==========================================================================
   Painel de Risco — Core Logic & Enlarged Risk × Stop Matrix
   ========================================================================== */

const STORAGE_KEY = 'painel_risco_v2';
const LEGACY_KEY = 'painel_risco_v1';

const DEFAULT_STOPS = [0.2, 0.3, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 5.0];
const DEFAULT_RISK_PCTS = [0.5, 1.0, 1.5, 2.0, 3.0, 5.0];
const DEFAULT_RISK_USDS = [5, 10, 20, 30, 50, 100];

const DEFAULT_STATE = {
  mode: 'risk', // 'risk' (Risco Fixo $) | 'position' (Posição Fixa $)
  contractType: 'linear', // 'linear' | 'inverse-long' | 'inverse-short'
  currency: 'USD', // 'USD' | 'BRL'
  theme: 'obsidian', // 'obsidian' | 'carbon' | 'minimal'
  account: 1000,
  riskUsd: 20,
  stopPct: 0.5,
  fixedPosition: 4000,
  feePerSidePct: 0, // % per side (round-trip = 2x)
  stops: [...DEFAULT_STOPS],
  riskPcts: [...DEFAULT_RISK_PCTS],
  riskUsds: [...DEFAULT_RISK_USDS],
  activeTab: 'heatmap', // 'heatmap' | 'quick-table'
  matrixScale: 'pct', // 'pct' (% da conta) | 'usd' ($ fixo)
};

let state = loadState();
let lastFixedStop = state.stops.find(s => Math.abs(s - state.stopPct) < 0.005) || state.stops[0] || 0.5;

function isTempStop() {
  if (state.mode !== 'risk' || !Number.isFinite(state.stopPct) || state.stopPct <= 0) return false;
  return !state.stops.some(s => Math.abs(s - state.stopPct) < 0.005);
}

// DOM Cache
const els = {
  appShell: document.getElementById('appShell'),
  sidebar: document.getElementById('sidebar'),
  sidebarOverlay: document.getElementById('sidebarOverlay'),
  collapseSidebarBtn: document.getElementById('collapseSidebarBtn'),
  expandSidebarBtn: document.getElementById('expandSidebarBtn'),
  mobileMenuBtn: document.getElementById('mobileMenuBtn'),

  greetingText: document.getElementById('greetingText'),
  currentDate: document.getElementById('currentDate'),

  // Navigation pages
  navPageCalc: document.getElementById('navPageCalc'),
  navPagePortfolio: document.getElementById('navPagePortfolio'),
  navPageCalendar: document.getElementById('navPageCalendar'),
  viewCalculator: document.getElementById('viewCalculator'),
  viewPortfolio: document.getElementById('viewPortfolio'),
  viewCalendar: document.getElementById('viewCalendar'),
  quickLogTradeBtn: document.getElementById('quickLogTradeBtn'),

  navModeRisk: document.getElementById('navModeRisk'),
  navModePosition: document.getElementById('navModePosition'),
  breadcrumbMode: document.getElementById('breadcrumbMode'),
  breadcrumbSub: document.getElementById('breadcrumbSub'),

  topbarRiskBadge: document.getElementById('topbarRiskBadge'),
  riskStepDown: document.getElementById('riskStepDown'),
  riskStepUp: document.getElementById('riskStepUp'),

  accountInput: document.getElementById('accountInput'),
  riskUsdInput: document.getElementById('riskUsdInput'),
  riskPctInput: document.getElementById('riskPctInput'),
  stopPctInput: document.getElementById('stopPctInput'),
  fixedPositionInput: document.getElementById('fixedPositionInput'),

  stopInputGroup: document.getElementById('stopInputGroup'),
  positionInputGroup: document.getElementById('positionInputGroup'),

  contractHint: document.getElementById('contractHint'),
  themeHint: document.getElementById('themeHint'),
  feeInput: document.getElementById('feeInput'),
  feeRoundtripHint: document.getElementById('feeRoundtripHint'),
  resetBtn: document.getElementById('resetBtn'),

  // Inline Summary Bar
  sumLabel: document.getElementById('sumLabel'),
  sumValue: document.getElementById('sumValue'),
  sumLev: document.getElementById('sumLev'),
  sumDetail: document.getElementById('sumDetail'),
  copySummaryBtn: document.getElementById('copySummaryBtn'),

  // Tables & Matrix
  tabHeatmap: document.getElementById('tabHeatmap'),
  tabInvLong: document.getElementById('tabInvLong'),
  tabInvShort: document.getElementById('tabInvShort'),
  tabQuickTable: document.getElementById('tabQuickTable'),
  panelHeatmap: document.getElementById('panelHeatmap'),
  panelQuickTable: document.getElementById('panelQuickTable'),
  matrixScaleToggle: document.getElementById('matrixScaleToggle'),
  matrixScaleUsdBtn: document.getElementById('matrixScaleUsdBtn'),
  heatmapTable: document.getElementById('heatmapTable'),
  heatmapHead: document.getElementById('heatmapHead'),
  heatmapBody: document.getElementById('heatmapBody'),
  quickTableHead: document.getElementById('quickTableHead'),
  quickTableBody: document.getElementById('quickTableBody'),
  addRiskForm: document.getElementById('addRiskForm'),
  customRiskInput: document.getElementById('customRiskInput'),
  addStopForm: document.getElementById('addStopForm'),
  customStopInput: document.getElementById('customStopInput'),
  riskPresetList: document.getElementById('riskPresetList'),

  toast: document.getElementById('toast'),
};

/* ==========================================================================
   Persistence & Formatting
   ========================================================================== */

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        stops: Array.isArray(parsed.stops) && parsed.stops.length > 0
          ? parsed.stops.map(Number).filter(n => n > 0 && n <= 100).sort((a, b) => a - b)
          : [...DEFAULT_STOPS],
        riskPcts: Array.isArray(parsed.riskPcts) && parsed.riskPcts.length > 0
          ? parsed.riskPcts.map(Number).filter(n => n > 0 && n <= 50).sort((a, b) => a - b)
          : [...DEFAULT_RISK_PCTS],
        riskUsds: Array.isArray(parsed.riskUsds) && parsed.riskUsds.length > 0
          ? parsed.riskUsds.map(Number).filter(n => n > 0).sort((a, b) => a - b)
          : [...DEFAULT_RISK_USDS],
      };
    }
    // Migrate user's numeric inputs from v1 while defaulting to the new Matrix view
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      return {
        ...DEFAULT_STATE,
        mode: legacy.mode || DEFAULT_STATE.mode,
        currency: legacy.currency || DEFAULT_STATE.currency,
        account: Number(legacy.account) || DEFAULT_STATE.account,
        riskUsd: Number(legacy.riskUsd) || DEFAULT_STATE.riskUsd,
        stopPct: Number(legacy.stopPct) || DEFAULT_STATE.stopPct,
        fixedPosition: Number(legacy.fixedPosition) || DEFAULT_STATE.fixedPosition,
        feePerSidePct: Number(legacy.feePerSidePct) || 0,
        stops: Array.isArray(legacy.stops) && legacy.stops.length > 0
          ? legacy.stops.map(Number).filter(n => n > 0 && n <= 100).sort((a, b) => a - b)
          : [...DEFAULT_STOPS],
        activeTab: 'heatmap',
        matrixScale: 'pct',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_STATE, stops: [...DEFAULT_STOPS] };
}

function saveState() {
  try {
    // Never persist a temporary/broken stop to localStorage
    const toSave = {
      ...state,
      stopPct: isTempStop() ? lastFixedStop : state.stopPct,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // Ignore storage quota errors
  }
}

function currencySymbol() {
  return state.currency === 'BRL' ? 'R$' : '$';
}

function formatMoney(val, decimals = 2) {
  if (!Number.isFinite(val)) return `${currencySymbol()}0.00`;
  const locale = state.currency === 'BRL' ? 'pt-BR' : 'en-US';
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${val < 0 ? '-' : ''}${currencySymbol()}${formatted}`;
}

function formatMoneyCompact(val) {
  if (!Number.isFinite(val)) return `${currencySymbol()}0`;
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  const sym = currencySymbol();
  const locale = state.currency === 'BRL' ? 'pt-BR' : 'en-US';
  if (abs >= 1_000_000) return `${sign}${sym}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 100_000) return `${sign}${sym}${(abs / 1_000).toFixed(0)}k`;
  if (abs >= 10_000) return `${sign}${sym}${(abs / 1_000).toFixed(1)}k`;
  if (abs >= 1_000) return `${sign}${sym}${Math.round(abs).toLocaleString(locale)}`;
  return `${sign}${sym}${abs.toFixed(abs < 10 ? 2 : 0)}`;
}

function formatPct(val, decimals = 2) {
  if (!Number.isFinite(val)) return '0%';
  return `${val.toFixed(decimals)}%`;
}

function formatStopLabel(stop) {
  return `${Number(stop.toFixed(2))}%`;
}

/* ==========================================================================
   Math Engine
   ========================================================================== */

function getEffectiveStopDecimal(stopPct) {
  const s = stopPct / 100;
  const f = (state.feePerSidePct || 0) / 100;
  if (state.contractType === 'inverse-long') {
    const denom = Math.max(0.01, 1 - s);
    return (s / denom) + f + (f / denom);
  }
  if (state.contractType === 'inverse-short') {
    const denom = 1 + s;
    return (s / denom) + f + (f / denom);
  }
  return s + f * 2;
}

function calcPositionForStop(riskUsd, stopPct) {
  const denom = getEffectiveStopDecimal(stopPct);
  if (denom <= 0 || riskUsd <= 0) return 0;
  return riskUsd / denom;
}

function calcLossForPosition(positionUsd, stopPct) {
  const factor = getEffectiveStopDecimal(stopPct);
  if (positionUsd <= 0 || factor <= 0) return 0;
  return positionUsd * factor;
}

function calcMaxStopForPosition(riskUsd, positionUsd) {
  if (positionUsd <= 0 || riskUsd <= 0) return 0;
  const target = riskUsd / positionUsd;
  const f = (state.feePerSidePct || 0) / 100;

  if (state.contractType === 'inverse-long') {
    const k = target - f;
    if (k <= f) return 0;
    return ((k - f) / (1 + k)) * 100;
  }
  if (state.contractType === 'inverse-short') {
    const k = target - f;
    if (k <= f) return 0;
    if (k >= 1) return 100;
    return ((k - f) / (1 - k)) * 100;
  }
  return Math.max(0, (target - 2 * f) * 100);
}

function getLeverageClass(lev) {
  if (lev <= 5) return { cls: 'lev-safe', label: 'Conservador' };
  if (lev <= 15) return { cls: 'lev-warn', label: 'Moderado' };
  return { cls: 'lev-high', label: 'Alto' };
}

function getRiskHealth(riskPct) {
  if (riskPct <= 1.5) return { cls: '', label: 'Conservador', color: 'var(--emerald)' };
  if (riskPct <= 3.0) return { cls: 'warn', label: 'Moderado', color: 'var(--amber)' };
  return { cls: 'danger', label: 'Agressivo', color: 'var(--coral)' };
}

/* ==========================================================================
   Greeting & Date
   ========================================================================== */

function updateGreeting() {
  const now = new Date();
  const h = now.getHours();
  let greeting = 'Boa noite';
  if (h >= 5 && h < 12) greeting = 'Bom dia';
  else if (h >= 12 && h < 18) greeting = 'Boa tarde';

  els.greetingText.innerHTML = `${greeting},<br />Rafael`;

  const dateStr = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  els.currentDate.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
}

/* ==========================================================================
   Input & Mode Sync
   ========================================================================== */

function syncInputsFromState(skipActiveEl = false) {
  const active = document.activeElement;
  const riskPct = state.account > 0 ? (state.riskUsd / state.account) * 100 : 0;

  if (!skipActiveEl || active !== els.accountInput) {
    els.accountInput.value = Number(state.account.toFixed(2));
  }
  if (!skipActiveEl || active !== els.riskUsdInput) {
    els.riskUsdInput.value = Number(state.riskUsd.toFixed(2));
  }
  if (!skipActiveEl || active !== els.riskPctInput) {
    els.riskPctInput.value = Number(riskPct.toFixed(2));
  }
  if (!skipActiveEl || active !== els.stopPctInput) {
    els.stopPctInput.value = Number(state.stopPct.toFixed(2));
  }
  if (!skipActiveEl || active !== els.fixedPositionInput) {
    els.fixedPositionInput.value = Number(state.fixedPosition.toFixed(2));
  }
  if (!skipActiveEl || active !== els.feeInput) {
    els.feeInput.value = Number((state.feePerSidePct || 0).toFixed(4));
  }

  const sym = currencySymbol();
  document.querySelectorAll('[data-currency-symbol]').forEach(el => {
    el.textContent = sym;
  });

  els.matrixScaleUsdBtn.textContent = `${sym} fixo`;
  if (els.customRiskInput) {
    els.customRiskInput.placeholder = state.matrixScale === 'usd' ? `+ Risco ${sym}` : '+ Risco %';
  }

  document.querySelectorAll('#accountChips .chip').forEach(btn => {
    const val = Number(btn.dataset.account);
    btn.textContent = val >= 1000 ? `${sym}${val / 1000}k` : `${sym}${val}`;
    btn.classList.toggle('active', Math.abs(state.account - val) < 0.01);
  });

  document.querySelectorAll('#riskUsdChips .chip').forEach(btn => {
    const val = Number(btn.dataset.riskUsd);
    btn.textContent = `${sym}${val}`;
    btn.classList.toggle('active', Math.abs(state.riskUsd - val) < 0.01);
  });

  document.querySelectorAll('#stopChips .chip').forEach(btn => {
    const val = Number(btn.dataset.stop);
    btn.classList.toggle('active', Math.abs(state.stopPct - val) < 0.001);
  });

  document.querySelectorAll('#positionChips .chip').forEach(btn => {
    const mult = Number(btn.dataset.posMult);
    const target = state.account * mult;
    btn.classList.toggle('active', Math.abs(state.fixedPosition - target) < 0.5);
  });

  renderSidebarRiskPresets(riskPct);

  document.querySelectorAll('#feeChips .micro-chip').forEach(btn => {
    const fee = Number(btn.dataset.fee);
    btn.classList.toggle('active', Math.abs((state.feePerSidePct || 0) - fee) < 0.0001);
  });

  document.querySelectorAll('.seg-btn[data-currency]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.currency === state.currency);
  });

  const activeTheme = ['obsidian', 'carbon', 'minimal'].includes(state.theme) ? state.theme : 'obsidian';
  document.documentElement.dataset.theme = activeTheme;
  document.querySelectorAll('#themeToggle .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === activeTheme);
  });
  if (els.themeHint) {
    const names = { obsidian: 'Obsidian Violet', carbon: 'Carbon Emerald', minimal: 'Midnight Minimal' };
    els.themeHint.textContent = names[activeTheme] || 'Obsidian';
  }

  document.querySelectorAll('#contractToggle .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.contract === state.contractType);
  });

  if (els.contractHint) {
    els.contractHint.textContent = state.contractType === 'inverse-long'
      ? 'Coin-M Long'
      : state.contractType === 'inverse-short'
        ? 'Coin-M Short'
        : 'USDT';
  }

  document.querySelectorAll('#matrixScaleToggle .scale-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.matrixScale === state.matrixScale);
  });

  const roundTrip = (state.feePerSidePct || 0) * 2;
  const roundTripLabel = roundTrip === 0 ? '0.00' : Number(roundTrip.toFixed(4)).toString();
  els.feeRoundtripHint.textContent = `${roundTripLabel}% ida+volta`;
}

function renderModeUI() {
  const isRisk = state.mode === 'risk';
  els.navModeRisk.classList.toggle('active', isRisk);
  els.navModePosition.classList.toggle('active', !isRisk);

  els.stopInputGroup.classList.toggle('hidden', !isRisk);
  els.positionInputGroup.classList.toggle('hidden', isRisk);

  els.breadcrumbMode.textContent = isRisk ? 'Risco Fixo' : 'Posição Fixa';
  els.breadcrumbSub.textContent = isRisk
    ? 'Defina o risco em dólar e veja o tamanho da posição por stop'
    : 'Defina a posição e veja o stop máximo e a perda em cada distância';
}

/* ==========================================================================
   Inline Summary Bar (replaces 6 KPI cards for a cleaner, faster layout)
   ========================================================================== */

function renderSummaryBar() {
  const account = Math.max(state.account, 0.01);
  const riskUsd = Math.max(state.riskUsd, 0);
  const riskPct = (riskUsd / account) * 100;
  const roundTripFee = (state.feePerSidePct || 0) * 2;

  els.topbarRiskBadge.textContent = `${riskPct.toFixed(1)}%`;

  if (state.mode === 'risk') {
    const stopPct = Math.max(state.stopPct, 0.01);
    const pos = calcPositionForStop(riskUsd, stopPct);
    const lev = pos / account;
    const feeCost = pos * (roundTripFee / 100);
    const feeNote = roundTripFee > 0 ? ` (taxa ${formatMoney(feeCost, 2)})` : '';

    const contractTag = state.contractType === 'inverse-long'
      ? ' · Inv. Long'
      : state.contractType === 'inverse-short'
        ? ' · Inv. Short'
        : '';

    els.sumLabel.textContent = state.contractType === 'linear' ? 'Posição' : 'Contratos';
    els.sumValue.textContent = formatMoney(pos, 2);
    els.sumValue.dataset.copyVal = pos.toFixed(2);
    els.sumLev.textContent = `${lev.toFixed(2)}x`;
    els.sumDetail.textContent = `Stop ${formatPct(stopPct, 2)} · Perda ${formatMoney(-riskUsd, 2)}${feeNote}${contractTag}`;
  } else {
    const pos = Math.max(state.fixedPosition, 1);
    const maxStop = calcMaxStopForPosition(riskUsd, pos);
    const lev = pos / account;

    els.sumLabel.textContent = 'Stop máx.';
    els.sumValue.textContent = formatPct(maxStop, 2);
    els.sumValue.dataset.copyVal = maxStop.toFixed(2);
    els.sumLev.textContent = `${lev.toFixed(2)}x`;
    els.sumDetail.textContent = `Posição ${formatMoney(pos, 0)} · Risco ${formatMoney(-riskUsd, 2)}`;
  }
}

/* ==========================================================================
   Enlarged Risk × Stop Heatmap Matrix (Default Hero View)
   ========================================================================== */

function getRiskPresetLabel(pct) {
  if (pct <= 0.5) return 'Conservador';
  if (pct <= 1.0) return 'Padrão';
  if (pct <= 2.0) return 'Moderado';
  return 'Agressivo';
}

function renderSidebarRiskPresets(currentRiskPct) {
  if (!els.riskPresetList) return;
  els.riskPresetList.innerHTML = state.riskPcts.map(pct => {
    const dotCls = pct <= 1.0 ? 'dot-emerald' : pct <= 2.0 ? 'dot-amber' : 'dot-coral';
    const isActive = Math.abs(currentRiskPct - pct) < 0.04;
    const pctStr = `${Number(pct.toFixed(2))}%`;
    return `
      <button type="button" class="preset-row ${isActive ? 'active' : ''}" data-risk-pct="${pct}">
        <span class="preset-dot ${dotCls}"></span>
        <span class="preset-name">${getRiskPresetLabel(pct)}</span>
        <span class="preset-val">${pctStr}</span>
      </button>
    `;
  }).join('');

  els.riskPresetList.querySelectorAll('.preset-row').forEach(btn => {
    btn.addEventListener('click', () => {
      const pct = Number(btn.dataset.riskPct);
      state.riskUsd = (state.account * pct) / 100;
      els.appShell.classList.remove('mobile-open');
      saveState();
      renderAll();
    });
  });
}

function getMatrixRows(account) {
  const currentRiskUsd = Math.max(state.riskUsd, 0.01);
  const currentRiskPct = (currentRiskUsd / account) * 100;

  if (state.matrixScale === 'usd') {
    const baseUsd = state.riskUsds;
    const hasCurrent = baseUsd.some(u => Math.abs(u - currentRiskUsd) < 0.25);
    const items = baseUsd.map(u => ({ val: u, isPreset: true }));
    if (!hasCurrent) items.push({ val: Number(currentRiskUsd.toFixed(2)), isPreset: false });
    items.sort((a, b) => a.val - b.val);
    return items.map(item => ({
      riskVal: item.val,
      pct: (item.val / account) * 100,
      presetVal: item.val,
      isPreset: item.isPreset,
      isCurrent: Math.abs(item.val - currentRiskUsd) < 0.25,
    }));
  }

  // Default: % of account
  const basePcts = state.riskPcts;
  const hasCurrent = basePcts.some(p => Math.abs(p - currentRiskPct) < 0.04);
  const items = basePcts.map(p => ({ val: p, isPreset: true }));
  if (!hasCurrent) items.push({ val: Number(currentRiskPct.toFixed(2)), isPreset: false });
  items.sort((a, b) => a.val - b.val);
  return items.map(item => ({
    riskVal: (account * item.val) / 100,
    pct: item.val,
    presetVal: item.val,
    isPreset: item.isPreset,
    isCurrent: Math.abs(item.val - currentRiskPct) < 0.04,
  }));
}

function renderHeatmap() {
  const account = Math.max(state.account, 0.01);
  const rows = getMatrixRows(account);

  const themePalettes = {
    obsidian: [
      { dot: '#4CAF50', rgb: '27, 94, 32' },
      { dot: '#26A69A', rgb: '0, 105, 92' },
      { dot: '#29B6F6', rgb: '21, 101, 192' },
      { dot: '#7E57C2', rgb: '69, 39, 160' },
      { dot: '#9575CD', rgb: '81, 45, 168' },
      { dot: '#BA68C8', rgb: '106, 27, 154' },
    ],
    carbon: [
      { dot: '#4CAF50', rgb: '27, 94, 32' },
      { dot: '#66BB6A', rgb: '46, 125, 50' },
      { dot: '#26A69A', rgb: '0, 105, 92' },
      { dot: '#78909C', rgb: '55, 71, 79' },
      { dot: '#9575CD', rgb: '81, 45, 168' },
      { dot: '#7E57C2', rgb: '69, 39, 160' },
    ],
    minimal: [
      { dot: '#4CAF50', rgb: '27, 94, 32' },
      { dot: '#4CAF50', rgb: '27, 94, 32' },
      { dot: '#8A8E9E', rgb: '42, 46, 63' },
      { dot: '#8A8E9E', rgb: '42, 46, 63' },
      { dot: '#9575CD', rgb: '81, 45, 168' },
      { dot: '#9575CD', rgb: '81, 45, 168' },
    ],
  };
  const rowPalettes = themePalettes[state.theme] || themePalettes.obsidian;

  const hasTemp = isTempStop();
  const displayCols = [
    ...(hasTemp ? [{ stop: state.stopPct, temp: true }] : []),
    ...state.stops.map(s => ({ stop: s, temp: false })),
  ];

  // Header (temp column first when active, then fixed clickable/editable/removable stops)
  els.heatmapHead.innerHTML = `
    <tr>
      <th>Risco (${currencySymbol()} / %)</th>
      ${displayCols.map((col, cIdx) => {
        const s = col.stop;
        const isActiveCol = Math.abs(s - state.stopPct) < 0.001;
        if (col.temp) {
          return `
            <th class="col-clickable col-temp" data-col="${cIdx}" data-temp-col="true" title="Stop temporário (não salvo na tabela) · Clique no × ou em outro stop para fechar">
              <span class="th-stop-wrap">
                <span class="th-stop-label">${formatStopLabel(s)}</span>
                <span class="temp-tag">temp</span>
              </span>
              <button type="button" class="th-stop-remove" data-dismiss-temp="true" aria-label="Fechar stop temporário" title="Fechar stop temporário">×</button>
            </th>
          `;
        }
        return `
          <th class="col-clickable ${isActiveCol ? 'col-active' : ''}" data-col="${cIdx}" data-select-stop="${s}" title="Clique: selecionar · Duplo clique: editar · ×: remover">
            <span class="th-stop-wrap">
              <span class="th-stop-label">${formatStopLabel(s)}</span>
            </span>
            <button type="button" class="th-stop-remove" data-hm-remove-stop="${s}" aria-label="Remover stop ${formatStopLabel(s)}" title="Remover stop ${formatStopLabel(s)}">×</button>
          </th>
        `;
      }).join('')}
      <th>1x Spot</th>
    </tr>
  `;

  // Body
  els.heatmapBody.innerHTML = rows.map((row, rIdx) => {
    const pal = rowPalettes[rIdx % rowPalettes.length];
    const spotStop = calcMaxStopForPosition(row.riskVal, account);
    const usdDisplay = row.riskVal < 10 && row.riskVal % 1 !== 0
      ? formatMoney(row.riskVal, 2)
      : formatMoney(row.riskVal, 0);
    const pctDisplay = `${Number(row.pct.toFixed(row.pct < 1 ? 2 : 1))}%`;

    const cells = displayCols.map((col, cIdx) => {
      const s = col.stop;
      const pos = calcPositionForStop(row.riskVal, s);
      const lev = pos / account;
      const isActiveCol = Math.abs(s - state.stopPct) < 0.001;
      const isTarget = row.isCurrent && isActiveCol;

      // Subtle intensity scaling by leverage
      const alpha = Math.min(0.50, Math.max(0.16, 0.16 + (Math.min(lev, 25) / 25) * 0.34));
      const levClass = lev > 20 ? 'lev-high-txt' : lev > 10 ? 'lev-warn-txt' : '';
      const levText = lev >= 10 ? `${lev.toFixed(1)}x` : `${lev.toFixed(2)}x`;
      const cellBg = col.temp
        ? `rgba(56, 189, 248, ${(Math.min(0.32, Math.max(0.12, alpha * 0.55))).toFixed(2)})`
        : `rgba(${pal.rgb}, ${alpha.toFixed(2)})`;

      const classes = [
        'hm-cell',
        col.temp ? 'hm-cell-temp' : '',
        isActiveCol ? 'hm-col-current' : '',
        isTarget ? 'hm-target-cell' : '',
      ].filter(Boolean).join(' ');

      return `
        <td class="${classes}"
            data-row="${rIdx}"
            data-col="${cIdx}"
            style="background:${cellBg}"
            data-hm-copy="${pos.toFixed(2)}"
            data-hm-stop="${s}"
            data-hm-risk="${row.riskVal.toFixed(2)}"
            data-hm-info="Risco ${usdDisplay} · Stop ${formatStopLabel(s)} (${levText})"
            title="Posição: ${formatMoney(pos, 2)} | Alavancagem: ${levText} | Clique para copiar">
          <div class="hm-cell-inner">
            <span class="hm-pos">${formatMoneyCompact(pos)}</span>
            <span class="hm-lev ${levClass}">${levText}</span>
          </div>
        </td>
      `;
    }).join('');

    return `
      <tr class="${row.isCurrent ? 'hm-row-current' : ''}" data-row="${rIdx}">
        <td class="hm-label-cell"
            data-select-risk="${row.riskVal.toFixed(2)}"
            data-preset-val="${row.presetVal}"
            data-is-preset="${row.isPreset ? 'true' : 'false'}"
            title="${row.isPreset ? 'Clique: selecionar · Duplo clique: editar · ×: remover' : 'Risco atual (não salvo nos presets)'}">
          <span class="hm-row-label">
            <span class="stop-dot" style="background:${pal.dot}"></span>
            <span class="hm-usd">${usdDisplay}</span>
            <span class="hm-pct-pill">${pctDisplay}</span>
          </span>
          ${row.isPreset ? `<button type="button" class="row-risk-remove" data-hm-remove-risk="${row.presetVal}" aria-label="Remover risco ${pctDisplay}" title="Remover preset de risco">×</button>` : ''}
        </td>
        ${cells}
        <td class="hm-spot-cell">${formatPct(spotStop, 2)}</td>
      </tr>
    `;
  }).join('');

  // Dismiss temporary stop column
  els.heatmapHead.querySelectorAll('[data-dismiss-temp]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      state.stopPct = lastFixedStop;
      saveState();
      renderAll();
    });
  });

  // Bind column header clicks (select), double-clicks (inline edit), and × (remove)
  els.heatmapHead.querySelectorAll('[data-select-stop]').forEach(th => {
    const oldStop = Number(th.dataset.selectStop);

    th.addEventListener('click', e => {
      if (e.target.closest('.th-stop-remove') || e.target.closest('.th-stop-edit-input')) return;
      state.stopPct = oldStop;
      lastFixedStop = oldStop;
      saveState();
      renderAll();
    });

    th.addEventListener('dblclick', e => {
      if (e.target.closest('.th-stop-remove')) return;
      e.stopPropagation();
      const wrap = th.querySelector('.th-stop-wrap');
      if (!wrap || wrap.querySelector('input')) return;

      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'th-stop-edit-input';
      input.min = '0.05';
      input.max = '50';
      input.step = 'any';
      input.value = String(oldStop);
      input.setAttribute('aria-label', `Editar stop ${formatStopLabel(oldStop)}`);

      wrap.innerHTML = '';
      wrap.appendChild(input);
      input.focus();
      input.select();

      let finished = false;
      const commit = () => {
        if (finished) return;
        finished = true;
        const val = parseFloat(input.value);
        if (!Number.isFinite(val) || val < 0.05 || val > 50) {
          renderHeatmap();
          return;
        }
        const rounded = Number(val.toFixed(2));
        if (Math.abs(rounded - oldStop) < 0.005) {
          renderHeatmap();
          return;
        }
        const nextStops = state.stops.filter(s => Math.abs(s - oldStop) > 0.0001 && Math.abs(s - rounded) > 0.0001);
        nextStops.push(rounded);
        state.stops = nextStops.sort((a, b) => a - b);
        if (Math.abs(state.stopPct - oldStop) < 0.001) {
          state.stopPct = rounded;
        }
        saveState();
        renderAll();
        showToast(`Stop atualizado para ${formatStopLabel(rounded)}.`);
      };

      input.addEventListener('keydown', ev => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commit();
        } else if (ev.key === 'Escape') {
          finished = true;
          renderHeatmap();
        }
      });
      input.addEventListener('blur', commit);
    });
  });

  els.heatmapHead.querySelectorAll('[data-hm-remove-stop]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (state.stops.length <= 1) {
        showToast('Mantenha pelo menos 1 distância de stop.');
        return;
      }
      const target = Number(btn.dataset.hmRemoveStop);
      state.stops = state.stops.filter(s => Math.abs(s - target) > 0.0001);
      if (Math.abs(state.stopPct - target) < 0.001 && state.stops.length > 0) {
        state.stopPct = state.stops[0];
      }
      saveState();
      renderAll();
      showToast(`Stop ${formatStopLabel(target)} removido.`);
    });
  });

  // Bind left label cell click (select), double-click (inline edit), and × (remove)
  els.heatmapBody.querySelectorAll('[data-select-risk]').forEach(td => {
    td.addEventListener('click', e => {
      if (e.target.closest('.row-risk-remove') || e.target.closest('.row-risk-edit-input')) return;
      state.riskUsd = Number(td.dataset.selectRisk);
      saveState();
      renderAll();
    });

    if (td.dataset.isPreset === 'true') {
      td.addEventListener('dblclick', e => {
        if (e.target.closest('.row-risk-remove')) return;
        e.stopPropagation();
        const label = td.querySelector('.hm-row-label');
        if (!label || td.querySelector('input')) return;

        const oldVal = Number(td.dataset.presetVal);
        const isUsd = state.matrixScale === 'usd';
        const input = document.createElement('input');
        input.type = 'number';
        input.className = 'row-risk-edit-input';
        input.min = '0.01';
        if (!isUsd) input.max = '50';
        input.step = 'any';
        input.value = String(oldVal);

        label.innerHTML = '';
        label.appendChild(input);
        input.focus();
        input.select();

        let done = false;
        const commit = () => {
          if (done) return;
          done = true;
          const val = parseFloat(input.value);
          if (!Number.isFinite(val) || val <= 0 || (!isUsd && val > 50)) {
            renderHeatmap();
            return;
          }
          const rounded = Number(val.toFixed(2));
          if (Math.abs(rounded - oldVal) < 0.005) {
            renderHeatmap();
            return;
          }
          if (isUsd) {
            const next = state.riskUsds.filter(u => Math.abs(u - oldVal) > 0.005 && Math.abs(u - rounded) > 0.005);
            next.push(rounded);
            state.riskUsds = next.sort((a, b) => a - b);
            state.riskUsd = rounded;
          } else {
            const next = state.riskPcts.filter(p => Math.abs(p - oldVal) > 0.005 && Math.abs(p - rounded) > 0.005);
            next.push(rounded);
            state.riskPcts = next.sort((a, b) => a - b);
            state.riskUsd = (state.account * rounded) / 100;
          }
          saveState();
          renderAll();
          showToast(`Preset de risco atualizado para ${isUsd ? formatMoney(rounded, 0) : `${rounded}%`}.`);
        };

        input.addEventListener('keydown', ev => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            commit();
          } else if (ev.key === 'Escape') {
            done = true;
            renderHeatmap();
          }
        });
        input.addEventListener('blur', commit);
      });
    }
  });

  els.heatmapBody.querySelectorAll('[data-hm-remove-risk]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const target = Number(btn.dataset.hmRemoveRisk);
      const isUsd = state.matrixScale === 'usd';
      const list = isUsd ? state.riskUsds : state.riskPcts;
      if (list.length <= 1) {
        showToast('Mantenha pelo menos 1 preset de risco.');
        return;
      }
      if (isUsd) {
        state.riskUsds = state.riskUsds.filter(u => Math.abs(u - target) > 0.005);
      } else {
        state.riskPcts = state.riskPcts.filter(p => Math.abs(p - target) > 0.005);
      }
      saveState();
      renderAll();
      showToast(`Preset ${isUsd ? formatMoney(target, 0) : `${target}%`} removido.`);
    });
  });

  // Bind cell click (copy + flash) & hover crosshair
  els.heatmapBody.querySelectorAll('.hm-cell').forEach(cell => {
    cell.addEventListener('click', () => {
      const val = cell.dataset.hmCopy;
      cell.classList.remove('hm-copied');
      void cell.offsetWidth; // trigger reflow for animation replay
      cell.classList.add('hm-copied');
      setTimeout(() => cell.classList.remove('hm-copied'), 600);
      copyText(val, `Posição ${formatMoney(Number(val), 2)} copiada! (${cell.dataset.hmInfo})`);
    });

    cell.addEventListener('mouseenter', () => {
      const r = cell.dataset.row;
      const c = cell.dataset.col;
      clearCrosshair();
      const tr = els.heatmapBody.querySelector(`tr[data-row="${r}"]`);
      if (tr) tr.classList.add('hm-hover-row');
      els.heatmapTable.querySelectorAll(`[data-col="${c}"]`).forEach(el => {
        el.classList.add('hm-hover-col');
      });
    });
  });

  els.heatmapTable.onmouseleave = clearCrosshair;
}

function clearCrosshair() {
  els.heatmapTable.querySelectorAll('.hm-hover-row').forEach(el => el.classList.remove('hm-hover-row'));
  els.heatmapTable.querySelectorAll('.hm-hover-col').forEach(el => el.classList.remove('hm-hover-col'));
}

/* ==========================================================================
   Detailed Stop Table (Tab 2)
   ========================================================================== */

function renderQuickTable() {
  const isRisk = state.mode === 'risk';
  const account = Math.max(state.account, 0.01);
  const riskUsd = Math.max(state.riskUsd, 0);

  if (isRisk) {
    els.quickTableHead.innerHTML = `
      <tr>
        <th>Distância do Stop</th>
        <th class="num">Tamanho da Posição</th>
        <th class="num">Alavancagem</th>
        <th class="num">Perda no Stop</th>
        <th class="num">% da Conta</th>
        <th class="num">Alvo 1:2</th>
        <th class="num">Alvo 1:3</th>
        <th class="num">Ação</th>
      </tr>
    `;

    els.quickTableBody.innerHTML = state.stops.map(s => {
      const pos = calcPositionForStop(riskUsd, s);
      const lev = pos / account;
      const levInfo = getLeverageClass(lev);
      const riskPct = (riskUsd / account) * 100;
      const selected = Math.abs(s - state.stopPct) < 0.001;
      const dotColor = lev <= 5 ? 'var(--emerald)' : lev <= 15 ? 'var(--amber)' : 'var(--coral)';

      return `
        <tr class="${selected ? 'row-selected' : ''}" data-stop-row="${s}">
          <td>
            <span class="stop-cell">
              <span class="stop-dot" style="background:${dotColor}"></span>
              ${formatStopLabel(s)}
            </span>
          </td>
          <td class="num">
            <button type="button" class="pos-copy-btn" data-copy-pos="${pos.toFixed(2)}" data-stop-lbl="${formatStopLabel(s)}" title="Clique para copiar tamanho da posição">
              ${formatMoney(pos, 2)}
            </button>
          </td>
          <td class="num"><span class="lev-badge ${levInfo.cls}">${lev.toFixed(2)}x</span></td>
          <td class="num loss-text">${formatMoney(-riskUsd, 2)}</td>
          <td class="num">${riskPct.toFixed(2)}%</td>
          <td class="num profit-text">+${formatMoney(riskUsd * 2, 2)}</td>
          <td class="num profit-text">+${formatMoney(riskUsd * 3, 2)}</td>
          <td class="num">
            <button type="button" class="remove-stop-btn" data-remove-stop="${s}" title="Remover stop ${formatStopLabel(s)}" aria-label="Remover stop ${formatStopLabel(s)}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  } else {
    const pos = Math.max(state.fixedPosition, 1);
    const lev = pos / account;

    els.quickTableHead.innerHTML = `
      <tr>
        <th>Distância do Stop</th>
        <th class="num">Posição Fixa</th>
        <th class="num">Perda Estimada</th>
        <th class="num">% da Conta</th>
        <th class="num">vs. Risco Alvo</th>
        <th class="num">Saldo Pós-Stop</th>
        <th class="num">Alavancagem</th>
        <th class="num">Ação</th>
      </tr>
    `;

    els.quickTableBody.innerHTML = state.stops.map(s => {
      const loss = calcLossForPosition(pos, s);
      const lossPct = (loss / account) * 100;
      const withinBudget = loss <= riskUsd + 0.005;
      const statusBadge = withinBudget
        ? `<span class="lev-badge lev-safe">Dentro do risco</span>`
        : `<span class="lev-badge lev-high">+${formatMoney(loss - riskUsd, 2)} acima</span>`;
      const dotColor = withinBudget ? 'var(--emerald)' : 'var(--coral)';

      return `
        <tr data-stop-row="${s}">
          <td>
            <span class="stop-cell">
              <span class="stop-dot" style="background:${dotColor}"></span>
              ${formatStopLabel(s)}
            </span>
          </td>
          <td class="num">${formatMoney(pos, 2)}</td>
          <td class="num">
            <button type="button" class="pos-copy-btn" style="background:${withinBudget ? 'var(--emerald-dim)' : 'var(--coral-dim)'};color:${withinBudget ? 'var(--emerald)' : 'var(--coral)'}" data-copy-loss="${loss.toFixed(2)}" data-stop-lbl="${formatStopLabel(s)}">
              ${formatMoney(-loss, 2)}
            </button>
          </td>
          <td class="num">${lossPct.toFixed(2)}%</td>
          <td class="num">${statusBadge}</td>
          <td class="num">${formatMoney(Math.max(0, account - loss), 2)}</td>
          <td class="num">${lev.toFixed(2)}x</td>
          <td class="num">
            <button type="button" class="remove-stop-btn" data-remove-stop="${s}" title="Remover stop">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  els.quickTableBody.querySelectorAll('[data-copy-pos]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const val = btn.dataset.copyPos;
      copyText(val, `Posição ${formatMoney(Number(val), 2)} (stop ${btn.dataset.stopLbl}) copiada!`);
    });
  });

  els.quickTableBody.querySelectorAll('[data-copy-loss]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const val = btn.dataset.copyLoss;
      copyText(val, `Perda ${formatMoney(Number(val), 2)} (stop ${btn.dataset.stopLbl}) copiada!`);
    });
  });

  els.quickTableBody.querySelectorAll('[data-remove-stop]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (state.stops.length <= 2) {
        showToast('Mantenha pelo menos 2 distâncias de stop.');
        return;
      }
      const target = Number(btn.dataset.removeStop);
      state.stops = state.stops.filter(s => Math.abs(s - target) > 0.0001);
      saveState();
      renderAll();
    });
  });

  els.quickTableBody.querySelectorAll('tr[data-stop-row]').forEach(tr => {
    tr.addEventListener('click', () => {
      if (state.mode === 'risk') {
        state.stopPct = Number(tr.dataset.stopRow);
        saveState();
        renderAll();
      }
    });
  });
}

/* ==========================================================================
   Clipboard & Toast
   ========================================================================== */

let toastTimer = null;

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message || `Copiado: ${text}`);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(message || `Copiado: ${text}`);
  }
}

/* ==========================================================================
   Master Render & Event Wiring
   ========================================================================== */

let currentPage = 'calculator';

function setPage(page) {
  currentPage = ['calculator', 'portfolio', 'calendar'].includes(page) ? page : 'calculator';
  const isCalc = currentPage === 'calculator';
  const isPortfolio = currentPage === 'portfolio';
  const isCalendar = currentPage === 'calendar';

  els.viewCalculator.classList.toggle('hidden', !isCalc);
  els.viewPortfolio.classList.toggle('hidden', !isPortfolio);
  if (els.viewCalendar) els.viewCalendar.classList.toggle('hidden', !isCalendar);

  els.navPageCalc.classList.toggle('active', isCalc);
  els.navPagePortfolio.classList.toggle('active', isPortfolio);
  if (els.navPageCalendar) els.navPageCalendar.classList.toggle('active', isCalendar);
  els.appShell.classList.remove('mobile-open');

  if (isCalc) {
    renderModeUI();
  } else if (isPortfolio) {
    els.breadcrumbMode.textContent = 'Carteira & Trades';
    els.breadcrumbSub.textContent = 'Evolução de saldo, trades ativos e histórico por setup';
    if (window.PortfolioApp && typeof window.PortfolioApp.render === 'function') {
      window.PortfolioApp.render();
    }
  } else if (isCalendar) {
    els.breadcrumbMode.textContent = 'Calendário';
    els.breadcrumbSub.textContent = 'Progresso diário e mensal de PnL';
    if (window.PortfolioApp && typeof window.PortfolioApp.renderCalendar === 'function') {
      window.PortfolioApp.renderCalendar();
    }
  }
}

function renderAll(skipActiveInput = false) {
  if (currentPage === 'calculator') {
    renderModeUI();
  }
  syncInputsFromState(skipActiveInput);
  renderSummaryBar();
  renderHeatmap();
  renderQuickTable();
  if (window.PortfolioApp && typeof window.PortfolioApp.render === 'function') {
    window.PortfolioApp.render();
  }
}

function setTab(tab) {
  const validTabs = ['heatmap', 'heatmap-inv-long', 'heatmap-inv-short', 'quick-table'];
  const nextTab = validTabs.includes(tab) ? tab : 'heatmap';
  state.activeTab = nextTab;

  if (nextTab === 'heatmap') state.contractType = 'linear';
  else if (nextTab === 'heatmap-inv-long') state.contractType = 'inverse-long';
  else if (nextTab === 'heatmap-inv-short') state.contractType = 'inverse-short';

  const isMatrix = nextTab !== 'quick-table';
  const tabs = [
    [els.tabHeatmap, nextTab === 'heatmap'],
    [els.tabInvLong, nextTab === 'heatmap-inv-long'],
    [els.tabInvShort, nextTab === 'heatmap-inv-short'],
    [els.tabQuickTable, nextTab === 'quick-table'],
  ];
  tabs.forEach(([el, active]) => {
    if (!el) return;
    el.classList.toggle('active', active);
    el.setAttribute('aria-selected', String(active));
  });

  els.panelHeatmap.classList.toggle('hidden', !isMatrix);
  els.panelQuickTable.classList.toggle('hidden', isMatrix);
  els.matrixScaleToggle.classList.toggle('hidden', !isMatrix);
  if (els.addRiskForm) els.addRiskForm.classList.toggle('hidden', !isMatrix);
  saveState();
}

function bindEvents() {
  els.collapseSidebarBtn.addEventListener('click', () => {
    const collapsed = els.appShell.classList.toggle('sidebar-collapsed');
    els.collapseSidebarBtn.title = collapsed ? 'Expandir menu' : 'Recolher menu';
    els.collapseSidebarBtn.setAttribute('aria-label', collapsed ? 'Expandir menu' : 'Recolher menu');
    state.sidebarCollapsed = collapsed;
    saveState();
  });
  if (els.expandSidebarBtn) {
    els.expandSidebarBtn.addEventListener('click', () => {
      els.appShell.classList.remove('sidebar-collapsed');
      state.sidebarCollapsed = false;
      saveState();
    });
  }
  els.mobileMenuBtn.addEventListener('click', () => {
    els.appShell.classList.add('mobile-open');
  });
  els.sidebarOverlay.addEventListener('click', () => {
    els.appShell.classList.remove('mobile-open');
  });

  // Page navigation
  els.navPageCalc.addEventListener('click', () => setPage('calculator'));
  els.navPagePortfolio.addEventListener('click', () => setPage('portfolio'));
  if (els.navPageCalendar) els.navPageCalendar.addEventListener('click', () => setPage('calendar'));

  if (els.quickLogTradeBtn) {
    els.quickLogTradeBtn.addEventListener('click', () => {
      setPage('portfolio');
      if (window.PortfolioApp && typeof window.PortfolioApp.openNewTradeFromCalc === 'function') {
        window.PortfolioApp.openNewTradeFromCalc();
      }
    });
  }

  // Mode switching
  els.navModeRisk.addEventListener('click', () => {
    state.mode = 'risk';
    setPage('calculator');
    saveState();
    renderAll();
  });
  els.navModePosition.addEventListener('click', () => {
    state.mode = 'position';
    setPage('calculator');
    setTab('quick-table');
    saveState();
    renderAll();
  });

  // Inputs
  els.accountInput.addEventListener('input', () => {
    const val = parseFloat(els.accountInput.value);
    if (Number.isFinite(val) && val > 0) {
      state.account = val;
      saveState();
      renderAll(true);
    }
  });

  els.riskUsdInput.addEventListener('input', () => {
    const val = parseFloat(els.riskUsdInput.value);
    if (Number.isFinite(val) && val >= 0) {
      state.riskUsd = val;
      saveState();
      renderAll(true);
    }
  });

  els.riskPctInput.addEventListener('input', () => {
    const pct = parseFloat(els.riskPctInput.value);
    if (Number.isFinite(pct) && pct >= 0) {
      state.riskUsd = (state.account * pct) / 100;
      saveState();
      renderAll(true);
    }
  });

  els.stopPctInput.addEventListener('input', () => {
    const val = parseFloat(els.stopPctInput.value);
    if (Number.isFinite(val) && val > 0) {
      state.stopPct = val;
      if (!isTempStop()) {
        lastFixedStop = val;
      }
      saveState();
      renderAll(true);
    }
  });

  // Enter in Distância do Stop -> copy position immediately; Escape -> dismiss temp stop
  els.stopPctInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const raw = els.sumValue.dataset.copyVal || els.sumValue.textContent;
      const targetCell = els.heatmapBody.querySelector('.hm-target-cell');
      if (targetCell) {
        targetCell.classList.remove('hm-copied');
        void targetCell.offsetWidth;
        targetCell.classList.add('hm-copied');
        setTimeout(() => targetCell.classList.remove('hm-copied'), 600);
      }
      copyText(raw, `Posição ${els.sumValue.textContent} (stop ${formatStopLabel(state.stopPct)}) copiada!`);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (isTempStop()) {
        state.stopPct = lastFixedStop;
        saveState();
        renderAll();
      }
      els.stopPctInput.blur();
    }
  });

  // Global shortcut: press "S" to jump straight into Distância do Stop
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      if (state.mode !== 'risk') {
        state.mode = 'risk';
        renderAll();
      }
      els.stopPctInput.focus();
      els.stopPctInput.select();
    }
  });

  els.fixedPositionInput.addEventListener('input', () => {
    const val = parseFloat(els.fixedPositionInput.value);
    if (Number.isFinite(val) && val > 0) {
      state.fixedPosition = val;
      saveState();
      renderAll(true);
    }
  });

  els.feeInput.addEventListener('input', () => {
    const val = parseFloat(els.feeInput.value);
    state.feePerSidePct = Number.isFinite(val) && val >= 0 ? val : 0;
    saveState();
    renderAll(true);
  });

  // Quick chips
  document.querySelectorAll('#accountChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.account = Number(btn.dataset.account);
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('#riskUsdChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.riskUsd = Number(btn.dataset.riskUsd);
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('#stopChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.stopPct = Number(btn.dataset.stop);
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('#positionChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.fixedPosition = state.account * Number(btn.dataset.posMult);
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('#riskPresetList .preset-row').forEach(btn => {
    btn.addEventListener('click', () => {
      const pct = Number(btn.dataset.riskPct);
      state.riskUsd = (state.account * pct) / 100;
      els.appShell.classList.remove('mobile-open');
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('#feeChips .micro-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.feePerSidePct = Number(btn.dataset.fee);
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('.seg-btn[data-currency]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.currency = btn.dataset.currency;
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('#themeToggle .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.theme = btn.dataset.theme;
      saveState();
      renderAll();
    });
  });

  document.querySelectorAll('#contractToggle .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.contractType = btn.dataset.contract;
      saveState();
      renderAll();
    });
  });

  // Matrix row scale toggle (% vs $)
  document.querySelectorAll('#matrixScaleToggle .scale-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.matrixScale = btn.dataset.matrixScale;
      saveState();
      renderAll();
    });
  });

  // Topbar Risk % stepper
  els.riskStepDown.addEventListener('click', () => {
    const currentPct = (state.riskUsd / state.account) * 100;
    const nextPct = Math.max(0.25, Math.round((currentPct - 0.5) * 4) / 4);
    state.riskUsd = (state.account * nextPct) / 100;
    saveState();
    renderAll();
  });
  els.riskStepUp.addEventListener('click', () => {
    const currentPct = (state.riskUsd / state.account) * 100;
    const nextPct = Math.min(25, Math.round((currentPct + 0.5) * 4) / 4);
    state.riskUsd = (state.account * nextPct) / 100;
    saveState();
    renderAll();
  });

  // Inline summary copy button
  els.copySummaryBtn.addEventListener('click', () => {
    const raw = els.sumValue.dataset.copyVal || els.sumValue.textContent;
    const label = state.mode === 'risk'
      ? `Posição ${els.sumValue.textContent} copiada!`
      : `Stop máximo ${els.sumValue.textContent} copiado!`;
    copyText(raw, label);
  });

  // Tabs (Linear, Inverse Long, Inverse Short, Detailed)
  els.tabHeatmap.addEventListener('click', () => { setTab('heatmap'); renderAll(); });
  if (els.tabInvLong) els.tabInvLong.addEventListener('click', () => { setTab('heatmap-inv-long'); renderAll(); });
  if (els.tabInvShort) els.tabInvShort.addEventListener('click', () => { setTab('heatmap-inv-short'); renderAll(); });
  els.tabQuickTable.addEventListener('click', () => { setTab('quick-table'); renderAll(); });

  // Add custom risk preset (% or $ depending on matrix scale)
  if (els.addRiskForm) {
    els.addRiskForm.addEventListener('submit', e => {
      e.preventDefault();
      const val = parseFloat(els.customRiskInput.value);
      const isUsd = state.matrixScale === 'usd';
      if (!Number.isFinite(val) || val <= 0 || (!isUsd && val > 50)) {
        showToast(isUsd ? 'Digite um risco em valor positivo.' : 'Digite um risco entre 0.05% e 50%.');
        return;
      }
      const rounded = Number(val.toFixed(2));
      if (isUsd) {
        if (state.riskUsds.some(u => Math.abs(u - rounded) < 0.005)) {
          showToast(`Risco ${formatMoney(rounded, 0)} já está na matriz.`);
          return;
        }
        state.riskUsds.push(rounded);
        state.riskUsds.sort((a, b) => a - b);
        state.riskUsd = rounded;
      } else {
        if (state.riskPcts.some(p => Math.abs(p - rounded) < 0.005)) {
          showToast(`Risco ${rounded}% já está na matriz.`);
          return;
        }
        state.riskPcts.push(rounded);
        state.riskPcts.sort((a, b) => a - b);
        state.riskUsd = (state.account * rounded) / 100;
      }
      els.customRiskInput.value = '';
      saveState();
      renderAll();
      showToast(`Preset de risco ${isUsd ? formatMoney(rounded, 0) : `${rounded}%`} adicionado!`);
    });
  }

  // Add custom stop
  els.addStopForm.addEventListener('submit', e => {
    e.preventDefault();
    const val = parseFloat(els.customStopInput.value);
    if (!Number.isFinite(val) || val <= 0 || val > 50) {
      showToast('Digite um stop entre 0.05% e 50%.');
      return;
    }
    const rounded = Number(val.toFixed(2));
    if (state.stops.some(s => Math.abs(s - rounded) < 0.005)) {
      showToast(`Stop ${rounded}% já está na matriz.`);
      return;
    }
    state.stops.push(rounded);
    state.stops.sort((a, b) => a - b);
    state.stopPct = rounded;
    els.customStopInput.value = '';
    saveState();
    renderAll();
    showToast(`Stop ${rounded}% adicionado!`);
  });

  // Reset
  els.resetBtn.addEventListener('click', () => {
    state = {
      ...DEFAULT_STATE,
      stops: [...DEFAULT_STOPS],
      riskPcts: [...DEFAULT_RISK_PCTS],
      riskUsds: [...DEFAULT_RISK_USDS],
    };
    saveState();
    setTab(state.activeTab);
    renderAll();
    showToast('Valores restaurados para o padrão.');
  });
}

// Expose shared API for portfolio.js
window.RiskApp = {
  getState: () => state,
  formatMoney,
  formatMoneyCompact,
  formatPct,
  formatStopLabel,
  currencySymbol,
  calcPositionForStop,
  showToast,
  setPage,
  setAccountBalance: newBalance => {
    if (!Number.isFinite(newBalance) || newBalance <= 0) return;
    const prevAccount = Math.max(state.account, 0.01);
    const riskPct = (state.riskUsd / prevAccount) * 100;
    state.account = Number(newBalance.toFixed(2));
    // Keep same risk % or keep riskUsd? Keep riskUsd proportional so risk % stays consistent
    if (Number.isFinite(riskPct) && riskPct > 0) {
      state.riskUsd = Number(((state.account * riskPct) / 100).toFixed(2));
    }
    saveState();
    syncInputsFromState(false);
    renderSummaryBar();
    renderHeatmap();
    renderQuickTable();
  },
};

// Init
if (state.sidebarCollapsed) {
  els.appShell.classList.add('sidebar-collapsed');
  els.collapseSidebarBtn.title = 'Expandir menu';
  els.collapseSidebarBtn.setAttribute('aria-label', 'Expandir menu');
}
updateGreeting();
bindEvents();
setTab(state.activeTab);
renderAll();
