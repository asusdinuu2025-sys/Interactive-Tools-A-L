(() => {
  'use strict';
  if (!document.documentElement.dataset.slPhone) return;

  const subjects = {
    maths: {name: 'Combined Maths', chip: 'Maths', desc: 'Pure & Applied', stream: ['physical'], tint: 'blue', page: 'maths.html', papers: 'tools/Maths/Maths_Past_Papers.html', aliases: ['combined mathematics', 'mathematics', 'maths']},
    physics: {name: 'Physics', desc: 'Mechanics to Fields', stream: ['physical', 'bio'], tint: 'cyan', page: 'physics.html', papers: 'tools/physics/Physics_Past_Papers.html', aliases: ['physics']},
    chemistry: {name: 'Chemistry', desc: 'Organic & Inorganic', stream: ['physical', 'bio'], tint: 'violet', page: 'chemistry.html', papers: 'tools/chemistry/Chemistry_Past_Papers.html', aliases: ['chemistry']},
    biology: {name: 'Biology', desc: 'Botany & Zoology', stream: ['bio'], tint: 'green', page: 'biology.html', papers: 'tools/Biology/Biology_Past_Papers.html', aliases: ['biology']},
    english: {name: 'General English', chip: 'English', desc: 'Reading & Essays', stream: ['general'], tint: 'amber', papers: 'generalenglish.html', aliases: ['general english', 'english']},
    ict: {name: 'General ICT', chip: 'ICT', desc: 'Theory & Logic', stream: ['general'], tint: 'sky', papers: 'git.html', aliases: ['general information technology', 'general ict', 'ict', 'git']},
    knowledge: {name: 'General Knowledge', chip: 'Knowledge', desc: 'Current affairs, Sri Lanka & IQ practice', stream: ['general'], tint: 'rose', spanFull: true, papers: 'generalknowledge.html', aliases: ['general common test', 'general knowledge']}
  };
  const coreSubjects = Object.keys(subjects).filter(key => subjects[key].page);
  const resources = {
    papers: {name: 'Past Papers', description: 'Question papers & marking schemes', tint: 'blue', fallback: 'exam-hub.html'},
    packs: {name: 'Lesson Packs', description: 'Free lessons & revision materials', tint: 'indigo', fallback: 'lesson-packs.html'},
    simulations: {name: 'Simulations', description: 'Interactive learning tools', tint: 'violet'},
    channels: {name: 'Telegram Channels', description: 'Study channels by subject', tint: 'sky', fallback: 'Telegram_Channels.html'},
    saved: {name: 'Saved Resources', description: 'Your learning library', tint: 'amber'}
  };
  const paths = {
    maths: 'M3 3v18h18M7 16v-4m4 4V8m4 8v-6m4 6V5',
    physics: 'M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM21 12c0 2.2-4 4-9 4s-9-1.8-9-4 4-4 9-4 9 1.8 9 4ZM16.5 19.8c-1.9 1.1-5.4-1.5-7.9-5.8S5.8 5.2 7.5 4.2c1.9-1.1 5.4 1.5 7.9 5.8s2.8 8.8 1.1 9.8ZM7.5 19.8c1.9 1.1 5.4-1.5 7.9-5.8s2.8-8.8 1.1-9.8c-1.9-1.1-5.4 1.5-7.9 5.8s-2.8 8.8-1.1 9.8Z',
    chemistry: 'M10 2v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-3.5L14 8V2M8.5 2h7M7 15h10',
    biology: 'M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10ZM2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12',
    english: 'M4 18 9 6l5 12M5.5 14h7M16 12h4m-4 4h4',
    ict: 'M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 20h8M12 16v4',
    knowledge: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
    papers: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8M8 17h5',
    packs: 'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2ZM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7Z',
    simulations: 'M10 2v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-3.5L14 8V2M8.5 2h7',
    channels: 'm22 2-7 20-4-9-9-4ZM22 2 11 13',
    saved: 'm19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z',
    ai: 'm12 3 1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3Z',
    folder: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2Z',
    tools: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4',
    search: 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm2 10-4.3-4.3',
    next: 'm9 18 6-6-6-6'
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  const routePattern = /^learn(?:\/([a-z]+))?(?:\/([a-z]+))?$/;
  const sourceCache = new Map();

  function svg(name) {
    const icon = document.createElementNS(svgNS, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', paths[name] || paths.chemistry);
    icon.append(path);
    return icon;
  }

  function node(tag, className, label) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (label) element.textContent = label;
    return element;
  }

  function parsedRoute(hash) {
    const parts = routePattern.exec(hash);
    if (!parts) return null;
    const [, first, second] = parts;
    if (!first) return {};
    if (Object.hasOwn(subjects, first)) {
      return second && (!Object.hasOwn(resources, second) || second === 'saved')
        ? null : {subject: first, resource: second};
    }
    return !second && Object.hasOwn(resources, first) ? {resource: first} : null;
  }

  function hashFor(subject, resource) {
    return '#' + ['learn', subject, resource].filter(Boolean).join('/');
  }

  function safeURL(value, base = document.baseURI) {
    if (!value) return '';
    try {
      const url = new URL(value, base);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch (_) {
      return '';
    }
  }

  const readText = (root, selector) => root.querySelector(selector)?.textContent.trim() || '';
  const searchable = value => String(value || '').normalize('NFKC').toLocaleLowerCase();
  const findSubject = label => Object.keys(subjects).find(key => {
    const value = searchable(label);
    return value === key || subjects[key].aliases.some(alias => alias.length <= 3
      ? value.split(/[^a-z0-9]+/).includes(alias) : value.includes(alias));
  });

  function recordResource(resource) {
    window.StudyLabResourceDashboard?.record({
      url: resource.url, title: resource.title, subject: resource.subject || 'study-lab', description: resource.description || ''
    });
  }

  function row({title, description, href, icon, action, track}) {
    const control = node(action ? 'button' : 'a', 'sl-phone-learn-row');
    if (action) {
      control.type = 'button';
      control.addEventListener('click', action);
    } else {
      control.href = href;
      if (new URL(control.href, location.href).origin !== location.origin) {
        control.target = '_blank';
        control.rel = 'noopener noreferrer';
      }
      if (track) control.addEventListener('click', () => recordResource(track));
    }
    const copy = node('span', 'sl-phone-learn-row-copy');
    copy.append(node('strong', '', title));
    if (description) copy.append(node('small', '', description));
    control.append(svg(icon), copy, svg('next'));
    return control;
  }

  function inputSearch(placeholder, initial, change) {
    const label = node('label', 'sl-phone-learn-search');
    const input = node('input');
    input.type = 'search';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', placeholder);
    input.placeholder = placeholder;
    input.value = initial;
    input.addEventListener('input', () => change(input.value));
    label.append(svg('search'), input);
    return label;
  }

  function selectField(name, optionList, initial, change) {
    const select = node('select');
    select.setAttribute('aria-label', name);
    for (const [value, label] of optionList) {
      const option = node('option', '', label);
      option.value = value;
      select.append(option);
    }
    select.value = initial;
    select.addEventListener('change', () => change(select.value));
    return select;
  }

  const textWithoutLeadingEmoji = title => title.replace(/^[^\p{L}\p{N}]+\s*/u, '');
  const language = value => /sinhala[\s_-]+medium|සිංහල\s*මාධ්‍ය/i.test(value) ? 'sinhala'
    : /tamil[\s_-]+medium|தமிழ்\s*வழி/i.test(value) ? 'tamil'
      : /english[\s_-]+medium/i.test(value) ? 'english' : 'unknown';

  function paperItems(fragment, source, subject) {
    return [...fragment.querySelectorAll('.tool-card[href],.paper-btn[href]')].map(link => {
      const host = link.closest('.paper-item') || link;
      const title = textWithoutLeadingEmoji(readText(host, 'h3,.paper-title'));
      const year = title.match(/\b(?:19|20)\d{2}\b/)?.[0];
      const url = safeURL(link.getAttribute('href'), source);
      const description = readText(host, '.paper-type,p');
      const type = readText(host, '.paper-type') || title;
      let path;
      try { path = decodeURIComponent(new URL(url).pathname); } catch (_) { path = ''; }
      return {
        title, year, url, subject,
        type: /marking|scheme/i.test(type) ? 'marking' : /model/i.test(type) ? 'model' : 'papers',
        medium: language(title + ' ' + description + ' ' + path),
        description: description && !description.startsWith('Open the') ? description : 'ALapiEdu collection'
      };
    }).filter(item => item.year && item.title && item.url);
  }

  function catalogItems(fragment, source, kind, subject) {
    const kindSelector = {
      packs: '.sl-lesson-publisher-card[href]',
      simulations: '.tool-card[href]',
      channels: '.telegram-channel[href],.telegram-all-channel[href],.telegram-featured-channel a.telegram-open[href]'
    }[kind];
    return [...fragment.querySelectorAll(kindSelector)].map(link => {
      const host = link.closest('.telegram-featured-channel') || link;
      const title = textWithoutLeadingEmoji(readText(host, '.sl-lesson-publisher-title,h3,h2,strong'));
      const url = safeURL(link.getAttribute('href'), source);
      const subjectName = kind === 'channels' ? readText(host.closest('.telegram-subject') || host, '.telegram-subject-head h2')
        : host.dataset.lessonSubject || readText(host, '.sl-lesson-publisher-topline');
      const image = host.querySelector('img.sl-cms-lesson-image,img.sl-cms-avatar-photo');
      const qualifiers = readText(host, '.sl-lesson-publisher-series');
      const description = readText(host, '.sl-lesson-publisher-description,.telegram-channel-description,p')
        || (kind === 'channels' ? readText(host, ':scope > span:nth-child(2) > span') : '');
      return {
        id: host.dataset.cmsId, title: [title, qualifiers].filter(Boolean).join(' · '),
        description, subject: subject || findSubject(subjectName), url,
        cover: safeURL(image?.getAttribute('src'), source),
        order: Number(host.dataset.cmsOrder) || 0, hidden: host.hidden,
        sponsored: host.matches('.telegram-featured-channel')
      };
    }).filter(item => item.title && item.url &&
      (kind !== 'simulations' || !/past[\s_%20-]+papers/i.test(item.url + ' ' + item.title)));
  }

  function loadPage(kind, page, subject) {
    const key = kind + '/' + page;
    if (sourceCache.has(key)) return sourceCache.get(key);
    const request = (async () => {
      const originBase = (location.origin && location.origin !== 'null') ? (location.origin + '/') : document.baseURI;
      const candidates = [new URL(page, originBase).href];
      if (/\.html$/i.test(page)) {
        candidates.push(new URL(page.replace(/\.html$/i, ''), originBase).href);
      }
      const fallbackBase = new URL(page, document.baseURI).href;
      if (!candidates.includes(fallbackBase)) candidates.push(fallbackBase);

      let html = '';
      let sourceUrl = candidates[0];
      let lastError = null;
      for (const candidate of candidates) {
        try {
          const response = await fetch(candidate, { credentials: 'same-origin', cache: 'no-cache' });
          if (!response.ok) {
            lastError = new Error('HTTP ' + response.status + ' for ' + page);
            continue;
          }
          html = await response.text();
          sourceUrl = response.url || candidate;
          if (html && html.trim()) break;
        } catch (err) {
          lastError = err;
        }
      }
      if (!html) {
        throw lastError || new Error('StudyLab resource page is unavailable.');
      }

      let parsedRoot;
      try {
        parsedRoot = new DOMParser().parseFromString(html, 'text/html');
      } catch (_) {
        const template = document.createElement('template');
        template.innerHTML = html;
        parsedRoot = template.content;
      }
      const source = new URL(sourceUrl, originBase);
      if (kind === 'papers') return paperItems(parsedRoot, source, subject);
      const items = catalogItems(parsedRoot, source, kind, subject).filter(item => !item.hidden);
      if (kind === 'packs') return items.sort((a, b) => b.order - a.order);
      if (kind === 'channels') return items.sort((a, b) => Number(b.sponsored) - Number(a.sponsored) || b.order - a.order);
      return items.sort((a, b) => a.order - b.order);
    })().catch(error => {
      console.warn('[StudyLab Learn] Failed to load', page, error);
      sourceCache.delete(key);
      throw error;
    });
    sourceCache.set(key, request);
    return request;
  }

  function loadResources(kind, subject) {
    const selected = kind === 'papers'
      ? (subject ? [subject] : Object.keys(subjects))
      : subject ? [subject].filter(key => subjects[key].page) : coreSubjects;
    if (kind === 'papers' || kind === 'simulations') {
      return Promise.allSettled(selected.map(key => loadPage(kind, subjects[key][kind === 'papers' ? 'papers' : 'page'], key)));
    }
    return Promise.allSettled([loadPage(kind, resources[kind].fallback)]);
  }

  function mount({openSaved} = {}) {
    const element = node('section', 'sl-phone-page sl-phone-learn');
    element.id = 'learn';
    element.dataset.slPhonePane = 'learn';
    const filters = new Map();
    let rendered = '';
    let renderToken = 0;
    function mobileResources(host, subject = '') {
      const settings = window.StudyLabPhonePublishing?.current('content');
      for (const resource of settings?.resources || []) {
        if (!resource.visible || resource.subject !== subject) continue;
        const entry = row({title:resource.title, description:resource.description, href:resource.href, icon:'folder'});
        entry.dataset.search = resource.title + ' ' + resource.description;
        host.append(entry);
      }
    }

    function searchOverview() {
      let activeStream = 'all';
      const filterStrip = node('div', 'sl-phone-learn-filters');
      filterStrip.setAttribute('role', 'tablist');
      filterStrip.setAttribute('aria-label', 'Filter subjects by stream');
      const streamButtons = new Map();
      for (const [id, label] of [['all', 'All'], ['physical', 'Physical'], ['bio', 'Bio Science'], ['general', 'General']]) {
        const btn = node('button', '', label);
        btn.type = 'button';
        btn.setAttribute('aria-pressed', String(id === activeStream));
        btn.addEventListener('click', () => {
          activeStream = id;
          for (const [val, control] of streamButtons) control.setAttribute('aria-pressed', String(val === id));
          applySearch();
        });
        filterStrip.append(btn);
        streamButtons.set(id, btn);
      }

      const subjectGrid = node('div', 'sl-phone-learn-subjects');
      for (const [key, subject] of Object.entries(subjects)) {
        const card = node('a', 'sl-phone-learn-subject');
        card.href = hashFor(key);
        card.dataset.tint = subject.tint || 'blue';
        card.dataset.stream = (subject.stream || ['general']).join(' ');
        if (subject.spanFull) card.dataset.spanFull = 'true';
        card.dataset.search = [subject.name, subject.desc, ...subject.aliases].join(' ');
        const iconWell = node('span', 'sl-ln-icon-well');
        iconWell.append(svg(key));
        const copy = node('span', 'sl-phone-learn-subj-copy');
        copy.append(node('strong', '', subject.name));
        if (subject.desc) copy.append(node('small', '', subject.desc));
        card.append(iconWell, copy);
        if (subject.spanFull) card.append(svg('next'));
        subjectGrid.append(card);
      }

      // Featured AI Tutor spotlight
      const aiSpot = node('a', 'sl-phone-learn-ai-spot');
      aiSpot.href = '#study-ai';
      aiSpot.dataset.search = 'ai tutor ask doubt assistant instant help';
      const aiBadge = node('span', 'sl-ln-ai-badge');
      aiBadge.append(svg('ai'));
      const aiCopy = node('span', 'sl-ln-ai-copy');
      const aiTitleRow = node('span', 'sl-ln-ai-title-row');
      aiTitleRow.append(node('strong', '', 'AI Tutor'), node('span', 'sl-ln-ai-tag', 'Smart'));
      aiCopy.append(aiTitleRow, node('small', '', 'Step-by-step A/L help anytime'));
      aiSpot.append(aiBadge, aiCopy, node('span', 'sl-ln-ai-cta', 'Ask'));

      // 2x2 Bento grid for core resources
      const bento = node('div', 'sl-phone-learn-bento');
      for (const key of ['papers', 'packs', 'simulations', 'channels']) {
        const resource = resources[key];
        const card = node('a', 'sl-phone-learn-bento-card');
        card.href = hashFor(null, key);
        card.dataset.tint = resource.tint || 'blue';
        card.dataset.search = resource.name + ' ' + resource.description;
        const top = node('span', 'sl-ln-bento-top');
        const ico = node('span', 'sl-ln-bento-icon');
        ico.append(svg(key));
        top.append(ico, svg('next'));
        const copy = node('span', '');
        copy.append(node('strong', '', resource.name), node('small', '', resource.description));
        card.append(top, copy);
        bento.append(card);
      }

      // Compact grouped list for remaining resources
      const group = node('div', 'sl-phone-learn-list sl-phone-learn-group');
      const addGroupRow = ({title, description, href, icon: iconName, tint}) => {
        const control = node('a', 'sl-phone-learn-row');
        control.href = href;
        control.dataset.tint = tint || 'cyan';
        control.dataset.search = title + ' ' + (description || '');
        const ico = node('span', 'sl-ln-row-icon');
        ico.append(svg(iconName));
        const copy = node('span', 'sl-phone-learn-row-copy');
        copy.append(node('strong', '', title));
        if (description) copy.append(node('small', '', description));
        control.append(ico, copy, svg('next'));
        group.append(control);
      };
      addGroupRow({title: resources.saved.name, description: resources.saved.description, href: hashFor(null, 'saved'), icon: 'saved', tint: 'amber'});
      addGroupRow({title: 'Other A/L Resources', description: 'Syllabus, term tests & guides', href: '#other-al-resources', icon: 'folder', tint: 'cyan'});
      addGroupRow({title: 'Study Tools', description: 'Planners, converters & calculators', href: 'study-tools.html', icon: 'tools', tint: 'green'});
      const mobile = window.StudyLabPhonePublishing?.current('content');
      if (mobile?.learningLink && mobile.learningLinkLabel) {
        addGroupRow({title: mobile.learningLinkLabel, description: mobile.learningLinkDescription, href: mobile.learningLink, icon: 'folder', tint: 'sky'});
      }
      for (const resource of mobile?.resources || []) {
        if (!resource.visible || resource.subject) continue;
        addGroupRow({title: resource.title, description: resource.description, href: resource.href, icon: 'folder', tint: 'sky'});
      }

      const subjectsCount = node('span', 'sl-phone-learn-sec-meta', '7 available');
      const subjectsHead = node('div', 'sl-phone-learn-sec-head');
      subjectsHead.append(node('h2', '', 'Subjects'), subjectsCount);
      const libraryHead = node('div', 'sl-phone-learn-sec-head');
      libraryHead.append(node('h2', '', 'Library'), node('span', 'sl-phone-learn-sec-meta', (1 + bento.childElementCount + group.childElementCount) + ' resources'));
      const empty = node('p', 'sl-phone-learn-status', 'No subjects or library sections match your search.');
      empty.setAttribute('role', 'status');
      empty.hidden = true;

      const subjectControls = [...subjectGrid.children];
      const libControls = [aiSpot, ...bento.children, ...group.children];
      const applySearch = () => {
        const term = searchable((filters.get('learn') || '').trim());
        let visSubj = 0;
        for (const card of subjectControls) {
          const matchStream = activeStream === 'all' || (card.dataset.stream || '').split(' ').includes(activeStream);
          const show = matchStream && searchable(card.dataset.search).includes(term);
          card.hidden = !show;
          if (show) visSubj++;
        }
        subjectsHead.hidden = subjectGrid.hidden = visSubj === 0;
        subjectsCount.textContent = visSubj + ' available';

        let visLib = 0;
        for (const control of libControls) {
          const show = searchable(control.dataset.search).includes(term);
          control.hidden = !show;
          if (show) visLib++;
        }
        bento.hidden = [...bento.children].every(c => c.hidden);
        group.hidden = [...group.children].every(c => c.hidden);
        libraryHead.hidden = visLib === 0;
        empty.hidden = visSubj > 0 || visLib > 0;
      };
      const search = inputSearch('Search subjects or resources', filters.get('learn') || '', value => {
        filters.set('learn', value);
        applySearch();
      });
      element.append(search, filterStrip, subjectsHead, subjectGrid, libraryHead, aiSpot, bento, group, empty);
      applySearch();
    }

    function subjectHub(key) {
      const recent = window.StudyLabResourceDashboard?.recent().find(item => findSubject(item.subject) === key && safeURL(item.url));
      const list = node('div', 'sl-phone-learn-list');
      list.append(row({
        title: 'Continue your learning', icon: 'packs',
        href: recent ? recent.url : hashFor(key, subjects[key].page ? 'simulations' : 'papers'),
        description: recent?.title || 'Resources, lessons and practice', track: recent
      }));
      for (const resourceKey of ['papers', 'packs', 'simulations', 'channels']) {
        if (!subjects[key].page && resourceKey !== 'papers') continue;
        const resource = resources[resourceKey];
        list.append(row({
          title: resource.name, description: resource.description,
          href: hashFor(key, resourceKey), icon: resourceKey
        }));
      }
      list.append(row({title: 'AI Tutor', description: 'Ask a study question', href: '#study-ai', icon: 'ai'}));
      mobileResources(list,key);
      element.append(list);
    }

    function showSaved() {
      const dashboard = window.StudyLabResourceDashboard;
      const saved = dashboard?.favorites() || [];
      const list = node('div', 'sl-phone-learn-list');
      for (const item of saved) {
        if (safeURL(item.url)) list.append(row({
          title: item.title, description: subjects[findSubject(item.subject)]?.name || item.description,
          href: item.url, icon: 'saved', track: item
        }));
      }
      if (!list.childElementCount) list.append(node('p', 'sl-phone-learn-status', 'Saved resources will appear here.'));
      if (openSaved) list.append(row({title: 'Open saved and recent resources', icon: 'packs', action: openSaved}));
      element.append(list);
    }

    function resourceView(kind, subject, token) {
      const info = resources[kind];
      const filterKey = kind + '/' + (subject || 'all');
      const state = filters.get(filterKey) || {query: '', subject: subject || 'all', year: 'all', medium: 'all', type: 'all'};
      filters.set(filterKey, state);
      const list = node('div', 'sl-phone-learn-list');
      if (kind === 'packs') list.classList.add('sl-phone-learn-pack-grid');
      const status = node('p', 'sl-phone-learn-status', 'Loading ' + info.name.toLowerCase() + '…');
      status.setAttribute('role', 'status');
      const subjectFilters = node('div', 'sl-phone-learn-filters');
      subjectFilters.setAttribute('role', 'group');
      subjectFilters.setAttribute('aria-label', 'Filter by subject');
      const search = inputSearch('Search ' + info.name.toLowerCase(), state.query, value => {
        state.query = value;
        filterList();
      });
      const buttons = new Map();
      const subjectOptions = ['all', ...(kind === 'papers' ? Object.keys(subjects) : coreSubjects)];
      for (const key of subjectOptions) {
        const button = node('button', '', subjects[key]?.chip || subjects[key]?.name || 'All');
        button.type = 'button';
        button.setAttribute('aria-pressed', String(key === state.subject));
        button.addEventListener('click', () => {
          state.subject = key;
          for (const [value, control] of buttons) control.setAttribute('aria-pressed', String(value === key));
          if (kind === 'papers' || kind === 'simulations') void load(key === 'all' ? null : key);
          else filterList();
        });
        subjectFilters.append(button);
        buttons.set(key, button);
      }
      element.append(search, subjectFilters);
      const options = node('div', 'sl-phone-learn-selects');
      let yearField;
      if (kind === 'papers') {
        yearField = node('div');
        options.append(yearField,
          selectField('Language', [['all', 'All languages'], ['english', 'English'], ['sinhala', 'Sinhala'], ['tamil', 'Tamil']], state.medium, value => {
            state.medium = value;
            filterList();
          }),
          selectField('Paper type', [['all', 'All paper types'], ['papers', 'Past papers'], ['marking', 'Marking schemes'], ['model', 'Model papers']], state.type, value => {
            state.type = value;
            filterList();
          }));
        element.append(options);
      }
      const fallback = info.fallback ? node('a', 'sl-phone-learn-source', 'Open full ' + info.name.toLowerCase() + ' page') : null;
      if (fallback) fallback.href = subject && kind === 'papers' ? subjects[subject].papers : info.fallback;
      const heading = node('h2', '', kind === 'papers' ? 'Available papers' : '');
      if (kind === 'papers') element.append(heading);
      element.append(status, list);
      if (fallback) element.append(fallback);

      let items = [];
      let loaded = false;
      let request = 0;
      function filterList() {
        if (!loaded) return;
        const query = searchable(state.query.trim());
        const results = items.filter(item =>
          (state.subject === 'all' || state.subject === item.subject) &&
          (state.year === 'all' || state.year === item.year) &&
          (state.medium === 'all' || state.medium === item.medium) &&
          (state.type === 'all' || state.type === item.type) &&
          searchable([item.title, item.description, subjects[item.subject]?.name].join(' ')).includes(query));
        if (kind === 'papers') results.sort((a, b) => Number(b.year) - Number(a.year));
        status.hidden = results.length > 0;
        status.textContent = state.medium !== 'all'
          ? 'No matching papers with a confirmed language. Try All languages to include unlabeled listings.'
          : 'No ' + info.name.toLowerCase() + ' match these filters.';
        list.replaceChildren(...results.map(item => resourceCard(item, kind)));
      }

      async function load(currentSubject) {
        const current = ++request;
        loaded = false;
        status.textContent = 'Loading ' + info.name.toLowerCase() + '…';
        status.hidden = false;
        list.replaceChildren();
        const results = await loadResources(kind, currentSubject);
        if (token !== renderToken || current !== request) return;
        items = results.filter(result => result.status === 'fulfilled').flatMap(result => result.value);
        if (results.some(result => result.status === 'rejected') && !items.length) {
          status.textContent = 'This resource list could not be loaded. ';
          const retry = node('button', '', 'Retry');
          retry.type = 'button';
          retry.addEventListener('click', () => void load(currentSubject));
          status.append(retry);
          return;
        }
        loaded = true;
        if (yearField) {
          const years = [...new Set(items.map(item => item.year))].sort((a, b) => Number(b) - Number(a));
          if (!years.includes(state.year)) state.year = 'all';
          yearField.replaceChildren(selectField('Year', [['all', 'All years'], ...years.map(year => [year, year])], state.year, value => {
            state.year = value;
            filterList();
          }));
        }
        filterList();
      }
      void load(subject);
    }

    function resourceCard(item, kind) {
      const description = item.sponsored ? ['Sponsored', item.description].filter(Boolean).join(' · ')
        : kind === 'packs' ? (subjects[item.subject]?.name || 'Free lesson pack') : item.description;
      const control = row({title: item.title, description, href: item.url, icon: item.subject || kind, track: item});
      if (kind === 'packs') {
        const art = node('span', 'sl-phone-learn-cover');
        art.setAttribute('aria-hidden', 'true');
        art.append(svg(item.subject || 'packs'));
        if (item.cover) {
          const image = node('img');
          image.alt = '';
          image.loading = 'lazy';
          image.decoding = 'async';
          image.addEventListener('error', () => image.remove(), {once: true});
          image.src = item.cover;
          art.append(image);
        }
        control.prepend(art);
      }
      return control;
    }

    function render(hash) {
      const route = parsedRoute(hash);
      if (!route || hash === rendered) return false;
      rendered = hash;
      const token = ++renderToken;
      const {subject, resource} = route;
      const heading = resource ? resources[resource].name : subject ? subjects[subject].name :
        window.StudyLabPhonePublishing?.current('content')?.learningTitle || 'Learn your way';
      if (!resource && !subject) {
        const hero = node('div', 'sl-phone-learn-hero');
        const copy = node('div', '');
        copy.append(node('h1', '', heading), node('p', 'sl-phone-learn-sub', 'A/L subjects, papers & interactive tools'));
        hero.append(copy, node('span', 'sl-phone-learn-count', Object.keys(subjects).length + ' subjects'));
        element.replaceChildren(hero);
      } else {
        element.replaceChildren(node('h1', '', heading));
      }
      if (resource === 'saved') showSaved();
      else if (resource) resourceView(resource, subject, token);
      else if (subject) subjectHub(subject);
      else searchOverview();
      return true;
    }
    let publishedContent = '';
    window.addEventListener('studylab:phone-settings', () => {
      const content = window.StudyLabPhonePublishing?.current('content');
      const signature = JSON.stringify(content);
      if (signature === publishedContent) return;
      publishedContent = signature;
      if (rendered && !parsedRoute(rendered)?.resource) {
        const restoreFocus = element.contains(document.activeElement) && document.activeElement.type === 'search';
        const route = rendered;
        rendered = '';
        render(route);
        if (restoreFocus) element.querySelector('input[type="search"]')?.focus({preventScroll:true});
      }
    });

    return Object.freeze({
      element,
      matches: hash => Boolean(parsedRoute(hash)),
      back(hash) {
        const route = parsedRoute(hash);
        if (!route?.subject && !route?.resource) return null;
        return hashFor(route.resource ? route.subject : null);
      },
      title(hash) {
        const route = parsedRoute(hash);
        if (route?.resource) return resources[route.resource].name;
        return route?.subject ? 'Subject Hub' : 'Learn';
      },
      render
    });
  }

  window.StudyLabPhoneLearn = Object.freeze({mount});
})();
