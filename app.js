/* ==========================================================================
   Painel de Risco — Core Logic & Interactive Charts
   ========================================================================== */

const STORAGE_KEY = 'painel_risco_v1';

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
  activeTab: 'quick-table', // 'quick-table' | 'heatmap'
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

  // Chart
  chartTitle: document.getElementById('chartTitle'),
  chartSub: document.getElementById('chartSub'),
  legendBar1: document.getElementById('legendBar1'),
  legendBar2: document.getElementById('legendBar2'),
  legendLine: document.getElementById('legendLine'),
  stopChartSvg: document.getElementById('stopChartSvg'),
  chartWrap: document.getElementById('chartWrap'),
  chartTooltip: document.getElementById('chartTooltip'),

  // Tables
  tabQuickTable: document.getElementById('tabQuickTable'),
  tabHeatmap: document.getElementById('tabHeatmap'),
  panelQuickTable: document.getElementById('panelQuickTable'),
  panelHeatmap: document.getElementById('panelHeatmap'),
  quickTableHead: document.getElementById('quickTableHead'),
  quickTableBody: document.getElementById('quickTableBody'),
  heatmapHead: document.getElementById('heatmapHead'),
  heatmapBody: document.getElementById('heatmapBody'),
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
    if (!raw) return { ...DEFAULT_STATE, stops: [...DEFAULT_STOPS] };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      stops: Array.isArray(parsed.stops) && parsed.stops.length > 0
        ? parsed.stops.map(Number).filter(n => n > 0 && n <= 100).sort((a, b) => a - b)
        : [...DEFAULT_STOPS],
    };
  } catch {
    return { ...DEFAULT_STATE, stops: [...DEFAULT_STOPS] };
  }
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
  if (abs >= 1_000_000) return `${sign}${sym}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}${sym}${(abs / 1_000).toFixed(1)}k`;
  if (abs >= 1_000) return `${sign}${sym}${Math.round(abs).toLocaleString(state.currency === 'BRL' ? 'pt-BR' : 'en-US')}`;
  return `${sign}${sym}${abs.toFixed(abs < 10 ? 2 : 0)}`;
}

function formatPct(val, decimals = 2) {
  if (!Number.isFinite(val)) return '0%';
  return `${val.toFixed(decimals)}%`;
}

function formatStopLabel(stop) {
  if (stop < 1) return `${Number(stop.toFixed(2))}%`;
  return `${Number(stop.toFixed(2))}%`;
}

/* ==========================================================================
   Math Engine
   ========================================================================== */

function getEffectiveStopDecimal(stopPct) {
  // Round-trip fee = 2 * feePerSidePct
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
   Render Everything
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
    els.feeInput.value = Number((state.feePerSidePct || 0).toFixed(3));
  }

  // Currency symbols
  const sym = currencySymbol();
  document.querySelectorAll('[data-currency-symbol]').forEach(el => {
    el.textContent = sym;
  });

  // Update quick chip labels with currency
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

  const roundTrip = (state.feePerSidePct || 0) * 2;
  els.feeRoundtripHint.textContent = `${roundTrip.toFixed(2)}% ida+volta`;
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

    // Card 1: Position Size
    els.kpi1Label.textContent = 'Tamanho da posição';
    els.kpi1Value.textContent = formatMoney(pos, 2);
    els.kpi1Value.dataset.copyVal = pos.toFixed(2);
    els.kpi1Badge.textContent = `Stop em ${formatPct(stopPct, 2)}`;
    els.kpi1Meta.textContent = `${state.stops.length} stops na tabela`;

    // Card 3: Leverage
    els.kpi3Label.textContent = 'Alavancagem necessária';
    els.kpi3Value.textContent = `${lev.toFixed(2)}x`;
    els.kpi3Value.className = `kpi-value ${lev > 15 ? 'value-coral' : lev > 5 ? 'value-amber' : ''}`;
    els.kpi3Badge.textContent = `Conta ${formatMoney(account, 0)}`;
    els.kpi3Meta.textContent = lev <= 1 ? 'sem alavancagem (spot)' : 'exposição sobre o saldo';

    // Card 4: Loss at stop
    els.kpi4Label.textContent = 'Perda no stop';
    els.kpi4Value.textContent = formatMoney(-riskUsd, 2);
    els.kpi4Badge.textContent = roundTripFee > 0 ? `inclui ${formatMoney(feeCost)} taxa` : 'sem taxas';
    els.kpi4Meta.textContent = `saldo pós-stop: ${formatMoney(Math.max(0, account - riskUsd), 2)}`;

    // Card 5: 1x Spot Stop
    els.kpi5Label.textContent = 'Stop para 1x (Spot)';
    els.kpi5Value.textContent = formatPct(spotStop, 2);
    els.kpi5Badge.textContent = `Posição ${formatMoney(account, 0)}`;
    els.kpi5Meta.textContent = 'sem alavancagem';

    // Card 6: R:R Targets
    const rr2 = riskUsd * 2;
    const rr3 = riskUsd * 3;
    els.kpi6Value.textContent = `+${formatMoney(rr2, 2)}`;
    els.kpi6Badge.textContent = `1:2 (+${formatPct(stopPct * 2, 2)})`;
    els.kpi6Meta.textContent = `1:3 = +${formatMoney(rr3, 2)}`;

    renderHeroSparkline(state.stops.map(s => calcPositionForStop(riskUsd, s)));
  } else {
    // Position Fixed Mode
    const pos = Math.max(state.fixedPosition, 1);
    const maxStop = calcMaxStopForPosition(riskUsd, pos);
    const lev = pos / account;
    const lossAt1Pct = calcLossForPosition(pos, 1.0);
    const lossAt05Pct = calcLossForPosition(pos, 0.5);

    // Card 1: Max Stop %
    els.kpi1Label.textContent = 'Stop máximo permitido';
    els.kpi1Value.textContent = formatPct(maxStop, 2);
    els.kpi1Value.dataset.copyVal = maxStop.toFixed(2);
    els.kpi1Badge.textContent = `Posição ${formatMoney(pos, 0)}`;
    els.kpi1Meta.textContent = `para perder no máx. ${formatMoney(riskUsd)}`;

    // Card 3: Leverage
    els.kpi3Label.textContent = 'Alavancagem da posição';
    els.kpi3Value.textContent = `${lev.toFixed(2)}x`;
    els.kpi3Value.className = `kpi-value ${lev > 15 ? 'value-coral' : lev > 5 ? 'value-amber' : ''}`;
    els.kpi3Badge.textContent = `Conta ${formatMoney(account, 0)}`;
    els.kpi3Meta.textContent = lev <= 1 ? 'operação à vista (1x)' : 'alavancagem efetiva';

    // Card 4: Loss at 0.5% stop
    els.kpi4Label.textContent = 'Perda se stop 0.5%';
    els.kpi4Value.textContent = formatMoney(-lossAt05Pct, 2);
    els.kpi4Badge.textContent = `${((lossAt05Pct / account) * 100).toFixed(2)}% da conta`;
    els.kpi4Meta.textContent = `se stop 1.0% = ${formatMoney(-lossAt1Pct, 2)}`;

    // Card 5: Loss at 1.0% stop
    els.kpi5Label.textContent = 'Perda se stop 1.0%';
    els.kpi5Value.textContent = formatMoney(-lossAt1Pct, 2);
    els.kpi5Badge.textContent = `${((lossAt1Pct / account) * 100).toFixed(2)}% da conta`;
    els.kpi5Meta.textContent = 'veja todos os stops abaixo';

    // Card 6: Target 1:2 based on Max Stop
    els.kpi6Value.textContent = `+${formatMoney(riskUsd * 2, 2)}`;
    els.kpi6Badge.textContent = `1:2 (+${formatPct(maxStop * 2, 2)})`;
    els.kpi6Meta.textContent = `1:3 = +${formatMoney(riskUsd * 3, 2)}`;

    renderHeroSparkline(state.stops.map(s => calcLossForPosition(pos, s)));
  }
}

function renderHeroSparkline(values) {
  if (!values.length) return;
  const w = 78;
  const h = 28;
  const pad = 3;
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
   Interactive SVG Chart (matching "Entradas x Saídas")
   ========================================================================== */

function renderChart() {
  const svg = els.stopChartSvg;
  const stops = state.stops;
  const account = Math.max(state.account, 0.01);
  const riskUsd = Math.max(state.riskUsd, 0);
  const isRisk = state.mode === 'risk';

  if (isRisk) {
    els.chartTitle.textContent = 'Posição × Distância do Stop';
    els.chartSub.textContent = `Quanto entrar em cada stop para limitar a perda em ${formatMoney(riskUsd)} — clique em uma barra para selecionar`;
    els.legendBar1.textContent = 'Posição';
    els.legendBar2.textContent = 'Alvo 1:2';
    els.legendLine.textContent = 'Alavancagem (x)';
  } else {
    els.chartTitle.textContent = 'Perda Estimada × Distância do Stop';
    els.chartSub.textContent = `Quanto você perde em cada distância de stop com posição fixa de ${formatMoney(state.fixedPosition, 0)}`;
    els.legendBar1.textContent = 'Perda ($)';
    els.legendBar2.textContent = 'Limite de Risco ($)';
    els.legendLine.textContent = '% da Conta';
  }

  const data = stops.map(s => {
    if (isRisk) {
      const pos = calcPositionForStop(riskUsd, s);
      const lev = pos / account;
      return {
        stop: s,
        bar1: pos,
        bar2: riskUsd * 2,
        lineVal: lev,
        pos,
        loss: riskUsd,
        lev,
        riskPct: (riskUsd / account) * 100,
      };
    } else {
      const loss = calcLossForPosition(state.fixedPosition, s);
      const lossPct = (loss / account) * 100;
      return {
        stop: s,
        bar1: loss,
        bar2: riskUsd,
        lineVal: lossPct,
        pos: state.fixedPosition,
        loss,
        lev: state.fixedPosition / account,
        riskPct: lossPct,
      };
    }
  });

  const W = 960;
  const H = 240;
  const padL = 64;
  const padR = 24;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxBar = Math.max(...data.map(d => Math.max(d.bar1, d.bar2)), 1) * 1.12;
  const maxLine = Math.max(...data.map(d => d.lineVal), 1) * 1.18;

  const gridLines = 4;
  let markup = '';

  // Horizontal grid + Y-axis labels
  for (let i = 0; i <= gridLines; i++) {
    const ratio = i / gridLines;
    const y = padT + plotH - ratio * plotH;
    const val = maxBar * ratio;
    markup += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.05)" stroke-dasharray="${i === 0 ? '0' : '3 3'}" />`;
    markup += `<text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#5a6073" font-size="11">${formatMoneyCompact(val)}</text>`;
  }

  const slotW = plotW / Math.max(data.length, 1);
  const barW = Math.min(26, Math.max(10, slotW * 0.28));
  const gap = 5;

  const linePoints = [];

  data.forEach((d, i) => {
    const cx = padL + slotW * i + slotW / 2;
    const h1 = (d.bar1 / maxBar) * plotH;
    const h2 = (d.bar2 / maxBar) * plotH;
    const y1 = padT + plotH - h1;
    const y2 = padT + plotH - h2;

    const lineY = padT + plotH - (d.lineVal / maxLine) * plotH;
    linePoints.push({ x: cx, y: lineY, d });

    const isSelected = isRisk && Math.abs(d.stop - state.stopPct) < 0.001;
    const bar1Color = isRisk ? '#22a56e' : (d.loss > riskUsd ? '#c94a56' : '#22a56e');
    const bar2Color = isRisk ? 'rgba(56, 189, 248, 0.55)' : 'rgba(245, 184, 65, 0.45)';

    markup += `
      <g class="chart-bar-group ${isSelected ? 'selected' : ''}" data-index="${i}">
        <rect class="bar-hit" x="${(padL + slotW * i + 2).toFixed(1)}" y="${padT}" width="${(slotW - 4).toFixed(1)}" height="${plotH}" rx="6" />
        <rect x="${(cx - barW - gap / 2).toFixed(1)}" y="${y1.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, h1).toFixed(1)}" rx="3" fill="${bar1Color}" opacity="${isSelected ? '1' : '0.88'}" />
        <rect x="${(cx + gap / 2).toFixed(1)}" y="${y2.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, h2).toFixed(1)}" rx="3" fill="${bar2Color}" opacity="0.85" />
        <text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="${isSelected ? '#34d399' : '#7b8297'}" font-size="11.5" font-weight="${isSelected ? '600' : '400'}">${formatStopLabel(d.stop)}</text>
      </g>
    `;
  });

  // Amber curve line (like Saldo acumulado in screenshot)
  if (linePoints.length > 1) {
    const pathD = linePoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    markup += `<path d="${pathD}" fill="none" stroke="#f5b841" stroke-width="2" stroke-linejoin="round" pointer-events="none" />`;
  }

  linePoints.forEach(p => {
    markup += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="#f5b841" stroke="#11131a" stroke-width="1.5" pointer-events="none" />`;
  });

  svg.innerHTML = markup;

  // Bind hover & click on bar groups
  svg.querySelectorAll('.chart-bar-group').forEach(g => {
    const idx = Number(g.dataset.index);
    const d = data[idx];

    g.addEventListener('mouseenter', () => {
      const rect = g.getBoundingClientRect();
      const wrapRect = els.chartWrap.getBoundingClientRect();
      const left = rect.left - wrapRect.left + rect.width / 2;
      const top = Math.max(52, rect.top - wrapRect.top + 36);

      els.chartTooltip.innerHTML = `
        <div class="tt-title">Stop ${formatStopLabel(d.stop)}</div>
        <div class="tt-row"><span>Posição:</span><strong>${formatMoney(d.pos, 2)}</strong></div>
        <div class="tt-row"><span>Perda no stop:</span><strong style="color:var(--coral)">${formatMoney(-d.loss, 2)}</strong></div>
        <div class="tt-row"><span>Risco da conta:</span><strong>${d.riskPct.toFixed(2)}%</strong></div>
        <div class="tt-row"><span>Alavancagem:</span><strong style="color:var(--amber)">${d.lev.toFixed(2)}x</strong></div>
      `;
      els.chartTooltip.style.left = `${Math.min(Math.max(left, 95), wrapRect.width - 95)}px`;
      els.chartTooltip.style.top = `${top}px`;
      els.chartTooltip.classList.remove('hidden');
    });

    g.addEventListener('mouseleave', () => {
      els.chartTooltip.classList.add('hidden');
    });

    g.addEventListener('click', () => {
      if (state.mode === 'risk') {
        state.stopPct = d.stop;
        saveState();
        renderAll();
      } else {
        copyText(d.loss.toFixed(2), `Perda ${formatMoney(d.loss, 2)} (stop ${formatStopLabel(d.stop)}) copiada!`);
      }
    });
  });
}

/* ==========================================================================
   Quick Stop Table (Tab 1)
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

  // Row & Button events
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
   Heatmap Matrix (Tab 2 — styled like screenshot bottom heatmap!)
   ========================================================================== */

function renderHeatmap() {
  const account = Math.max(state.account, 0.01);
  const currentRiskPct = (state.riskUsd / account) * 100;

  // Build risk rows: 0.5%, 1%, 1.5%, 2%, 3%, 5% + user's custom risk if not close
  const basePcts = [0.5, 1.0, 1.5, 2.0, 3.0, 5.0];
  const hasCurrent = basePcts.some(p => Math.abs(p - currentRiskPct) < 0.08);
  const rowPcts = hasCurrent ? basePcts : [...basePcts, Number(currentRiskPct.toFixed(2))].sort((a, b) => a - b);

  const rowPalettes = [
    { dot: '#34d399', rgb: '22, 130, 78' },
    { dot: '#38bdf8', rgb: '37, 99, 155' },
    { dot: '#a78bfa', rgb: '109, 70, 180' },
    { dot: '#f5b841', rgb: '161, 98, 7' },
    { dot: '#f472b6', rgb: '170, 58, 102' },
    { dot: '#f06a73', rgb: '185, 56, 74' },
    { dot: '#fb923c', rgb: '180, 83, 25' },
  ];

  // Header
  els.heatmapHead.innerHTML = `
    <tr>
      <th>Risco (% / $)</th>
      ${state.stops.map(s => `<th class="${Math.abs(s - state.stopPct) < 0.001 ? 'col-active' : ''}">${formatStopLabel(s)}</th>`).join('')}
      <th>1x Spot</th>
    </tr>
  `;

  // Body
  els.heatmapBody.innerHTML = rowPcts.map((pct, rIdx) => {
    const riskVal = (account * pct) / 100;
    const isCurrent = Math.abs(pct - currentRiskPct) < 0.08;
    const pal = rowPalettes[rIdx % rowPalettes.length];
    const spotStop = calcMaxStopForPosition(riskVal, account);

    const cells = state.stops.map(s => {
      const pos = calcPositionForStop(riskVal, s);
      const lev = pos / account;
      // Map leverage 0.5x..25x -> alpha 0.14..0.52
      const alpha = Math.min(0.54, Math.max(0.14, 0.14 + (Math.min(lev, 25) / 25) * 0.40));
      return `
        <td class="hm-cell" style="background:rgba(${pal.rgb}, ${alpha.toFixed(2)})"
            data-hm-copy="${pos.toFixed(2)}"
            data-hm-info="Risco ${formatMoney(riskVal, 0)} · Stop ${formatStopLabel(s)} (${lev.toFixed(1)}x)"
            title="Posição: ${formatMoney(pos, 2)} | Alavancagem: ${lev.toFixed(2)}x | Clique para copiar">
          ${formatMoneyCompact(pos)}
        </td>
      `;
    }).join('');

    return `
      <tr class="${isCurrent ? 'hm-row-current' : ''}">
        <td>
          <span class="hm-row-label">
            <span class="stop-dot" style="background:${pal.dot}"></span>
            ${pct.toFixed(pct % 1 === 0 ? 1 : 2)}%
            <span class="hm-row-sub">${formatMoney(riskVal, 0)}</span>
          </span>
        </td>
        ${cells}
        <td style="background:var(--bg-card);color:var(--text-secondary)">${formatPct(spotStop, 2)}</td>
      </tr>
    `;
  }).join('');

  els.heatmapBody.querySelectorAll('[data-hm-copy]').forEach(cell => {
    cell.addEventListener('click', () => {
      const val = cell.dataset.hmCopy;
      copyText(val, `Posição ${formatMoney(Number(val), 2)} copiada! (${cell.dataset.hmInfo})`);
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
    // Fallback for file:// contexts without clipboard permission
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
  renderChart();
  renderQuickTable();
  renderHeatmap();
}

function setTab(tab) {
  state.activeTab = tab;
  const isQuick = tab === 'quick-table';
  els.tabQuickTable.classList.toggle('active', isQuick);
  els.tabQuickTable.setAttribute('aria-selected', String(isQuick));
  els.tabHeatmap.classList.toggle('active', !isQuick);
  els.tabHeatmap.setAttribute('aria-selected', String(!isQuick));
  els.panelQuickTable.classList.toggle('hidden', !isQuick);
  els.panelHeatmap.classList.toggle('hidden', isQuick);
  saveState();
}

function bindEvents() {
  // Sidebar collapse & mobile drawer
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
    saveState();
    renderAll();
  });

  // Account input
  els.accountInput.addEventListener('input', () => {
    const val = parseFloat(els.accountInput.value);
    if (Number.isFinite(val) && val > 0) {
      state.account = val;
      saveState();
      renderAll(true);
    }
  });

  // Risk USD input -> updates risk %
  els.riskUsdInput.addEventListener('input', () => {
    const val = parseFloat(els.riskUsdInput.value);
    if (Number.isFinite(val) && val >= 0) {
      state.riskUsd = val;
      saveState();
      renderAll(true);
    }
  });

  // Risk % input -> updates risk USD
  els.riskPctInput.addEventListener('input', () => {
    const pct = parseFloat(els.riskPctInput.value);
    if (Number.isFinite(pct) && pct >= 0) {
      state.riskUsd = (state.account * pct) / 100;
      saveState();
      renderAll(true);
    }
  });

  // Target stop % input
  els.stopPctInput.addEventListener('input', () => {
    const val = parseFloat(els.stopPctInput.value);
    if (Number.isFinite(val) && val > 0) {
      state.stopPct = val;
      saveState();
      renderAll(true);
    }
  });

  // Fixed position input
  els.fixedPositionInput.addEventListener('input', () => {
    const val = parseFloat(els.fixedPositionInput.value);
    if (Number.isFinite(val) && val > 0) {
      state.fixedPosition = val;
      saveState();
      renderAll(true);
    }
  });

  // Fee input
  els.feeInput.addEventListener('input', () => {
    const val = parseFloat(els.feeInput.value);
    state.feePerSidePct = Number.isFinite(val) && val >= 0 ? val : 0;
    saveState();
    renderAll(true);
  });

  // Quick chips: Account
  document.querySelectorAll('#accountChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.account = Number(btn.dataset.account);
      saveState();
      renderAll();
    });
  });

  // Quick chips: Risk USD
  document.querySelectorAll('#riskUsdChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.riskUsd = Number(btn.dataset.riskUsd);
      saveState();
      renderAll();
    });
  });

  // Quick chips: Stop %
  document.querySelectorAll('#stopChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.stopPct = Number(btn.dataset.stop);
      saveState();
      renderAll();
    });
  });

  // Quick chips: Position Multiplier
  document.querySelectorAll('#positionChips .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.fixedPosition = state.account * Number(btn.dataset.posMult);
      saveState();
      renderAll();
    });
  });

  // Sidebar Risk % Presets
  document.querySelectorAll('#riskPresetList .preset-row').forEach(btn => {
    btn.addEventListener('click', () => {
      const pct = Number(btn.dataset.riskPct);
      state.riskUsd = (state.account * pct) / 100;
      els.appShell.classList.remove('mobile-open');
      saveState();
      renderAll();
    });
  });

  // Fee micro chips
  document.querySelectorAll('#feeChips .micro-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.feePerSidePct = Number(btn.dataset.fee);
      saveState();
      renderAll();
    });
  });

  // Currency toggle
  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.currency = btn.dataset.currency;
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
  els.tabQuickTable.addEventListener('click', () => setTab('quick-table'));
  els.tabHeatmap.addEventListener('click', () => setTab('heatmap'));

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
      showToast(`Stop ${rounded}% já está na tabela.`);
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
