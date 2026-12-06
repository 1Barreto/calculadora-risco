/* ==========================================================================
   Painel de Risco — Core Logic & Enlarged Risk × Stop Matrix
   ========================================================================== */

const STORAGE_KEY = 'painel_risco_v2';
const LEGACY_KEY = 'painel_risco_v1';

const DEFAULT_STOPS = [0.2, 0.3, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 5.0];

const DEFAULT_STATE = {
  mode: 'risk', // 'risk' (Risco Fixo $) | 'position' (Posição Fixa $)
  currency: 'USD', // 'USD' | 'BRL'
  account: 1000,
  riskUsd: 20,
  stopPct: 0.5,
  fixedPosition: 4000,
  feePerSidePct: 0, // % per side (round-trip = 2x)
  stops: [...DEFAULT_STOPS],
  activeTab: 'heatmap', // 'heatmap' | 'quick-table'
  matrixScale: 'pct', // 'pct' (% da conta) | 'usd' ($ fixo)
};

let state = loadState();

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

  feeInput: document.getElementById('feeInput'),
  feeRoundtripHint: document.getElementById('feeRoundtripHint'),
  resetBtn: document.getElementById('resetBtn'),

  // KPIs
  kpi1Label: document.getElementById('kpi1Label'),
  kpi1Value: document.getElementById('kpi1Value'),
  kpi1Badge: document.getElementById('kpi1Badge'),
  kpi1Meta: document.getElementById('kpi1Meta'),
  copyHeroBtn: document.getElementById('copyHeroBtn'),
  heroSparkline: document.getElementById('heroSparkline'),

  kpi2Value: document.getElementById('kpi2Value'),
  kpi2Meta: document.getElementById('kpi2Meta'),
  riskStatusTag: document.getElementById('riskStatusTag'),
  riskProgressFill: document.getElementById('riskProgressFill'),

  kpi3Label: document.getElementById('kpi3Label'),
  kpi3Value: document.getElementById('kpi3Value'),
  kpi3Badge: document.getElementById('kpi3Badge'),
  kpi3Meta: document.getElementById('kpi3Meta'),

  kpi4Label: document.getElementById('kpi4Label'),
  kpi4Value: document.getElementById('kpi4Value'),
  kpi4Badge: document.getElementById('kpi4Badge'),
  kpi4Meta: document.getElementById('kpi4Meta'),

  kpi5Label: document.getElementById('kpi5Label'),
  kpi5Value: document.getElementById('kpi5Value'),
  kpi5Badge: document.getElementById('kpi5Badge'),
  kpi5Meta: document.getElementById('kpi5Meta'),

  kpi6Value: document.getElementById('kpi6Value'),
  kpi6Badge: document.getElementById('kpi6Badge'),
  kpi6Meta: document.getElementById('kpi6Meta'),

  // Tables & Matrix
  tabHeatmap: document.getElementById('tabHeatmap'),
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
  addStopForm: document.getElementById('addStopForm'),
  customStopInput: document.getElementById('customStopInput'),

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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
  const roundTripFee = (state.feePerSidePct || 0) * 2;
  return (stopPct + roundTripFee) / 100;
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
  const roundTripFee = (state.feePerSidePct || 0) * 2;
  const grossStopPct = (riskUsd / positionUsd) * 100;
  return Math.max(0, grossStopPct - roundTripFee);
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

  document.querySelectorAll('#riskPresetList .preset-row').forEach(btn => {
    const pct = Number(btn.dataset.riskPct);
    btn.classList.toggle('active', Math.abs(riskPct - pct) < 0.05);
  });

  document.querySelectorAll('#feeChips .micro-chip').forEach(btn => {
    const fee = Number(btn.dataset.fee);
    btn.classList.toggle('active', Math.abs((state.feePerSidePct || 0) - fee) < 0.0001);
  });

  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.currency === state.currency);
  });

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
   KPIs
   ========================================================================== */

function renderKPIs() {
  const account = Math.max(state.account, 0.01);
  const riskUsd = Math.max(state.riskUsd, 0);
  const riskPct = (riskUsd / account) * 100;
  const roundTripFee = (state.feePerSidePct || 0) * 2;

  els.topbarRiskBadge.textContent = `${riskPct.toFixed(1)}%`;

  // Card 2: Risk %
  const health = getRiskHealth(riskPct);
  els.kpi2Value.textContent = formatPct(riskPct, 1);
  els.kpi2Value.className = `kpi-value ${health.cls === 'danger' ? 'value-coral' : health.cls === 'warn' ? 'value-amber' : 'value-emerald'}`;
  els.riskStatusTag.textContent = health.label;
  els.riskStatusTag.className = `status-tag ${health.cls}`;
  els.riskProgressFill.style.width = `${Math.min(100, (riskPct / 10) * 100)}%`;
  els.riskProgressFill.style.background = health.color;
  els.kpi2Meta.textContent = `risco de ${formatMoney(riskUsd)} sobre ${formatMoney(account, 0)}`;

  if (state.mode === 'risk') {
    const stopPct = Math.max(state.stopPct, 0.01);
    const pos = calcPositionForStop(riskUsd, stopPct);
    const lev = pos / account;
    const feeCost = pos * (roundTripFee / 100);
    const spotStop = calcMaxStopForPosition(riskUsd, account);

    els.kpi1Label.textContent = 'Tamanho da posição';
    els.kpi1Value.textContent = formatMoney(pos, 2);
    els.kpi1Value.dataset.copyVal = pos.toFixed(2);
    els.kpi1Badge.textContent = `Stop em ${formatPct(stopPct, 2)}`;
    els.kpi1Meta.textContent = `${state.stops.length} stops na matriz`;

    els.kpi3Label.textContent = 'Alavancagem necessária';
    els.kpi3Value.textContent = `${lev.toFixed(2)}x`;
    els.kpi3Value.className = `kpi-value ${lev > 20 ? 'value-coral' : lev > 10 ? 'value-amber' : ''}`;
    els.kpi3Badge.textContent = `Conta ${formatMoney(account, 0)}`;
    els.kpi3Meta.textContent = lev <= 1 ? 'sem alavancagem (spot)' : 'exposição sobre o saldo';

    els.kpi4Label.textContent = 'Perda no stop';
    els.kpi4Value.textContent = formatMoney(-riskUsd, 2);
    els.kpi4Badge.textContent = roundTripFee > 0 ? `inclui ${formatMoney(feeCost)} taxa` : 'sem taxas';
    els.kpi4Meta.textContent = `saldo pós-stop: ${formatMoney(Math.max(0, account - riskUsd), 2)}`;

    els.kpi5Label.textContent = 'Stop para 1x (Spot)';
    els.kpi5Value.textContent = formatPct(spotStop, 2);
    els.kpi5Badge.textContent = `Posição ${formatMoney(account, 0)}`;
    els.kpi5Meta.textContent = 'sem alavancagem';

    const rr2 = riskUsd * 2;
    const rr3 = riskUsd * 3;
    els.kpi6Value.textContent = `+${formatMoney(rr2, 2)}`;
    els.kpi6Badge.textContent = `1:2 (+${formatPct(stopPct * 2, 2)})`;
    els.kpi6Meta.textContent = `1:3 = +${formatMoney(rr3, 2)}`;

    renderHeroSparkline(state.stops.map(s => calcPositionForStop(riskUsd, s)));
  } else {
    const pos = Math.max(state.fixedPosition, 1);
    const maxStop = calcMaxStopForPosition(riskUsd, pos);
    const lev = pos / account;
    const lossAt1Pct = calcLossForPosition(pos, 1.0);
    const lossAt05Pct = calcLossForPosition(pos, 0.5);

    els.kpi1Label.textContent = 'Stop máximo permitido';
    els.kpi1Value.textContent = formatPct(maxStop, 2);
    els.kpi1Value.dataset.copyVal = maxStop.toFixed(2);
    els.kpi1Badge.textContent = `Posição ${formatMoney(pos, 0)}`;
    els.kpi1Meta.textContent = `para perder no máx. ${formatMoney(riskUsd)}`;

    els.kpi3Label.textContent = 'Alavancagem da posição';
    els.kpi3Value.textContent = `${lev.toFixed(2)}x`;
    els.kpi3Value.className = `kpi-value ${lev > 20 ? 'value-coral' : lev > 10 ? 'value-amber' : ''}`;
    els.kpi3Badge.textContent = `Conta ${formatMoney(account, 0)}`;
    els.kpi3Meta.textContent = lev <= 1 ? 'operação à vista (1x)' : 'alavancagem efetiva';

    els.kpi4Label.textContent = 'Perda se stop 0.5%';
    els.kpi4Value.textContent = formatMoney(-lossAt05Pct, 2);
    els.kpi4Badge.textContent = `${((lossAt05Pct / account) * 100).toFixed(2)}% da conta`;
    els.kpi4Meta.textContent = `se stop 1.0% = ${formatMoney(-lossAt1Pct, 2)}`;

    els.kpi5Label.textContent = 'Perda se stop 1.0%';
    els.kpi5Value.textContent = formatMoney(-lossAt1Pct, 2);
    els.kpi5Badge.textContent = `${((lossAt1Pct / account) * 100).toFixed(2)}% da conta`;
    els.kpi5Meta.textContent = 'veja detalhes na aba ao lado';

    els.kpi6Value.textContent = `+${formatMoney(riskUsd * 2, 2)}`;
    els.kpi6Badge.textContent = `1:2 (+${formatPct(maxStop * 2, 2)})`;
    els.kpi6Meta.textContent = `1:3 = +${formatMoney(riskUsd * 3, 2)}`;

    renderHeroSparkline(state.stops.map(s => calcLossForPosition(pos, s)));
  }
}

function renderHeroSparkline(values) {
  if (!values.length) return;
  const w = 72;
  const h = 24;
  const pad = 2.5;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const pts = values.map((v, i) => {
    const x = pad + (i / Math.max(values.length - 1, 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  els.heroSparkline.innerHTML = `
    <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">
      <polyline points="${pts.join(' ')}" stroke="#34d399" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;
}

/* ==========================================================================
   Enlarged Risk × Stop Heatmap Matrix (Default Hero View)
   ========================================================================== */

function getMatrixRows(account) {
  const currentRiskUsd = Math.max(state.riskUsd, 0.01);
  const currentRiskPct = (currentRiskUsd / account) * 100;

  if (state.matrixScale === 'usd') {
    const baseUsd = [5, 10, 20, 30, 50, 100];
    const hasCurrent = baseUsd.some(u => Math.abs(u - currentRiskUsd) < 0.4);
    const list = hasCurrent ? baseUsd : [...baseUsd, Number(currentRiskUsd.toFixed(2))].sort((a, b) => a - b);
    return list.map(riskVal => ({
      riskVal,
      pct: (riskVal / account) * 100,
      isCurrent: Math.abs(riskVal - currentRiskUsd) < 0.4,
    }));
  }

  // Default: % of account
  const basePcts = [0.5, 1.0, 1.5, 2.0, 3.0, 5.0];
  const hasCurrent = basePcts.some(p => Math.abs(p - currentRiskPct) < 0.08);
  const list = hasCurrent ? basePcts : [...basePcts, Number(currentRiskPct.toFixed(2))].sort((a, b) => a - b);
  return list.map(pct => ({
    riskVal: (account * pct) / 100,
    pct,
    isCurrent: Math.abs(pct - currentRiskPct) < 0.08,
  }));
}

function renderHeatmap() {
  const account = Math.max(state.account, 0.01);
  const rows = getMatrixRows(account);

  const rowPalettes = [
    { dot: '#34d399', rgb: '22, 130, 78' },
    { dot: '#38bdf8', rgb: '37, 99, 155' },
    { dot: '#a78bfa', rgb: '109, 70, 180' },
    { dot: '#f5b841', rgb: '161, 98, 7' },
    { dot: '#f472b6', rgb: '170, 58, 102' },
    { dot: '#f06a73', rgb: '185, 56, 74' },
    { dot: '#fb923c', rgb: '180, 83, 25' },
  ];

  // Header (clickable stop columns!)
  els.heatmapHead.innerHTML = `
    <tr>
      <th>Risco (${currencySymbol()} / %)</th>
      ${state.stops.map((s, cIdx) => {
        const isActiveCol = Math.abs(s - state.stopPct) < 0.001;
        return `<th class="col-clickable ${isActiveCol ? 'col-active' : ''}" data-col="${cIdx}" data-select-stop="${s}" title="Selecionar stop ${formatStopLabel(s)}">${formatStopLabel(s)}</th>`;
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

    const cells = state.stops.map((s, cIdx) => {
      const pos = calcPositionForStop(row.riskVal, s);
      const lev = pos / account;
      const isActiveCol = Math.abs(s - state.stopPct) < 0.001;
      const isTarget = row.isCurrent && isActiveCol;

      // Subtle intensity scaling by leverage
      const alpha = Math.min(0.50, Math.max(0.16, 0.16 + (Math.min(lev, 25) / 25) * 0.34));
      const levClass = lev > 20 ? 'lev-high-txt' : lev > 10 ? 'lev-warn-txt' : '';
      const levText = lev >= 10 ? `${lev.toFixed(1)}x` : `${lev.toFixed(2)}x`;

      const classes = [
        'hm-cell',
        isActiveCol ? 'hm-col-current' : '',
        isTarget ? 'hm-target-cell' : '',
      ].filter(Boolean).join(' ');

      return `
        <td class="${classes}"
            data-row="${rIdx}"
            data-col="${cIdx}"
            style="background:rgba(${pal.rgb}, ${alpha.toFixed(2)})"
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
        <td class="hm-label-cell" data-select-risk="${row.riskVal.toFixed(2)}" title="Clique para selecionar risco de ${usdDisplay} (${pctDisplay})">
          <span class="hm-row-label">
            <span class="stop-dot" style="background:${pal.dot}"></span>
            <span class="hm-usd">${usdDisplay}</span>
            <span class="hm-pct-pill">${pctDisplay}</span>
          </span>
        </td>
        ${cells}
        <td class="hm-spot-cell">${formatPct(spotStop, 2)}</td>
      </tr>
    `;
  }).join('');

  // Bind column header clicks to select stop
  els.heatmapHead.querySelectorAll('[data-select-stop]').forEach(th => {
    th.addEventListener('click', () => {
      state.stopPct = Number(th.dataset.selectStop);
      saveState();
      renderAll();
    });
  });

  // Bind left label cell click to select risk
  els.heatmapBody.querySelectorAll('[data-select-risk]').forEach(td => {
    td.addEventListener('click', () => {
      state.riskUsd = Number(td.dataset.selectRisk);
      saveState();
      renderAll();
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

function renderAll(skipActiveInput = false) {
  renderModeUI();
  syncInputsFromState(skipActiveInput);
  renderKPIs();
  renderHeatmap();
  renderQuickTable();
}

function setTab(tab) {
  state.activeTab = tab;
  const isHeatmap = tab === 'heatmap';
  els.tabHeatmap.classList.toggle('active', isHeatmap);
  els.tabHeatmap.setAttribute('aria-selected', String(isHeatmap));
  els.tabQuickTable.classList.toggle('active', !isHeatmap);
  els.tabQuickTable.setAttribute('aria-selected', String(!isHeatmap));
  els.panelHeatmap.classList.toggle('hidden', !isHeatmap);
  els.panelQuickTable.classList.toggle('hidden', isHeatmap);
  els.matrixScaleToggle.classList.toggle('hidden', !isHeatmap);
  saveState();
}

function bindEvents() {
  els.collapseSidebarBtn.addEventListener('click', () => {
    els.appShell.classList.toggle('sidebar-collapsed');
  });
  els.expandSidebarBtn.addEventListener('click', () => {
    els.appShell.classList.remove('sidebar-collapsed');
  });
  els.mobileMenuBtn.addEventListener('click', () => {
    els.appShell.classList.add('mobile-open');
  });
  els.sidebarOverlay.addEventListener('click', () => {
    els.appShell.classList.remove('mobile-open');
  });

  // Mode switching
  els.navModeRisk.addEventListener('click', () => {
    state.mode = 'risk';
    els.appShell.classList.remove('mobile-open');
    saveState();
    renderAll();
  });
  els.navModePosition.addEventListener('click', () => {
    state.mode = 'position';
    els.appShell.classList.remove('mobile-open');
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
      saveState();
      renderAll(true);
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

  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.currency = btn.dataset.currency;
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

  // Hero copy button
  els.copyHeroBtn.addEventListener('click', () => {
    const raw = els.kpi1Value.dataset.copyVal || els.kpi1Value.textContent;
    const label = state.mode === 'risk'
      ? `Posição ${els.kpi1Value.textContent} copiada!`
      : `Stop máximo ${els.kpi1Value.textContent} copiado!`;
    copyText(raw, label);
  });

  // Tabs
  els.tabHeatmap.addEventListener('click', () => setTab('heatmap'));
  els.tabQuickTable.addEventListener('click', () => setTab('quick-table'));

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
    state = { ...DEFAULT_STATE, stops: [...DEFAULT_STOPS] };
    saveState();
    setTab(state.activeTab);
    renderAll();
    showToast('Valores restaurados para o padrão.');
  });
}

// Init
updateGreeting();
bindEvents();
setTab(state.activeTab);
renderAll();
