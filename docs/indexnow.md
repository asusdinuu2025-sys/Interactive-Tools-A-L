# StudyLab IndexNow
The key file is a **public verification token**, not a password. Publish the production deploy on Netlify before running this workflow. Builds/previews do not submit URLs automatically because auto publishing is locked.

1. Open GitHub Actions > StudyLab IndexNow > Run workflow, branch main.
2. First run: check initial and dry_run, leave urls blank. Verify the run succeeds.
3. Run again with initial checked and dry_run unchecked to notify participating engines once for the current public sitemap.
4. On future published updates, leave initial unchecked and enter only changed public URLs or paths, e.g. / /study-room-guide.html. Uncheck dry_run to submit.
5. Review the workflow log and Bing Webmaster Tools > IndexNow. HTTP 200/202 indicates receipt, not guaranteed crawling or indexing.

The script checks the actual live HTTPS key and sitemap, rejects other hosts, private app URLs, queries and fragments, and only sends public URLs also present in the repository sitemap. There is no Netlify function, cron, new paid service or automatic submission on push. Manual publish remains under owner control. Deleted URLs require a separate reviewed removal flow.
