'use strict';

(() => {
  const cfg = window.OFFER;
  const flow = window.CHAT_FLOW;
  const faqList = window.FAQ_ANSWERS || [];

  const STORAGE_KEY = 'fernanda-wa-sim-v3';
  const OFFER_TIMER_KEY = 'fernanda-wa-offer-start-v3';
  const THEME_KEY = 'fernanda-wa-theme-v2';
  const SOUND_KEY = 'fernanda-wa-sound-v2';

  // DOM references
  const landingScreen = document.getElementById('landing-screen');
  const landingAvatar = document.getElementById('landing-avatar');
  const btnStartChat = document.getElementById('btn-start-chat');
  const waShell = document.getElementById('wa-shell');

  const chatStream = document.getElementById('chat-stream');
  const chatInner = document.getElementById('chat-inner');
  const headerStatus = document.getElementById('header-status');
  const headerAvatar = document.getElementById('header-avatar');
  const profileHeroImg = document.getElementById('profile-hero-img');
  const btnBack = document.getElementById('btn-back');
  const btnMenu = document.getElementById('btn-menu');
  const waMenu = document.getElementById('wa-menu');
  const menuSoundLabel = document.getElementById('menu-sound-label');
  const menuThemeLabel = document.getElementById('menu-theme-label');
  const btnVideo = document.getElementById('btn-video');
  const btnCall = document.getElementById('btn-call');
  const btnProfile = document.getElementById('btn-profile');
  const profileBackdrop = document.getElementById('profile-backdrop');
  const profileClose = document.getElementById('profile-close');
  const profileGoOffer = document.getElementById('profile-go-offer');
  const scrollDownBtn = document.getElementById('scroll-down');

  // Contextual bottom composer (ONLY shown on the name step!)
  const composer = document.getElementById('composer');
  const composerForm = document.getElementById('composer-form');
  const composerInput = document.getElementById('composer-input');
  const composerUnit = document.getElementById('composer-unit');
  const composerHint = document.getElementById('composer-hint');

  const toastEl = document.getElementById('wa-toast');
  const privacyDialog = document.getElementById('privacy-dialog');

  // Checkout bottom-sheet drawer
  const checkoutOverlay = document.getElementById('checkout-overlay');
  const checkoutBackdrop = document.getElementById('checkout-backdrop');
  const checkoutSheet = document.getElementById('checkout-sheet');
  const checkoutGrabZone = document.getElementById('checkout-grab-zone');
  const checkoutIframe = document.getElementById('checkout-iframe');
  const checkoutLoader = document.getElementById('checkout-loader');
  const checkoutClose = document.getElementById('checkout-close');
  const checkoutReload = document.getElementById('checkout-reload');
  const checkoutExternal = document.getElementById('checkout-external');
  const checkoutFallback = document.getElementById('checkout-fallback-link');
  const checkoutDomain = document.getElementById('checkout-domain');

  // Ensure profile modal & composer start strictly hidden
  profileBackdrop.hidden = true;
  composer.hidden = true;
  composerUnit.hidden = true;

  // Theme defaults to DARK MODE
  const savedTheme = localStorage.getItem(THEME_KEY);
  document.body.classList.toggle('theme-dark', savedTheme !== 'light');
  updateThemeColorMeta();

  let state = loadState();
  let runToken = 0;
  let lastSender = null;
  let activeInteractive = null;
  let toastTimer = null;
  let offerCountdownTimer = null;
  let audioCtx = null;
  let soundEnabled = localStorage.getItem(SOUND_KEY) !== 'off';
  let initiationSent = false;
  let chatBooted = false;

  updateMenuLabels();
  persistUtms();

  [headerAvatar, profileHeroImg, landingAvatar].forEach((img) => {
    if (!img) return;
    img.addEventListener('error', () => {
      if (cfg.avatarFallbackUrl && img.getAttribute('src') !== cfg.avatarFallbackUrl) {
        img.src = cfg.avatarFallbackUrl;
      }
    });
  });

  function updateThemeColorMeta() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    meta.setAttribute('content', document.body.classList.contains('theme-dark') ? '#202c33' : '#008069');
  }

  function esc(val) {
    return String(val ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  function formatWaText(raw) {
    let s = esc(raw);
    s = s.replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
    s = s.replace(/_([^_\n]+)_/g, '<em>$1</em>');
    return s;
  }

  function formatMoney(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function formatMeters(val) {
    return Number(val).toFixed(2).replace('.', ',');
  }

  function nowTime() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function wait(ms, token) {
    return new Promise((resolve) => {
      setTimeout(() => resolve(token === runToken), ms);
    });
  }

  /*
   * Cálculo realista do tempo de escrita ("a escrever…") baseado na quantidade de letras.
   * Mínimo natural: 2,2 s · Ritmo humano: ~55 ms por letra + 900 ms · Máximo: 20 s.
   */
  function computeTypingDelay(text) {
    const plain = String(text || '').replace(/[*_]/g, '').trim();
    const len = plain.length;
    return Math.min(20000, Math.max(2200, Math.round(len * 55 + 900)));
  }

  function loadState() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object' && raw.answers && Array.isArray(raw.history)) {
        return raw;
      }
    } catch (_) {}
    return { started: false, answers: {}, history: [], currentIndex: 0 };
  }

  function saveState() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function persistUtms() {
    const params = new URLSearchParams(location.search);
    const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck'];
    let saved = {};
    try {
      saved = JSON.parse(sessionStorage.getItem('quiz-visit-utm-v2') || '{}') || {};
    } catch (_) {}
    let changed = false;
    keys.forEach((k) => {
      const v = params.get(k);
      if (v) {
        saved[k] = v;
        changed = true;
      }
    });
    if (changed) {
      try {
        sessionStorage.setItem('quiz-visit-utm-v2', JSON.stringify(saved));
      } catch (_) {}
    }
  }

  function buildCheckoutUrl() {
    const u = new URL(cfg.checkoutUrl);
    const params = new URLSearchParams(location.search);
    let saved = {};
    try {
      saved = JSON.parse(sessionStorage.getItem('quiz-visit-utm-v2') || '{}') || {};
    } catch (_) {}
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck'].forEach((k) => {
      const v = params.get(k) || saved[k];
      if (v) u.searchParams.set(k, v);
    });
    return u.href;
  }

  function unlockAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    } catch (_) {}
  }

  function playTone(kind) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (kind === 'in') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.085);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (kind === 'out') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(610, now + 0.055);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
      }
    } catch (_) {}
  }

  function showToast(msg) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  function scrollToBottom(instant = false) {
    const doScroll = () => {
      chatStream.scrollTo({
        top: chatStream.scrollHeight,
        behavior: instant ? 'auto' : 'smooth'
      });
    };
    requestAnimationFrame(() => {
      doScroll();
      if (!instant) setTimeout(doScroll, 100);
    });
  }

  function setStatus(text, isTyping = false) {
    headerStatus.textContent = text;
    headerStatus.classList.toggle('is-typing', isTyping);
  }

  // Composer strictly ONLY opens on the name step!
  function hideComposer() {
    composer.hidden = true;
    composerInput.value = '';
    composerHint.hidden = true;
    composerHint.textContent = '';
    composerUnit.hidden = true;
    composerInput.blur();
  }

  function showNameComposer() {
    composerHint.hidden = true;
    composerHint.textContent = '';
    composerUnit.hidden = true;
    composerInput.type = 'text';
    composerInput.inputMode = 'text';
    composerInput.maxLength = 40;
    composerInput.placeholder = 'Escreve o teu primeiro nome…';
    composerInput.value = typeof state.answers.name === 'string' ? state.answers.name : '';
    composer.hidden = false;
    scrollToBottom();
    setTimeout(() => {
      composerInput.focus({ preventScroll: true });
      scrollToBottom();
    }, 200);
  }

  function clearInteractive() {
    if (activeInteractive && activeInteractive.parentNode) {
      activeInteractive.remove();
    }
    activeInteractive = null;
    hideComposer();
  }

  function makeTicksSvg(double = true) {
    if (!double) {
      return '<svg viewBox="0 0 16 11" width="14" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6l3.2 3.2L11.5 2"/></svg>';
    }
    return '<svg viewBox="0 0 18 11" width="16" height="10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 6l3.2 3.2L10.8 2"/><path d="M6.2 6l3.2 3.2L15.6 2"/></svg>';
  }

  function appendMessageRow(dir, bubbleEl, isCard = false) {
    const row = document.createElement('div');
    const isFirst = lastSender !== dir;
    row.className = `msg-row ${dir}${isFirst ? ' is-first' : ''}`;
    if (isCard) bubbleEl.classList.add('is-card');
    row.appendChild(bubbleEl);
    chatInner.appendChild(row);
    lastSender = dir;
    return row;
  }

  function renderIncomingText(text, time = nowTime(), silent = false) {
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.innerHTML = `<span class="msg-text">${formatWaText(text)}</span><span class="msg-meta">${esc(time)}</span>`;
    appendMessageRow('in', bubble);
    if (!silent) playTone('in');
    scrollToBottom(silent);
    return bubble;
  }

  function renderIncomingImage(msg, time = nowTime(), silent = false) {
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble is-card';
    const caption = resolveText(msg.caption || '');
    bubble.innerHTML = `
      <div class="wa-media-frame">
        <img src="${esc(msg.src)}" alt="${esc(msg.badge || 'Desafio 21 Dias')}" loading="eager">
        ${msg.badge ? `<span class="wa-media-badge">${esc(msg.badge)}</span>` : ''}
      </div>
      ${caption ? `<div class="wa-card-caption"><span class="msg-text">${formatWaText(caption)}</span><span class="msg-meta">${esc(time)}</span></div>` : `<span class="msg-meta block">${esc(time)}</span>`}
    `;
    const img = bubble.querySelector('img');
    img.addEventListener('error', () => {
      if (img.getAttribute('src') !== cfg.logoUrl) img.src = cfg.logoUrl;
    });
    appendMessageRow('in', bubble, true);
    if (!silent) playTone('in');
    scrollToBottom(silent);
    return bubble;
  }

  function renderOutgoing(text, time = nowTime(), animateTicks = true) {
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.innerHTML = `<span class="msg-text">${esc(text)}</span><span class="msg-meta">${esc(time)}<span class="msg-ticks${animateTicks ? '' : ' is-read'}">${makeTicksSvg(!animateTicks)}</span></span>`;
    appendMessageRow('out', bubble);
    if (animateTicks) {
      playTone('out');
      const tickEl = bubble.querySelector('.msg-ticks');
      setTimeout(() => {
        if (tickEl) tickEl.innerHTML = makeTicksSvg(true);
      }, 360);
      setTimeout(() => {
        if (tickEl) tickEl.classList.add('is-read');
      }, 950);
    }
    scrollToBottom(!animateTicks);
    return bubble;
  }

  function showTypingIndicator() {
    setStatus('a escrever…', true);
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble typing-bubble';
    bubble.setAttribute('aria-label', 'A escrever');
    bubble.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
    const row = appendMessageRow('in', bubble);
    scrollToBottom();
    return row;
  }

  function resolveText(val) {
    if (typeof val === 'function') return val(state.answers);
    return String(val ?? '');
  }

  function shouldSkip(step) {
    return Boolean(step && typeof step.when === 'function' && !step.when(state.answers));
  }

  function nextValidIndex(fromIndex) {
    let i = fromIndex + 1;
    while (i < flow.length && shouldSkip(flow[i])) i++;
    return Math.min(i, flow.length - 1);
  }

  function profileData() {
    const a = state.answers;
    return {
      name: typeof a.name === 'string' && a.name.trim() ? a.name.trim() : '',
      goal: a.goal || 'Criar uma rotina de movimento',
      experience: a['intro-voice'] || 'Iniciante',
      minutes: parseInt(a.minutes, 10) || 10,
      daysLabel: a.days || '3 a 5 dias',
      daysPerWeek: a.days === 'Todos os dias' ? 7 : a.days === '3 a 5 dias' ? 4 : 2,
      caution: Array.isArray(a.comfort) && a.comfort.some((x) => x !== 'Nenhuma destas zonas'),
      height: Number(a.height) || null,
      weight: Number(a.weight) || null,
      target: Number(a.target) || null
    };
  }

  // ==================== Step Runner ====================
  async function runStep(index, instantHistory = false, hadUserReply = false) {
    const token = ++runToken;
    clearInteractive();
    const step = flow[index];
    if (!step) return;

    state.currentIndex = index;
    saveState();

    // Realistic short "reading" pause after user answers (ticks turn blue!)
    if (!instantHistory && hadUserReply) {
      const ok = await wait(1050, token);
      if (!ok) return;
    }

    if (step.type === 'offer') {
      await renderOfferSequence(token, instantHistory);
      return;
    }

    if (step.type === 'analysis') {
      await renderAnalysisStep(step, index, token);
      return;
    }

    const msgs = step.messages || [];
    for (let i = 0; i < msgs.length; i++) {
      const msg = msgs[i];
      if (!instantHistory) {
        const textForTiming = resolveText(msg.text || msg.caption || '');
        const delay = msg.kind === 'image'
          ? Math.min(20000, Math.max(2800, computeTypingDelay(textForTiming) * 0.65))
          : computeTypingDelay(textForTiming);

        const typingRow = showTypingIndicator();
        const ok = await wait(delay, token);
        typingRow.remove();
        if (!ok) return;
        setStatus('online', false);
      }

      if (msg.kind === 'image') renderIncomingImage(msg, nowTime(), instantHistory);
      else renderIncomingText(resolveText(msg.text), nowTime(), instantHistory);

      if (!instantHistory && i < msgs.length - 1) {
        const ok = await wait(650, token);
        if (!ok) return;
      }
    }

    setStatus('online', false);
    renderControlsForStep(step, index);
  }

  function renderControlsForStep(step, index) {
    if (step.type === 'single') {
      hideComposer();
      const wrap = document.createElement('div');
      wrap.className = 'wa-choices';
      step.options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `wa-choice-btn${opt.primary ? ' is-primary' : ''}`;
        btn.innerHTML = `
          ${opt.emoji ? `<span class="choice-emoji" aria-hidden="true">${esc(opt.emoji)}</span>` : ''}
          <span class="choice-label">${esc(opt.label)}</span>
          ${opt.primary ? '' : '<span class="choice-arrow" aria-hidden="true">›</span>'}
        `;
        btn.addEventListener('click', () => {
          unlockAudio();
          commitAnswer(step, index, opt.label, opt.emoji ? `${opt.emoji} ${opt.label}` : opt.label);
        });
        wrap.appendChild(btn);
      });
      chatInner.appendChild(wrap);
      activeInteractive = wrap;
      scrollToBottom();
    } else if (step.type === 'multi') {
      hideComposer();
      const chosen = new Set(Array.isArray(state.answers[step.id]) ? state.answers[step.id] : []);
      const excl = step.exclusive || [];

      const box = document.createElement('div');
      box.className = 'wa-multi-box';

      const listEl = document.createElement('div');
      const footerEl = document.createElement('div');
      footerEl.className = 'wa-multi-footer';
      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'wa-confirm-btn';

      function sync() {
        listEl.querySelectorAll('.wa-multi-item').forEach((row) => {
          row.classList.toggle('is-selected', chosen.has(row.dataset.val));
        });
        const count = chosen.size;
        confirmBtn.disabled = count === 0;
        confirmBtn.textContent = count > 0 ? `Confirmar selecção (${count}) ✓` : 'Selecciona pelo menos 1 opção';
      }

      step.options.forEach((opt) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'wa-multi-item';
        row.dataset.val = opt.label;
        row.innerHTML = `
          <span class="wa-checkbox" aria-hidden="true">✓</span>
          <span style="font-size:17px;line-height:1" aria-hidden="true">${esc(opt.emoji || '')}</span>
          <span>${esc(opt.label)}</span>
        `;
        row.addEventListener('click', () => {
          unlockAudio();
          if (excl.includes(opt.label)) {
            if (chosen.has(opt.label)) chosen.delete(opt.label);
            else {
              chosen.clear();
              chosen.add(opt.label);
            }
          } else {
            excl.forEach((e) => chosen.delete(e));
            if (chosen.has(opt.label)) chosen.delete(opt.label);
            else chosen.add(opt.label);
          }
          sync();
        });
        listEl.appendChild(row);
      });

      confirmBtn.addEventListener('click', () => {
        unlockAudio();
        const arr = Array.from(chosen);
        if (!arr.length) return;
        commitAnswer(step, index, arr, arr.join(', '));
      });

      footerEl.appendChild(confirmBtn);
      box.appendChild(listEl);
      box.appendChild(footerEl);
      chatInner.appendChild(box);
      activeInteractive = box;
      sync();
      scrollToBottom();
    } else if (step.type === 'slider') {
      hideComposer();
      renderSliderCard(step, index);
    } else if (step.type === 'name') {
      showNameComposer();
    }
  }

  // Mini interactive WhatsApp slider card for Altura (m), Peso (kg) e Meta (kg)
  function renderSliderCard(step, index) {
    const isHeight = step.mode === 'height';
    const isTarget = step.mode === 'target';
    const currentWeight = Number(state.answers.weight) || 74;

    let value = state.answers[step.id] !== undefined
      ? Number(state.answers[step.id])
      : isTarget
        ? Math.max(step.min, Math.min(step.max, currentWeight - 8))
        : Number(step.defaultValue);

    const fmt = (v) => (isHeight ? formatMeters(v) : String(Math.round(v)));
    const fmtFull = (v) => `${fmt(v)} ${step.unit}`;

    const card = document.createElement('div');
    card.className = 'wa-slider-card';
    card.innerHTML = `
      <div class="wa-slider-top">
        <span class="wa-slider-label">${esc(step.title || '')}</span>
        <span class="wa-slider-unit-pill">${esc(isHeight ? 'metros' : 'quilogramas')}</span>
      </div>
      <div class="wa-slider-readout-row">
        <button type="button" class="wa-step-btn js-minus" aria-label="Diminuir">−</button>
        <div class="wa-slider-value">
          <strong class="js-num">${fmt(value)}</strong><span>${esc(step.unit)}</span>
        </div>
        <button type="button" class="wa-step-btn js-plus" aria-label="Aumentar">+</button>
      </div>
      <div class="wa-slider-track-wrap">
        <input type="range" class="wa-range-input js-range" min="${step.min}" max="${step.max}" step="${step.step}" value="${value}" aria-label="${esc(step.title || step.unit)}">
      </div>
      <div class="wa-slider-bounds">
        <span>${fmtFull(step.min)}</span>
        <span>${fmtFull(step.max)}</span>
      </div>
      ${isTarget ? '<div class="wa-slider-delta js-delta"></div>' : ''}
      <p class="wa-slider-helper">${esc(step.helper || 'Arrasta para ajustar')}</p>
      <button type="button" class="wa-confirm-btn js-confirm"></button>
    `;

    const numEl = card.querySelector('.js-num');
    const rangeEl = card.querySelector('.js-range');
    const minusBtn = card.querySelector('.js-minus');
    const plusBtn = card.querySelector('.js-plus');
    const deltaEl = card.querySelector('.js-delta');
    const confirmBtn = card.querySelector('.js-confirm');

    function updateUi(nextVal) {
      const clamped = Math.max(step.min, Math.min(step.max, nextVal));
      value = isHeight ? Math.round(clamped * 100) / 100 : Math.round(clamped);
      const pct = ((value - step.min) / (step.max - step.min)) * 100;
      rangeEl.value = String(value);
      rangeEl.style.setProperty('--pct', `${pct}%`);
      numEl.textContent = fmt(value);
      confirmBtn.textContent = `${step.btnPrefix || 'Confirmar'} (${fmtFull(value)}) ✓`;

      if (deltaEl) {
        const diff = value - currentWeight;
        if (diff === 0) deltaEl.textContent = 'Objectivo: manter o peso actual com mais firmeza';
        else if (diff < 0) deltaEl.textContent = `🎯 A tua meta: ${Math.abs(diff)} kg a menos`;
        else deltaEl.textContent = `🎯 A tua meta: +${diff} kg`;
      }
    }

    rangeEl.addEventListener('input', () => updateUi(Number(rangeEl.value)));
    minusBtn.addEventListener('click', () => {
      unlockAudio();
      updateUi(value - step.step);
    });
    plusBtn.addEventListener('click', () => {
      unlockAudio();
      updateUi(value + step.step);
    });
    confirmBtn.addEventListener('click', () => {
      unlockAudio();
      commitAnswer(step, index, value, fmtFull(value));
    });

    updateUi(value);
    chatInner.appendChild(card);
    activeInteractive = card;
    scrollToBottom();
  }

  function commitAnswer(step, index, value, displayText) {
    clearInteractive();
    state.answers[step.id] = value;
    state.history.push({ id: step.id, index, displayText });
    saveState();
    renderOutgoing(displayText, nowTime(), true);
    runStep(nextValidIndex(index), false, true);
  }

  // ==================== Analysis Step ====================
  async function renderAnalysisStep(step, index, token) {
    hideComposer();
    for (const msg of step.messages || []) {
      const text = resolveText(msg.text);
      const typingRow = showTypingIndicator();
      const ok = await wait(computeTypingDelay(text), token);
      typingRow.remove();
      if (!ok) return;
      setStatus('online', false);
      renderIncomingText(text);
    }

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble is-card';
    bubble.innerHTML = `
      <div class="wa-analysis-card">
        <div class="wa-analysis-head">
          <span class="js-phase">A analisar o teu objectivo…</span>
          <b class="js-pct">0%</b>
        </div>
        <div class="wa-analysis-track"><i class="js-bar"></i></div>
        <p class="wa-analysis-note">A adaptar as aulas ao teu tempo disponível e objectivo de peso.</p>
      </div>
      <span class="msg-meta block">${esc(nowTime())}</span>
    `;
    appendMessageRow('in', bubble, true);
    scrollToBottom();

    const phaseEl = bubble.querySelector('.js-phase');
    const pctEl = bubble.querySelector('.js-pct');
    const barEl = bubble.querySelector('.js-bar');
    const phases = [
      'A analisar o teu objectivo…',
      'A organizar o tempo disponível…',
      'A distribuir as 3 semanas…',
      'O teu plano está pronto! ✅'
    ];

    const dur = step.durationMs || 4500;
    const started = Date.now();
    await new Promise((resolve) => {
      const iv = setInterval(() => {
        if (token !== runToken) {
          clearInterval(iv);
          resolve(false);
          return;
        }
        const elapsed = Date.now() - started;
        const pct = Math.min(100, Math.round((elapsed / dur) * 100));
        barEl.style.width = pct + '%';
        pctEl.textContent = pct + '%';
        phaseEl.textContent = phases[Math.min(3, Math.floor(pct / 26))];
        if (pct >= 100) {
          clearInterval(iv);
          resolve(true);
        }
      }, 90);
    });

    if (token !== runToken) return;
    const ok = await wait(600, token);
    if (!ok) return;
    runStep(nextValidIndex(index), false, false);
  }

  // ==================== Final Offer Sequence + Mini System ====================
  function buildPlanChartSvg(p) {
    if (p.weight && p.target) {
      const flat = p.weight === p.target;
      const down = p.target < p.weight;
      const pts = flat
        ? [[26, 72], [116, 72], [206, 72], [294, 72]]
        : down
          ? [[26, 32], [116, 62], [206, 90], [294, 114]]
          : [[26, 114], [116, 88], [206, 60], [294, 32]];
      const path = `M${pts[0][0]} ${pts[0][1]} C68 ${pts[0][1] + (flat ? 0 : down ? 16 : -16)} 82 ${pts[1][1] - 6} ${pts[1][0]} ${pts[1][1]} S170 ${pts[2][1] - 8} ${pts[2][0]} ${pts[2][1]} S260 ${pts[3][1] - 8} ${pts[3][0]} ${pts[3][1]}`;
      return `
        <svg viewBox="0 0 320 156" role="img" aria-label="Trajecto do peso actual para a meta">
          <defs>
            <linearGradient id="waGoalGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#25d366"/>
            </linearGradient>
          </defs>
          <path d="M26 32H294M26 62H294M26 92H294M26 122H294" stroke="#9ca3af" stroke-opacity="0.22" stroke-dasharray="3 4"/>
          <path d="${path} L294 128H26Z" fill="url(#waGoalGrad)" opacity="0.22"/>
          <path d="${path}" fill="none" stroke="url(#waGoalGrad)" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="5.5" fill="#f59e0b" stroke="#111b21" stroke-width="2"/>
          <text x="${pts[0][0] + 2}" y="${Math.max(16, pts[0][1] - 11)}" font-size="10.5" font-weight="700" fill="currentColor">${p.weight} kg</text>
          <circle cx="${pts[3][0]}" cy="${pts[3][1]}" r="6" fill="#25d366" stroke="#111b21" stroke-width="2"/>
          <rect x="${pts[3][0] - 82}" y="${Math.max(4, pts[3][1] - 34)}" width="84" height="20" rx="10" fill="#25d366"/>
          <text x="${pts[3][0] - 40}" y="${Math.max(17, pts[3][1] - 20.5)}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#062119">Meta: ${p.target} kg</text>
          <text x="26" y="146" font-size="10" fill="#8696a0">Hoje</text>
          <text x="294" y="146" text-anchor="end" font-size="10" fill="#8696a0">Objectivo escolhido</text>
        </svg>
      `;
    }

    const d = p.daysPerWeek;
    return `
      <svg viewBox="0 0 320 150" role="img" aria-label="Calendário de 3 semanas">
        <defs>
          <linearGradient id="waPlanFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#25d366" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#25d366" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <path d="M26 116H294M26 84H294M26 52H294M26 22H294" stroke="#9ca3af" stroke-opacity="0.24" stroke-dasharray="3 4"/>
        <path d="M26 116 C65 116 80 94 116 84 S172 58 206 52 S260 22 294 22 L294 116H26Z" fill="url(#waPlanFill)"/>
        <path d="M26 116 C65 116 80 94 116 84 S172 58 206 52 S260 22 294 22" fill="none" stroke="#25d366" stroke-width="3.5" stroke-linecap="round"/>
        ${[[26, 116, '0'], [116, 84, String(d)], [206, 52, String(d * 2)], [294, 22, String(d * 3)]].map(([x, y, lbl]) => `
          <circle cx="${x}" cy="${y}" r="5" fill="#25d366" stroke="#111b21" stroke-width="2"/>
          <text x="${x}" y="${y - 10}" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">${lbl}</text>
        `).join('')}
        <text x="26" y="138" text-anchor="middle" font-size="10" fill="#8696a0">Hoje</text>
        <text x="116" y="138" text-anchor="middle" font-size="10" fill="#8696a0">Sem. 1</text>
        <text x="206" y="138" text-anchor="middle" font-size="10" fill="#8696a0">Sem. 2</text>
        <text x="294" y="138" text-anchor="middle" font-size="10" fill="#8696a0">Sem. 3</text>
      </svg>
    `;
  }

  async function renderOfferSequence(token, instant = false) {
    hideComposer();
    const p = profileData();
    const greet = p.name ? `*${p.name}*, o teu plano de 21 dias está pronto! 🎉` : 'O teu plano de 21 dias está pronto! 🎉';

    if (!instant) {
      const typingRow = showTypingIndicator();
      const ok = await wait(computeTypingDelay(greet), token);
      typingRow.remove();
      if (!ok) return;
      setStatus('online', false);
    }
    renderIncomingText(greet, nowTime(), instant);

    // 1. Personalized Summary + Weight/Plan Chart
    if (!instant) {
      const typingRow = showTypingIndicator();
      const ok = await wait(3200, token);
      typingRow.remove();
      if (!ok) return;
      setStatus('online', false);
    }

    const delta = (p.weight && p.target) ? Math.round(Math.abs(p.weight - p.target) * 10) / 10 : null;
    const deltaText = delta === null
      ? ''
      : delta === 0
        ? 'A tua meta é manter o teu peso actual com mais firmeza e disposição.'
        : `A tua meta: ${delta} kg ${p.target < p.weight ? 'a menos' : 'a mais'} (${p.weight} kg → ${p.target} kg)`;

    const summaryBubble = document.createElement('div');
    summaryBubble.className = 'msg-bubble is-card';
    summaryBubble.innerHTML = `
      <div class="wa-summary-card">
        <div class="wa-summary-title">📋 O teu perfil de prática</div>
        <div class="wa-summary-grid">
          <div class="wa-stat-tile"><small>Objectivo</small><strong>${esc(p.goal)}</strong></div>
          <div class="wa-stat-tile"><small>Nível</small><strong>${esc(p.experience)}</strong></div>
          <div class="wa-stat-tile"><small>Por dia</small><strong>${p.minutes} min</strong></div>
          <div class="wa-stat-tile"><small>Frequência</small><strong>${esc(p.daysLabel)}</strong></div>
          ${p.height ? `<div class="wa-stat-tile"><small>Altura</small><strong>${formatMeters(p.height)} m</strong></div>` : ''}
          ${p.weight ? `<div class="wa-stat-tile"><small>Peso actual</small><strong>${p.weight} kg</strong></div>` : ''}
        </div>
        ${deltaText ? `<div class="wa-weight-delta">🎯 ${esc(deltaText)}</div>` : ''}
        ${p.caution ? '<div class="wa-caution-note">⚠️ Indicaste uma zona sensível. Respeita os teus limites e interrompe qualquer movimento que cause dor.</div>' : ''}
        <div class="wa-chart-wrap">${buildPlanChartSvg(p)}</div>
        <div class="wa-weeks">
          <div class="wa-week-row"><span class="wa-week-num">1</span><div><strong>Conhecer os movimentos</strong><small>Dias 1–7 · Respiração, postura e base.</small></div></div>
          <div class="wa-week-row"><span class="wa-week-num">2</span><div><strong>Encontrar o teu ritmo</strong><small>Dias 8–14 · Firmeza e consistência em casa.</small></div></div>
          <div class="wa-week-row"><span class="wa-week-num">3</span><div><strong>Consolidar a rotina</strong><small>Dias 15–21 · Evolução e continuidade.</small></div></div>
        </div>
      </div>
      <span class="msg-meta block">${esc(nowTime())}</span>
    `;
    appendMessageRow('in', summaryBubble, true);
    if (!instant) playTone('in');
    scrollToBottom(instant);

    // 2. Social proof & Bonus card
    if (!instant) {
      const typingRow = showTypingIndicator();
      const ok = await wait(3600, token);
      typingRow.remove();
      if (!ok) return;
      setStatus('online', false);
    }

    const socialBubble = document.createElement('div');
    socialBubble.className = 'msg-bubble is-card';
    socialBubble.innerHTML = `
      <div class="wa-reviews">
        <div class="wa-summary-title" style="margin-bottom:2px">💛 O que dizem as alunas</div>
        <div class="wa-review-item">
          <div class="wa-review-head"><strong>Cláudia Gonçalves, 53 anos</strong><span class="wa-stars">★★★★★</span></div>
          <p>“Odeio o ambiente das academias. Estou a adorar fazer em casa. Sou muito grata, professora!”</p>
        </div>
        <div class="wa-review-item">
          <div class="wa-review-head"><strong>Fernanda Santos, 45 anos</strong><span class="wa-stars">★★★★★</span></div>
          <p>“O seu programa mudou tudo. Agora sinto-me mais leve e mais disposta no dia a dia!”</p>
        </div>
        <div class="wa-summary-title" style="margin:6px 0 2px">🎁 4 Bónus incluídos hoje</div>
        <div class="wa-bonus-list">
          <div class="wa-bonus-row"><span>Receitas saudáveis</span><div class="wa-bonus-price"><s>10.900 Kz</s> <b>GRÁTIS</b></div></div>
          <div class="wa-bonus-row"><span>Guia Eliminando a Flacidez</span><div class="wa-bonus-price"><s>9.480 Kz</s> <b>GRÁTIS</b></div></div>
          <div class="wa-bonus-row"><span>Guia Eliminando a Celulite</span><div class="wa-bonus-price"><s>9.260 Kz</s> <b>GRÁTIS</b></div></div>
          <div class="wa-bonus-row"><span>Como Superar a Menopausa</span><div class="wa-bonus-price"><s>10.640 Kz</s> <b>GRÁTIS</b></div></div>
        </div>
      </div>
      <span class="msg-meta block">${esc(nowTime())}</span>
    `;
    appendMessageRow('in', socialBubble, true);
    if (!instant) playTone('in');
    scrollToBottom(instant);

    // 3. Final Mini-System Offer Card
    if (!instant) {
      const typingRow = showTypingIndicator();
      const ok = await wait(3800, token);
      typingRow.remove();
      if (!ok) return;
      setStatus('online', false);
    }

    const oldPrice = Number(cfg.oldPrice) || 35000;
    const price = Number(cfg.price) || 6990;
    const discPct = oldPrice > price ? Math.round((1 - price / oldPrice) * 100) : 0;

    const offerBubble = document.createElement('div');
    offerBubble.className = 'msg-bubble is-offer';
    offerBubble.innerHTML = `
      <div class="wa-offer-card">
        <div class="wa-offer-banner">
          <img src="${esc(cfg.heroImageUrl)}" alt="Desafio 21 Dias · Pilates na Parede">
          <span class="wa-offer-pill">${discPct > 0 ? `${discPct}% OFF · HOJE` : 'OFERTA ESPECIAL'}</span>
          <div class="wa-offer-banner-scrim">
            <strong>Desafio 21 Dias · Pilates na Parede</strong>
            <small>Professora ${esc(cfg.expert)} · Acesso imediato</small>
          </div>
        </div>
        <div class="wa-offer-body">
          <div class="wa-offer-timer" role="timer">
            <span>🔥 Oferta reservada por</span>
            <b class="js-offer-clock">15:00</b>
          </div>
          <div class="wa-offer-price-block">
            <div class="wa-offer-old">De <s>${formatMoney(oldPrice)} ${esc(cfg.currency)}</s> por apenas</div>
            <div class="wa-offer-new">${formatMoney(price)} ${esc(cfg.currency)}</div>
            <div class="wa-offer-once">Pagamento único · Sem mensalidade</div>
          </div>
          <ul class="wa-offer-perks">
            <li>Aulas completas de 21 dias para fazer em casa</li>
            <li>Calendário organizado para 3 semanas</li>
            <li>4 guias bónus exclusivos incluídos</li>
            <li>Acompanhamento de dúvidas por 30 dias</li>
            <li>Garantia incondicional de ${cfg.guaranteeDays} dias</li>
          </ul>
          <button type="button" class="wa-cta-btn wa-cta-pulse" id="btn-open-checkout">
            <span>🔒 Finalizar pagamento · ${formatMoney(price)} ${esc(cfg.currency)}</span>
          </button>
          <p class="wa-offer-sec-note">O checkout seguro abre aqui mesmo dentro do chat.<br>Acesso enviado por WhatsApp e email após confirmação.</p>
          <div class="wa-offer-actions-sub">
            <button type="button" class="wa-sub-btn" id="btn-open-faq">❓ Tenho uma dúvida antes de finalizar</button>
          </div>
        </div>
      </div>
      <span class="msg-meta block">${esc(nowTime())}</span>
    `;

    const bannerImg = offerBubble.querySelector('img');
    bannerImg.addEventListener('error', () => {
      if (bannerImg.getAttribute('src') !== cfg.logoUrl) bannerImg.src = cfg.logoUrl;
    });

    offerBubble.querySelector('#btn-open-checkout').addEventListener('click', () => {
      unlockAudio();
      openCheckoutSheet();
    });

    offerBubble.querySelector('#btn-open-faq').addEventListener('click', () => {
      unlockAudio();
      renderFaqPicker();
    });

    appendMessageRow('in', offerBubble, true);
    if (!instant) playTone('in');
    startOfferCountdown();
    scrollToBottom(instant);
  }

  function renderFaqPicker() {
    clearInteractive();
    renderIncomingText('Claro! Qual é a tua dúvida? Clica numa pergunta abaixo:', nowTime());
    const wrap = document.createElement('div');
    wrap.className = 'wa-choices';

    faqList.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wa-choice-btn';
      btn.innerHTML = `<span class="choice-emoji">❓</span><span class="choice-label">${esc(item.q)}</span><span class="choice-arrow">›</span>`;
      btn.addEventListener('click', async () => {
        unlockAudio();
        clearInteractive();
        renderOutgoing(item.q, nowTime(), true);
        const token = ++runToken;
        const readOk = await wait(950, token);
        if (!readOk) return;
        const typingRow = showTypingIndicator();
        const ok = await wait(computeTypingDelay(item.a), token);
        typingRow.remove();
        if (!ok) return;
        setStatus('online', false);
        renderIncomingText(item.a);
        const ctaWrap = document.createElement('div');
        ctaWrap.className = 'wa-choices';
        const payBtn = document.createElement('button');
        payBtn.type = 'button';
        payBtn.className = 'wa-choice-btn is-primary';
        payBtn.textContent = `🔒 Finalizar pagamento · ${formatMoney(cfg.price)} ${cfg.currency}`;
        payBtn.addEventListener('click', openCheckoutSheet);
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'wa-choice-btn';
        moreBtn.innerHTML = '<span class="choice-emoji">💬</span><span class="choice-label">Ver outra dúvida</span><span class="choice-arrow">›</span>';
        moreBtn.addEventListener('click', renderFaqPicker);
        ctaWrap.appendChild(payBtn);
        ctaWrap.appendChild(moreBtn);
        chatInner.appendChild(ctaWrap);
        activeInteractive = ctaWrap;
        scrollToBottom();
      });
      wrap.appendChild(btn);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wa-choice-btn is-primary';
    closeBtn.textContent = `🔒 Estou pronta · Finalizar (${formatMoney(cfg.price)} ${cfg.currency})`;
    closeBtn.addEventListener('click', openCheckoutSheet);
    wrap.appendChild(closeBtn);

    chatInner.appendChild(wrap);
    activeInteractive = wrap;
    scrollToBottom();
  }

  function startOfferCountdown() {
    clearInterval(offerCountdownTimer);
    const promoEndMs = Date.parse(cfg.promoEnd || '');
    const usePromoEnd = Number.isFinite(promoEndMs) && promoEndMs > Date.now();
    let start = Number(sessionStorage.getItem(OFFER_TIMER_KEY));
    if (!start) {
      start = Date.now();
      sessionStorage.setItem(OFFER_TIMER_KEY, String(start));
    }
    const totalSec = (Number(cfg.sessionOfferMinutes) || 15) * 60;

    function tick() {
      const els = document.querySelectorAll('.js-offer-clock');
      if (!els.length) return;
      let leftSec;
      if (usePromoEnd) {
        leftSec = Math.max(0, Math.floor((promoEndMs - Date.now()) / 1000));
        const d = Math.floor(leftSec / 86400);
        const h = Math.floor((leftSec % 86400) / 3600);
        const m = Math.floor((leftSec % 3600) / 60);
        const s = leftSec % 60;
        const txt = d > 0
          ? `${d}d ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
          : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        els.forEach((el) => { el.textContent = txt; });
      } else {
        leftSec = Math.max(0, totalSec - Math.floor((Date.now() - start) / 1000));
        const m = Math.floor(leftSec / 60);
        const s = leftSec % 60;
        const txt = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        els.forEach((el) => { el.textContent = txt; });
      }
    }
    tick();
    offerCountdownTimer = setInterval(tick, 1000);
  }

  // ==================== Slide-Up Checkout Iframe Drawer ====================
  function openCheckoutSheet() {
    const url = buildCheckoutUrl();
    try {
      checkoutDomain.textContent = new URL(url).hostname;
    } catch (_) {
      checkoutDomain.textContent = 'Checkout seguro';
    }
    checkoutExternal.href = url;
    checkoutFallback.href = url;

    if (!initiationSent) {
      initiationSent = true;
      if (typeof window.fbq === 'function') {
        window.fbq('track', 'InitiateCheckout', {
          content_name: cfg.title || 'Desafio 21 Dias',
          value: Number(cfg.price) || 6990,
          currency: 'AOA'
        });
      }
    }

    checkoutLoader.classList.remove('is-hidden');
    if (checkoutIframe.dataset.loadedUrl !== url) {
      checkoutIframe.src = url;
      checkoutIframe.dataset.loadedUrl = url;
    } else {
      setTimeout(() => checkoutLoader.classList.add('is-hidden'), 180);
    }

    checkoutSheet.style.transform = '';
    checkoutOverlay.classList.add('is-open');
    checkoutOverlay.setAttribute('aria-hidden', 'false');

    setTimeout(() => {
      checkoutLoader.classList.add('is-hidden');
    }, 3500);
  }

  function closeCheckoutSheet() {
    checkoutOverlay.classList.remove('is-open');
    checkoutOverlay.setAttribute('aria-hidden', 'true');
    checkoutSheet.style.transform = '';
  }

  checkoutIframe.addEventListener('load', () => {
    checkoutLoader.classList.add('is-hidden');
  });

  checkoutClose.addEventListener('click', closeCheckoutSheet);
  checkoutBackdrop.addEventListener('click', closeCheckoutSheet);
  checkoutReload.addEventListener('click', () => {
    const url = buildCheckoutUrl();
    checkoutLoader.classList.remove('is-hidden');
    checkoutIframe.src = url;
  });

  // Drag handle down to close
  let dragStartY = null;
  let dragDelta = 0;

  checkoutGrabZone.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    dragStartY = e.clientY;
    dragDelta = 0;
    checkoutSheet.classList.add('is-dragging');
    checkoutGrabZone.setPointerCapture(e.pointerId);
  });

  checkoutGrabZone.addEventListener('pointermove', (e) => {
    if (dragStartY === null) return;
    dragDelta = Math.max(0, e.clientY - dragStartY);
    checkoutSheet.style.transform = `translateY(${dragDelta}px)`;
  });

  function endSheetDrag() {
    if (dragStartY === null) return;
    checkoutSheet.classList.remove('is-dragging');
    if (dragDelta > 120) closeCheckoutSheet();
    else checkoutSheet.style.transform = '';
    dragStartY = null;
    dragDelta = 0;
  }

  checkoutGrabZone.addEventListener('pointerup', endSheetDrag);
  checkoutGrabZone.addEventListener('pointercancel', endSheetDrag);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (checkoutOverlay.classList.contains('is-open')) closeCheckoutSheet();
      else if (!profileBackdrop.hidden) profileBackdrop.hidden = true;
      else if (!waMenu.hidden) closeMenu();
    }
  });

  // ==================== Name Composer Submit ====================
  composerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    unlockAudio();
    const step = flow[state.currentIndex];
    if (!step || step.type !== 'name') return;

    const name = composerInput.value.trim().slice(0, 40);
    if (!name) {
      composerHint.textContent = 'Escreve o teu primeiro nome para continuar.';
      composerHint.hidden = false;
      composerInput.focus();
      return;
    }
    commitAnswer(step, state.currentIndex, name, name);
  });

  composerInput.addEventListener('input', () => {
    if (!composerHint.hidden) composerHint.hidden = true;
  });

  // ==================== Header Controls & Menu (NO restart button!) ====================
  function updateMenuLabels() {
    menuSoundLabel.textContent = soundEnabled ? '🔊 Som das mensagens: Ligado' : '🔇 Som das mensagens: Desligado';
    const isDark = document.body.classList.contains('theme-dark');
    menuThemeLabel.textContent = isDark ? '☀️ Modo claro' : '🌙 Modo escuro';
  }

  function closeMenu() {
    waMenu.hidden = true;
    btnMenu.setAttribute('aria-expanded', 'false');
  }

  btnMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = waMenu.hidden;
    waMenu.hidden = !open;
    btnMenu.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', (e) => {
    if (!waMenu.hidden && !e.target.closest('.wa-menu-wrap')) closeMenu();
  });

  waMenu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-menu]');
    if (!btn) return;
    const action = btn.dataset.menu;
    closeMenu();
    if (action === 'profile') {
      profileBackdrop.hidden = false;
    } else if (action === 'sound') {
      soundEnabled = !soundEnabled;
      localStorage.setItem(SOUND_KEY, soundEnabled ? 'on' : 'off');
      updateMenuLabels();
      if (soundEnabled) {
        unlockAudio();
        playTone('in');
      }
    } else if (action === 'theme') {
      document.body.classList.toggle('theme-dark');
      localStorage.setItem(THEME_KEY, document.body.classList.contains('theme-dark') ? 'dark' : 'light');
      updateMenuLabels();
      updateThemeColorMeta();
    } else if (action === 'privacy') {
      privacyDialog.showModal();
    }
  });

  btnVideo.addEventListener('click', () => showToast('As videoaulas completas ficam disponíveis após garantires o teu plano.'));
  btnCall.addEventListener('click', () => showToast('O atendimento da Professora Fernanda acontece por aqui mesmo no chat.'));
  btnProfile.addEventListener('click', () => { profileBackdrop.hidden = false; });
  profileClose.addEventListener('click', () => { profileBackdrop.hidden = true; });
  profileGoOffer.addEventListener('click', () => { profileBackdrop.hidden = true; });
  profileBackdrop.addEventListener('click', (e) => {
    if (e.target === profileBackdrop) profileBackdrop.hidden = true;
  });

  // Back arrow softly returns to the entry screen without wiping the conversation
  btnBack.addEventListener('click', () => {
    waShell.hidden = true;
    landingScreen.hidden = false;
  });

  chatStream.addEventListener('scroll', () => {
    const distFromBottom = chatStream.scrollHeight - chatStream.scrollTop - chatStream.clientHeight;
    scrollDownBtn.hidden = distFromBottom < 140;
  });

  scrollDownBtn.addEventListener('click', () => scrollToBottom(false));

  function resetChatDom() {
    clearInterval(offerCountdownTimer);
    Array.from(chatInner.children).forEach((el) => {
      if (!el.classList.contains('wa-date-chip') && !el.classList.contains('wa-system-pill')) {
        el.remove();
      }
    });
    lastSender = null;
    activeInteractive = null;
    hideComposer();
  }

  function rebuildChatUpToCurrent() {
    resetChatDom();
    state.history.forEach((h) => {
      const step = flow[h.index];
      if (!step) return;
      (step.messages || []).forEach((msg) => {
        if (msg.kind === 'image') renderIncomingImage(msg, nowTime(), true);
        else renderIncomingText(resolveText(msg.text), nowTime(), true);
      });
      renderOutgoing(h.displayText, nowTime(), false);
    });
    runStep(state.currentIndex, true, false);
  }

  // ==================== Stage Transition: Landing -> Full-Screen WhatsApp ====================
  function openFullScreenWhatsApp(fromUserClick = false) {
    if (fromUserClick) unlockAudio();
    landingScreen.hidden = true;
    waShell.hidden = false;
    profileBackdrop.hidden = true;
    state.started = true;
    saveState();

    if (!chatBooted) {
      chatBooted = true;
      if (state.history.length > 0) rebuildChatUpToCurrent();
      else runStep(state.currentIndex || 0, false, false);
    } else {
      scrollToBottom(true);
    }
  }

  btnStartChat.addEventListener('click', () => {
    openFullScreenWhatsApp(true);
  });

  // Boot: support ?step=height / ?step=weight / ?step=offer or resuming an active session
  const queryStep = new URLSearchParams(location.search).get('step');
  if (queryStep) {
    const found = flow.findIndex((s) => s.id === queryStep);
    if (found >= 0) {
      state.answers = state.answers || {};
      if (!state.answers.name) state.answers.name = 'Ana';
      if (queryStep === 'offer') {
        if (!state.answers.weight) state.answers.weight = 74;
        if (!state.answers.target) state.answers.target = 66;
        if (!state.answers.height) state.answers.height = 1.65;
      }
      if (queryStep === 'target' && !state.answers.weight) {
        state.answers.weight = 74;
      }
      state.currentIndex = found;
      state.history = [];
      state.started = true;
      saveState();
      landingScreen.hidden = true;
      waShell.hidden = false;
      chatBooted = true;
      runStep(found, true, false);
      return;
    }
  }

  if (state.started && state.history.length > 0) {
    openFullScreenWhatsApp(false);
  }
})();
