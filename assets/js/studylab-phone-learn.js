(() => {
  'use strict';
  if (!document.documentElement.dataset.slPhone) return;

  const subjects = {
    maths: {name: 'Combined Maths', chip: 'Maths', page: 'maths.html', papers: 'tools/Maths/Maths_Past_Papers.html', aliases: ['combined mathematics', 'mathematics', 'maths']},
    physics: {name: 'Physics', page: 'physics.html', papers: 'tools/physics/Physics_Past_Papers.html', aliases: ['physics']},
    chemistry: {name: 'Chemistry', page: 'chemistry.html', papers: 'tools/chemistry/Chemistry_Past_Papers.html', aliases: ['chemistry']},
    biology: {name: 'Biology', page: 'biology.html', papers: 'tools/Biology/Biology_Past_Papers.html', aliases: ['biology']},
    english: {name: 'General English', chip: 'English', papers: 'generalenglish.html', aliases: ['general english', 'english']},
    ict: {name: 'General ICT', chip: 'ICT', papers: 'git.html', aliases: ['general information technology', 'general ict', 'ict', 'git']},
    knowledge: {name: 'General Knowledge', chip: 'Knowledge', papers: 'generalknowledge.html', aliases: ['general common test', 'general knowledge']}
  };
  const coreSubjects = Object.keys(subjects).filter(key => subjects[key].page);
  const resources = {
    papers: {name: 'Past Papers', description: 'Question papers and marking schemes', fallback: 'exam-hub.html'},
    packs: {name: 'Lesson Packs', description: 'Free lessons and revision materials', fallback: 'lesson-packs.html'},
    simulations: {name: 'Simulations', description: 'Interactive learning tools'},
    channels: {name: 'Telegram Channels', description: 'Study channels by subject', fallback: 'Telegram_Channels.html'},
    saved: {name: 'Saved Resources', description: 'Your learning library'}
  };
  const paths = {
    maths: 'M3 3v17h18M8 15v-4m5 4V7m5 8V4',
    physics: 'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z M21 12c0 2.2-4 4-9 4s-9-1.8-9-4 4-4 9-4 9 1.8 9 4Z M16.5 19.8c-1.9 1.1-5.4-1.5-7.9-5.8S5.8 5.2 7.5 4.2c1.9-1.1 5.4 1.5 7.9 5.8s2.8 8.8 1.1 9.8Z M7.5 19.8c1.9 1.1 5.4-1.5 7.9-5.8s2.8-8.8 1.1-9.8c-1.9-1.1-5.4 1.5-7.9 5.8s-2.8 8.8-1.1 9.8Z',
    chemistry: 'M9 3h6m-5 0v6L4 18a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M7 15h10',
    biology: 'M20 4c-6.2-1-13.5 2-14.5 7.5-.7 4 1.5 6.5 5 6.5C16 18 20 12 20 4ZM4 21l9-9',
    english: 'm4 18 6-13 6 13m-10-4h8m2-2h4m-4 4h4',
    ict: 'M4 5h16v11H4zM9 20h6m-3-4v4m-3-9-2 1.5L9 14m6-3 2 1.5L15 14',
    knowledge: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM4.5 9h15m-15 6h15M12 3c-4 4-4 14 0 18m0-18c4 4 4 14 0 18',
    papers: 'M6 3h8l4 4v14H6zm8 0v5h4m-9 4h6m-6 4h6',
    packs: 'M3 5h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H3zm18 0h-6a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h6z',
    channels: 'M3 10 21 4l-5 16-4-6-5 4v-6l14-8m-9 10 9-10',
    saved: 'M6 4h12v17l-6-4-6 4z',
    ai: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z',
    folder: 'M3 7h7l2 2h9v11H3z',
    tools: 'M5 6h14M5 12h14M5 18h14M9 4v4m6 2v4m-6 2v4',
    music: 'M9 18V5l12-2v13M6 18a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm12-2a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 5 5',
    next: 'm9 6 6 6-6 6'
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
      const source = new URL(page, document.baseURI);
      const response = await fetch(source.href);
      if (!response.ok) throw new Error('StudyLab resource page is unavailable.');
      // The existing static pages are a catalog source. Their markup is parsed
      // into an inert template. Only text, validated links and covers are used.
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      if (kind === 'papers') return paperItems(template.content, source, subject);
      const items = catalogItems(template.content, source, kind, subject).filter(item => !item.hidden);
      if (kind === 'packs') return items.sort((a, b) => b.order - a.order);
      if (kind === 'channels') return items.sort((a, b) => Number(b.sponsored) - Number(a.sponsored) || b.order - a.order);
      return items.sort((a, b) => a.order - b.order);
    })().catch(error => {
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
      const subjectGrid = node('div', 'sl-phone-learn-subjects');
      for (const [key, subject] of Object.entries(subjects)) {
        const card = node('a', 'sl-phone-learn-subject');
        card.href = hashFor(key);
        card.dataset.search = [subject.name, ...subject.aliases].join(' ');
        card.append(svg(key), node('strong', '', subject.name));
        subjectGrid.append(card);
      }
      const library = node('div', 'sl-phone-learn-list');
      for (const [key, resource] of Object.entries(resources)) {
        const entry = row({title: resource.name, description: resource.description, href: hashFor(null, key), icon: key});
        entry.dataset.search = resource.name + ' ' + resource.description;
        library.append(entry);
      }
      for (const [title, href, icon] of [
        ['Other A/L Resources', '#other-al-resources', 'folder'], ['Study Tools', 'study-tools.html', 'tools'], ['Study Music', 'study-music.html', 'music'],
        ['AI Tutor', '#study-ai', 'ai']
      ]) {
        const entry = row({title, href, icon});
        entry.dataset.search = title;
        library.append(entry);
      }
      const mobile = window.StudyLabPhonePublishing?.current('content');
      if (mobile?.learningLink && mobile.learningLinkLabel) {
        const entry = row({title: mobile.learningLinkLabel, href: mobile.learningLink,
          description: mobile.learningLinkDescription, icon: 'folder'});
        entry.dataset.search = mobile.learningLinkLabel + ' ' + mobile.learningLinkDescription;
        library.append(entry);
      }
      mobileResources(library);
      const subjectsHeading = node('h2', '', 'Subjects');
      const libraryHeading = node('h2', '', 'Library');
      const empty = node('p', 'sl-phone-learn-status', 'No subjects or library sections match your search.');
      empty.setAttribute('role', 'status');
      empty.hidden = true;
      const controls = [...subjectGrid.children, ...library.children];
      const search = inputSearch('Search subjects or resources', filters.get('learn') || '', value => {
        filters.set('learn', value);
        const term = searchable(value.trim());
        for (const control of controls) control.hidden = !searchable(control.dataset.search).includes(term);
        const anySubject = [...subjectGrid.children].some(item => !item.hidden);
        const anyLibrary = [...library.children].some(item => !item.hidden);
        subjectsHeading.hidden = subjectGrid.hidden = !anySubject;
        libraryHeading.hidden = library.hidden = !anyLibrary;
        empty.hidden = anySubject || anyLibrary;
      });
      element.append(search, subjectsHeading, subjectGrid, libraryHeading, library, empty);
      search.querySelector('input').dispatchEvent(new Event('input'));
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
        window.StudyLabPhonePublishing?.current('content').learningTitle || 'Learn your way';
      element.replaceChildren(node('h1', '', heading));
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
