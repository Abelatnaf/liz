'use strict';

// Each source appears once. The 01.jpeg screenshot has black bars outside the actual photo.
const sequence = [
  ['10.jpeg', 'The embroidered white dress', 864,1536],
  ['11.jpeg', 'A cupcake and a peace sign', 864,1536],
  ['02.webp', 'Sunlight through the car window', 720,1280,'turn'],
  ['01.jpeg', 'At the cafe by the window', 672,1456,'matte'],
  ['08.jpeg', 'A portrait in violet light', 1008,1792],
  ['16.mp4',  'A kiss for the camera', 512,910,'turn'],
  ['13.jpeg', 'Stepping out of the car', 864,1536],
  ['04.jpeg', 'A portrait in the red mirror',864,1536],
  ['14.webp', 'Four friends laughing',1536,1152],
  ['07.jpeg', 'Eyes above a patterned scarf',864,1536,'turn'],
  ['06.jpeg', 'Under the city lights',864,1536],
  ['15.mp4',  'The graduation celebration',512,910],
  ['09.jpeg', 'Smiling at the restaurant',864,1536,'turn'],
  ['05.webp', 'A portrait in red plaid',720,1280,'turn'],
  ['12.jpeg', 'Braids in blue light',1008,1792],
  ['03.jpeg', 'Above the rooftops at sunset',864,1536]
].map(([file, description, width, height, view]) => ({
  file, description, width, height, view, video: file.endsWith('.mp4')
}));

// A different little dedication for each photograph or film.
const notes = {
  '10.jpeg': 'Liz, you are absolutely beautiful.',
  '11.jpeg': 'Liz, you make life sweeter.',
  '02.webp': 'Liz, you glow without trying.',
  '01.jpeg': 'Liz, the little moments mean so much.',
  '08.jpeg': 'Liz, you are unforgettable.',
  '16.mp4': 'Liz, my heart is yours.',
  '13.jpeg': 'Liz, you make ordinary days special.',
  '04.jpeg': 'Liz, you are pure elegance.',
  '14.webp': 'Liz, your happiness makes me smile.',
  '07.jpeg': 'Liz, those eyes have my heart.',
  '06.jpeg': 'Liz, the city lights cannot compare.',
  '15.mp4': 'Liz, I am so proud of you.',
  '09.jpeg': 'Liz, your smile is my favorite.',
  '05.webp': 'Liz, you are one of one.',
  '12.jpeg': 'Liz, you are my favorite view.',
  '03.jpeg': 'Liz, even sunsets cannot compete.'
};

function limit(low, value, high) { return Math.max(low, Math.min(value, high)); }

function frameFor(item, width, height, expanded) {
  const turned = item.view === 'turn';
  const originalH = item.height;
  const pictureH = item.view === 'matte' ? originalH - 262 : originalH;
  const aspect = turned ? pictureH / item.width : item.width / pictureH;
  const narrow = width < 670;
  const rim = expanded ? 0 : Math.min(limit(6, height * .018, 17), width * .03);
  const foot = expanded ? Math.min(limit(33, height * .08, 60), width * .17) : Math.min(limit(34, height * .118, 96),width * .17);
  const sideSpace = expanded ? 0 : narrow ? width * (aspect > 1 ? .07 : .116) : Math.min(84, width*.105);
  const maxWidth = width - sideSpace - 2 * rim;
  const maxHeight = height - rim - foot;
  const mediaW = Math.min(maxWidth, maxHeight * aspect);
  const mediaH = mediaW / aspect;
  return {
    width: mediaW + 2 * rim, height: mediaH + rim + foot,
    rim, foot, mediaW, mediaH, rawH: mediaH * originalH / pictureH
  };
}

// Tilt adjacent prints behind the one in focus. Tall screens fan out vertically for wide shots.
function layoutFor(main, card, direction, W, H, expanded) {
  if (!direction) return {visible:true, x:0, y:0, angle:0, scale:1};
  const left = direction < 0;
  const vertical = W < .97*H && main.width > main.height;
  const hide = expanded || (!vertical && W - main.width < Math.min(.24 * W, 144));
  const angle = left ? -10.3 : 9.1;
  const rad = Math.abs(angle * Math.PI / 180);
  const rotatedW = Math.cos(rad)*card.width + Math.sin(rad)*card.height;
  const rotatedH = Math.cos(rad)*card.height + Math.sin(rad)*card.width;
  if (vertical) {
    const space = (H - main.height)/2;
    const scale = Math.min((space * 1.18) / rotatedH, W*.58 / rotatedW, .76);
    const y = Math.min(H*.492 - rotatedH*scale/2, main.height/2 + card.height*scale*.32);
    return {visible:!hide && space > 60, x:direction*W*.12, y:direction*y, angle, scale};
  }
  const room = (W - main.width) / 2;
  const scale = Math.min(.78 * H / card.height, .57 * H / card.width, .925 * H / rotatedH,
    room * 1.46 / rotatedW, .91);
  const x = Math.min((W*.96 - rotatedW * scale) / 2, main.width/2 + card.width * scale * .316);
  const y = Math.min((H - rotatedH * scale)/2, H * (left ? .034 : .018));
  return {visible: !hide && scale > .1, x:direction*x, y, angle, scale};
}

function runSlideshow() {
  const $ = id => document.getElementById(id);
  const album = $('album'), stage = $('stage'), track = $('track'), scene = $('prints');
  const play = $('play'), audio = $('audio'), full = $('full'), message = $('message'), music = $('music');
  const count = sequence.length;
  const num = n => String(n).padStart(2, '0');
  const px = n => n.toFixed(4)+'px';
  // Try sound autoplay. If the browser blocks it, wait for a deliberate tap.
  let index = 0, playing = false, finished = false, sound = true, expanded = false, started = false;
  let musicTicket = 0, musicFailed = false;
  music.volume = .82;
  let elapsed = 0, last = performance.now(), requestId = 0, frameID = 0;
  let rafLayout, idle, press = null, suppressClick = false, messageTimer;
  const duration = () => index === 0 || index === count - 1 ? 6500 : 5400;
  const source = file => file;
  $('total').textContent = num(count);

  // A little tactile grain on the paper border. The media itself is untouched.
  const paper = document.createElement('canvas');
  paper.width = paper.height = 126;
  const ctx = paper.getContext('2d');
  if (ctx) {
    const tile = ctx.createImageData(126, 126);
    for (let i=0; i<tile.data.length; i+=4) {
      tile.data[i+3] = Math.random()*111;
      tile.data[i] = 84; tile.data[i+1] = 54; tile.data[i+2] = 29;
    }
    ctx.putImageData(tile,0,0);
    album.style.setProperty('--paper-grain','url('+paper.toDataURL()+')');
  }

  const cards = sequence.map((item, i) => {
    const node = document.createElement('button');
    node.className = 'print';
    node.type = 'button';
    const aperture = document.createElement('span');
    aperture.className = 'aperture';
    const media = document.createElement(item.video ? 'video' : 'img');
    if (item.view === 'turn') media.className = 'quarter-turn';
    if (item.view === 'matte') media.className = 'letterboxed';
    media.draggable = false;
    if (item.video) {
      media.muted = true;
      media.defaultMuted = true;
      media.playsInline = true;
      media.setAttribute('playsinline','');
      media.preload = 'auto';
      media.controls = false;
      media.addEventListener('ended', () => { if (index === i && playing && !document.hidden) advance(); });
      media.addEventListener('timeupdate', () => { if (index === i) progress(); });
      media.addEventListener('loadeddata', () => { if (index === i) hideMessage(); });
    } else {
      media.alt = item.description;
      media.decoding = 'async';
      media.fetchPriority = i === 0 ? 'high' : 'auto';
    }
    media.addEventListener('error', () => {
      node.dataset.failed = 'yes';
      if (i === index) failed();
    });
    media.src = source(item.file);
    const inscription = document.createElement('span');
    inscription.className = 'inscription';
    inscription.setAttribute('aria-hidden','true');
    const dedication = document.createElement('span');
    dedication.textContent = notes[item.file];
    inscription.append(dedication);
    const cue = document.createElement('span');
    cue.className = 'start-cue';
    cue.textContent = '▶  Play with music';
    cue.setAttribute('aria-hidden','true');
    aperture.append(media, cue); node.append(aperture, inscription); scene.append(node);
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'part';
    const label = (item.video ? 'Video' : 'Photo') + ' ' + (i+1) + ' of ' + count + ', ' + item.description + ' — ' + notes[item.file];
    tab.setAttribute('aria-label',label); tab.title = label;
    tab.addEventListener('click', () => navigate(i));
    tab.addEventListener('keydown', e => {
      if (!['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 :
        (i + (e.key === 'ArrowRight' ? 1 : -1) + count) % count;
      navigate(n);
      cards[n].tab.focus({preventScroll:true});
    });
    track.append(tab);
    node.addEventListener('click', e => {
      if (suppressClick && e.detail !== 0) { suppressClick = false; return; }
      if (i === index) toggle(); else navigate(i);
    });
    return { node, media, item, tab, label };
  });

  function fit(resize = false) {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (W < 12 || H < 20) return;
    if (resize) {
      album.classList.add('reflow');
      cancelAnimationFrame(rafLayout);
      rafLayout = requestAnimationFrame(() => { rafLayout = requestAnimationFrame(() => album.classList.remove('reflow')); });
    }
    const main = frameFor(sequence[index], W, H, expanded);
    cards.forEach(({item, node, label, tab}, i) => {
      let diff = (i - index + count) % count;
      if (diff > count/2) diff -= count;
      const card = frameFor(item,W,H,expanded);
      const place = layoutFor(main,card,Math.sign(diff),W,H,expanded);
      const shown = place.visible && Math.abs(diff) <= 1;
      const style = node.style;
      style.width = px(card.width); style.height = px(card.height);
      style.setProperty('--m', px(card.rim)); style.setProperty('--base',px(card.foot));
      style.setProperty('--media-h', px(card.mediaH)); style.setProperty('--media-w',px(card.mediaW));
      if (item.view === 'matte') style.setProperty('--original-h',px(card.rawH));
      style.setProperty('--x',px(place.x * (shown ? 1 : 1.08)));
      style.setProperty('--y',px(place.y * (shown ? 1 : 1.08)));
      style.setProperty('--a',place.angle * (shown ? 1 : 1.55)+'deg');
      style.setProperty('--s', (place.scale * (shown ? 1 : .8)).toFixed(6));
      node.classList.toggle('shown',shown);
      node.dataset.place = !shown ? 'back' : diff === 0 ? 'center' : diff < 0 ? 'left' : 'right';
      node.setAttribute('aria-hidden',String(!shown));
      node.tabIndex = shown && diff === 0 ? 0 : -1;
      if (diff) node.setAttribute('aria-label','View ' + label);
      tab.setAttribute('aria-current', i === index ? 'true' : 'false');
      tab.classList.toggle('is-past', i < index);
      tab.tabIndex = i === index ? 0 : -1;
      if (i !== index) tab.style.removeProperty('--played');
    });
    updateButtons();
  }

  function progress() {
    const {tab, item, media} = cards[index];
    let p = elapsed/duration();
    if (item.video) p = Number.isFinite(media.duration) && media.duration > 0 ? media.currentTime/media.duration : 0;
    tab.style.setProperty('--played', finished ? '1' : String(limit(0,p,1)));
  }
  function updateButtons() {
    const state = finished ? 'ended' : playing ? 'playing' : 'paused';
    const command = finished ? 'Replay slideshow' : playing ? 'Pause slideshow' : 'Play slideshow';
    album.dataset.state = state;
    album.dataset.started = String(started);
    play.setAttribute('aria-label',command); play.title = command + ' (Space)';
    cards[index].node.setAttribute('aria-label',command + ', ' + cards[index].label);
    $('position').textContent = num(index+1);
    $('status').textContent = cards[index].label;
    $('status').setAttribute('aria-live',playing ? 'off' : 'polite');
    $('next').setAttribute('aria-label',index === count-1 ? 'Return to the first slide' : 'Next slide');
    $('previous').setAttribute('aria-label', index === 0 ? 'Go to the last slide' : 'Previous slide');
  }
  function showMessage(text, timeout = 0) {
    clearTimeout(messageTimer);
    message.hidden = false; message.textContent = text;
    if (timeout) messageTimer = setTimeout(hideMessage, timeout);
  }
  function hideMessage() { clearTimeout(messageTimer); message.hidden = true; message.textContent = ''; }
  function failed() {
    playing = false;
    music.pause();
    updateButtons();
    showMessage('This file could not play. Choose another slide.');
  }
  function wake() {
    clearTimeout(idle);
    album.classList.remove('quiet');
    if (expanded && playing) idle = setTimeout(() => album.classList.add('quiet'), 2300);
  }
  function tick(now) {
    frameID = 0;
    if (!playing || document.hidden) return;
    const {item,media} = cards[index];
    if (!item.video && media.complete && media.naturalWidth) {
      elapsed += Math.max(0, Math.min(now-last, 250));
      if (elapsed >= duration()) { advance(); return; }
    }
    last = now;
    progress();
    frameID = requestAnimationFrame(tick);
  }
  function sync() {
    const ticket = ++requestId;
    cancelAnimationFrame(frameID);
    const {item, media, node} = cards[index];
    if (playing) started = true;
    updateButtons(); progress(); wake();
    if (node.dataset.failed) { failed(); return; }
    syncMusic();
    if (item.video) {
      // The background track continues through both clips without competing audio.
      media.muted = true;
      if (playing && !document.hidden) {
        media.play().catch(err => {
          if (ticket !== requestId || !playing || document.hidden) return;
          if (err.name === 'NotAllowedError' || err.name === 'AbortError') {
            playing = false; sync(); showMessage('Press play to continue',3500);
          } else { failed(); }
        });
      } else { media.pause(); }
    }
    if (playing && !document.hidden) {
      last = performance.now();
      frameID = requestAnimationFrame(tick);
    }
  }
  function navigate(to, resume = playing) {
    const before = cards[index];
    const hadFocus = document.activeElement === before.node;
    if (before.item.video) {
      before.media.pause();
      before.media.muted = true;
      if (before.media.readyState > 0) before.media.currentTime = 0;
    }
    hideMessage();
    index = (to + count) % count;
    elapsed = 0; playing = resume; finished = false;
    fit(false); sync();
    if (hadFocus) cards[index].node.focus({preventScroll:true});
  }
  function advance() {
    if (index < count-1) navigate(index+1,true);
    else { finished = true; playing = false; sync(); }
  }
  function toggle() {
    if (finished) { music.currentTime = 0; navigate(0,true); return; }
    hideMessage();
    playing = !playing; sync();
  }
  function changeSound() {
    sound = !sound;
    updateSoundButton(); syncMusic(); wake();
  }
  function updateSoundButton() {
    audio.setAttribute('aria-pressed',String(sound));
    const command = sound ? 'Mute music' : 'Turn on music';
    audio.setAttribute('aria-label',command);
    audio.title = command+' (M)';
    for (const cue of scene.querySelectorAll('.start-cue')) cue.textContent = sound ? '▶  Play with music' : '▶  Play slideshow';
  }
  function syncMusic() {
    const ticket = ++musicTicket;
    if (!playing || document.hidden || musicFailed) { music.pause(); return; }
    music.muted = !sound;
    // Keep timing continuous while muted, then unmute without restarting the song.
    music.play().catch(err => {
      if (ticket !== musicTicket || !playing || document.hidden || err.name === 'AbortError') return;
      if (err.name === 'NotAllowedError') {
        sound = false; music.muted = true; updateSoundButton();
        showMessage('Tap the speaker to turn on music.', 2800);
      } else {
        musicFailed = true; sound = false; updateSoundButton();
        showMessage('Music could not play. The slideshow will continue.', 3000);
      }
    });
  }
  function tryAutoplay() {
    if (started || playing || !sound || musicFailed || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ticket = ++musicTicket;
    music.muted = false;
    music.play().then(() => {
      if (ticket !== musicTicket || started || !sound || document.hidden) {
        if (!playing) music.pause();
        return;
      }
      playing = true;
      sync();
    }).catch(() => {
      // Browser policy may require a tap. The opening photo's play cue stays visible.
    });
  }
  function setExpanded(value) {
    expanded = value;
    album.classList.toggle('expanded',value);
    full.setAttribute('aria-pressed',String(value));
    const label = value ? 'Exit fullscreen' : 'Enter fullscreen';
    full.setAttribute('aria-label',label);
    full.title = label+' (F)';
    fit(true); wake();
  }
  async function toggleFull() {
    const enter = !expanded;
    setExpanded(enter);
    try {
      if (enter && document.fullscreenEnabled) await document.documentElement.requestFullscreen();
      else if (!enter && document.fullscreenElement) await document.exitFullscreen();
    } catch { /* The edge-to-edge layout also works in a browser tab. */ }
    if (document.activeElement === full && !full.matches(':focus-visible')) full.blur();
  }
  $('previous').addEventListener('click',()=>navigate(index-1));
  $('next').addEventListener('click',()=>navigate(index+1));
  play.addEventListener('click',toggle);
  audio.addEventListener('click',changeSound);
  full.addEventListener('click',toggleFull);
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    if (expanded && album.classList.contains('quiet')) wake();
    suppressClick = false;
    press = { x:e.clientX, y:e.clientY, id:e.pointerId };
  });
  stage.addEventListener('pointerup',e => {
    if (!press || press.id !== e.pointerId) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    press = null;
    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy)*1.25) {
      suppressClick = true;
      navigate(index + (dx < 0 ? 1 : -1));
    }
  });
  stage.addEventListener('pointercancel',()=>{press = null;});
  album.addEventListener('pointermove',()=>{ if(expanded) wake(); },{passive:true});
  album.addEventListener('focusin',wake);
  document.addEventListener('keydown', e=>{
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    switch (key) {
      case 'arrowleft': navigate(index-1); break;
      case 'arrowright': navigate(index+1); break;
      case 'home': navigate(0); break;
      case 'end': navigate(count-1); break;
      case ' ': if (!e.repeat) toggle(); break;
      case 'm': if (!e.repeat) changeSound(); break;
      case 'f': if (!e.repeat) toggleFull(); break;
      case 'escape': if (expanded && !document.fullscreenElement) setExpanded(false); else return; break;
      default:return;
    }
    e.preventDefault();
  });
  document.addEventListener('fullscreenchange',()=>setExpanded(Boolean(document.fullscreenElement)));
  document.addEventListener('visibilitychange',()=> { sync(); if (!document.hidden) tryAutoplay(); });
  window.addEventListener('pagehide',()=>{ music.pause(); if(cards[index].item.video) cards[index].media.pause(); });
  window.addEventListener('pageshow',e=>{if (e.persisted) sync();});
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(()=>fit(true)).observe(stage);
  window.addEventListener('resize',()=>fit(true));
  fit(true); sync(); tryAutoplay();
}

runSlideshow();
