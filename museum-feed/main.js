// ── Like / Save toggles ──
  document.querySelectorAll('.post-action-btn[aria-label="Like"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const svg = btn.querySelector('svg');
      const isLiked = svg.getAttribute('fill') === 'var(--ig-red)';
      svg.setAttribute('fill', isLiked ? 'none' : 'var(--ig-red)');
      svg.setAttribute('stroke', isLiked ? 'currentColor' : 'var(--ig-red)');
    });
  });

  document.querySelectorAll('.post-action-btn[aria-label="Save"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const svg = btn.querySelector('svg');
      const isSaved = svg.getAttribute('fill') === 'currentColor';
      svg.setAttribute('fill', isSaved ? 'none' : 'currentColor');
    });
  });

  document.querySelectorAll('.post-comment-input input').forEach(input => {
    const btn = input.parentElement.querySelector('.post-btn');
    input.addEventListener('input', () => {
      btn.style.opacity = input.value.trim() ? '1' : '0.4';
    });
  });

  document.querySelectorAll('.follow-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.textContent === 'Follow') {
        btn.textContent = 'Following';
        btn.style.color = '#737373';
        btn.style.fontWeight = '400';
      } else {
        btn.textContent = 'Follow';
        btn.style.color = 'var(--ig-blue)';
        btn.style.fontWeight = '600';
      }
    });
  });

  // ── Slider ──
  document.querySelectorAll('.post').forEach(post => {
    const slider = post.querySelector('.post-slider');
    const slides = post.querySelectorAll('.post-slide');
    const dots   = post.querySelectorAll('.post-dot');
    if (!slider || !slides.length || !dots.length) return;

    function setActive(index) {
      dots.forEach((d, i) => d.classList.toggle('active', i === index));
    }

    dots.forEach(dot => {
      dot.addEventListener('click', () => {
        const idx = parseInt(dot.getAttribute('data-index'));
        slides[idx].scrollIntoView({ behavior: 'smooth', inline: 'center' });
        setActive(idx);
      });
    });

    let scrollTimeout;
    slider.addEventListener('scroll', () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        setActive(Math.round(slider.scrollLeft / slider.clientWidth));
      }, 100);
    });
  });

  // ── Sidebar hover → push content-wrapper ──
  const sidebar = document.getElementById('sidebar');
  const cw      = document.getElementById('content-wrapper');

  function updateMargin(expanded) {
    if (window.innerWidth <= 767) return;
    cw.style.marginLeft = expanded ? '245px' : '72px';
  }

  sidebar.addEventListener('mouseenter', () => updateMargin(true));
  sidebar.addEventListener('mouseleave', () => updateMargin(false));

  window.addEventListener('resize', () => {
    if (window.innerWidth <= 767) {
      cw.style.marginLeft = '0';
    } else {
      cw.style.marginLeft = '72px';
    }
  });

  // ── IMAGE AS PAGE BACKGROUND ──
  const bgLayer = document.createElement('div');
  bgLayer.id = 'img-bg-layer';
  bgLayer.style.cssText = 'position:fixed;inset:0;z-index:-1;background-size:cover;background-position:center;background-repeat:no-repeat;opacity:0;transition:opacity 0.4s ease;pointer-events:none;';
  document.body.appendChild(bgLayer);

  let activePost = null;

  function enterFullscreen(imgSrc, post) {
    bgLayer.style.backgroundImage = "url('" + imgSrc + "')";
    bgLayer.style.opacity = '1';
    document.body.classList.add('img-bg-active');

    if (activePost && activePost !== post) deactivateCard(activePost);
    activePost = post;
    activateCard(post);

    // Hide all other posts + stories
    document.querySelectorAll('.post, .stories-row').forEach(el => {
      if (el !== post) el.style.display = 'none';
    });
    exitBtn.style.display = 'flex';
  }

  function exitFullscreen() {
    bgLayer.style.opacity = '0';
    setTimeout(() => { bgLayer.style.backgroundImage = ''; }, 400);
    document.body.classList.remove('img-bg-active');
    if (activePost) {
      deactivateCard(activePost);
      activePost = null;
    }
    // Restore all posts + stories
    document.querySelectorAll('.post, .stories-row').forEach(el => {
      el.style.display = '';
    });
    exitBtn.style.display = 'none';

  }

  // ── DRAGGABLE CARD (text only, no image) ──
  function activateCard(post) {
    const isMultiSlide = !!post.querySelector('.post-slider');

    if (isMultiSlide) {
      // For slider posts: keep media visible so video plays + arrows work
      // Just cap the height so card stays compact
      const mediaWrap = post.querySelector('.post-image-placeholder');
      if (mediaWrap) {
        mediaWrap.style.maxHeight = '260px';
        mediaWrap.style.overflow = 'hidden';
        post._mediaWrap = mediaWrap;
      }
      // Make sure video plays
      const vid = post.querySelector('video');
      if (vid) { vid.muted = true; vid.play().catch(()=>{}); }
    } else {
      // Single-image post: hide image, show text only
      const imgWrap = post.querySelector('.post-image-single, .post-image-placeholder');
      if (imgWrap) { imgWrap.style.display = 'none'; post._hiddenImg = imgWrap; }
      const dots = post.querySelector('.post-dots');
      if (dots) { dots.style.display = 'none'; post._hiddenDots = dots; }
    }

    // Position card
    post.classList.add('draggable-card');
    post.style.left = (window.innerWidth * 0.5 - 200) + 'px';
    post.style.top  = '60px';
    post.style.margin = '0';
    makeDraggable(post);
  }

  function deactivateCard(post) {
    if (post._hiddenImg)    { post._hiddenImg.style.display = '';    post._hiddenImg = null; }
    if (post._hiddenDots)   { post._hiddenDots.style.display = '';   post._hiddenDots = null; }
    if (post._mediaWrap)    {
      post._mediaWrap.style.maxHeight = '';
      post._mediaWrap.style.overflow = '';
      post._mediaWrap = null;
    }
    // Pause video when exiting
    const vid = post.querySelector('video');
    if (vid) vid.pause();

    post.classList.remove('draggable-card');
    post.style.left = '';
    post.style.top  = '';
    post.style.margin = '';
    post._dragCleanup && post._dragCleanup();
  }

  function makeDraggable(el) {
    let startX, startY, startLeft, startTop, dragging = false;

    function onDown(e) {
      // Don't drag if clicking buttons/inputs
      if (e.target.closest('button,input,a')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startLeft = parseFloat(el.style.left) || 0;
      startTop  = parseFloat(el.style.top)  || 0;
      e.preventDefault();
    }
    function onMove(e) {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      el.style.left = (startLeft + dx) + 'px';
      el.style.top  = (startTop  + dy) + 'px';
    }
    function onUp() { dragging = false; }

    el.addEventListener('mousedown', onDown);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);

    el._dragCleanup = () => {
      el.removeEventListener('mousedown', onDown);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }

  // Single image posts: click image → fullscreen bg
  document.querySelectorAll('.post-image-single .post-image').forEach(img => {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', () => {
      const post = img.closest('.post');
      enterFullscreen(img.src, post);
    });
  });

  // Slider posts: click any slide (img or video div) → fullscreen bg using first img src
  document.querySelectorAll('.post-slider').forEach(slider => {
    slider.addEventListener('click', e => {
      const post = slider.closest('.post');
      if (document.body.classList.contains('img-bg-active')) return; // already active
      // Use first image slide as bg, or poster of video
      const imgSlide = slider.querySelector('img.post-slide');
      const vid = slider.querySelector('video');
      const bgSrc = imgSlide ? imgSlide.src : (vid && vid.poster ? vid.poster : '');
      // For video-only bg: use the image slide
      const bgImg = slider.querySelector('img.post-slide');
      enterFullscreen(bgImg ? bgImg.src : '', post);
    });
  });

  // ── EXIT BUTTON + ESC ──
  const exitBtn = document.createElement('button');
  exitBtn.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>';
  exitBtn.style.cssText = `
    position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%);
    background: rgba(255,255,255,0.15); border: 1.5px solid rgba(255,255,255,0.35);
    border-radius: 50%; width: 48px; height: 48px;
    display: none; align-items: center; justify-content: center;
    cursor: pointer; z-index: 600;
    backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
    transition: background 0.15s, transform 0.15s;
  `;
  exitBtn.addEventListener('mouseenter', () => {
    exitBtn.style.background = 'rgba(255,255,255,0.28)';
    exitBtn.style.transform = 'translateX(-50%) scale(1.1)';
  });
  exitBtn.addEventListener('mouseleave', () => {
    exitBtn.style.background = 'rgba(255,255,255,0.15)';
    exitBtn.style.transform = 'translateX(-50%) scale(1)';
  });
  exitBtn.addEventListener('click', exitFullscreen);
  document.body.appendChild(exitBtn);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') exitFullscreen();
  });


  // ── MATTER.JS PHYSICS DROP ──
  const matterScript = document.createElement('script');
  matterScript.src = 'matter.min.js';
  matterScript.onload = initPhysics;
  document.head.appendChild(matterScript);

  function initPhysics() {
    const { Engine, Render, Runner, Bodies, Body, World, Events, Mouse, MouseConstraint } = Matter;

    const engine = Engine.create({ gravity: { y: 1.8 } });
    const world  = engine.world;

    // Canvas overlay
    const canvas = document.createElement('canvas');
    canvas.id = 'physics-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;z-index:550;pointer-events:none;';
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    window.addEventListener('resize', () => {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
      // reposition floor
      Body.setPosition(floor, { x: window.innerWidth / 2, y: window.innerHeight + 25 });
      Body.setPosition(wallL, { x: -25, y: window.innerHeight / 2 });
      Body.setPosition(wallR, { x: window.innerWidth + 25, y: window.innerHeight / 2 });
    });

    // Boundaries
    const floor = Bodies.rectangle(window.innerWidth/2, window.innerHeight+25, window.innerWidth*3, 50, { isStatic: true });
    const wallL = Bodies.rectangle(-25, window.innerHeight/2, 50, window.innerHeight*3, { isStatic: true });
    const wallR = Bodies.rectangle(window.innerWidth+25, window.innerHeight/2, 50, window.innerHeight*3, { isStatic: true });
    World.add(world, [floor, wallL, wallR]);

    // Track all drop bodies with metadata
    const dropItems = []; // { body, type, text, color }

    function spawnHeart(ox, oy) {
      const size = 18 + Math.random() * 12;
      const body = Bodies.circle(
        ox + (Math.random()-0.5)*40,
        oy,
        size * 0.55,
        {
          restitution: 0.45,
          friction: 0.6,
          frictionAir: 0.01,
          density: 0.004,
        }
      );
      Body.setVelocity(body, {
        x: (Math.random()-0.5)*6,
        y: -8 - Math.random()*6
      });
      Body.setAngularVelocity(body, (Math.random()-0.5)*0.3);
      World.add(world, body);
      const hue = 340 + Math.random()*20;
      dropItems.push({ body, type:'heart', size, color:`hsl(${hue},90%,60%)` });
    }

    function spawnComment(ox, oy, text, isMine = false) {
      const display = text.length > 20 ? text.slice(0,20)+'…' : text;
      const w = Math.min(display.length * 9 + 24, 220);
      const h = 30;
      const body = Bodies.rectangle(
        ox + (Math.random()-0.5)*30,
        oy,
        w, h,
        {
          restitution: 0.35,
          friction: 0.7,
          frictionAir: 0.012,
          density: 0.003,
          chamfer: { radius: 10 }
        }
      );
      Body.setVelocity(body, {
        x: (Math.random()-0.5)*4,
        y: -5 - Math.random()*4
      });
      Body.setAngularVelocity(body, (Math.random()-0.5)*0.12);
      World.add(world, body);
      dropItems.push({ body, type:'text', text: display, w, h, color:'rgba(255,255,255,0.92)', isMine });
    }

    function drawHeart(ctx, x, y, size, angle, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(255,60,100,0.4)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      const s = size * 0.5;
      ctx.moveTo(0, s*0.4);
      ctx.bezierCurveTo(-s, -s*0.2, -s*1.6, s*0.8, 0, s*1.6);
      ctx.bezierCurveTo(s*1.6, s*0.8, s, -s*0.2, 0, s*0.4);
      ctx.fill();
      ctx.restore();
    }

    function drawBubble(ctx, x, y, w, h, angle, text, color, isMine = false) {
      // Normalize angle to [-PI, PI], then clamp tilt so text never flips
      let a = angle % (Math.PI * 2);
      if (a > Math.PI)  a -= Math.PI * 2;
      if (a < -Math.PI) a += Math.PI * 2;
      if (a > Math.PI * 0.5)  a -= Math.PI;
      if (a < -Math.PI * 0.5) a += Math.PI;
      const maxTilt = Math.PI / 7.2;
      a = Math.max(-maxTilt, Math.min(maxTilt, a));

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      const r = 12;

      if (isMine) {
        // White frosted glass style
        ctx.shadowColor = 'rgba(255,255,255,0.25)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.roundRect(-w/2, -h/2, w, h, r);
        ctx.fill();
        // subtle border
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-w/2, -h/2, w, h, r);
        ctx.stroke();
        // dark text on white bg
        ctx.fillStyle = '#1a1a1a';
        ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, sans-serif';
      } else {
        // Dark bubble for others
        ctx.shadowColor = 'rgba(0,0,0,0.3)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.roundRect(-w/2, -h/2, w, h, r);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = color;
        ctx.font = '13px -apple-system, BlinkMacSystemFont, sans-serif';
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

    // Main render loop
    const runner = Runner.create();
    Runner.run(runner, engine);

    ;(function loop() {
      requestAnimationFrame(loop);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const item of dropItems) {
        const { position: p, angle: a } = item.body;
        if (item.type === 'heart') {
          drawHeart(ctx, p.x, p.y, item.size, a, item.color);
        } else {
          drawBubble(ctx, p.x, p.y, item.w, item.h, a, item.text, item.color, item.isMine);
        }
      }
    })();

    // Expose to outer scope
    window._physicsSpawnHeart   = spawnHeart;
    window._physicsSpawnComment = spawnComment;
    window._physicsCleanup = () => {
      dropItems.forEach(d => World.remove(world, d.body));
      dropItems.length = 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }

  // ── WIRE UP LIKE BUTTON (fullscreen mode) ──
  document.querySelectorAll('.post-action-btn[aria-label="Like"]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!document.body.classList.contains('img-bg-active')) return;
      if (!window._physicsSpawnHeart) return;
      const rect = btn.getBoundingClientRect();
      const cx = rect.left + rect.width/2;
      const cy = rect.top  + rect.height/2;
      // Toggle heart red
      const svg = btn.querySelector('svg');
      const isLiked = btn.dataset.liked === '1';
      btn.dataset.liked = isLiked ? '0' : '1';
      svg.setAttribute('fill', isLiked ? 'none' : 'var(--ig-red)');
      svg.setAttribute('stroke', isLiked ? 'currentColor' : 'var(--ig-red)');
      // Spawn hearts
      if (!isLiked) {
        const count = 4 + Math.floor(Math.random()*4);
        for (let i = 0; i < count; i++) {
          setTimeout(() => window._physicsSpawnHeart(cx, cy), i * 80);
        }
      }
    });
  });

  // ── RANDOM COMMENTS POOL ──
  const randomComments = [
    "This is breathtaking 😍",
    "Amazing exhibition!",
    "Need to visit this 🌿",
    "Wow, nature is art 🌳",
    "So beautiful ✨",
    "This made my day",
    "Incredible biodiversity",
    "I love this so much!!",
    "Nature > everything 🦋",
    "Stunning photography",
    "Adding to my bucket list",
    "The colors!! 😭",
    "This is why I travel",
    "Absolutely magical 🍃",
    "Science + art = 🔥",
    "Can I move in here?",
    "Peak museum vibes",
    "This healed my soul",
    "A masterpiece 👏",
    "Sharing this everywhere"
  ];

  // ── WIRE UP COMMENT BUTTON (drops random comment) ──
  document.querySelectorAll('.post-action-btn[aria-label="Comment"]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!document.body.classList.contains('img-bg-active')) return;
      if (!window._physicsSpawnComment) return;
      const text = randomComments[Math.floor(Math.random() * randomComments.length)];
      const rect = btn.getBoundingClientRect();
      window._physicsSpawnComment(rect.left + rect.width/2, rect.top + rect.height/2, text);
    });
  });

  // ── WIRE UP COMMENT INPUT (user's own comment) ──
  document.querySelectorAll('.post-comment-input').forEach(form => {
    const input   = form.querySelector('input');
    const postBtn = form.querySelector('.post-btn');

    function submit() {
      if (!document.body.classList.contains('img-bg-active')) return;
      const text = input.value.trim();
      if (!text || !window._physicsSpawnComment) return;
      const rect = form.getBoundingClientRect();
      window._physicsSpawnComment(rect.left + rect.width/2, rect.top, text, true);
      input.value = '';
      postBtn.style.opacity = '0.4';
    }
    postBtn.addEventListener('click', submit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  });


  // ── POST2 SLIDER ARROWS + VIDEO ──
  (function() {
    const slider   = document.getElementById('post2-slider');
    const prevBtn  = document.getElementById('post2-prev');
    const nextBtn  = document.getElementById('post2-next');
    const dots     = document.querySelectorAll('#post2-slider ~ .post-dots .post-dot');
    // also grab dots from the sibling
    const dotList  = document.querySelectorAll('.post-dots')[1]?.querySelectorAll('.post-dot');
    const vid      = document.getElementById('post2-vid');
    const playBtn  = document.getElementById('post2-play-btn');
    const playIcon = document.getElementById('post2-play-icon');

    if (!slider || !prevBtn || !nextBtn) return;

    const slides = slider.children;
    let current  = 0;
    const total  = slides.length; // 2

    function goTo(idx) {
      idx = Math.max(0, Math.min(total - 1, idx));
      current = idx;
      slider.scrollTo({ left: slider.clientWidth * idx, behavior: 'smooth' });
      // update dots
      if (dotList) dotList.forEach((d, i) => d.classList.toggle('active', i === idx));
      // update arrow visibility
      prevBtn.style.opacity = idx === 0 ? '0' : '';
      prevBtn.style.pointerEvents = idx === 0 ? 'none' : '';
      nextBtn.style.opacity = idx === total-1 ? '0' : '';
      nextBtn.style.pointerEvents = idx === total-1 ? 'none' : '';
      // pause video when not on video slide
      if (vid) {
        if (idx === 0) { vid.play().catch(()=>{}); }
        else           { vid.pause(); }
      }
    }

    prevBtn.addEventListener('click', e => { e.stopPropagation(); goTo(current - 1); });
    nextBtn.addEventListener('click', e => { e.stopPropagation(); goTo(current + 1); });

    // Sync dots on manual scroll
    let st;
    slider.addEventListener('scroll', () => {
      clearTimeout(st);
      st = setTimeout(() => {
        const idx = Math.round(slider.scrollLeft / slider.clientWidth);
        if (idx !== current) goTo(idx);
      }, 100);
    });

    // Play/pause toggle
    const pauseSVG = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
    const playSVG  = '<polygon points="5 3 19 12 5 21 5 3"/>';
    if (playBtn && vid) {
      playBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (vid.paused) {
          vid.play();
          playIcon.innerHTML = pauseSVG;
        } else {
          vid.pause();
          playIcon.innerHTML = playSVG;
        }
      });
      vid.addEventListener('pause', () => { playIcon.innerHTML = playSVG; });
      vid.addEventListener('play',  () => { playIcon.innerHTML = pauseSVG; });
    }

    // Init state
    prevBtn.style.opacity = '0';
    prevBtn.style.pointerEvents = 'none';
  })();



  // ── DOUBLE-CLICK TO SET BACKGROUND (image or video) ──
  (function() {
    const post2 = document.getElementById('post2-slider')?.closest('.post');
    if (!post2) return;

    const vid      = document.getElementById('post2-vid');
    const imgSlide = post2.querySelector('img.post-slide');
    const vidSlide = post2.querySelector('.post-slide-video');

    // Fixed background video element
    const bgVid = document.createElement('video');
    bgVid.id = 'bg-video-layer';
    bgVid.loop = true; bgVid.muted = true; bgVid.playsInline = true;
    if (vid) bgVid.src = vid.src;
    bgVid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;opacity:0;transition:opacity 0.5s ease;pointer-events:none;';
    document.body.appendChild(bgVid);

    // Hint bar
    const hint = document.createElement('div');
    hint.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);color:rgba(255,255,255,0.85);font-size:12px;letter-spacing:0.3px;background:rgba(0,0,0,0.4);padding:5px 16px;border-radius:20px;pointer-events:none;opacity:0;transition:opacity 0.3s;z-index:700;';
    document.body.appendChild(hint);
    function showHint2(txt) {
      hint.textContent = txt;
      hint.style.opacity = '1';
      clearTimeout(hint._t);
      hint._t = setTimeout(() => hint.style.opacity = '0', 2500);
    }

    function setImgBg() {
      // Show static image bg, hide video bg
      bgVid.style.opacity = '0';
      setTimeout(() => bgVid.pause(), 500);
      const layer = document.getElementById('img-bg-layer');
      if (layer) layer.style.opacity = '1';
      showHint2('Double-click video to switch to video background');
    }

    function setVidBg() {
      // Hide static image bg, show video bg
      const layer = document.getElementById('img-bg-layer');
      if (layer) layer.style.opacity = '0';
      if (vid) bgVid.currentTime = vid.currentTime;
      bgVid.play().catch(() => {});
      bgVid.style.opacity = '1';
      showHint2('Double-click image to switch to image background');
    }

    // Double-click handlers — only when fullscreen active
    if (vidSlide) {
      vidSlide.addEventListener('dblclick', e => {
        e.stopPropagation();
        if (!document.body.classList.contains('img-bg-active')) return;
        setVidBg();
      });
    }
    if (imgSlide) {
      imgSlide.addEventListener('dblclick', e => {
        e.stopPropagation();
        if (!document.body.classList.contains('img-bg-active')) return;
        setImgBg();
      });
    }

    // On enter fullscreen with post2: show hint
    const obs = new MutationObserver(() => {
      if (document.body.classList.contains('img-bg-active') && activePost === post2) {
        setTimeout(() => showHint2('Double-click image or video to set background'), 800);
      } else {
        // Clean up
        bgVid.style.opacity = '0';
        bgVid.pause();
        hint.style.opacity = '0';
        const layer = document.getElementById('img-bg-layer');
        if (layer) layer.style.opacity = '1';
      }
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // Also hook into physics cleanup
    const prevCleanup = window._physicsCleanup;
    window._physicsCleanup = () => {
      if (prevCleanup) prevCleanup();
      bgVid.style.opacity = '0';
      bgVid.pause();
    };
  })();