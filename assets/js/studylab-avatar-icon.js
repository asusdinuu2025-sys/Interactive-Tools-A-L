/* Built-in profile portraits share one drawing across StudyLab. */
(() => {
  "use strict";

  const male = `
    <circle cx="16" cy="16" r="15" fill="#CFEFF4"/>
    <path fill="#A2DCE6" d="M2 20A15 15 0 0 0 30 20c-4 3-9 5-14 5S6 23 2 20Z"/>
    <path fill="#193F64" d="M5 26c1-4.4 5.4-6.8 11-6.8s10 2.4 11 6.8a15 15 0 0 1-22 0Z"/>
    <path fill="#447E9D" d="M10 20.4 16 25l6-4.6-3.2-.9h-5.6Z"/>
    <path fill="#BA7357" d="M13.3 17.5h5.4v3c-.8 1.8-4.6 1.8-5.4 0Z"/>
    <path fill="#EAB18A" d="M10 10.5c0-3.8 2.7-6 6-6s6 2.2 6 6v3.1c0 4-2.7 6.5-6 6.5s-6-2.5-6-6.5Z"/>
    <path fill="#182D45" d="M9.6 13.5 8.8 10c-.7-4.1 2-7 6.1-7.3 2.2-.2 4.5.4 5.8 2.2 1.8.5 2.8 2.5 2.5 4.6l-.8 4h-1c-.3-2.9-1-4.9-2.4-5.7-2.1 1.5-4.8 2-7.2 1.5l-1.1 4.2Z"/>
    <path d="M13.5 13.5h.1m4.8 0h.1" stroke="#352C35" stroke-width="1.4" stroke-linecap="round"/>
  `;

  const female = `
    <circle cx="16" cy="16" r="15" fill="#EDDEF6"/>
    <path fill="#DBC0ED" d="M2 20A15 15 0 0 0 30 20c-4 3-9 5-14 5S6 23 2 20Z"/>
    <path fill="#38243F" d="M8.5 11.5C8.5 6 11.2 3 16 3s7.5 3 7.5 8.5v3.6c0 2.3.9 4 1.7 5.3-2.4 1.7-5.7 2.5-9.2 2.5s-6.8-.8-9.2-2.5c.8-1.3 1.7-3 1.7-5.3Z"/>
    <path fill="#60427A" d="M5 26c1-4.4 5.4-6.8 11-6.8s10 2.4 11 6.8a15 15 0 0 1-22 0Z"/>
    <path fill="#B792D2" d="M10 20.4 16 25l6-4.6-3.2-.9h-5.6Z"/>
    <path fill="#BA7357" d="M13.3 17.5h5.4v3c-.8 1.8-4.6 1.8-5.4 0Z"/>
    <path fill="#EAB18A" d="M10.1 10.6c2.7-.7 5-2.2 6.8-4.3 1.1 2.2 2.8 3.8 5 4.8v2.5c0 4-2.6 6.5-5.9 6.5s-5.9-2.5-5.9-6.5Z"/>
    <path d="M13.5 13.5h.1m4.8 0h.1" stroke="#352C35" stroke-width="1.4" stroke-linecap="round"/>
  `;

  const neutral = `
    <circle cx="16" cy="16" r="15" fill="#DCE5EF"/>
    <circle cx="16" cy="12" r="4.8" fill="#566E88"/>
    <path fill="#566E88" d="M7 25a9.3 9.3 0 0 1 18 0 14 14 0 0 1-18 0Z"/>
  `;

  function markup(gender) {
    const portrait = gender === "female" ? female : gender === "male" ? male : neutral;
    return `<svg viewBox="1 1 30 30" data-sl-avatar-icon aria-hidden="true" focusable="false" style="stroke:none!important;filter:none">${portrait}</svg>`;
  }

  window.StudyLabAvatarIcon = Object.freeze({markup});
})();
