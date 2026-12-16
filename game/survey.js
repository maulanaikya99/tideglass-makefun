'use strict';

const element = (id) => document.getElementById(id);
const panels = [element('reference'), element('return')];
const contexts = panels.map((panel) => panel.getContext('2d'));
const atlas = new Image();
const midpoint = { x: SURVEY_WIDTH / 2, y: SURVEY_HEIGHT / 2 };
const hintsPerSurvey = 3;

let siteIndex = 0;
let unlocked = 0;
let practice = false;
let audio = null;
let soundEnabled = false;
let plates = [];
let found = new Map();
let phase = 'loading';
let deadline = 0;
let remainingTime = 0;
let hints = hintsPerSurvey;
let clue = null;
let miss = null;
let frame = 0;
let lensEnabled = false;
let aim = { ...midpoint };
let aimVisible = false;
let activePanel = 0;
const cleared = new Set();

function currentSite() {
  return SITES[siteIndex];
}

function formatTime(seconds) {
  const rounded = Math.max(0, Math.ceil(seconds));
  return Math.floor(rounded / 60) + ':' + String(rounded % 60).padStart(2, '0');
}

function updateClock() {
  const seconds = phase === 'playing' ? Math.max(0, (deadline - performance.now()) / 1000) : remainingTime;
  element('timer').textContent = practice ? 'Untimed' : formatTime(seconds);
  element('clock-label').textContent = practice ? 'PRACTICE' : 'TIDE WINDOW';
  element('tide-fill').style.width = (practice ? 100 : seconds / currentSite().time * 100) + '%';
  document.querySelector('.readout').classList.toggle('urgent', !practice && seconds <= 30);
  if (!practice && phase === 'playing' && seconds <= 0) endSurvey(false);
}

function announce(text) {
  element('status').textContent = text;
}

function updateLog() {
  const count = currentSite().changes.length;
  element('remaining').textContent = count - found.size;
  element('tally').textContent = found.size + ' / ' + count + ' marked';
  element('hint-count').textContent = hints;
  element('hint').disabled = hints === 0 || !canPlay();
  element('pause').disabled = !canPlay();
  const recent = [...found.keys()].slice(-3);
  element('finds').replaceChildren(...recent.map((index) => {
    const item = document.createElement('li');
    item.textContent = currentSite().changes[index].name;
    return item;
  }));
}

function buildRoute() {
  const stops = SITES.map((site, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = index > unlocked;
    if (index === siteIndex) button.setAttribute('aria-current', 'step');
    const badge = document.createElement('span');
    badge.className = 'station';
    badge.textContent = cleared.has(index) ? '✓' : index + 1;
    button.append(badge, document.createTextNode(site.name));
    button.addEventListener('click', () => {
      if (index !== siteIndex) startSurvey(index);
    });
    return button;
  });
  element('route').replaceChildren(...stops);
}

function startSurvey(index) {
  if (!atlas.complete || !atlas.naturalWidth) return;
  siteIndex = index;
  plates = prepareSurveys(atlas, siteIndex);
  phase = 'ready';
  found = new Map();
  hints = hintsPerSurvey;
  clue = null;
  miss = null;
  aim = { ...midpoint };
  aimVisible = false;
  remainingTime = currentSite().time;
  const site = currentSite();
  element('site-label').textContent = site.region + ' / ' + site.difficulty;
  element('site-title').textContent = site.name;
  element('site-note').textContent = site.note;
  element('mode').setAttribute('aria-pressed', practice);
  element('message').close();
  buildRoute();
  updateLog();
  updateClock();
  announce('Mark a difference in either survey.');
  queuePaint();
}

function canPlay() {
  return phase === 'ready' || phase === 'playing';
}

function beginClock() {
  if (phase !== 'ready') return;
  phase = 'playing';
  deadline = performance.now() + remainingTime * 1000;
}

function subtractTime(seconds) {
  if (!practice) deadline -= seconds * 1000;
  updateClock();
}

function tone(success) {
  if (!soundEnabled) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  const when = audio.currentTime;
  const notes = success ? [493.88, 659.25, 987.77] : [195.99, 146.83];
  for (const [index, frequency] of notes.entries()) {
    const start = when + index * .054;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = 'sine';
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(.11 / (index + 1), start + .013);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + .24);
    oscillator.connect(envelope).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + .25);
  }
}

function markAt(point) {
  if (!canPlay()) return;
  beginClock();
  const time = performance.now();
  const scored = currentSite().changes.map((change, index) => ({
    index,
    distance: Math.hypot((change.x - point.x) / Math.max(17, change.rx + 5),
      (change.y - point.y) / Math.max(17, change.ry + 5)),
  })).filter((match) => match.distance <= 1).sort((a, b) => a.distance - b.distance);
  const nearest = scored[0];
  if (!nearest) {
    miss = { ...point, expires: time + 470 };
    tone(false);
    announce(practice ? 'No change there. Try another detail.' : 'No change there. Tide window −5s.');
    subtractTime(5);
  } else if (found.has(nearest.index)) {
    announce('Already marked in both surveys.');
  } else {
    found.set(nearest.index, { order: found.size + 1, time });
    if (clue?.index === nearest.index) clue = null;
    tone(true);
    announce('Marked in both surveys · ' + currentSite().changes[nearest.index].name);
    if (found.size === currentSite().changes.length) endSurvey(true);
  }
  updateLog();
  queuePaint();
}

function offerClue() {
  if (!canPlay() || hints === 0) return;
  if (clue && clue.expires > performance.now() && !found.has(clue.index)) return;
  const index = currentSite().changes.findIndex((_, offset) => !found.has(offset));
  if (index < 0) return;
  beginClock();
  hints--;
  clue = { index, expires: performance.now() + 6000 };
  announce(currentSite().changes[index].clue + (practice ? '' : ' Tide window −12s.'));
  subtractTime(12);
  updateLog();
  queuePaint();
}

function openMessage({ label, title, body, action, secondary, primaryAction, secondaryAction }) {
  element('message-label').textContent = label;
  element('message-title').textContent = title;
  element('message-body').textContent = body;
  element('message-primary').textContent = action;
  element('message-primary').onclick = primaryAction;
  element('message-secondary').textContent = secondary;
  element('message-secondary').onclick = secondaryAction;
  const message = element('message');
  if (!message.open) message.showModal();
}

function endSurvey(success) {
  const seconds = Math.max(0, (deadline - performance.now()) / 1000);
  const count = currentSite().changes.length;
  const last = siteIndex === SITES.length - 1;
  remainingTime = success ? seconds : 0;
  phase = 'ended';
  if (success) {
    cleared.add(siteIndex);
    if (!last) unlocked = Math.max(unlocked, siteIndex + 1);
  }
  updateClock();
  updateLog();
  buildRoute();
  openMessage({
    label: success ? 'SURVEY COMPLETE' : 'TIDE WINDOW CLOSED',
    title: success ? (last ? 'Coastline surveyed' : currentSite().name + ' logged') : 'The tide came in.',
    body: success
      ? count + ' of ' + count + ' changes marked.' + (practice ? '' : ' ' + formatTime(seconds) + ' left on the tide clock.') +
        (last ? ' You cleared all four field stations.' : ' The next station is open.')
      : found.size + ' of ' + count + ' changes marked at ' + currentSite().name + '. The station can be surveyed again.',
    action: success && !last ? 'Next station' : 'Survey again',
    secondary: 'Review marks',
    primaryAction: () => {
      if (success && last) {
        cleared.clear();
        unlocked = 0;
      }
      startSurvey(success ? (last ? 0 : siteIndex + 1) : siteIndex);
    },
    secondaryAction: () => element('message').close(),
  });
}

function pauseSurvey(showHelp = false) {
  if (phase !== 'ready' && phase !== 'playing' && !showHelp) return;
  const oldPhase = phase;
  if (phase === 'playing') remainingTime = Math.max(0, (deadline - performance.now()) / 1000);
  phase = oldPhase === 'ended' ? 'ended' : 'paused';
  const resume = () => {
    phase = oldPhase;
    if (phase === 'playing') deadline = performance.now() + remainingTime * 1000;
    element('message').close();
  };
  openMessage({
    label: showHelp ? 'FIELD GUIDE' : 'FIELD CLOCK STOPPED',
    title: showHelp ? 'Compare two surveys' : 'Survey paused',
    body: showHelp
      ? 'Mark changes on either panel. Each correct mark appears on both. Use the Fieldglass to inspect the same location at 2.6×. Clues point to an unmarked change for six seconds. Practice turns the tide clock off.'
      : 'The clock resumes when you return to the survey.',
    action: oldPhase === 'ended' ? 'Close' : 'Resume survey',
    secondary: 'Restart station',
    primaryAction: resume,
    secondaryAction: () => startSurvey(siteIndex),
  });
}

function queuePaint() {
  if (!frame) frame = requestAnimationFrame(paintSurvey);
}

function paintSurvey(now) {
  frame = 0;
  let animate = false;
  if (!plates.length) return;
  for (const [index, ctx] of contexts.entries()) {
    ctx.drawImage(plates[index], 0, 0);
    for (const [match, stamp] of found) {
      const age = now - stamp.time;
      drawFind(ctx, currentSite().changes[match], stamp.order, age);
      animate ||= age < 360;
    }
    if (clue && clue.expires > now) {
      const position = currentSite().changes[clue.index];
      const radius = Math.max(position.rx, position.ry, 24) + 10 + 4 * Math.sin(now / 150);
      drawReticle(ctx, position, '#e0f4a3', radius);
      animate = true;
    }
    if (miss && miss.expires > now) {
      drawReticle(ctx, miss, '#ff9673', 19);
      animate = true;
    }
    if (aimVisible && canPlay()) {
      if (lensEnabled) drawFieldglass(ctx, plates[index], aim);
      drawReticle(ctx, aim, index === activePanel ? '#fff5d7' : '#91cfbf', lensEnabled ? 9 : 7);
    }
  }
  if (animate) queuePaint();
}

function pointOn(panel, event) {
  const rect = panel.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * SURVEY_WIDTH,
    y: (event.clientY - rect.top) / rect.height * SURVEY_HEIGHT,
  };
}

function updateAim(point, panel) {
  aim = {
    x: Math.min(SURVEY_WIDTH - 1, Math.max(0, point.x)),
    y: Math.min(SURVEY_HEIGHT - 1, Math.max(0, point.y)),
  };
  aimVisible = true;
  activePanel = panel;
  queuePaint();
}

function toggleLens() {
  lensEnabled = !lensEnabled;
  element('lens').setAttribute('aria-pressed', lensEnabled);
  announce(lensEnabled ? 'Fieldglass on · same location, both surveys.' : 'Fieldglass off.');
  queuePaint();
}

panels.forEach((panel, index) => {
  panel.addEventListener('pointermove', (event) => updateAim(pointOn(panel, event), index));
  panel.addEventListener('pointerleave', () => {
    aimVisible = false;
    queuePaint();
  });
  panel.addEventListener('click', (event) => markAt(pointOn(panel, event)));
  panel.addEventListener('focus', () => updateAim(aim, index));
  panel.addEventListener('blur', () => {
    aimVisible = false;
    queuePaint();
  });
});

const arrows = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || element('message').open) return;
  const move = arrows[event.key];
  if (move && canPlay()) {
    event.preventDefault();
    const step = event.shiftKey ? 3 : 16;
    updateAim({ x: aim.x + move[0] * step, y: aim.y + move[1] * step }, activePanel);
  } else if (event.key === 'Enter' && panels.includes(document.activeElement)) {
    event.preventDefault();
    markAt(aim);
  } else if (!event.repeat) {
    if (event.key.toLowerCase() === 'h') offerClue();
    if (event.key.toLowerCase() === 'l') toggleLens();
    if (event.key.toLowerCase() === 'p') pauseSurvey();
    if (event.key.toLowerCase() === 'r') startSurvey(siteIndex);
  }
});

element('mode').addEventListener('click', () => {
  practice = !practice;
  startSurvey(siteIndex);
  announce(practice ? 'Practice mode. Take as long as you need.' : 'Tide window active. Your first mark starts the clock.');
});
element('pause').addEventListener('click', () => pauseSurvey());
element('help').addEventListener('click', () => pauseSurvey(true));
element('hint').addEventListener('click', offerClue);
element('lens').addEventListener('click', toggleLens);
element('restart').addEventListener('click', () => startSurvey(siteIndex));
element('sound').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  element('sound').textContent = soundEnabled ? 'Sound on' : 'Sound off';
  element('sound').setAttribute('aria-pressed', soundEnabled);
  if (soundEnabled) tone(true);
});
element('message').addEventListener('cancel', (event) => {
  event.preventDefault();
  if (phase === 'paused') element('message-primary').onclick();
  else element('message').close();
});

atlas.addEventListener('load', () => startSurvey(0));
atlas.addEventListener('error', () => announce('The coastal atlas failed to load. Reload the game from its own folder.'));
atlas.src = 'assets/coast.webp';
setInterval(updateClock, 160);
