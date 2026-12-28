// Run every isolated regression even when an earlier case fails; report all failures.
import {spawnSync} from "node:child_process";
const cases=[
  "scripts/studylab-guardian-words-tests.cjs",
  "scripts/studylab-guardian-words-sql-tests.cjs",
  "scripts/studylab-guardian-post-sql-tests.cjs",
  "scripts/studylab-guardian-live-tests.cjs",
  "scripts/admin-dashboard-tests.cjs",
  "scripts/admin-dashboard-sql-tests.cjs",
  "scripts/admin-dashboard-phase1-sql-tests.cjs",
  "scripts/studylab-home-dashboard-visibility-tests.cjs",
  "scripts/studylab-checkout-tests.cjs",
  "scripts/studylab-checkout-http-tests.cjs",
  "scripts/studylab-chat-image-sql-check.cjs",
  "scripts/studylab-chat-glass-runtime-check.cjs",
  "scripts/studylab-chat-instant-tests.cjs",
  "scripts/studylab-popups-home-entry-check.cjs",
  "scripts/studylab-popup-home-gate-check.cjs",
  "scripts/studylab-guided-publisher-check.cjs",
  "scripts/studylab-publisher-save-test.cjs",
  "scripts/studylab-countdown-sidebar-check.cjs",
  "scripts/studylab-exam-batches-tests.cjs",
  "scripts/studylab-responsive-navigation-tests.cjs",
  "scripts/studylab-workspace-tests.cjs",
  "scripts/studylab-social-upgrade-tests.cjs",
  "scripts/studylab-social-profile-crop-tests.cjs",
  "scripts/studylab-announcement-design-tests.cjs",
  "scripts/study-room-realtime-scale-tests.cjs",
  "scripts/study-room-manual-tests.cjs",
  "scripts/study-room-manual-ui-tests.cjs",
  "scripts/studylab-popup-realtime-delivery-check.cjs",
  "scripts/studylab-telegram-browser-check.cjs",
  "scripts/studylab-lesson-packs-browser-check.cjs",
  "scripts/studylab-custom-section-layout-check.cjs",
  "scripts/studylab-plus-foundation-tests.cjs",
  "scripts/studylab-plus-studio-integration-tests.cjs",
  "scripts/studylab-plus-lifecycle-tests.cjs",
  "scripts/studylab-payhere-verify-tests.cjs",
  "scripts/studylab-payhere-reconcile-tests.cjs",
  "scripts/studylab-plus-checkout-form-tests.cjs",
  "scripts/studylab-payhere-lite-checkout-tests.cjs",
  "scripts/studylab-payhere-lite-verify-tests.cjs",
  "scripts/studylab-plus-public-appearance-tests.cjs",
  "scripts/studylab-auth-pet-tests.cjs",
  "scripts/studylab-pet-layer-tests.cjs",
  "scripts/studylab-advertiser-studio-tests.cjs",
  "scripts/studylab-advertiser-creative-sql-tests.cjs"
];
const failures=[];
for(const file of cases){
  console.log("\n=== "+file+" (180s limit) ===");
  const startedAt=Date.now();
  const result=spawnSync(process.execPath,[file],{stdio:"inherit",timeout:180000});
  const elapsedSeconds=((Date.now()-startedAt)/1000).toFixed(1);
  if(result.status!==0){
    failures.push(file);
    const timedOut=result.error?.code==="ETIMEDOUT";
    console.error((timedOut?"TIMEOUT after 180s: ":"FAIL: ")+file+
      (result.error?" "+result.error.message:"")+
      " (elapsed "+elapsedSeconds+"s)");
  } else {
    console.log("PASS: "+file+" ("+elapsedSeconds+"s)");
  }
}
if(failures.length){console.error("Failed regression cases:\n"+failures.join("\n"));process.exitCode=1;}
else console.log("All "+cases.length+" admin/runtime regression cases passed.");
