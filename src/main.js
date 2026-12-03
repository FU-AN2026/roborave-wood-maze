/**
 * Main Application Controller
 * Coordinates Preloader (Stage 0) -> Home & Settings (Stage 1)
 * -> Space Marble Race (Stage 2) -> Falling Planks (Stage 3)
 * -> Planet Overview & Engineering Blueprint (Stage 4)
 */

import {
  queryPracticePool,
  loadPracticeMapById,
  validateCustomMaze,
  buildMazeGeometry,
  renderEngineeringSVG,
  downloadMapPNG,
} from './maze-engine.js';
import { cloudSync } from './cloud-sync.js';
import { drawCuteRobotFront } from './robot-art.js';
import { PlanetStage } from './planet-stage.js';
import { MarbleRaceStage } from './marble-stage.js';
import { soundFX } from './sound-fx.js';

const state = {
  board46: 2,
  board76: 2,
  board134: 2,
  turn45: 1,
  turn90: 1,
  turn135: 1,
  anyTurns: false,
  mode: 'marble', // 'marble' | 'fast'
  validIds: [],
  customMaps: [],
  sharedPresets: [],
  pendingId: null,
  currentMap: null,
  flatView: false,
  history: [],
};

// DOM Elements
const planetCanvas = document.getElementById('planet-canvas');
const marbleCanvas = document.getElementById('marble-canvas');
const preloader = document.getElementById('preloader');
const preloaderFill = document.getElementById('preloader-fill');
const preloaderText = document.getElementById('preloader-text');
const preloaderRobotCanvas = document.getElementById('preloader-robot-canvas');

const screenHome = document.getElementById('screen-home');
const screenMarble = document.getElementById('screen-marble');
const screenDropping = document.getElementById('screen-dropping');
const screenResult = document.getElementById('screen-result');

const statusBadge = document.getElementById('status-badge');
const statusBadgeText = document.getElementById('status-badge-text');
const pillBoardsSummary = document.getElementById('pill-boards-summary');
const pillTurnsSummary = document.getElementById('pill-turns-summary');
const toggleAnyTurns = document.getElementById('toggle-any-turns');
const turnGridWrap = document.getElementById('turn-grid-wrap');
const pillModeToggle = document.getElementById('pill-mode-toggle');
const pillModeLabel = document.getElementById('pill-mode-label');
const popovers = {
  boards: document.getElementById('popover-boards'),
  turns: document.getElementById('popover-turns'),
  presets: document.getElementById('popover-presets'),
};
const pillTriggers = Array.from(document.querySelectorAll('.augen-pill-item[data-popover]'));
let openPopoverKey = null;

function closeAllPopovers() {
  openPopoverKey = null;
  Object.values(popovers).forEach((el) => el.classList.add('hidden'));
  pillTriggers.forEach((btn) => {
    btn.classList.remove('active');
    btn.setAttribute('aria-expanded', 'false');
  });
}

function togglePopover(key) {
  if (openPopoverKey === key) {
    closeAllPopovers();
    return;
  }
  closeAllPopovers();
  openPopoverKey = key;
  popovers[key]?.classList.remove('hidden');
  pillTriggers.forEach((btn) => {
    const isMatch = btn.dataset.popover === key;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-expanded', String(isMatch));
  });
}

const btnDraw = document.getElementById('btn-draw');
const btnSound = document.getElementById('btn-sound');
const btnHistory = document.getElementById('btn-history');
const historyCount = document.getElementById('history-count');

const dropHudTitle = document.getElementById('drop-hud-title');
const dropProgressFill = document.getElementById('drop-progress-fill');
const miniPlanks = Array.from(document.querySelectorAll('.mini-plank'));

const flatViewCard = document.getElementById('flat-view-card');
const flatSvgContainer = document.getElementById('flat-svg-container');
const resMapId = document.getElementById('res-map-id');
const resBoards = document.getElementById('res-boards');
const resTurns = document.getElementById('res-turns');
const btnToggleFlat = document.getElementById('btn-toggle-flat');

const historyModal = document.getElementById('history-modal');
const historyList = document.getElementById('history-list');

// Stages
const planetStage = new PlanetStage(planetCanvas);
const marbleStage = new MarbleRaceStage(marbleCanvas);

/* ==================== Stage 0: Animated Preloader ==================== */
function runPreloader() {
  const ctx = preloaderRobotCanvas.getContext('2d');
  const w = preloaderRobotCanvas.width;
  const h = preloaderRobotCanvas.height;
  let progress = 0;
  const start = performance.now();
  const duration = 1550; // smooth 1.55s playful loading experience

  const tick = (now) => {
    const elapsed = now - start;
    const raw = Math.min(1, elapsed / duration);
    // Ease out cubic
    progress = Math.round((1 - Math.pow(1 - raw, 2.4)) * 100);

    preloaderFill.style.width = `${progress}%`;
    preloaderText.textContent =
      progress < 100
        ? `正在搬運太空木板與星塵… ${progress}%`
        : '準備完成！歡迎來到木板迷宮星球 ✨';

    // Draw running cute robot right atop the progress edge!
    ctx.clearRect(0, 0, w, h);
    const robotX = 36 + ((w - 72) * progress) / 100;
    drawCuteRobotFront(ctx, robotX, 46, 0.72, now / 1000, {
      running: progress < 100,
      waving: progress >= 100,
      showSparks: progress >= 90,
      showShadow: false,
    });

    if (raw < 1) {
      requestAnimationFrame(tick);
    } else {
      setTimeout(() => {
        preloader.classList.add('fade-out');
        setTimeout(() => preloader.classList.add('hidden'), 750);
      }, 280);
    }
  };
  requestAnimationFrame(tick);
}

/* ==================== Settings & Validation ==================== */
function refreshSettingsUI() {
  ['board46', 'board76', 'board134', 'turn45', 'turn90', 'turn135'].forEach((k) => {
    document.getElementById(`val-${k}`).textContent = state[k];
  });

  pillBoardsSummary.textContent = `${state.board46}/${state.board76}/${state.board134}`;
  pillTurnsSummary.textContent = state.anyTurns
    ? '🎲 隨機'
    : `${state.turn45}/${state.turn90}/${state.turn135}`;
  if (toggleAnyTurns) toggleAnyTurns.checked = state.anyTurns;
  if (turnGridWrap) turnGridWrap.classList.toggle('dimmed', state.anyTurns);

  const check = queryPracticePool(state, state.customMaps);
  state.validIds = check.ids;

  if (check.valid) {
    statusBadge.classList.remove('error');
    const extra = check.customCount > 0 ? `（含 ${check.customCount} 張自訂）` : '';
    statusBadgeText.textContent = `✨ 可抽 ${check.ids.length} 張迷宮地圖${extra}`;
    btnDraw.disabled = false;
  } else {
    statusBadge.classList.add('error');
    statusBadgeText.textContent = `⚠️ ${check.error}`;
    btnDraw.disabled = true;
  }
}

/* ==================== Screen Switching ==================== */
function showOnlyScreen(target) {
  [screenHome, screenMarble, screenDropping, screenResult].forEach((el) => {
    el.classList.toggle('hidden', el !== target);
  });
}

/* ==================== Draw Flow ==================== */
async function loadAndDropById(id) {
  try {
    // Check if it's a cloud/user-added custom map first
    const custom = state.customMaps.find((m) => m.id === id);
    let map;
    if (custom) {
      map = {
        id: custom.id,
        boards: custom.boards,
        turns: custom.turns,
        geometry: buildMazeGeometry(custom.boards, custom.turns),
      };
    } else {
      map = await loadPracticeMapById(id);
    }
    state.currentMap = map;
    startDroppingPhase(map);
  } catch (err) {
    console.error(err);
    statusBadge.classList.add('error');
    statusBadgeText.textContent = '⚠️ 載入地圖失敗，請再試一次';
    planetStage.setIdle();
    showOnlyScreen(screenHome);
  }
}

function startDrawSequence() {
  if (!state.validIds.length) return;
  soundFX.playClick(620);

  const fallbackId = state.validIds[Math.floor(Math.random() * state.validIds.length)];
  state.pendingId = fallbackId;

  if (state.mode === 'marble') {
    showOnlyScreen(screenMarble);
    marbleStage.start(state.validIds, (winnerId) => {
      state.pendingId = winnerId;
      loadAndDropById(winnerId);
    });
  } else {
    loadAndDropById(fallbackId);
  }
}

function startDroppingPhase(map) {
  showOnlyScreen(screenDropping);
  updateDropHUD(0);

  planetStage.startPlankDrop(map, {
    onStep: (count) => updateDropHUD(count),
    onComplete: () => finishDrawAndShowResult(map),
  });
}

function updateDropHUD(count) {
  dropHudTitle.textContent = `正在拼出你的太空迷宮… ${count} / 4`;
  dropProgressFill.style.width = `${(count / 4) * 100}%`;
  miniPlanks.forEach((el) => {
    const step = Number(el.dataset.step);
    el.classList.toggle('lit', step <= count);
  });
}

function finishDrawAndShowResult(map) {
  marbleStage.stop();
  state.currentMap = map;
  state.flatView = false;
  flatViewCard.classList.add('hidden');
  btnToggleFlat.classList.remove('active');
  btnToggleFlat.textContent = '切換平面圖';

  // Record history (avoid duplicate consecutive entries)
  if (!state.history[0] || state.history[0].id !== map.id) {
    state.history.unshift(map);
    if (state.history.length > 20) state.history.pop();
    historyCount.textContent = String(state.history.length);
  }

  // Populate result card
  resMapId.textContent = `地圖編號 ${map.id}`;
  resBoards.innerHTML = map.boards
    .map((len, idx) => {
      const arrow = idx < map.boards.length - 1 ? '<span class="flow-arrow">→</span>' : '';
      return `<span class="wood-pill">${len}</span>${arrow}`;
    })
    .join('');

  resTurns.innerHTML = map.turns
    .map((t, idx) => {
      const arrow = idx < map.turns.length - 1 ? '<span class="flow-arrow">→</span>' : '';
      return `<span class="cyan-pill">${t.label}</span>${arrow}`;
    })
    .join('');

  flatSvgContainer.innerHTML = renderEngineeringSVG(map);

  planetStage.showOverview(map);
  showOnlyScreen(screenResult);
  soundFX.playWinFanfare();
}

/* ==================== Event Listeners ==================== */
pillTriggers.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    soundFX.playClick(540);
    togglePopover(btn.dataset.popover);
  });
});

statusBadge.addEventListener('click', (e) => {
  e.stopPropagation();
  soundFX.playClick(520);
  togglePopover('boards');
});

document.querySelectorAll('[data-close-popover]').forEach((btn) => {
  btn.addEventListener('click', () => {
    soundFX.playClick(440);
    closeAllPopovers();
  });
});

document.addEventListener('click', (e) => {
  if (openPopoverKey && !e.target.closest('.augen-nav-wrap')) {
    closeAllPopovers();
  }
});

if (toggleAnyTurns) {
  toggleAnyTurns.addEventListener('change', () => {
    state.anyTurns = toggleAnyTurns.checked;
    soundFX.playClick(state.anyTurns ? 620 : 480);
    refreshSettingsUI();
  });
}

document.querySelectorAll('.step-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const field = btn.dataset.field;
    const delta = Number(btn.dataset.delta);
    const maxVal = field.startsWith('turn') ? 3 : 8;
    const next = Math.max(0, Math.min(maxVal, state[field] + delta));
    if (next !== state[field]) {
      state[field] = next;
      soundFX.playClick(delta > 0 ? 580 : 420);
      refreshSettingsUI();
    }
  });
});

/* ==================== Quick Presets (Built-in + Cloud D1 Synced) ==================== */
const BUILTIN_PRESETS = [
  {
    id: 'two-long-two-mid',
    name: '2長2中',
    desc: '2 塊 134 cm ＋ 2 塊 76 cm',
    config: { board46: 0, board76: 2, board134: 2, turn45: 1, turn90: 1, turn135: 1 },
    builtin: true,
  },
];

const presetCardGrid = document.getElementById('preset-card-grid');
const customPresetForm = document.getElementById('custom-preset-form');
const customPresetName = document.getElementById('custom-preset-name');
const syncStatusTag = document.getElementById('sync-status-tag');

function updateSyncStatusUI() {
  if (!syncStatusTag) return;
  syncStatusTag.textContent = cloudSync.isCloudAvailable
    ? '☁️ Cloudflare D1 全站即時同步中'
    : '💾 本機預覽模式（部署 D1 後自動全站同步）';
}

function renderPresets() {
  const all = [...BUILTIN_PRESETS, ...state.sharedPresets];

  presetCardGrid.innerHTML = '';
  for (const item of all) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-card-btn';
    const c = item.config;
    const desc = item.desc || `板 ${c.board46}/${c.board76}/${c.board134} · 角 ${c.turn45}/${c.turn90}/${c.turn135}`;
    btn.innerHTML = `<strong></strong><span></span>`;
    btn.querySelector('strong').textContent = item.name;
    btn.querySelector('span').textContent = desc;

    btn.addEventListener('click', () => {
      Object.assign(state, item.config);
      soundFX.playClick(640);
      refreshSettingsUI();
      closeAllPopovers();
    });

    if (!item.builtin) {
      const del = document.createElement('span');
      del.className = 'preset-del-btn';
      del.textContent = '✕';
      del.title = '刪除此預設';
      del.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          await cloudSync.deletePreset(item.id);
          state.sharedPresets = state.sharedPresets.filter((p) => p.id !== item.id);
          soundFX.playClick(420);
          renderPresets();
        } catch (err) {
          console.error(err);
        }
      });
      btn.appendChild(del);
    }

    presetCardGrid.appendChild(btn);
  }
}

customPresetForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const label =
    customPresetName.value.trim() ||
    `自訂 ${state.board46}/${state.board76}/${state.board134}`;
  try {
    const created = await cloudSync.addPreset(label, {
      board46: state.board46,
      board76: state.board76,
      board134: state.board134,
      turn45: state.turn45,
      turn90: state.turn90,
      turn135: state.turn135,
    });
    state.sharedPresets.unshift(created);
    customPresetName.value = '';
    soundFX.playClick(680);
    renderPresets();
  } catch (err) {
    console.error(err);
  }
});

/* ==================== Custom Maze Builder Modal ==================== */
const builderModal = document.getElementById('builder-modal');
const btnOpenBuilder = document.getElementById('btn-open-builder');
const btnCloseBuilder = document.getElementById('btn-close-builder');
const btnSaveCustomMap = document.getElementById('btn-save-custom-map');
const builderSvgPreview = document.getElementById('builder-svg-preview');
const builderValidation = document.getElementById('builder-validation');
const boardSelects = Array.from(document.querySelectorAll('.builder-board'));
const dirSelects = Array.from(document.querySelectorAll('.builder-dir'));
const angSelects = Array.from(document.querySelectorAll('.builder-ang'));

function readBuilderInputs() {
  const boards = boardSelects.map((s) => Number(s.value));
  const turns = dirSelects.map((s, i) => ({
    dir: s.value,
    angle: Number(angSelects[i].value),
  }));
  return { boards, turns };
}

function updateBuilderPreview() {
  const { boards, turns } = readBuilderInputs();
  const { valid, map } = validateCustomMaze(boards, turns);
  builderSvgPreview.innerHTML = renderEngineeringSVG(map);
  if (valid) {
    builderValidation.classList.remove('error');
    builderValidation.textContent = '✅ 迷宮無重疊，可以儲存並即時加入抽籤池！';
    btnSaveCustomMap.disabled = false;
  } else {
    builderValidation.classList.add('error');
    builderValidation.textContent = '⚠️ 木板互相重疊了，請調整板長或轉向角度！';
    btnSaveCustomMap.disabled = true;
  }
}

[...boardSelects, ...dirSelects, ...angSelects].forEach((sel) => {
  sel.addEventListener('change', () => {
    soundFX.playClick(520);
    updateBuilderPreview();
  });
});

btnOpenBuilder.addEventListener('click', () => {
  closeAllPopovers();
  soundFX.playClick(580);
  updateSyncStatusUI();
  updateBuilderPreview();
  builderModal.classList.remove('hidden');
});

btnCloseBuilder.addEventListener('click', () => {
  builderModal.classList.add('hidden');
});

builderModal.addEventListener('click', (e) => {
  if (e.target === builderModal) builderModal.classList.add('hidden');
});

btnSaveCustomMap.addEventListener('click', async () => {
  const { boards, turns } = readBuilderInputs();
  const { valid } = validateCustomMaze(boards, turns);
  if (!valid) return;
  btnSaveCustomMap.disabled = true;
  btnSaveCustomMap.textContent = '儲存同步中…';
  try {
    const saved = await cloudSync.addCustomMap(boards, turns);
    state.customMaps.unshift(saved);
    soundFX.playWinFanfare();
    refreshSettingsUI();
    builderModal.classList.add('hidden');
  } catch (err) {
    builderValidation.classList.add('error');
    builderValidation.textContent = `⚠️ ${err.message}`;
  } finally {
    btnSaveCustomMap.disabled = false;
    btnSaveCustomMap.textContent = '儲存並即時加入抽籤池';
  }
});

// Initial cloud hydration (D1 on Cloudflare Pages, or localStorage locally)
async function hydrateCloudData() {
  const [presets, maps] = await Promise.all([
    cloudSync.fetchPresets(),
    cloudSync.fetchCustomMaps(),
  ]);
  state.sharedPresets = presets;
  state.customMaps = maps;
  updateSyncStatusUI();
  renderPresets();
  refreshSettingsUI();
}

renderPresets();
hydrateCloudData();

pillModeToggle.addEventListener('click', () => {
  state.mode = state.mode === 'marble' ? 'fast' : 'marble';
  pillModeLabel.textContent = state.mode === 'marble' ? '🔮 星空彈珠' : '⚡ 快速降落';
  soundFX.playClick(state.mode === 'marble' ? 600 : 520);
});

btnDraw.addEventListener('click', () => {
  closeAllPopovers();
  startDrawSequence();
});

document.getElementById('btn-skip-marble').addEventListener('click', () => {
  marbleStage.stop();
  soundFX.playClick(500);
  if (state.pendingId) {
    loadAndDropById(state.pendingId);
  }
});

document.getElementById('btn-skip-drop').addEventListener('click', () => {
  soundFX.playClick(500);
  finishDrawAndShowResult(state.currentMap);
});

document.getElementById('btn-redraw').addEventListener('click', startDrawSequence);

btnToggleFlat.addEventListener('click', () => {
  state.flatView = !state.flatView;
  flatViewCard.classList.toggle('hidden', !state.flatView);
  planetStage.setOverviewPlanetVisible(!state.flatView);
  btnToggleFlat.classList.toggle('active', state.flatView);
  btnToggleFlat.textContent = state.flatView ? '返回星球視角' : '切換平面圖';
  soundFX.playClick(560);
});

document.getElementById('btn-download').addEventListener('click', () => {
  if (!state.currentMap) return;
  soundFX.playClick(680);
  downloadMapPNG(state.currentMap);
});

document.getElementById('btn-back-home').addEventListener('click', () => {
  soundFX.playClick(460);
  planetStage.setIdle();
  showOnlyScreen(screenHome);
});

btnSound.addEventListener('click', () => {
  const muted = soundFX.toggleMute();
  btnSound.textContent = muted ? '🔇' : '🔊';
});

// History Modal
btnHistory.addEventListener('click', () => {
  soundFX.playClick(520);
  if (state.history.length === 0) {
    historyList.innerHTML = '<p style="color:#a7c5e8;text-align:center;padding:18px 0;">還沒有抽籤紀錄，快來抽一張迷宮地圖吧！</p>';
  } else {
    historyList.innerHTML = state.history
      .map(
        (m, idx) => `
        <div class="history-item" data-idx="${idx}">
          <strong>#${state.history.length - idx} · ${m.id}</strong>
          <p>板長：${m.boards.join(' → ')} cm｜轉角：${m.turns.map((t) => t.label).join(' → ')}</p>
        </div>`
      )
      .join('');
    historyList.querySelectorAll('.history-item').forEach((item) => {
      item.addEventListener('click', () => {
        const m = state.history[Number(item.dataset.idx)];
        historyModal.classList.add('hidden');
        finishDrawAndShowResult(m);
      });
    });
  }
  historyModal.classList.remove('hidden');
});

document.getElementById('btn-close-history').addEventListener('click', () => {
  historyModal.classList.add('hidden');
});

historyModal.addEventListener('click', (e) => {
  if (e.target === historyModal) historyModal.classList.add('hidden');
});

// Initialize
refreshSettingsUI();
runPreloader();
