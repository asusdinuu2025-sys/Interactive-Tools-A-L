/* Built-in portraits are shared by every StudyLab avatar surface. */
(() => {
  "use strict";

  const portraits = {
    male: {
      src: "assets/img/profile-avatars/layered-paper-male.webp",
      background: "#CFEFF4",
      silhouette: "#284C72"
    },
    female: {
      src: "assets/img/profile-avatars/layered-paper-female.webp",
      background: "#EDDEF6",
      silhouette: "#773454"
    }
  };

  function markup(gender) {
    const portrait = gender === "male" || gender === "female" ? portraits[gender] : null;
    const background = portrait?.background ?? "#DCE5EF";
    const silhouette = portrait?.silhouette ?? "#566E88";
    const artwork = portrait
      ? `<image href="${portrait.src}" x="1" y="1" width="30" height="30"/>`
      : "";

    // The silhouette stays visible while the artwork loads or if it is unavailable.
    return `<svg viewBox="1 1 30 30" data-sl-avatar-icon aria-hidden="true" focusable="false" style="stroke:none!important;filter:none">
      <circle cx="16" cy="16" r="15" fill="${background}"/>
      <g fill="${silhouette}">
        <circle cx="16" cy="12" r="4.8"/>
        <path d="M7 25a9.3 9.3 0 0 1 18 0 14 14 0 0 1-18 0Z"/>
      </g>
      ${artwork}
    </svg>`;
  }

  window.StudyLabAvatarIcon = Object.freeze({markup});
})();
