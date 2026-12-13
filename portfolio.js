/* ==========================================================================
   Painel de Risco — Page 2: Portfolio Evolution & Active Trade Journal
   ========================================================================== */

(() => {
  const PF_STORAGE_KEY = 'painel_risco_portfolio_v1';

  const app = window.RiskApp;
  if (!app) return;

  const els = {
    activeTradesBadge: document.getElementById('activeTradesBadge'),

    // Stats strip
    pfCurrentBalance: document.getElementById('pfCurrentBalance'),
    pfBalanceDelta: document.getElementById('pfBalanceDelta'),
    pfTotalPnl: document.getElementById('pfTotalPnl'),
    pfTotalR: document.getElementById('pfTotalR'),
    pfWinRate: document.getElementById('pfWinRate'),
    pfWinLoss: document.getElementById('pfWinLoss'),
    pfActiveCount: document.getElementById('pfActiveCount'),
    pfActiveRisk: document.getElementById('pfActiveRisk'),

    // Actions & Drawers
    toggleNewTradeBtn: document.getElementById('toggleNewTradeBtn'),
    newTradePanel: document.getElementById('newTradePanel'),
    closeNewTradeBtn: document.getElementById('closeNewTradeBtn'),
    newTradeForm: document.getElementById('newTradeForm'),

    tfSymbol: document.getElementById('tfSymbol'),
    tfSideLong: document.getElementById('tfSideLong'),
    tfSideShort: document.getElementById('tfSideShort'),
    tfSetup: document.getElementById('tfSetup'),
    setupSuggestions: document.getElementById('setupSuggestions'),
    tfStopPct: document.getElementById('tfStopPct'),
    tfRiskUsd: document.getElementById('tfRiskUsd'),
    tfNote: document.getElementById('tfNote'),
    tfPlanRows: document.getElementById('tfPlanRows'),
    tfAddPlanRowBtn: document.getElementById('tfAddPlanRowBtn'),
    tfPlanSum: document.getElementById('tfPlanSum'),
    tfPositionPreview: document.getElementById('tfPositionPreview'),

    toggleBalancePanelBtn: document.getElementById('toggleBalancePanelBtn'),
    balancePanel: document.getElementById('balancePanel'),
    closeBalancePanelBtn: document.getElementById('closeBalancePanelBtn'),
    initialBalanceForm: document.getElementById('initialBalanceForm'),
    bpInitialInput: document.getElementById('bpInitialInput'),
    cashflowForm: document.getElementById('cashflowForm'),
    flowTypeDeposit: document.getElementById('flowTypeDeposit'),
    flowTypeWithdraw: document.getElementById('flowTypeWithdraw'),
    bpFlowAmount: document.getElementById('bpFlowAmount'),

    exportBackupBtn: document.getElementById('exportBackupBtn'),
    importBackupBtn: document.getElementById('importBackupBtn'),
    importBackupFile: document.getElementById('importBackupFile'),

    // Equity Curve
    equityMeta: document.getElementById('equityMeta'),
    equityWrap: document.getElementById('equityWrap'),
    equitySvg: document.getElementById('equitySvg'),
    equityTooltip: document.getElementById('equityTooltip'),

    // Lists & History
    activeTradesList: document.getElementById('activeTradesList'),
    setupFilterPills: document.getElementById('setupFilterPills'),
    setupStatsPill: document.getElementById('setupStatsPill'),
    historyTableBody: document.getElementById('historyTableBody'),

    // Calendar
    calBtnMonth: document.getElementById('calBtnMonth'),
    calBtnYear: document.getElementById('calBtnYear'),
    calTodayBtn: document.getElementById('calTodayBtn'),
    calPrevBtn: document.getElementById('calPrevBtn'),
    calNextBtn: document.getElementById('calNextBtn'),
    calPeriodLabel: document.getElementById('calPeriodLabel'),
    calWeekdays: document.getElementById('calWeekdays'),
    calGrid: document.getElementById('calGrid'),
    calSummaryStrip: document.getElementById('calSummaryStrip'),
    calDayDetail: document.getElementById('calDayDetail'),
    calDayDetailTitle: document.getElementById('calDayDetailTitle'),
    calDayDetailBody: document.getElementById('calDayDetailBody'),
    calCloseDetailBtn: document.getElementById('calCloseDetailBtn'),
  };

  let formSide = 'long';
  let flowType = 'deposit';
  let selectedSetupFilter = 'ALL';
  let draftTpPlan = [];

  const todayNow = new Date();
  let calView = 'month'; // 'month' | 'year'
  let calYear = todayNow.getFullYear();
  let calMonth = todayNow.getMonth(); // 0..11
  let selectedDayKey = null;

  let pf = loadPortfolio();

  /* ========================================================================
     Persistence & Helpers
     ======================================================================== */

  function loadPortfolio() {
    const calcAccount = app.getState().account || 1000;
    try {
      const raw = localStorage.getItem(PF_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          initialBalance: Number.isFinite(Number(parsed.initialBalance)) && Number(parsed.initialBalance) > 0
            ? Number(parsed.initialBalance)
            : calcAccount,
          cashflows: Array.isArray(parsed.cashflows) ? parsed.cashflows : [],
          trades: Array.isArray(parsed.trades) ? parsed.trades : [],
          defaultTpPlan: Array.isArray(parsed.defaultTpPlan)
            ? parsed.defaultTpPlan
            : [{ pctClosed: 50, rMultiple: 1 }, { pctClosed: 50, rMultiple: 2 }],
        };
      }
    } catch {
      // Ignore storage errors
    }
    return {
      initialBalance: calcAccount,
      cashflows: [],
      trades: [],
      defaultTpPlan: [{ pctClosed: 50, rMultiple: 1 }, { pctClosed: 50, rMultiple: 2 }],
    };
  }

  function savePortfolio() {
    try {
      localStorage.setItem(PF_STORAGE_KEY, JSON.stringify(pf));
    } catch {
      // Ignore quota errors
    }
  }

  function uid() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatShortDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) +
      ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function getTradeStats(trade) {
    const tps = Array.isArray(trade.tps) ? trade.tps : [];
    const hitTps = tps.filter(t => t.hit !== false);
    const closedPct = Math.min(100, hitTps.reduce((acc, t) => acc + (Number(t.pctClosed) || 0), 0));
    const remainingPct = Math.max(0, Number((100 - closedPct).toFixed(2)));
    const plannedPct = Math.min(100, tps.reduce((acc, t) => acc + (Number(t.pctClosed) || 0), 0));
    const unplannedPct = Math.max(0, Number((100 - plannedPct).toFixed(2)));
    const pnlUsd = hitTps.reduce((acc, t) => acc + (Number(t.pnlUsd) || 0), 0);
    const totalR = trade.riskUsd > 0 ? pnlUsd / trade.riskUsd : 0;
    return { closedPct, remainingPct, plannedPct, unplannedPct, pnlUsd, totalR };
  }

  function getPortfolioMetrics() {
    const netCashflows = pf.cashflows.reduce(
      (acc, cf) => acc + (cf.type === 'withdraw' ? -Math.abs(cf.amount) : Math.abs(cf.amount)),
      0
    );
    const closedTrades = pf.trades
      .filter(t => t.status === 'closed')
      .sort((a, b) => new Date(a.closedAt || a.openedAt) - new Date(b.closedAt || b.openedAt));
    const activeTrades = pf.trades
      .filter(t => t.status === 'active')
      .sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));

    let totalPnlUsd = 0;
    let totalR = 0;
    let wins = 0;
    let losses = 0;
    let bes = 0;

    closedTrades.forEach(t => {
      const s = getTradeStats(t);
      totalPnlUsd += s.pnlUsd;
      totalR += s.totalR;
      if (s.pnlUsd > 0.005) wins++;
      else if (s.pnlUsd < -0.005) losses++;
      else bes++;
    });

    const activeRiskUsd = activeTrades.reduce((acc, t) => {
      const s = getTradeStats(t);
      return acc + t.riskUsd * (s.remainingPct / 100);
    }, 0);

    const baseCapital = Math.max(0.01, pf.initialBalance + netCashflows);
    const currentBalance = Math.max(0.01, pf.initialBalance + netCashflows + totalPnlUsd);
    const pctChange = (totalPnlUsd / baseCapital) * 100;
    const decided = wins + losses;
    const winRate = decided > 0 ? (wins / decided) * 100 : null;

    return {
      netCashflows,
      closedTrades,
      activeTrades,
      totalPnlUsd,
      totalR,
      wins,
      losses,
      bes,
      winRate,
      activeRiskUsd,
      currentBalance,
      pctChange,
    };
  }

  /* ========================================================================
     Render Functions
     ======================================================================== */

  function renderStats(m) {
    // Sidebar active badge
    if (m.activeTrades.length > 0) {
      els.activeTradesBadge.textContent = String(m.activeTrades.length);
      els.activeTradesBadge.classList.remove('hidden');
    } else {
      els.activeTradesBadge.classList.add('hidden');
    }

    els.pfCurrentBalance.textContent = app.formatMoney(m.currentBalance, 2);
    const deltaSign = m.pctChange >= 0 ? '+' : '';
    els.pfBalanceDelta.textContent = `${deltaSign}${m.pctChange.toFixed(1)}%`;
    els.pfBalanceDelta.className = `pstat-delta ${m.pctChange > 0.01 ? 'pos' : m.pctChange < -0.01 ? 'neg' : ''}`;

    const pnlSign = m.totalPnlUsd > 0 ? '+' : '';
    els.pfTotalPnl.textContent = `${pnlSign}${app.formatMoney(m.totalPnlUsd, 2)}`;
    els.pfTotalPnl.className = `pstat-val ${m.totalPnlUsd > 0.005 ? 'value-emerald' : m.totalPnlUsd < -0.005 ? 'value-coral' : ''}`;
    const rSign = m.totalR > 0 ? '+' : '';
    els.pfTotalR.textContent = `${rSign}${m.totalR.toFixed(2)}R`;

    els.pfWinRate.textContent = m.winRate === null ? '—' : `${m.winRate.toFixed(0)}%`;
    els.pfWinLoss.textContent = m.bes > 0 ? `${m.wins}W / ${m.losses}L / ${m.bes}BE` : `${m.wins}W / ${m.losses}L`;

    els.pfActiveCount.textContent = String(m.activeTrades.length);
    els.pfActiveRisk.textContent = `risco ${app.formatMoney(m.activeRiskUsd, 2)}`;

    const cfNote = m.netCashflows !== 0
      ? ` · Aportes: ${m.netCashflows > 0 ? '+' : ''}${app.formatMoney(m.netCashflows, 0)}`
      : '';
    els.equityMeta.textContent = `Saldo inicial: ${app.formatMoney(pf.initialBalance, 2)}${cfNote}`;
    els.bpInitialInput.value = Number(pf.initialBalance.toFixed(2));
  }

  function renderSetupDatalist() {
    const unique = [...new Set(pf.trades.map(t => (t.setup || '').trim()).filter(Boolean))];
    els.setupSuggestions.innerHTML = unique.map(s => `<option value="${escapeHtml(s)}"></option>`).join('');
  }

  function renderEquityCurve(m) {
    const svg = els.equitySvg;
    const W = 960;
    const H = 185;
    const padL = 66;
    const padR = 24;
    const padT = 18;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const startBal = pf.initialBalance + m.netCashflows;
    let running = startBal;

    const points = [{
      label: 'Início',
      balance: running,
      pnlUsd: 0,
      totalR: 0,
      symbol: 'Saldo inicial',
      setup: '',
    }];

    m.closedTrades.forEach((t, idx) => {
      const s = getTradeStats(t);
      running += s.pnlUsd;
      points.push({
        label: `#${idx + 1}`,
        balance: running,
        pnlUsd: s.pnlUsd,
        totalR: s.totalR,
        symbol: t.symbol,
        setup: t.setup,
        date: formatShortDate(t.closedAt || t.openedAt),
      });
    });

    const values = points.map(p => p.balance);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);
    if (Math.abs(maxV - minV) < 1) {
      const pad = Math.max(startBal * 0.05, 10);
      minV = Math.max(0, minV - pad);
      maxV = maxV + pad;
    } else {
      const span = maxV - minV;
      minV = Math.max(0, minV - span * 0.14);
      maxV = maxV + span * 0.14;
    }

    const span = maxV - minV || 1;
    const isUp = running >= startBal;
    const strokeColor = isUp ? '#4CAF50' : '#9575CD';
    const fillColor = isUp ? '#1B5E20' : '#512DA8';
    const gradId = 'eqAreaGrad';

    let markup = `
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${fillColor}" stop-opacity="0.45" />
          <stop offset="100%" stop-color="${fillColor}" stop-opacity="0.00" />
        </linearGradient>
      </defs>
    `;

    // Horizontal grid lines
    const gridSteps = 3;
    for (let i = 0; i <= gridSteps; i++) {
      const ratio = i / gridSteps;
      const y = padT + plotH - ratio * plotH;
      const val = minV + ratio * span;
      markup += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.05)" stroke-dasharray="${i === 0 ? '0' : '3 3'}" />`;
      markup += `<text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#5a6073" font-size="11">${app.formatMoneyCompact(val)}</text>`;
    }

    // Baseline at initial balance
    const baseY = padT + plotH - ((startBal - minV) / span) * plotH;
    markup += `<line x1="${padL}" y1="${baseY.toFixed(1)}" x2="${W - padR}" y2="${baseY.toFixed(1)}" stroke="rgba(245, 184, 65, 0.28)" stroke-dasharray="4 4" />`;

    if (points.length === 1) {
      markup += `<text x="${(padL + plotW / 2).toFixed(1)}" y="${(baseY - 12).toFixed(1)}" text-anchor="middle" fill="#6b7280" font-size="12">Encerre seu primeiro trade para acompanhar a evolução da curva</text>`;
      svg.innerHTML = markup;
      return;
    }

    const coords = points.map((p, i) => {
      const x = padL + (i / (points.length - 1)) * plotW;
      const y = padT + plotH - ((p.balance - minV) / span) * plotH;
      return { x, y, p };
    });

    const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    markup += `<path d="${areaD}" fill="url(#${gradId})" />`;
    markup += `<path d="${lineD}" fill="none" stroke="${strokeColor}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />`;

    // Dots + X labels
    const labelStep = Math.max(1, Math.ceil(coords.length / 10));
    coords.forEach((c, i) => {
      const dotColor = i === 0 ? '#f5b841' : (c.p.pnlUsd >= 0 ? '#4CAF50' : '#9575CD');
      markup += `<circle class="eq-dot" data-idx="${i}" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="${dotColor}" stroke="#11131a" stroke-width="1.8" style="cursor:pointer" />`;
      if (i === 0 || i === coords.length - 1 || i % labelStep === 0) {
        markup += `<text x="${c.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#6b7280" font-size="11">${c.p.label}</text>`;
      }
    });

    svg.innerHTML = markup;

    svg.querySelectorAll('.eq-dot').forEach(dot => {
      const idx = Number(dot.dataset.idx);
      const c = coords[idx];
      dot.addEventListener('mouseenter', () => {
        const rect = dot.getBoundingClientRect();
        const wrapRect = els.equityWrap.getBoundingClientRect();
        const left = Math.min(Math.max(rect.left - wrapRect.left + 4, 92), wrapRect.width - 92);
        const top = Math.max(58, rect.top - wrapRect.top);
        const sign = c.p.pnlUsd > 0 ? '+' : '';
        const rSign = c.p.totalR > 0 ? '+' : '';
        const pnlColor = c.p.pnlUsd > 0 ? 'var(--emerald)' : c.p.pnlUsd < 0 ? 'var(--coral)' : 'var(--amber)';

        els.equityTooltip.innerHTML = idx === 0
          ? `<div class="eq-tt-head">Saldo Inicial</div><div class="eq-tt-row"><span>Saldo:</span><strong>${app.formatMoney(c.p.balance, 2)}</strong></div>`
          : `
            <div class="eq-tt-head">${c.p.label} · ${escapeHtml(c.p.symbol)}</div>
            <div class="eq-tt-row"><span>Setup:</span><strong>${escapeHtml(c.p.setup)}</strong></div>
            <div class="eq-tt-row"><span>Resultado:</span><strong style="color:${pnlColor}">${sign}${app.formatMoney(c.p.pnlUsd, 2)} (${rSign}${c.p.totalR.toFixed(2)}R)</strong></div>
            <div class="eq-tt-row"><span>Saldo:</span><strong>${app.formatMoney(c.p.balance, 2)}</strong></div>
          `;
        els.equityTooltip.style.left = `${left}px`;
        els.equityTooltip.style.top = `${top}px`;
        els.equityTooltip.classList.remove('hidden');
      });
      dot.addEventListener('mouseleave', () => els.equityTooltip.classList.add('hidden'));
    });
  }

  function renderActiveTrades(m) {
    if (m.activeTrades.length === 0) {
      els.activeTradesList.innerHTML = `
        <div class="card empty-state-card">
          Nenhum trade ativo no momento. Clique em <strong>+ Novo trade</strong> acima (ou em <strong>Registrar trade</strong> direto na Calculadora) para acompanhar uma posição.
        </div>
      `;
      return;
    }

    els.activeTradesList.innerHTML = m.activeTrades.map(t => {
      const s = getTradeStats(t);
      const tps = Array.isArray(t.tps) ? t.tps : [];
      const restTargetPct = s.unplannedPct > 0 ? s.unplannedPct : s.remainingPct;
      const defaultPct = Math.min(50, restTargetPct);
      const defaultR = 2;
      const previewUsd = t.riskUsd * defaultR * (defaultPct / 100);
      const stopRemLoss = t.riskUsd * (s.remainingPct / 100);
      const pnlSign = s.pnlUsd > 0 ? '+' : '';
      const rSign = s.totalR > 0 ? '+' : '';

      const tpChipsHtml = tps.length > 0
        ? `<div class="tc-tp-checklist">${tps.map((tp, idx) => {
            const isHit = tp.hit !== false;
            const neg = tp.pnlUsd < 0;
            const sign = tp.pnlUsd >= 0 ? '+' : '';
            return `
              <div class="tp-check-row ${isHit ? 'is-hit' : ''} ${neg ? 'is-neg' : ''}">
                <button type="button" class="tp-check-toggle" data-toggle-tp="${t.id}:${tp.id}" title="${isHit ? 'Clique para desmarcar este TP' : 'Clique para marcar que bateu este TP'}">
                  <span class="tp-check-box" aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  <span class="tp-check-title">TP${idx + 1}: ${Number(tp.pctClosed.toFixed(0))}% @ ${Number(tp.rMultiple.toFixed(2))}R</span>
                  <span class="tp-check-status">${isHit ? 'Bateu' : 'Pré-setado'}</span>
                  <span class="tp-check-usd">${sign}${app.formatMoney(tp.pnlUsd, 2)}</span>
                </button>
                <button type="button" class="tp-chip-del" data-del-tp="${t.id}:${tp.id}" title="Remover TP">×</button>
              </div>
            `;
          }).join('')}</div>`
        : '';

      return `
        <article class="card trade-card" data-trade-id="${t.id}">
          <div class="tc-head">
            <div class="tc-title-group">
              <span class="tc-symbol">${escapeHtml(t.symbol)}</span>
              <span class="side-pill ${t.side}">${t.side === 'short' ? 'Short' : 'Long'}</span>
              <span class="setup-pill">${escapeHtml(t.setup)}</span>
            </div>
            <div class="tc-meta-right">
              <button type="button" class="tc-edit-chip" data-edit-field="stopPct" data-edit-trade="${t.id}" title="Clique para editar a distância do Stop">
                Stop ${app.formatStopLabel(t.stopPct)}
              </button>
              <button type="button" class="tc-edit-chip" data-edit-field="riskUsd" data-edit-trade="${t.id}" title="Clique para ajustar o Risco real executado (ex: entrada escalonada)">
                Risco ${app.formatMoney(t.riskUsd, 2)}
              </button>
              <button type="button" class="remove-stop-btn" data-delete-trade="${t.id}" title="Excluir trade">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          ${t.note ? `<div class="tc-note">${escapeHtml(t.note)}</div>` : ''}

          <div class="tc-progress-block">
            <div class="tc-progress-labels">
              <span>Posição restante: <strong>${Number(s.remainingPct.toFixed(0))}%</strong></span>
              <span>Realizado: <strong style="color:${s.pnlUsd >= 0 ? 'var(--emerald)' : 'var(--coral)'}">${pnlSign}${app.formatMoney(s.pnlUsd, 2)} (${rSign}${s.totalR.toFixed(2)}R)</strong></span>
            </div>
            <div class="tc-progress-track">
              <div class="tc-progress-fill" style="width:${s.remainingPct}%"></div>
            </div>
          </div>

          ${tpChipsHtml}

          <!-- Inline TP Form (in R multiple) -->
          <div class="tc-tp-form" data-tp-box="${t.id}" data-risk="${t.riskUsd}" data-rem="${restTargetPct}">
            <div class="tc-tp-row">
              <div class="quick-chips">
                <button type="button" class="chip" data-tp-pct="25">25%</button>
                <button type="button" class="chip" data-tp-pct="50">50%</button>
                <button type="button" class="chip" data-tp-pct="75">75%</button>
                <button type="button" class="chip" data-tp-pct="${restTargetPct}" title="Preencher o que falta para completar 100% da posição">${Number(restTargetPct.toFixed(0))}% rest.</button>
              </div>
              <div class="quick-chips" style="margin-left:auto">
                <button type="button" class="chip" data-tp-r="1">1R</button>
                <button type="button" class="chip" data-tp-r="1.5">1.5R</button>
                <button type="button" class="chip" data-tp-r="2">2R</button>
                <button type="button" class="chip" data-tp-r="3">3R</button>
              </div>
            </div>
            <div class="tc-tp-row">
              <div class="tc-mini-field" title="% da posição inicial">
                <input type="number" class="tp-pct-input" min="1" max="${restTargetPct}" step="any" value="${defaultPct}" inputmode="decimal" />
                <span>%</span>
              </div>
              <div class="tc-mini-field" title="Múltiplo de risco atingido (ex: 2 = 2R)">
                <input type="number" class="tp-r-input" step="any" value="${defaultR}" inputmode="decimal" />
                <span>R</span>
              </div>
              <span class="tc-tp-preview">+${app.formatMoney(previewUsd, 2)}</span>
              <div class="tc-tp-btns">
                <button type="button" class="tc-plan-tp-btn" data-plan-tp="${t.id}" title="Adicionar à lista de TPs pré-setados (sem marcar ainda)">+ Pré-setar</button>
                <button type="button" class="tc-add-tp-btn" data-add-tp="${t.id}" title="Registrar que já bateu este TP">+ Já bateu</button>
              </div>
            </div>
          </div>

          <div class="tc-close-row">
            <button type="button" class="tc-close-btn close-tp" data-close-remaining="${t.id}" title="Fechar os ${Number(s.remainingPct.toFixed(0))}% restantes usando o R digitado acima">
              Fechar 100% (no R acima)
            </button>
            <button type="button" class="tc-close-btn close-be" data-close-be="${t.id}">
              Breakeven (0R)
            </button>
            <button type="button" class="tc-close-btn close-stop" data-close-stop="${t.id}">
              Tomei Stop (-${app.formatMoney(stopRemLoss, 2)})
            </button>
          </div>
        </article>
      `;
    }).join('');

    // Wire events inside active trade cards
    els.activeTradesList.querySelectorAll('[data-tp-box]').forEach(box => {
      const risk = Number(box.dataset.risk);
      const rem = Number(box.dataset.rem);
      const pctInput = box.querySelector('.tp-pct-input');
      const rInput = box.querySelector('.tp-r-input');
      const preview = box.querySelector('.tc-tp-preview');

      const updatePreview = () => {
        const pct = Math.min(rem, Math.max(0, parseFloat(pctInput.value) || 0));
        const r = parseFloat(rInput.value) || 0;
        const usd = risk * r * (pct / 100);
        const sign = usd >= 0 ? '+' : '';
        preview.textContent = `${sign}${app.formatMoney(usd, 2)}`;
        preview.style.color = usd >= 0 ? 'var(--emerald)' : 'var(--coral)';
      };

      pctInput.addEventListener('input', updatePreview);
      rInput.addEventListener('input', updatePreview);

      box.querySelectorAll('[data-tp-pct]').forEach(btn => {
        btn.addEventListener('click', () => {
          pctInput.value = String(Math.min(rem, Number(btn.dataset.tpPct)));
          updatePreview();
        });
      });

      box.querySelectorAll('[data-tp-r]').forEach(btn => {
        btn.addEventListener('click', () => {
          rInput.value = btn.dataset.tpR;
          updatePreview();
        });
      });
    });

    els.activeTradesList.querySelectorAll('[data-plan-tp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.planTp;
        const box = els.activeTradesList.querySelector(`[data-tp-box="${id}"]`);
        const pct = parseFloat(box.querySelector('.tp-pct-input').value);
        const r = parseFloat(box.querySelector('.tp-r-input').value);
        addTakeProfit(id, pct, r, false);
      });
    });

    els.activeTradesList.querySelectorAll('[data-add-tp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.addTp;
        const box = els.activeTradesList.querySelector(`[data-tp-box="${id}"]`);
        const pct = parseFloat(box.querySelector('.tp-pct-input').value);
        const r = parseFloat(box.querySelector('.tp-r-input').value);
        addTakeProfit(id, pct, r, true);
      });
    });

    els.activeTradesList.querySelectorAll('[data-toggle-tp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [tradeId, tpId] = btn.dataset.toggleTp.split(':');
        toggleTakeProfitHit(tradeId, tpId);
      });
    });

    els.activeTradesList.querySelectorAll('[data-del-tp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [tradeId, tpId] = btn.dataset.delTp.split(':');
        const trade = pf.trades.find(t => t.id === tradeId);
        if (!trade) return;
        trade.tps = (trade.tps || []).filter(tp => tp.id !== tpId);
        savePortfolio();
        renderPortfolio();
      });
    });

    els.activeTradesList.querySelectorAll('[data-close-remaining]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.closeRemaining;
        const trade = pf.trades.find(t => t.id === id);
        if (!trade) return;
        const s = getTradeStats(trade);
        const box = els.activeTradesList.querySelector(`[data-tp-box="${id}"]`);
        const r = parseFloat(box.querySelector('.tp-r-input').value);
        if (!Number.isFinite(r)) {
          app.showToast('Digite o múltiplo de risco (R) para encerrar.');
          return;
        }
        closeTradeWithExit(id, s.remainingPct, r, r >= 0 ? 'tp' : 'manual');
      });
    });

    els.activeTradesList.querySelectorAll('[data-close-be]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.closeBe;
        const trade = pf.trades.find(t => t.id === id);
        if (!trade) return;
        const s = getTradeStats(trade);
        closeTradeWithExit(id, s.remainingPct, 0, 'breakeven');
      });
    });

    els.activeTradesList.querySelectorAll('[data-close-stop]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.closeStop;
        const trade = pf.trades.find(t => t.id === id);
        if (!trade) return;
        const s = getTradeStats(trade);
        closeTradeWithExit(id, s.remainingPct, -1, 'stop');
      });
    });

    // Inline edit Stop % or Risk $ on active trade card
    els.activeTradesList.querySelectorAll('[data-edit-field]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tradeId = btn.dataset.editTrade;
        const field = btn.dataset.editField;
        const trade = pf.trades.find(t => t.id === tradeId);
        if (!trade) return;

        const input = document.createElement('input');
        input.type = 'number';
        input.className = 'tc-inline-input';
        input.min = '0.01';
        if (field === 'stopPct') input.max = '100';
        input.step = 'any';
        input.value = String(trade[field]);
        input.setAttribute('aria-label', field === 'stopPct' ? 'Editar stop %' : 'Editar risco');

        btn.replaceWith(input);
        input.focus();
        input.select();

        let done = false;
        const commit = () => {
          if (done) return;
          done = true;
          const val = parseFloat(input.value);
          if (!Number.isFinite(val) || val <= 0 || (field === 'stopPct' && val > 100)) {
            renderPortfolio();
            return;
          }
          const rounded = Number(val.toFixed(2));
          if (Math.abs(rounded - trade[field]) < 0.001) {
            renderPortfolio();
            return;
          }
          trade[field] = rounded;
          if (field === 'riskUsd' && Array.isArray(trade.tps) && trade.tps.length > 0) {
            trade.tps.forEach(tp => {
              tp.pnlUsd = Number((trade.riskUsd * tp.rMultiple * (tp.pctClosed / 100)).toFixed(2));
            });
          }
          savePortfolio();
          renderPortfolio();
          app.showToast(
            field === 'stopPct'
              ? `Stop atualizado para ${app.formatStopLabel(rounded)}.`
              : `Risco atualizado para ${app.formatMoney(rounded, 2)}.`
          );
        };

        input.addEventListener('keydown', ev => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            commit();
          } else if (ev.key === 'Escape') {
            done = true;
            renderPortfolio();
          }
        });
        input.addEventListener('blur', commit);
      });
    });

    els.activeTradesList.querySelectorAll('[data-delete-trade]').forEach(btn => {
      btn.addEventListener('click', () => deleteTrade(btn.dataset.deleteTrade));
    });
  }

  function renderHistory(m) {
    const setups = [...new Set(m.closedTrades.map(t => (t.setup || 'Sem setup').trim()))];
    if (selectedSetupFilter !== 'ALL' && !setups.includes(selectedSetupFilter)) {
      selectedSetupFilter = 'ALL';
    }

    els.setupFilterPills.innerHTML = [
      `<button type="button" class="chip ${selectedSetupFilter === 'ALL' ? 'active' : ''}" data-setup-filter="ALL">Todos (${m.closedTrades.length})</button>`,
      ...setups.map(st => {
        const count = m.closedTrades.filter(t => (t.setup || 'Sem setup').trim() === st).length;
        return `<button type="button" class="chip ${selectedSetupFilter === st ? 'active' : ''}" data-setup-filter="${escapeHtml(st)}">${escapeHtml(st)} (${count})</button>`;
      }),
    ].join('');

    els.setupFilterPills.querySelectorAll('[data-setup-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedSetupFilter = btn.dataset.setupFilter;
        renderHistory(getPortfolioMetrics());
      });
    });

    const filtered = selectedSetupFilter === 'ALL'
      ? [...m.closedTrades].reverse()
      : m.closedTrades.filter(t => (t.setup || 'Sem setup').trim() === selectedSetupFilter).reverse();

    if (selectedSetupFilter !== 'ALL' && filtered.length > 0) {
      let w = 0, l = 0, sumUsd = 0, sumR = 0;
      filtered.forEach(t => {
        const s = getTradeStats(t);
        sumUsd += s.pnlUsd;
        sumR += s.totalR;
        if (s.pnlUsd > 0.005) w++;
        else if (s.pnlUsd < -0.005) l++;
      });
      const wr = (w + l) > 0 ? `${((w / (w + l)) * 100).toFixed(0)}%` : '—';
      els.setupStatsPill.textContent = `${selectedSetupFilter}: ${wr} WR · ${sumR >= 0 ? '+' : ''}${sumR.toFixed(2)}R · ${sumUsd >= 0 ? '+' : ''}${app.formatMoney(sumUsd, 2)}`;
      els.setupStatsPill.classList.remove('hidden');
    } else {
      els.setupStatsPill.classList.add('hidden');
    }

    if (filtered.length === 0) {
      els.historyTableBody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center;color:var(--text-muted);padding:26px 16px">
            Nenhum trade encerrado ainda.
          </td>
        </tr>
      `;
      return;
    }

    els.historyTableBody.innerHTML = filtered.map(t => {
      const s = getTradeStats(t);
      const tps = Array.isArray(t.tps) ? t.tps : [];
      const tpSummary = tps.map(tp => {
        const pct = Number(tp.pctClosed.toFixed(0));
        if (tp.rMultiple === -1 && tp.isClose && t.closeReason === 'stop') return `Stop (${pct}%)`;
        if (tp.rMultiple === 0 && tp.isClose && t.closeReason === 'breakeven') return `BE (${pct}%)`;
        return `${pct}% @ ${Number(tp.rMultiple.toFixed(2))}R`;
      }).join(' · ');

      const badgeCls = s.pnlUsd > 0.005 ? 'win' : s.pnlUsd < -0.005 ? 'loss' : 'be';
      const rSign = s.totalR > 0 ? '+' : '';
      const usdSign = s.pnlUsd > 0 ? '+' : '';

      return `
        <tr>
          <td style="color:var(--text-secondary)">${formatShortDate(t.closedAt || t.openedAt)}</td>
          <td>
            <span class="stop-cell">
              ${escapeHtml(t.symbol)}
              <span class="side-pill ${t.side}">${t.side === 'short' ? 'S' : 'L'}</span>
            </span>
          </td>
          <td><span class="setup-pill">${escapeHtml(t.setup)}</span></td>
          <td class="num">${app.formatStopLabel(t.stopPct)}</td>
          <td class="num">${app.formatMoney(t.riskUsd, 2)}</td>
          <td style="color:var(--text-secondary);font-size:12px">${tpSummary || '—'}</td>
          <td class="num"><span class="outcome-badge ${badgeCls}">${rSign}${s.totalR.toFixed(2)}R</span></td>
          <td class="num ${s.pnlUsd > 0.005 ? 'profit-text' : s.pnlUsd < -0.005 ? 'loss-text' : ''}">
            ${usdSign}${app.formatMoney(s.pnlUsd, 2)}
          </td>
          <td class="num">
            <button type="button" class="remove-stop-btn" data-delete-history="${t.id}" title="Excluir trade do histórico">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    els.historyTableBody.querySelectorAll('[data-delete-history]').forEach(btn => {
      btn.addEventListener('click', () => deleteTrade(btn.dataset.deleteHistory));
    });
  }

  function renderPortfolio() {
    const m = getPortfolioMetrics();
    renderStats(m);
    renderSetupDatalist();
    renderEquityCurve(m);
    renderActiveTrades(m);
    renderHistory(m);
    renderCalendar();
  }

  /* ========================================================================
     Page 3: Trading Calendar (Month Days & Year Months)
     ======================================================================== */

  const MONTH_NAMES = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ];
  const MONTH_SHORT = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];

  function toDayKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function renderCalendarSummary(tradesInPeriod, bucketValues, bucketLabel) {
    if (!els.calSummaryStrip) return;
    let totalPnl = 0;
    let totalR = 0;
    let wins = 0;
    let losses = 0;
    tradesInPeriod.forEach(t => {
      const s = getTradeStats(t);
      totalPnl += s.pnlUsd;
      totalR += s.totalR;
      if (s.pnlUsd > 0.005) wins++;
      else if (s.pnlUsd < -0.005) losses++;
    });

    const posBuckets = bucketValues.filter(v => v > 0.005).length;
    const negBuckets = bucketValues.filter(v => v < -0.005).length;
    const best = bucketValues.length ? Math.max(...bucketValues) : 0;
    const worst = bucketValues.length ? Math.min(...bucketValues) : 0;
    const decided = wins + losses;
    const wr = decided > 0 ? `${((wins / decided) * 100).toFixed(0)}%` : '—';

    const pnlCls = totalPnl > 0.005 ? 'value-emerald' : totalPnl < -0.005 ? 'value-coral' : '';
    const pnlSign = totalPnl > 0 ? '+' : '';
    const rSign = totalR > 0 ? '+' : '';

    els.calSummaryStrip.innerHTML = `
      <div class="cal-stat">
        <span class="cal-stat-label">PnL líquido</span>
        <span class="cal-stat-val ${pnlCls}">${pnlSign}${app.formatMoney(totalPnl, 2)}</span>
      </div>
      <div class="cal-stat">
        <span class="cal-stat-label">Resultado (R)</span>
        <span class="cal-stat-val ${pnlCls}">${rSign}${totalR.toFixed(2)}R</span>
      </div>
      <div class="cal-stat">
        <span class="cal-stat-label">${bucketLabel}</span>
        <span class="cal-stat-val"><span class="value-emerald">${posBuckets}W</span> / <span class="value-coral">${negBuckets}L</span></span>
      </div>
      <div class="cal-stat">
        <span class="cal-stat-label">Melhor</span>
        <span class="cal-stat-val ${best > 0 ? 'value-emerald' : ''}">${best > 0 ? '+' : ''}${app.formatMoney(best, 2)}</span>
      </div>
      <div class="cal-stat">
        <span class="cal-stat-label">Pior</span>
        <span class="cal-stat-val ${worst < 0 ? 'value-coral' : ''}">${app.formatMoney(worst, 2)}</span>
      </div>
      <div class="cal-stat">
        <span class="cal-stat-label">Trades · Win Rate</span>
        <span class="cal-stat-val">${tradesInPeriod.length} · ${wr}</span>
      </div>
    `;
  }

  function renderDayDetail(dayKey, dayTrades) {
    if (!els.calDayDetail) return;
    if (!dayKey || !dayTrades || dayTrades.length === 0) {
      els.calDayDetail.classList.add('hidden');
      return;
    }
    const [y, m, d] = dayKey.split('-');
    els.calDayDetailTitle.textContent = `Trades encerrados em ${d}/${m}/${y} (${dayTrades.length})`;
    els.calDayDetailBody.innerHTML = dayTrades.map(t => {
      const s = getTradeStats(t);
      const dt = new Date(t.closedAt || t.openedAt);
      const timeStr = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const badgeCls = s.pnlUsd > 0.005 ? 'win' : s.pnlUsd < -0.005 ? 'loss' : 'be';
      const rSign = s.totalR > 0 ? '+' : '';
      const usdSign = s.pnlUsd > 0 ? '+' : '';
      return `
        <tr>
          <td style="color:var(--text-secondary)">${timeStr}</td>
          <td>
            <span class="stop-cell">
              ${escapeHtml(t.symbol)}
              <span class="side-pill ${t.side}">${t.side === 'short' ? 'S' : 'L'}</span>
            </span>
          </td>
          <td><span class="setup-pill">${escapeHtml(t.setup)}</span></td>
          <td class="num">${app.formatStopLabel(t.stopPct)}</td>
          <td class="num">${app.formatMoney(t.riskUsd, 2)}</td>
          <td class="num"><span class="outcome-badge ${badgeCls}">${rSign}${s.totalR.toFixed(2)}R</span></td>
          <td class="num ${s.pnlUsd > 0.005 ? 'profit-text' : s.pnlUsd < -0.005 ? 'loss-text' : ''}">
            ${usdSign}${app.formatMoney(s.pnlUsd, 2)}
          </td>
        </tr>
      `;
    }).join('');
    els.calDayDetail.classList.remove('hidden');
  }

  function renderCalendar() {
    if (!els.calGrid) return;
    const closed = pf.trades.filter(t => t.status === 'closed');
    const baseCap = Math.max(0.01, pf.initialBalance + pf.cashflows.reduce(
      (acc, cf) => acc + (cf.type === 'withdraw' ? -Math.abs(cf.amount) : Math.abs(cf.amount)), 0
    ));
    const todayKey = toDayKey(new Date());

    els.calBtnMonth.classList.toggle('active', calView === 'month');
    els.calBtnYear.classList.toggle('active', calView === 'year');

    if (calView === 'month') {
      els.calWeekdays.classList.remove('hidden');
      els.calGrid.classList.remove('is-year');
      els.calPeriodLabel.textContent = `${MONTH_NAMES[calMonth]} de ${calYear}`;

      // Map trades in this month by YYYY-MM-DD
      const byDay = {};
      const monthTrades = [];
      closed.forEach(t => {
        const d = new Date(t.closedAt || t.openedAt);
        if (d.getFullYear() === calYear && d.getMonth() === calMonth) {
          const key = toDayKey(d);
          if (!byDay[key]) byDay[key] = [];
          byDay[key].push(t);
          monthTrades.push(t);
        }
      });

      const firstWeekday = new Date(calYear, calMonth, 1).getDay(); // 0=Sun..6=Sat
      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
      const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

      const dayPnls = [];
      let html = '';
      for (let i = 0; i < totalCells; i++) {
        const dayNum = i - firstWeekday + 1;
        if (dayNum < 1 || dayNum > daysInMonth) {
          html += `<div class="cal-cell is-empty"></div>`;
          continue;
        }
        const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        const trades = byDay[key] || [];
        const isToday = key === todayKey;
        const isSelected = key === selectedDayKey;

        if (trades.length === 0) {
          html += `
            <div class="cal-cell ${isToday ? 'is-today' : ''}">
              <span class="cal-day-num">${dayNum}</span>
            </div>
          `;
        } else {
          let pnl = 0;
          let sumR = 0;
          trades.forEach(t => {
            const s = getTradeStats(t);
            pnl += s.pnlUsd;
            sumR += s.totalR;
          });
          dayPnls.push(pnl);
          const pct = (pnl / baseCap) * 100;
          const stateCls = pnl > 0.005 ? 'is-pos' : pnl < -0.005 ? 'is-neg' : 'is-be';
          const sign = pnl > 0 ? '+' : '';
          const rSign = sumR > 0 ? '+' : '';
          html += `
            <button type="button" class="cal-cell is-clickable ${stateCls} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}" data-cal-day="${key}">
              <span class="cal-day-num">${dayNum}</span>
              <span class="cal-pnl">${sign}${app.formatMoney(pnl, 2)}</span>
              <span class="cal-sub">${rSign}${sumR.toFixed(1)}R · ${sign}${pct.toFixed(1)}%</span>
              <span class="cal-trades-count">${trades.length} ${trades.length === 1 ? 'trade' : 'trades'}</span>
            </button>
          `;
        }
      }

      els.calGrid.innerHTML = html;
      renderCalendarSummary(monthTrades, dayPnls, 'Dias (W/L)');
      renderDayDetail(selectedDayKey, selectedDayKey ? byDay[selectedDayKey] : null);

      els.calGrid.querySelectorAll('[data-cal-day]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.calDay;
          selectedDayKey = selectedDayKey === key ? null : key;
          renderCalendar();
        });
      });
    } else {
      // Year view: 12 months
      els.calWeekdays.classList.add('hidden');
      els.calGrid.classList.add('is-year');
      els.calPeriodLabel.textContent = String(calYear);
      els.calDayDetail.classList.add('hidden');

      const byMonth = Array.from({ length: 12 }, () => []);
      const yearTrades = [];
      closed.forEach(t => {
        const d = new Date(t.closedAt || t.openedAt);
        if (d.getFullYear() === calYear) {
          byMonth[d.getMonth()].push(t);
          yearTrades.push(t);
        }
      });

      const curNow = new Date();
      const monthPnls = [];
      els.calGrid.innerHTML = byMonth.map((trades, mIdx) => {
        const isCurrentMonth = curNow.getFullYear() === calYear && curNow.getMonth() === mIdx;
        if (trades.length === 0) {
          return `
            <button type="button" class="cal-cell is-clickable ${isCurrentMonth ? 'is-today' : ''}" data-cal-month="${mIdx}">
              <span class="cal-day-num">${MONTH_SHORT[mIdx]}</span>
              <span class="cal-trades-count">Sem trades</span>
            </button>
          `;
        }
        let pnl = 0;
        let sumR = 0;
        let w = 0;
        let l = 0;
        trades.forEach(t => {
          const s = getTradeStats(t);
          pnl += s.pnlUsd;
          sumR += s.totalR;
          if (s.pnlUsd > 0.005) w++;
          else if (s.pnlUsd < -0.005) l++;
        });
        monthPnls.push(pnl);
        const pct = (pnl / baseCap) * 100;
        const stateCls = pnl > 0.005 ? 'is-pos' : pnl < -0.005 ? 'is-neg' : 'is-be';
        const sign = pnl > 0 ? '+' : '';
        const rSign = sumR > 0 ? '+' : '';
        const wr = (w + l) > 0 ? `${((w / (w + l)) * 100).toFixed(0)}% WR` : '—';
        return `
          <button type="button" class="cal-cell is-clickable ${stateCls} ${isCurrentMonth ? 'is-today' : ''}" data-cal-month="${mIdx}">
            <span class="cal-day-num">${MONTH_SHORT[mIdx]}</span>
            <span class="cal-pnl">${sign}${app.formatMoney(pnl, 2)}</span>
            <span class="cal-sub">${rSign}${sumR.toFixed(1)}R · ${sign}${pct.toFixed(1)}%</span>
            <span class="cal-trades-count">${trades.length} ${trades.length === 1 ? 'trade' : 'trades'} · ${wr}</span>
          </button>
        `;
      }).join('');

      renderCalendarSummary(yearTrades, monthPnls, 'Meses (W/L)');

      els.calGrid.querySelectorAll('[data-cal-month]').forEach(btn => {
        btn.addEventListener('click', () => {
          calMonth = Number(btn.dataset.calMonth);
          calView = 'month';
          selectedDayKey = null;
          renderCalendar();
        });
      });
    }
  }

  /* ========================================================================
     Actions (Open, Add TP, Close, Delete, Cashflow, Backup)
     ======================================================================== */

  function addTakeProfit(tradeId, pctClosed, rMultiple, hit = true) {
    const trade = pf.trades.find(t => t.id === tradeId);
    if (!trade || trade.status !== 'active') return;
    const s = getTradeStats(trade);
    if (!Number.isFinite(pctClosed) || pctClosed <= 0) {
      app.showToast('Informe a % da posição.');
      return;
    }
    if (!Number.isFinite(rMultiple)) {
      app.showToast('Informe o múltiplo de risco (R).');
      return;
    }

    if (!hit) {
      if (s.unplannedPct <= 0.05) {
        app.showToast('Você já planejou 100% da posição nos TPs acima.');
        return;
      }
      const clampedPlan = Math.min(s.unplannedPct, pctClosed);
      const planPnl = Number((trade.riskUsd * rMultiple * (clampedPlan / 100)).toFixed(2));
      trade.tps.push({
        id: uid(),
        pctClosed: clampedPlan,
        rMultiple,
        pnlUsd: planPnl,
        hit: false,
        at: new Date().toISOString(),
      });
      savePortfolio();
      renderPortfolio();
      app.showToast(`TP pré-setado: ${Number(clampedPlan.toFixed(0))}% @ ${rMultiple}R (${planPnl >= 0 ? '+' : ''}${app.formatMoney(planPnl, 2)}).`);
      return;
    }

    const clampedPct = Math.min(s.remainingPct, pctClosed);
    const pnlUsd = Number((trade.riskUsd * rMultiple * (clampedPct / 100)).toFixed(2));
    trade.tps.push({
      id: uid(),
      pctClosed: clampedPct,
      rMultiple,
      pnlUsd,
      hit: true,
      at: new Date().toISOString(),
    });

    const after = getTradeStats(trade);
    if (after.remainingPct <= 0.05) {
      trade.tps = trade.tps.filter(tp => tp.hit !== false);
      trade.status = 'closed';
      trade.closedAt = new Date().toISOString();
      trade.closeReason = after.pnlUsd > 0.005 ? 'tp' : after.pnlUsd < -0.005 ? 'stop' : 'breakeven';
      savePortfolio();
      renderPortfolio();
      app.showToast(`Trade ${trade.symbol} encerrado 100%! (${after.pnlUsd >= 0 ? '+' : ''}${app.formatMoney(after.pnlUsd, 2)})`);
    } else {
      savePortfolio();
      renderPortfolio();
      app.showToast(`TP registrado: ${Number(clampedPct.toFixed(0))}% @ ${rMultiple}R (${pnlUsd >= 0 ? '+' : ''}${app.formatMoney(pnlUsd, 2)})`);
    }
  }

  function toggleTakeProfitHit(tradeId, tpId) {
    const trade = pf.trades.find(t => t.id === tradeId);
    if (!trade || trade.status !== 'active') return;
    const tp = (trade.tps || []).find(item => item.id === tpId);
    if (!tp) return;

    const currentlyHit = tp.hit !== false;
    if (currentlyHit) {
      tp.hit = false;
      savePortfolio();
      renderPortfolio();
      return;
    }

    const s = getTradeStats(trade);
    if (s.remainingPct <= 0.01) {
      app.showToast('Posição já está 100% fechada.');
      return;
    }
    if (tp.pctClosed > s.remainingPct) {
      tp.pctClosed = s.remainingPct;
    }
    tp.pnlUsd = Number((trade.riskUsd * tp.rMultiple * (tp.pctClosed / 100)).toFixed(2));
    tp.hit = true;
    tp.at = new Date().toISOString();

    const after = getTradeStats(trade);
    if (after.remainingPct <= 0.05) {
      trade.tps = trade.tps.filter(item => item.hit !== false);
      trade.status = 'closed';
      trade.closedAt = new Date().toISOString();
      trade.closeReason = after.pnlUsd > 0.005 ? 'tp' : after.pnlUsd < -0.005 ? 'stop' : 'breakeven';
      savePortfolio();
      renderPortfolio();
      app.showToast(`Trade ${trade.symbol} 100% realizado! (${after.pnlUsd >= 0 ? '+' : ''}${app.formatMoney(after.pnlUsd, 2)})`);
    } else {
      savePortfolio();
      renderPortfolio();
      app.showToast(`TP marcado: ${Number(tp.pctClosed.toFixed(0))}% @ ${tp.rMultiple}R (${tp.pnlUsd >= 0 ? '+' : ''}${app.formatMoney(tp.pnlUsd, 2)})`);
    }
  }

  function closeTradeWithExit(tradeId, remainingPct, rMultiple, reason) {
    const trade = pf.trades.find(t => t.id === tradeId);
    if (!trade || trade.status !== 'active') return;

    // Remove unhit planned TPs before closing
    trade.tps = (trade.tps || []).filter(tp => tp.hit !== false);

    if (remainingPct > 0.01) {
      const pnlUsd = Number((trade.riskUsd * rMultiple * (remainingPct / 100)).toFixed(2));
      trade.tps.push({
        id: uid(),
        pctClosed: remainingPct,
        rMultiple,
        pnlUsd,
        hit: true,
        isClose: true,
        at: new Date().toISOString(),
      });
    }

    trade.status = 'closed';
    trade.closedAt = new Date().toISOString();
    trade.closeReason = reason;

    const after = getTradeStats(trade);
    savePortfolio();
    renderPortfolio();

    const sign = after.pnlUsd > 0 ? '+' : '';
    app.showToast(`Trade ${trade.symbol} encerrado: ${sign}${app.formatMoney(after.pnlUsd, 2)} (${after.totalR >= 0 ? '+' : ''}${after.totalR.toFixed(2)}R).`);
  }

  function deleteTrade(tradeId) {
    const idx = pf.trades.findIndex(t => t.id === tradeId);
    if (idx === -1) return;
    pf.trades.splice(idx, 1);
    savePortfolio();
    renderPortfolio();
    app.showToast('Trade removido.');
  }

  function updateNewTradePreview() {
    const stop = parseFloat(els.tfStopPct.value) || 0;
    const risk = parseFloat(els.tfRiskUsd.value) || 0;
    const pos = stop > 0 && risk > 0 ? app.calcPositionForStop(risk, stop) : 0;
    els.tfPositionPreview.textContent = `Posição est.: ${app.formatMoney(pos, 2)}`;
  }

  function renderDraftTpPlan() {
    if (!els.tfPlanRows) return;
    els.tfPlanRows.innerHTML = draftTpPlan.map((item, idx) => `
      <div class="tf-plan-row" data-plan-idx="${idx}">
        <span class="tf-plan-tag">TP${idx + 1}</span>
        <input type="number" class="plan-pct-inp" min="1" max="100" step="any" value="${item.pctClosed}" inputmode="decimal" aria-label="% do TP${idx + 1}" />
        <span class="tf-plan-unit">% @</span>
        <input type="number" class="plan-r-inp" step="any" value="${item.rMultiple}" inputmode="decimal" aria-label="R do TP${idx + 1}" />
        <span class="tf-plan-unit">R</span>
        <button type="button" class="tp-chip-del" data-del-plan="${idx}" title="Remover TP${idx + 1}">×</button>
      </div>
    `).join('');

    const totalPct = draftTpPlan.reduce((acc, p) => acc + (Number(p.pctClosed) || 0), 0);
    els.tfPlanSum.textContent = `${Number(totalPct.toFixed(0))}% planejado`;
    els.tfPlanSum.className = `tf-plan-sum ${Math.abs(totalPct - 100) < 0.5 ? 'ok' : totalPct > 100 ? 'over' : ''}`;

    els.tfPlanRows.querySelectorAll('.tf-plan-row').forEach(row => {
      const idx = Number(row.dataset.planIdx);
      row.querySelector('.plan-pct-inp').addEventListener('input', e => {
        draftTpPlan[idx].pctClosed = parseFloat(e.target.value) || 0;
        const sum = draftTpPlan.reduce((acc, p) => acc + (Number(p.pctClosed) || 0), 0);
        els.tfPlanSum.textContent = `${Number(sum.toFixed(0))}% planejado`;
        els.tfPlanSum.className = `tf-plan-sum ${Math.abs(sum - 100) < 0.5 ? 'ok' : sum > 100 ? 'over' : ''}`;
      });
      row.querySelector('.plan-r-inp').addEventListener('input', e => {
        draftTpPlan[idx].rMultiple = parseFloat(e.target.value) || 0;
      });
    });

    els.tfPlanRows.querySelectorAll('[data-del-plan]').forEach(btn => {
      btn.addEventListener('click', () => {
        draftTpPlan.splice(Number(btn.dataset.delPlan), 1);
        renderDraftTpPlan();
      });
    });
  }

  function openNewTradeFromCalc() {
    const st = app.getState();
    els.tfStopPct.value = Number(st.stopPct.toFixed(2));
    els.tfRiskUsd.value = Number(st.riskUsd.toFixed(2));
    if (st.contractType === 'inverse-short') {
      formSide = 'short';
      els.tfSideShort.classList.add('active-short');
      els.tfSideLong.classList.remove('active-long');
    } else if (st.contractType === 'inverse-long') {
      formSide = 'long';
      els.tfSideLong.classList.add('active-long');
      els.tfSideShort.classList.remove('active-short');
    }
    draftTpPlan = (pf.defaultTpPlan || []).map(p => ({ ...p }));
    renderDraftTpPlan();
    els.balancePanel.classList.add('hidden');
    els.newTradePanel.classList.remove('hidden');
    updateNewTradePreview();
    els.tfSetup.focus();
  }

  /* ========================================================================
     Event Binding
     ======================================================================== */

  function bindPortfolioEvents() {
    els.toggleNewTradeBtn.addEventListener('click', () => {
      const opening = els.newTradePanel.classList.contains('hidden');
      els.balancePanel.classList.add('hidden');
      if (opening) {
        openNewTradeFromCalc();
      } else {
        els.newTradePanel.classList.add('hidden');
      }
    });

    els.closeNewTradeBtn.addEventListener('click', () => {
      els.newTradePanel.classList.add('hidden');
    });

    els.toggleBalancePanelBtn.addEventListener('click', () => {
      els.newTradePanel.classList.add('hidden');
      els.balancePanel.classList.toggle('hidden');
    });

    els.closeBalancePanelBtn.addEventListener('click', () => {
      els.balancePanel.classList.add('hidden');
    });

    // Symbol quick chips
    document.querySelectorAll('#symbolChips .chip').forEach(btn => {
      btn.addEventListener('click', () => {
        els.tfSymbol.value = btn.dataset.symbol;
        document.querySelectorAll('#symbolChips .chip').forEach(c => c.classList.toggle('active', c === btn));
      });
    });

    // Side toggle
    els.tfSideLong.addEventListener('click', () => {
      formSide = 'long';
      els.tfSideLong.classList.add('active-long');
      els.tfSideShort.classList.remove('active-short');
    });
    els.tfSideShort.addEventListener('click', () => {
      formSide = 'short';
      els.tfSideShort.classList.add('active-short');
      els.tfSideLong.classList.remove('active-long');
    });

    els.tfStopPct.addEventListener('input', updateNewTradePreview);
    els.tfRiskUsd.addEventListener('input', updateNewTradePreview);

    // TP Plan template chips + Add row button
    document.querySelectorAll('#tpTemplateChips .chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.tpTpl || '';
        draftTpPlan = raw
          ? raw.split(',').map(pair => {
              const [p, r] = pair.split(':').map(Number);
              return { pctClosed: p, rMultiple: r };
            })
          : [];
        renderDraftTpPlan();
      });
    });

    if (els.tfAddPlanRowBtn) {
      els.tfAddPlanRowBtn.addEventListener('click', () => {
        const used = draftTpPlan.reduce((acc, p) => acc + (Number(p.pctClosed) || 0), 0);
        const rem = Math.max(10, Math.min(50, 100 - used));
        const nextR = draftTpPlan.length > 0
          ? Number(((draftTpPlan[draftTpPlan.length - 1].rMultiple || 1) + 1).toFixed(1))
          : 1;
        draftTpPlan.push({ pctClosed: rem, rMultiple: nextR });
        renderDraftTpPlan();
      });
    }

    // Submit new active trade
    els.newTradeForm.addEventListener('submit', e => {
      e.preventDefault();
      const symbol = (els.tfSymbol.value || '').trim().toUpperCase();
      const setup = (els.tfSetup.value || '').trim();
      const stopPct = parseFloat(els.tfStopPct.value);
      const riskUsd = parseFloat(els.tfRiskUsd.value);
      const note = (els.tfNote.value || '').trim();

      if (!symbol || !setup || !Number.isFinite(stopPct) || stopPct <= 0 || !Number.isFinite(riskUsd) || riskUsd <= 0) {
        app.showToast('Preencha ativo, setup, stop e risco corretamente.');
        return;
      }

      const validPlan = draftTpPlan
        .filter(p => Number(p.pctClosed) > 0 && Number.isFinite(Number(p.rMultiple)))
        .map(p => ({ pctClosed: Number(p.pctClosed), rMultiple: Number(p.rMultiple) }));

      // Remember last used TP plan for next trades
      pf.defaultTpPlan = validPlan.map(p => ({ ...p }));

      const plannedTps = validPlan.map(p => ({
        id: uid(),
        pctClosed: p.pctClosed,
        rMultiple: p.rMultiple,
        pnlUsd: Number((riskUsd * p.rMultiple * (p.pctClosed / 100)).toFixed(2)),
        hit: false,
        at: null,
      }));

      pf.trades.push({
        id: uid(),
        openedAt: new Date().toISOString(),
        closedAt: null,
        status: 'active',
        closeReason: null,
        symbol,
        side: formSide,
        setup,
        stopPct,
        riskUsd,
        note,
        tps: plannedTps,
      });

      els.tfNote.value = '';
      els.newTradePanel.classList.add('hidden');
      savePortfolio();
      renderPortfolio();
      app.showToast(`Trade ${symbol} (${formSide.toUpperCase()}) aberto!`);
    });

    // Initial balance update
    els.initialBalanceForm.addEventListener('submit', e => {
      e.preventDefault();
      const val = parseFloat(els.bpInitialInput.value);
      if (!Number.isFinite(val) || val <= 0) {
        app.showToast('Digite um saldo inicial válido.');
        return;
      }
      pf.initialBalance = Number(val.toFixed(2));
      savePortfolio();
      renderPortfolio();
      app.showToast(`Saldo inicial atualizado para ${app.formatMoney(pf.initialBalance, 2)}.`);
    });

    // Cashflow type toggle
    els.flowTypeDeposit.addEventListener('click', () => {
      flowType = 'deposit';
      els.flowTypeDeposit.classList.add('active');
      els.flowTypeWithdraw.classList.remove('active');
    });
    els.flowTypeWithdraw.addEventListener('click', () => {
      flowType = 'withdraw';
      els.flowTypeWithdraw.classList.add('active');
      els.flowTypeDeposit.classList.remove('active');
    });

    // Register deposit/withdraw
    els.cashflowForm.addEventListener('submit', e => {
      e.preventDefault();
      const amt = parseFloat(els.bpFlowAmount.value);
      if (!Number.isFinite(amt) || amt <= 0) {
        app.showToast('Digite um valor válido.');
        return;
      }
      pf.cashflows.push({
        id: uid(),
        date: new Date().toISOString(),
        type: flowType,
        amount: Number(amt.toFixed(2)),
      });
      els.bpFlowAmount.value = '';
      savePortfolio();
      renderPortfolio();
      app.showToast(`${flowType === 'deposit' ? 'Depósito' : 'Saque'} de ${app.formatMoney(amt, 2)} registrado!`);
    });

    // Export JSON Backup
    els.exportBackupBtn.addEventListener('click', () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        portfolio: pf,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `painel-risco-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      app.showToast('Backup JSON exportado!');
    });

    // Import JSON Backup
    els.importBackupBtn.addEventListener('click', () => els.importBackupFile.click());
    els.importBackupFile.addEventListener('change', async () => {
      const file = els.importBackupFile.files && els.importBackupFile.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const imported = data.portfolio || data;
        if (!Array.isArray(imported.trades) || !Number.isFinite(Number(imported.initialBalance))) {
          throw new Error('Formato inválido');
        }
        pf = {
          initialBalance: Number(imported.initialBalance),
          cashflows: Array.isArray(imported.cashflows) ? imported.cashflows : [],
          trades: imported.trades,
        };
        savePortfolio();
        renderPortfolio();
        app.showToast(`Backup importado (${pf.trades.length} trades)!`);
      } catch {
        app.showToast('Arquivo de backup inválido.');
      } finally {
        els.importBackupFile.value = '';
      }
    });
    // Calendar controls
    if (els.calBtnMonth) {
      els.calBtnMonth.addEventListener('click', () => {
        calView = 'month';
        renderCalendar();
      });
    }
    if (els.calBtnYear) {
      els.calBtnYear.addEventListener('click', () => {
        calView = 'year';
        selectedDayKey = null;
        renderCalendar();
      });
    }
    if (els.calPrevBtn) {
      els.calPrevBtn.addEventListener('click', () => {
        selectedDayKey = null;
        if (calView === 'month') {
          calMonth--;
          if (calMonth < 0) { calMonth = 11; calYear--; }
        } else {
          calYear--;
        }
        renderCalendar();
      });
    }
    if (els.calNextBtn) {
      els.calNextBtn.addEventListener('click', () => {
        selectedDayKey = null;
        if (calView === 'month') {
          calMonth++;
          if (calMonth > 11) { calMonth = 0; calYear++; }
        } else {
          calYear++;
        }
        renderCalendar();
      });
    }
    if (els.calTodayBtn) {
      els.calTodayBtn.addEventListener('click', () => {
        const now = new Date();
        calYear = now.getFullYear();
        calMonth = now.getMonth();
        selectedDayKey = null;
        renderCalendar();
      });
    }
    if (els.calCloseDetailBtn) {
      els.calCloseDetailBtn.addEventListener('click', () => {
        selectedDayKey = null;
        renderCalendar();
      });
    }
  }

  window.PortfolioApp = {
    render: renderPortfolio,
    renderCalendar,
    openNewTradeFromCalc,
  };

  bindPortfolioEvents();
  renderPortfolio();
})();
