(() => {
  'use strict';
  if (!document.documentElement.hasAttribute('data-sl-phone') && !document.getElementById('sladmin-workspace')) return;
  const prefix = 'studylab-phone-settings-';
  const homeBlocks = [
    ['announcements','Announcements',30],
    ['rankings','Study Room rankings',10],
    ['continueActivity','Continue activity',20],
    ['quickTools','Quick tools',40],
    ['dashboard','StudyLab dashboard',50]
  ];
  const homeOrderVersion = 2;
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
    ]
  };
  const descriptions = {
    content: 'Edit phone copy and manage resource cards that appear in Learn.',
    sections: 'Choose each phone Home block’s label, visibility and display order. Lower numbers appear first. Manage carousel banners in StudyLab Ads.'
  };
  const names = {content:'Content', sections:'Sections'};
  const collections = {
    content:{label:'Learn resource cards', singular:'resource card', key:'resources', limit:8, fields:[
      {name:'title',label:'Card title',max:80}, {name:'description',label:'Description',max:150},
      {name:'href',label:'Destination',type:'link'},
      {name:'subject',label:'Show in',options:[['','Learn library'],['maths','Combined Maths'],['physics','Physics'],['chemistry','Chemistry'],['biology','Biology'],['english','General English'],['ict','General ICT'],['knowledge','General Knowledge']]},
      {name:'visible',label:'Show this resource',type:'checkbox',initial:true}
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
      return [name, typeof value === 'string' ? type === 'link' ? link(value.trim()) : value.trim().slice(0,max) : ''];
    }));
  }
  function values(group, source) {
    const result = readFields(groups[group], source);
    if (group === 'sections') {
      const usedOldDefaults = !source?.homeOrderVersion &&
        homeBlocks.every(([key,, previous]) => source?.[key+'Order'] == null || Number(source[key+'Order']) === previous);
      // Adopt the new Home order for records that used the previous defaults.
      if (usedOldDefaults) homeBlocks.forEach(([key], index) => { result[key+'Order'] = (index+1)*10; });
      result.homeOrderVersion = homeOrderVersion;
    }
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
        input.type = !type || type === 'link' ? 'text' : type;
        if (type === 'checkbox') input.checked = Boolean(current[name]);
        else if (type === 'number') { input.min = min; input.max = max; input.value = current[name]; }
        else {
          input.value = current[name] || '';
          input.maxLength = max || 1024;
          input.placeholder = placeholder || (type === 'link' ? '/study-tools.html or https://…' : '');
          if (type === 'link') input.inputMode = 'url';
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
      if (group === 'sections') raw.homeOrderVersion = homeOrderVersion;
      const settings = values(group, raw);
      try {
        for (const field of groups[group]) {
          if (field.type === 'link' && raw[field.name] && !settings[field.name])
            throw Error(field.label + ' needs an HTTPS URL or a path beginning with /.');
        }
        if (group === 'content' && Boolean(settings.learningLink) !== Boolean(settings.learningLinkLabel))
          throw Error('Enter both a title and destination for the library link.');
        if (schema) for (const entry of raw[schema.key]) {
          const parsed = readFields(schema.fields,entry);
          if (!parsed.title || !parsed.href) throw Error('Enter a title and valid destination for each '+schema.singular+'.');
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
