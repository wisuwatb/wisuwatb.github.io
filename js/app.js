(() => {
  const page = document.body.dataset.page;
  const $ = (s) => document.querySelector(s);

  // Escape every value that comes from the content files before it goes into HTML.
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Allow web, mail, phone and relative links only. A leading "/" is removed so
  // uploads also work when the site lives in a sub-folder (GitHub Pages).
  const url = (v) => {
    const s = String(v ?? '').trim();
    if (/^(https?:|mailto:|tel:)/i.test(s)) return esc(s);
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '#';
    return esc(encodeURI(decodeURI(s.replace(/^\/+/, ''))));
  };
  const list = (v) => (Array.isArray(v) ? v : []);
  const load = async (name) => {
    const res = await fetch(`content/${name}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${name}.json: ${res.status}`);
    return res.json();
  };

  // Small Markdown: ## headings, "- " lists, **bold**, [links](url), ![images](url)
  const inline = (t) => esc(t)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img src="${url(u.replace(/&amp;/g, '&'))}" alt="${a}" loading="lazy">`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => `<a href="${url(u.replace(/&amp;/g, '&'))}" target="_blank" rel="noopener">${a}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  const markdown = (text) => {
    let html = '', inList = false;
    const close = () => { if (inList) { html += '</ul>'; inList = false; } };
    for (const raw of String(text ?? '').split(/\r?\n/)) {
      const line = raw.trim();
      let m;
      if ((m = line.match(/^[-*] (.*)/))) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += `<li>${inline(m[1])}</li>`;
        continue;
      }
      close();
      if (!line) continue;
      if ((m = line.match(/^(#{1,3}) (.*)/))) {
        const level = Math.max(2, m[1].length);
        html += `<h${level}>${inline(m[2])}</h${level}>`;
      } else html += `<p>${inline(line)}</p>`;
    }
    close();
    return html;
  };

  const links = [['home', 'index.html', 'Home'], ['resume', 'resume.html', 'Resume'], ['portfolio', 'portfolio.html', 'Portfolio'], ['contact', 'contact.html', 'Contact']];
  const download = (p, cls = 'btn primary') => p.resume ? `<a class="${cls}" href="${url(p.resume)}" download>Download Resume</a>` : '';
  const tel = (v) => 'tel:' + String(v).replace(/[^\d+]/g, '');

  const frame = (p) => {
    const current = page === 'project' ? 'portfolio' : page;
    $('#nav').innerHTML = `<nav class="wrap" aria-label="Main">
      <a class="brand" href="index.html">${esc(p.nickname || p.name)}<span>.</span></a>
      <button class="menu" aria-expanded="false" aria-controls="links" aria-label="Menu"><i></i><i></i></button>
      <ul id="links">${links.map(([k, h, t]) => `<li><a href="${h}"${k === current ? ' aria-current="page"' : ''}>${t}</a></li>`).join('')}
        <li>${download(p, 'btn small primary')}</li></ul></nav>`;
    const btn = $('.menu');
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open);
      $('#nav').classList.toggle('open', open);
    });
    $('#footer').innerHTML = `<div class="wrap"><p>© ${new Date().getFullYear()} ${esc(p.name)}</p>
      <p><a href="mailto:${esc(p.email)}">${esc(p.email)}</a> · <a href="${esc(tel(p.phone))}">${esc(p.phone)}</a></p></div>`;
  };

  // Wrap content in a full-width block with a dim photo behind it.
  // "focus" is the point of the photo to keep in view (across, down), e.g. "50% 30%" for a face.
  const band = (image, inner, cls = '', focus = '') => image
    ? `<div class="band has-photo ${cls}"><img class="band-photo" src="${url(image)}" data-focus="${esc(focus)}" alt="" aria-hidden="true">${inner}</div>`
    : inner;
  // Split the article at each "## " heading so a section can have its own photo.
  const article = (x) => String(x.body ?? '').split(/^(?=## )/m).map((part) => {
    const title = (part.match(/^## (.*)/) || [])[1]?.trim().toLowerCase();
    const match = list(x.sectionBackgrounds).find((b) => title && String(b.section ?? '').trim().toLowerCase() === title);
    // The "My role" section gets a highlighted box.
    const box = title === 'my role' ? ' role' : '';
    // In "Featured campaigns", each "### " campaign gets its own frame.
    const content = title === 'featured campaigns'
      ? part.split(/^(?=### )/m).map((c) => c.startsWith('### ') ? `<div class="campaign">${markdown(c)}</div>` : markdown(c)).join('')
      : markdown(part);
    return band(match?.image, `<div class="reveal${box}">${content}</div>`, 'text', match?.focus);
  }).join('');

  const card = (x) => `<a class="card project reveal" data-category="${esc(x.category)}" href="project.html?id=${encodeURIComponent(x.slug)}">
    ${x.cover ? `<img src="${url(x.cover)}" alt="" loading="lazy">` : '<div class="cover" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'}
    <div class="body"><span class="tag">${esc(x.category)}</span><h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p>
    <strong class="grad">${esc(x.result)}</strong></div></a>`;
  const visible = (d) => list(d.projects).filter((x) => x.published !== false);
  const head = (title, sub) => `<section class="wrap page-head reveal"><h1>${title}</h1><p class="lead">${sub}</p></section>`;

  const views = {
    async home(p) {
      const [r, d] = await Promise.all([load('resume'), load('projects')]);
      const tools = list(r.skills).flatMap((s) => list(s.items));
      const row = tools.map((t) => `<span>${esc(t)}</span>`).join('');
      return `<section class="hero wrap">
          <div class="photo reveal"><img src="${url(p.photo)}" alt="Portrait of ${esc(p.name)}"></div>
          <p class="eyebrow reveal">${esc(p.name)} · ${esc(p.role)}</p>
          <h1 class="grad reveal">${esc(p.headline)}</h1>
          <p class="lead reveal">${esc(p.intro)}</p>
          <div class="actions reveal">${download(p)}<a class="btn" href="portfolio.html">View Portfolio</a></div>
        </section>
        <section class="wrap stats">${list(p.stats).map((s) => `<div class="card reveal"><strong class="grad" data-count>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join('')}</section>
        <div class="marquee" aria-label="Skills and tools"><div>${row}<span class="dup" aria-hidden="true"></span>${row.replace(/<span>/g, '<span aria-hidden="true">')}</div></div>
        <section class="wrap narrow reveal"><h2>About me</h2><p class="big">${esc(p.about)}</p></section>
        <section class="wrap"><div class="title-row reveal"><h2>Selected work</h2><a href="portfolio.html">See all ›</a></div>
          <div class="grid">${visible(d).slice(0, 3).map(card).join('')}</div></section>
        <section class="wrap cta card reveal"><h2>Let’s work together.</h2><a class="btn primary" href="contact.html">Contact me</a></section>`;
    },
    async resume(p) {
      const r = await load('resume');
      return `${head('Resume', esc(p.role))}
        <div class="wrap actions center reveal">${download(p)}</div>
        <section class="wrap narrow"><h2 class="reveal">Experience</h2><ol class="timeline">
          ${list(r.experience).map((e) => `<li class="card reveal"><span class="tag">${esc(e.period)}</span><h3>${esc(e.title)}</h3><p class="muted">${esc(e.company)}</p>
            <ul>${list(e.points).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></li>`).join('')}</ol></section>
        <section class="wrap narrow"><h2 class="reveal">Education</h2><div class="grid two">
          ${list(r.education).map((e) => `<div class="card reveal"><span class="tag">${esc(e.period)}</span><h3>${esc(e.degree)}</h3><p class="muted">${esc(e.school)} · ${esc(e.place)}</p>${e.gpa ? `<p>GPA <strong class="grad">${esc(e.gpa)}</strong></p>` : ''}</div>`).join('')}</div></section>
        <section class="wrap narrow"><h2 class="reveal">Skills</h2>
          ${list(r.skills).map((s) => `<div class="card reveal skill"><h3>${esc(s.group)}</h3><ul class="chips">${list(s.items).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}</section>
        <section class="wrap narrow"><h2 class="reveal">Languages</h2><div class="grid two">
          ${list(r.languages).map((l) => `<div class="card reveal"><h3>${esc(l.name)}</h3><p class="muted">${esc(l.level)}</p></div>`).join('')}</div></section>`;
    },
    async portfolio() {
      const items = visible(await load('projects'));
      const cats = [...new Set(items.map((x) => x.category).filter(Boolean))];
      return `${head('Portfolio', 'Projects and results.')}
        <div class="wrap filters reveal" role="group" aria-label="Filter by category">${['All', ...cats].map((c, i) => `<button data-filter="${esc(c)}" aria-pressed="${i === 0}">${esc(c)}</button>`).join('')}</div>
        <section class="wrap"><div class="grid">${items.map(card).join('') || '<p class="muted">Projects are coming soon.</p>'}</div></section>`;
    },
    async project() {
      const id = new URLSearchParams(location.search).get('id');
      const x = visible(await load('projects')).find((i) => i.slug === id);
      if (!x) return head('Project not found', '<a href="portfolio.html">Back to Portfolio</a>');
      document.title = `${x.title} — Portfolio`;
      return `<article class="wrap narrow article"><a class="reveal" href="portfolio.html">‹ Portfolio</a>
        ${band(x.headerBackground, `<header class="reveal"><span class="tag">${esc(x.category)}</span><h1>${esc(x.title)}</h1><p class="lead">${esc(x.summary)}</p><strong class="grad result">${esc(x.result)}</strong></header>`, 'top', x.headerFocus)}
        ${x.cover && !x.coverOnCardOnly ? `<img class="reveal" src="${url(x.cover)}" alt="">` : ''}
        ${list(x.metrics).length ? band(x.metricsBackground, `<div class="metrics">${list(x.metrics).map((m) => `<div class="card reveal"><strong class="grad">${esc(m.value)}</strong><span>${esc(m.label)}</span></div>`).join('')}</div>`, 'numbers', x.metricsFocus) : ''}
        <div class="prose">${article(x)}</div>
        ${list(x.photos).length ? `<h2 class="reveal">Match photos</h2><div class="photos">${list(x.photos).filter((g) => g.image).map((g) => `<a class="reveal" href="${url(g.image)}" data-zoom><img src="${url(g.image)}" alt="${esc(g.caption)}" loading="lazy"></a>`).join('')}</div>${x.photoCredit ? `<p class="credit">${esc(x.photoCredit)}</p>` : ''}` : ''}
        ${list(x.gallery).length ? `<h2 class="reveal">Ad creatives</h2><div class="gallery">${list(x.gallery).filter((g) => g.image).map((g) => `<figure class="card reveal"><a href="${url(g.image)}" target="_blank" rel="noopener"><img src="${url(g.image)}" alt="${esc(g.caption)}" loading="lazy"></a><figcaption>${esc(g.caption)}</figcaption></figure>`).join('')}</div>` : ''}</article>`;
    },
    async contact(p) {
      return `${head('Get in touch', 'Open to Data Analytics and Marketing opportunities.')}
        <section class="wrap narrow"><div class="grid two">
          <div class="card contact reveal"><span class="tag">E-mail</span><a class="value" href="mailto:${esc(p.email)}">${esc(p.email)}</a><button class="btn small" data-copy="${esc(p.email)}">Copy</button></div>
          <div class="card contact reveal"><span class="tag">Phone</span><a class="value" href="${esc(tel(p.phone))}">${esc(p.phone)}</a><button class="btn small" data-copy="${esc(p.phone)}">Copy</button></div>
        </div><div class="actions center reveal">${download(p)}</div></section>`;
    },
  };

  // Count up the leading number of a stat, e.g. "1.2B+" or "70%+".
  const countUp = (el) => {
    const m = el.textContent.match(/^(\d+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    const end = Number(m[1]), decimals = (m[1].split('.')[1] || '').length, final = el.textContent;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 1200);
      el.textContent = t < 1 ? (end * (1 - (1 - t) ** 3)).toFixed(decimals) + m[2] : final;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { el.textContent = final; }, 1500);
  };

  // Full-screen viewer for match photos. Without it the links still open the image.
  const viewer = () => {
    const photos = [...document.querySelectorAll('[data-zoom]')];
    if (!photos.length || !window.HTMLDialogElement) return;
    const box = document.createElement('dialog');
    box.className = 'viewer';
    box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML = `<img alt=""><p aria-live="polite"></p>
      <button class="prev" aria-label="Previous photo">‹</button>
      <button class="next" aria-label="Next photo">›</button>
      <button class="close" aria-label="Close">×</button>`;
    document.body.append(box);
    let at = 0;
    const show = (i) => {
      at = (i + photos.length) % photos.length;
      const img = photos[at].querySelector('img');
      box.querySelector('img').src = photos[at].href;
      box.querySelector('img').alt = img.alt;
      box.querySelector('p').textContent = `${img.alt} (${at + 1} / ${photos.length})`;
    };
    photos.forEach((a, i) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      show(i);
      box.showModal();
    }));
    box.querySelector('.prev').addEventListener('click', () => show(at - 1));
    box.querySelector('.next').addEventListener('click', () => show(at + 1));
    box.querySelector('.close').addEventListener('click', () => box.close());
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });
    let startX = null;
    box.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const move = e.changedTouches[0].clientX - startX;
      if (Math.abs(move) > 50) show(at + (move < 0 ? 1 : -1));
      startX = null;
    });
  };

  // Crop each background photo around its focus point, whatever the screen size.
  const focusPhotos = () => document.querySelectorAll('.band-photo').forEach((img) => {
    const [fx = 50, fy = 40] = (img.dataset.focus.match(/\d+(\.\d+)?/g) || []).map(Number);
    const place = () => {
      const w = img.clientWidth, h = img.clientHeight;
      if (!img.naturalWidth || !w || !h) return;
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      // Put the focus point at "anchor" of the block, without leaving a gap at any edge.
      const shift = (point, size, box, anchor) => Math.min(0, Math.max(box - size, box * anchor - size * point / 100));
      img.style.objectPosition = `${shift(fx, img.naturalWidth * scale, w, .5)}px ${shift(fy, img.naturalHeight * scale, h, .42)}px`;
    };
    img.addEventListener('load', place);
    if ('ResizeObserver' in window) new ResizeObserver(place).observe(img);
    place();
  });

  const effects = () => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const items = document.querySelectorAll('.reveal');
    if (calm || !('IntersectionObserver' in window)) items.forEach((el) => el.classList.add('in'));
    else {
      const io = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        e.target.querySelectorAll('[data-count]').forEach(countUp);
        io.unobserve(e.target);
      }), { threshold: 0 });
      items.forEach((el) => io.observe(el));
      // Fallback: show whatever is already on screen if the observer is slow to fire.
      setTimeout(() => items.forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in');
      }), 600);
    }
    document.querySelectorAll('.card').forEach((el) => el.addEventListener('pointermove', (e) => {
      const b = el.getBoundingClientRect();
      el.style.setProperty('--x', `${e.clientX - b.left}px`);
      el.style.setProperty('--y', `${e.clientY - b.top}px`);
    }));
    document.querySelectorAll('[data-filter]').forEach((btn) => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
      document.querySelectorAll('[data-category]').forEach((c) => {
        c.hidden = btn.dataset.filter !== 'All' && c.dataset.category !== btn.dataset.filter;
        c.classList.add('in');
      });
    }));
    document.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(btn.dataset.copy); btn.textContent = 'Copied ✓'; }
      catch { btn.textContent = 'Press and hold to copy'; }
    }));
  };

  (async () => {
    try {
      const profile = await load('profile');
      frame(profile);
      $('#app').innerHTML = await views[page](profile);
      effects();
      viewer();
      focusPhotos();
    } catch (err) {
      console.error(err);
      $('#app').innerHTML = '<section class="wrap page-head"><h1>Something went wrong</h1><p class="lead">The page content could not be loaded. Please refresh.</p></section>';
    }
  })();
})();
