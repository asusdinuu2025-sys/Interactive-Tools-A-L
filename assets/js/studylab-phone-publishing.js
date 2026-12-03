(() => {
  'use strict';
  if (!document.documentElement.hasAttribute('data-sl-phone') && !document.getElementById('sladmin-workspace')) return;
  const prefix = 'studylab-phone-settings-';
  const homeBlocks = [['rankings','Study Room rankings'],['continueActivity','Continue activity'],
    ['announcements','Announcements'],['quickTools','Quick tools'],['dashboard','StudyLab dashboard']];
  const imageURL = /^https:\/\/zpvatyxdbshjuqgtexzw\.supabase\.co\/storage\/v1\/object\/public\/studylab-admin-media\/uploads\/[\w-]+\.(?:jpe?g|png|webp)$/i;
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
      {name:'desktopTip', label:'Home · PC/laptop tip below rankings', type:'checkbox', initial:true},
      ...homeBlocks.flatMap(([key,label], index) => [
        {name:key+'Title', label:label+' · Label', max:56, placeholder:label},
        {name:key+'Order', label:label+' · Display order', type:'number', min:1, max:50, initial:(index+1)*10}
      ])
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
      {name:'popupLink', label:'Pop-up destination', type:'link'},
      {name:'popupSeconds', label:'Pop-up display seconds', type:'number', min:5, max:30, initial:12},
      {name:'includeDefaults', label:'Keep built-in carousel slides', type:'checkbox', initial:true}
    ]
  };
  const descriptions = {
    content: 'Edit phone copy and manage resource cards that appear in Learn.',
    sections: 'Choose each phone Home block’s label, visibility and display order. Lower numbers appear first.',
    ads: 'Create phone announcements and ads, choose their display time, and schedule when they appear. Sponsored pop-ups keep the existing eligibility limits.'
  };
  const names = {content:'Content', sections:'Sections', ads:'StudyLab Ads'};
  const collections = {
    content:{label:'Learn resource cards', singular:'resource card', key:'resources', limit:8, fields:[
      {name:'title',label:'Card title',max:80}, {name:'description',label:'Description',max:150},
      {name:'href',label:'Destination',type:'link'},
      {name:'subject',label:'Show in',options:[['','Learn library'],['maths','Combined Maths'],['physics','Physics'],['chemistry','Chemistry'],['biology','Biology'],['english','General English'],['ict','General ICT'],['knowledge','General Knowledge']]},
      {name:'visible',label:'Show this resource',type:'checkbox',initial:true}
    ]},
    ads:{label:'Scheduled carousel entries', singular:'carousel entry', key:'slides', limit:6, fields:[
      {name:'title',label:'Title',max:80}, {name:'description',label:'Description',max:240},
      {name:'href',label:'Destination',type:'link'}, {name:'cta',label:'Button label',max:20},
      {name:'image',label:'Public Admin Media image',type:'image'},
      {name:'layout',label:'Layout',options:[['classic','Text and illustration'],['clean-text','Text and image'],['clean-image','Image only']]},
      {name:'transition',label:'Transition',options:[['fade','Fade'],['slide','Slide'],['dissolve','Dissolve'],['zoom','Zoom'],['none','None']]},
      {name:'seconds',label:'Display seconds',type:'number',min:1,max:10,initial:4},
      {name:'starts',label:'Start date and time',type:'datetime-local'},
      {name:'ends',label:'End date and time',type:'datetime-local'},
      {name:'sponsored',label:'Mark as sponsored',type:'checkbox'},
      {name:'visible',label:'Publish this entry',type:'checkbox',initial:true}
    ]}
  };

  function link(value) {
    if (typeof value !== 'string' || /[\u0000-\u0020\u007f\\]/u.test(value) ||
      !/^(?:https:\/\/|\/(?!\/))/i.test(value)) return '';
    try {
      const url = new URL(value, location.origin);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? value : '';
    } catch (_) { return ''; }
  }

  function readFields(fields, source) {
    return Object.fromEntries(fields.map(({name,type,min,max,initial,options}) => {
      const value = source?.[name];
      if (type === 'checkbox') return [name, typeof value === 'boolean' ? value : initial === true];
      if (options) return [name, options.some(([key]) => key === value) ? value : options[0][0]];
      if (type === 'number') return [name, value !== '' && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max ? Number(value) : initial];
      if (type === 'datetime-local') return [name, typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : ''];
      if (type === 'image') return [name, typeof value === 'string' && imageURL.test(value.trim()) ? value.trim() : ''];
      return [name, typeof value === 'string' ? type === 'link' ? link(value.trim()) : value.trim().slice(0,max) : ''];
    }));
  }
  function values(group, source) {
    const result = readFields(groups[group], source);
    const collection = collections[group];
    if (collection) {
      const entries = source?.[collection.key];
      result[collection.key] = (Array.isArray(entries) ? entries : []).slice(0,collection.limit)
        .map(entry => readFields(collection.fields, entry)).filter(entry => entry.title && entry.href);
    }
    return result;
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
  function fieldsIn(host, fields, current, readOnly) {
    const controls = new Map();
    for (const {name,label,type,min,max,placeholder,options} of fields) {
      const input = el(options ? 'select' : 'input');
      const field = el('label', label);
      if (options) {
        for (const [value, text] of options) { const option = el('option', text); option.value = value; input.append(option); }
        input.value = current[name] ?? options[0][0];
      } else {
        input.type = !type || ['link','image'].includes(type) ? 'text' : type;
        if (type === 'checkbox') input.checked = Boolean(current[name]);
        else if (type === 'number') { input.min = min; input.max = max; input.value = current[name]; }
        else if (type === 'datetime-local') {
          if (current[name]) {
            const date = new Date(current[name]);
            input.value = new Date(date.getTime() - date.getTimezoneOffset()*60000).toISOString().slice(0,16);
          }
        } else {
          input.value = current[name] || '';
          input.maxLength = max || 1024;
          input.placeholder = placeholder || (type === 'link' ? '/study-tools.html or https://…' : '');
          if (['link','image'].includes(type)) input.inputMode = 'url';
        }
      }
      input.disabled = readOnly;
      if (type === 'checkbox') field.className = 'sladmin-phone-checkbox';
      field.append(input);
      controls.set(name, input);
      host.append(field);
    }
    return () => Object.fromEntries([...controls].map(([name,input]) => [name,input.type === 'checkbox' ? input.checked : input.value.trim()]));
  }
  function editCollection(form, schema, existing, readOnly) {
    const block = el('section', '', 'sladmin-phone-collection');
    const entries = new Map();
    const add = el('button', 'Add '+schema.singular);
    add.type = 'button';
    const sync = () => { add.disabled = readOnly || entries.size >= schema.limit; };
    function append(item, focus = false) {
      const card = el('fieldset', '', 'sladmin-phone-entry');
      const title = el('legend', item.title || 'New '+schema.singular);
      card.append(title);
      entries.set(card, fieldsIn(card,schema.fields,item,readOnly));
      const remove = el('button', 'Remove '+schema.singular);
      remove.type = 'button';
      remove.disabled = readOnly;
      remove.addEventListener('click', () => { entries.delete(card); card.remove(); sync(); add.focus(); });
      card.append(remove);
      add.before(card);
      sync();
      if (focus) card.querySelector('input')?.focus();
    }
    add.addEventListener('click', () => append(readFields(schema.fields),true));
    block.append(el('h4',schema.label),add);
    for (const item of existing) append(item);
    sync();
    form.append(block);
    return () => [...entries.values()].map(read => read());
  }

  async function renderAdmin(host, api, group) {
    const entries = await api.content('phone');
    if (!host.isConnected) return;
    const existing = entries.find(entry => entry.id === prefix + group);
    const current = values(group, existing?.draft.phone_settings);
    const readOnly = api.connectedPreview;
    const form = el('form', '', 'sladmin-card sladmin-phone-settings');
    form.append(el('h3', 'Mobile ' + names[group]), el('p', descriptions[group]));
    if (api.preview) form.append(el('p', 'Preview edits are visible only to you on this device.', 'sladmin-phone-scope-note'));
    const grouped = group === 'sections' ? homeBlocks.map(([key,label]) => {
      const block = el('fieldset', '', 'sladmin-phone-entry');
      block.append(el('legend',label));
      form.append(block);
      return [block,groups.sections.filter(field => [key,key+'Title',key+'Order'].includes(field.name))];
    }) : [];
    const groupedNames = new Set(grouped.flatMap(([,fields]) => fields.map(field => field.name)));
    const readBase = [fieldsIn(form,groups[group].filter(field => !groupedNames.has(field.name)),current,readOnly),
      ...grouped.map(([host,fields]) => fieldsIn(host,fields,current,readOnly))];
    const schema = collections[group];
    const readEntries = schema ? editCollection(form, schema, current[schema.key], readOnly) : null;
    const save = el('button', api.preview ? 'Save mobile preview' : 'Publish mobile settings', 'sladmin-primary');
    save.type = 'submit';
    save.disabled = readOnly;
    const feedback = el('p', readOnly ? 'Mobile publishing is disabled in this preview.' : '');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    let revision = existing?.revision || 0;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      const raw = Object.assign({},...readBase.map(read => read()));
      if (schema) raw[schema.key] = readEntries();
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
          if (settings.carouselImage && !imageURL.test(settings.carouselImage))
            throw Error('Use an existing public Admin Media image.');
          if (settings.popupEnabled && (!settings.popupTitle || !settings.popupLink))
            throw Error('Enter the pop-up title and destination to publish it.');
        }
        if (schema) for (const entry of raw[schema.key]) {
          const parsed = readFields(schema.fields,entry);
          if (!parsed.title || !parsed.href) throw Error('Enter a title and valid destination for each '+schema.singular+'.');
          if (entry.image && !parsed.image) throw Error('Use an existing public Admin Media image.');
          if (parsed.starts && parsed.ends && parsed.starts >= parsed.ends) throw Error('End time must be after start time.');
          if (parsed.layout === 'clean-image' && !parsed.image) throw Error('Add an image for the Image only layout.');
        }
        if (new Blob([JSON.stringify(settings)]).size > 10500)
          throw Error('These settings are too large. Shorten long links or descriptions.');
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
