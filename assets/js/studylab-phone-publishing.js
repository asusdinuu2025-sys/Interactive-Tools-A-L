(() => {
  'use strict';
  if (!document.documentElement.hasAttribute('data-sl-phone') && !document.getElementById('sladmin-workspace')) return;
  const prefix = 'studylab-phone-settings-';
  const groups = {
    content: [
      {name:'startLabel', label:'Home · Start studying button', max:32, placeholder:'Start studying now'},
      {name:'learningTitle', label:'Learn · Page heading', max:56, placeholder:'Learn your way'},
      {name:'learningLinkLabel', label:'Learn · Additional library link title', max:90},
      {name:'learningLink', label:'Learn · Link destination', type:'link'},
      {name:'learningLinkDescription', label:'Learn · Link description', max:140}
    ],
    sections: [
      {name:'rankings', label:'Home · Study Room rankings', type:'checkbox', initial:true},
      {name:'continueActivity', label:'Home · Continue activity', type:'checkbox', initial:true},
      {name:'announcements', label:'Home · Announcements carousel', type:'checkbox', initial:true},
      {name:'quickTools', label:'Home · Quick tools', type:'checkbox', initial:true},
      {name:'dashboard', label:'Home · StudyLab dashboard', type:'checkbox', initial:true},
      {name:'dashboardOpen', label:'Open the dashboard by default', type:'checkbox', initial:true},
      {name:'desktopTip', label:'Home · PC/laptop tip below rankings', type:'checkbox', initial:true}
    ],
    ads: [
      {name:'carouselEnabled', label:'Publish a phone carousel announcement or ad', type:'checkbox'},
      {name:'carouselSponsored', label:'Mark the carousel item as sponsored', type:'checkbox'},
      {name:'carouselTitle', label:'Carousel title', max:80},
      {name:'carouselText', label:'Carousel description', max:240},
      {name:'carouselCTA', label:'Carousel button label', max:20, placeholder:'Explore'},
      {name:'carouselLink', label:'Carousel destination', type:'link'},
      {name:'carouselImage', label:'Carousel image (public Admin Media URL)', type:'link'},
      {name:'popupEnabled', label:'Publish a phone sponsored pop-up', type:'checkbox'},
      {name:'popupTitle', label:'Pop-up title', max:80},
      {name:'popupText', label:'Pop-up description', max:240},
      {name:'popupCTA', label:'Pop-up button label', max:20, placeholder:'View'},
      {name:'popupLink', label:'Pop-up destination', type:'link'}
    ]
  };
  const descriptions = {
    content: 'Edit copy and add a library link for phones.',
    sections: 'Choose which optional blocks appear on phone Home.',
    ads: 'Manage the phone carousel and sponsored pop-up. Phone pop-ups appear only on Home for eligible signed-in accounts, at most once per day.'
  };
  const names = {content:'Content', sections:'Sections', ads:'StudyLab Ads'};

  function link(value) {
    if (typeof value !== 'string' || /[\u0000-\u0020\u007f\\]/u.test(value) ||
      !/^(?:https:\/\/|\/(?!\/))/i.test(value)) return '';
    try {
      const url = new URL(value, location.origin);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? value : '';
    } catch (_) { return ''; }
  }

  function values(group, source) {
    return Object.fromEntries(groups[group].map(({name,type,max,initial}) => {
      const value = source?.[name];
      if (type === 'checkbox') return [name, typeof value === 'boolean' ? value : initial === true];
      return [name, typeof value === 'string' ? type === 'link' ? link(value.trim()) : value.trim().slice(0,max) : ''];
    }));
  }
  function parse(records, group) {
    const record = records.find(item => item.id === prefix + group && !item.deleted);
    return values(group, record?.phone_settings);
  }
  function el(tag, text, className) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  async function renderAdmin(host, api, group) {
    const entries = await api.content('phone');
    if (!host.isConnected) return;
    const existing = entries.find(entry => entry.id === prefix + group);
    const current = values(group, existing?.draft.phone_settings);
    const readOnly = api.connectedPreview;
    const form = el('form', '', 'sladmin-card sladmin-phone-settings');
    form.append(el('h3', 'Mobile ' + names[group]), el('p', descriptions[group]));
    const controls = new Map();
    for (const {name,label,type,max,placeholder} of groups[group]) {
      const checkbox = type === 'checkbox';
      const input = el('input');
      const field = el('label', label);
      input.type = checkbox ? 'checkbox' : 'text';
      if (checkbox) input.checked = current[name];
      else {
        input.value = current[name];
        input.maxLength = max || 1024;
        input.placeholder = placeholder || (type === 'link' ? '/study-tools.html or https://…' : '');
        if (type === 'link') input.inputMode = 'url';
      }
      input.disabled = readOnly;
      field.className = checkbox ? 'sladmin-phone-checkbox' : '';
      field.append(input);
      controls.set(name, input);
      form.append(field);
    }
    const save = el('button', api.preview ? 'Save mobile preview' : 'Publish mobile settings', 'sladmin-primary');
    save.type = 'submit';
    save.disabled = readOnly;
    const feedback = el('p', readOnly ? 'Connected preview is read-only.' : api.preview ?
      'Preview saves stay on this device for the signed-in admin.' : '');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    let revision = existing?.revision || 0;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      const raw = Object.fromEntries([...controls].map(([name, input]) =>
        [name, input.type === 'checkbox' ? input.checked : input.value.trim()]));
      const settings = values(group, raw);
      try {
        for (const field of groups[group]) {
          if (field.type === 'link' && raw[field.name] && !settings[field.name])
            throw Error(field.label + ' needs an HTTPS URL or a path beginning with /.');
        }
        if (group === 'content' && Boolean(settings.learningLink) !== Boolean(settings.learningLinkLabel))
          throw Error('Enter both a title and destination for the library link.');
        if (group === 'ads') {
          if (settings.carouselEnabled && (!settings.carouselTitle || !settings.carouselLink))
            throw Error('Enter the carousel title and destination to publish it.');
          if (settings.carouselImage && !/^https:\/\/zpvatyxdbshjuqgtexzw\.supabase\.co\/storage\/v1\/object\/public\/studylab-admin-media\/uploads\/[\w-]+\.(?:jpe?g|png|webp)$/i.test(settings.carouselImage))
            throw Error('Use an existing public Admin Media image.');
          if (settings.popupEnabled && (!settings.popupTitle || !settings.popupLink))
            throw Error('Enter the pop-up title and destination to publish it.');
        }
        save.disabled = true;
        feedback.textContent = 'Saving mobile settings…';
        const saved = await api.save({
          id: prefix + group, kind:'card', page:'index.html', title:'Mobile ' + names[group],
          description:'Device-specific StudyLab settings', order:0, hidden:true, url:'/#home-overview',
          button_label:'Mobile settings', phone_settings:settings
        }, revision, 'publish');
        revision = saved.revision;
        feedback.textContent = api.preview ? 'Saved in your mobile preview.' : 'Mobile settings published.';
      } catch (error) {
        feedback.textContent = error.message || 'Unable to save these settings.';
      } finally { save.disabled = false; }
    });
    host.append(form);
  }

  let state;
  let publishedReady;
  const settled = new Promise(resolve => { publishedReady = resolve; });
  function apply(records) {
    const next = Object.fromEntries(Object.keys(groups).map(group => [group, parse(records, group)]));
    if (state && JSON.stringify(state) === JSON.stringify(next)) return;
    state = next;
    publishedReady();
    window.dispatchEvent(new Event('studylab:phone-settings'));
  }
  function useDefaults() { if (!state) apply([]); }
  function current(group) { return state?.[group] || values(group); }

  window.StudyLabPhonePublishing = Object.freeze({renderAdmin, apply, useDefaults, current, ready:settled});
})();
