/* References to image files in StudyLab's two public media buckets. */
(function () {
  "use strict";
  const base = "https://zpvatyxdbshjuqgtexzw.supabase.co/storage/v1/object/public/";
  const adPath = /^[a-f0-9-]+\/[a-z0-9-]+\.(png|jpg|webp)$/;
  const adminPath = /^uploads\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/;
  const adminPrefix = "admin-media:";
  const adRoot = base + "studylab-ad-images/";
  const adminRoot = base + "studylab-admin-media/";

  function url(ref) {
    if (typeof ref !== "string") return "";
    if (adPath.test(ref)) return adRoot + ref;
    if (ref.startsWith(adminPrefix) && adminPath.test(ref.slice(adminPrefix.length))) {
      return adminRoot + ref.slice(adminPrefix.length);
    }
    return "";
  }

  function reference(link) {
    if (typeof link !== "string") return "";
    if (link.startsWith(adRoot) && adPath.test(link.slice(adRoot.length))) return link.slice(adRoot.length);
    if (link.startsWith(adminRoot) && adminPath.test(link.slice(adminRoot.length))) {
      return adminPrefix + link.slice(adminRoot.length);
    }
    return "";
  }

  window.StudyLabAdMedia = Object.freeze({ url, reference });
})();
