# 🏁 BMW M4 CI/CD Lab: Jenkins + GitHub Actions

> **Problem statement:** *Create CI/CD pipelines using Jenkins and GitHub Actions or GitLab CI with automated build and deployment stages.*

A small **BMW M4 fan website** is shipped by **two CI/CD pipelines**:

| | Jenkins (runs on your PC in Docker) | GitHub Actions (runs on GitHub) |
|---|---|---|
| Trigger | polls GitHub every 2 min, or **Build Now** | every `git push` to `main` |
| Build | `npm ci`, then [tests ‖ lint ‖ secret scan] in parallel, then `docker build` | tests on Node 20 **and** 22 ‖ secret scan, `docker build` + smoke test |
| Publish | local Docker image `bmw-m4-site:1.0.N` | image pushed to **GitHub Container Registry** |
| Staging | container on **http://localhost:8082** | published image pulled and health-checked |
| Approval | **"Ship it"** button (`input`) | optional required reviewer on the environment |
| Production | container on **http://localhost:8090** | **GitHub Pages** (a public URL) |
| Safety | unhealthy release → **automatic rollback** | a failing job stops everything after it |

```
git push ──► GitHub ──► GitHub Actions: test ─► build ─► push image ─► staging ─► production (Pages)
                │
                └─────► Jenkins:  checkout ─► install ─► [tests ‖ lint ‖ secret scan] ─► docker build
                                  ─► deploy staging :8082 ─► 🙋 approval ─► deploy production :8090
```

## 📁 What is in this folder

```
devos lab 7/
├── app/                        the website (Node.js, no dependencies)
│   ├── src/server.js           serves the page + /health, /api/info, /api/specs
│   ├── public/                 index.html, style.css, app.js
│   ├── test/server.test.js     5 unit tests (node:test)
│   └── Dockerfile              runs as non-root, has a HEALTHCHECK
├── ci/
│   ├── deploy.sh               deploy one environment, health check, auto-rollback
│   └── secret-scan.sh          fails the build if a key/password is committed
├── Jenkinsfile                 the Jenkins pipeline
├── .github/workflows/ci-cd.yml the GitHub Actions pipeline
├── jenkins/                    Jenkins server in Docker (plugins + admin user preinstalled)
│   ├── Dockerfile, plugins.txt, casc.yaml
│   └── docker-compose.yml
└── template-original.md        the original Kubernetes template (for reference)
```

> 📸 = **take a screenshot here.** There are 20; together they show every requirement was met.
> All commands are for **PowerShell** on Windows, run from the folder `d:\devos lab 7` unless a step says otherwise.

---

## Phase 0: Pre-flight (5 min)

You need: **Docker Desktop** (running), **Git**, **Node.js 20+**, a **GitHub account**.

```powershell
cd "d:\devos lab 7"
docker --version
git --version
node --version
docker info --format "{{.ServerVersion}}"
```
✔ Every command prints a version. ✖ `docker info` errors → start Docker Desktop and wait for it to say *running*.

📸 **1.** The terminal with all four versions.

---

## Phase 1: Run the website locally (5 min)

```powershell
cd app
npm ci
npm test
```
✔ `ℹ pass 5` and `ℹ fail 0`.

📸 **2.** The test output.

```powershell
npm start
```
Open **http://localhost:3000**. ✔ The BMW M4 page; the *Delivered by CI/CD* section says `Environment: local`, `Version: dev`.

📸 **3.** The website in the browser.

Press `Ctrl+C` to stop it, then go back: `cd ..`

---

## Phase 2: Put the code on GitHub (5 min)

1. On https://github.com/new create a repository named **`bmw-m4-cicd`**, **Public**, *without* a README.
2. In the terminal (folder `d:\devos lab 7`), replace `YOUR-USERNAME`:
```powershell
git init -b main
git add -A
git commit -m "BMW M4 site with Jenkins and GitHub Actions pipelines"
git remote add origin https://github.com/YOUR-USERNAME/bmw-m4-cicd.git
git push -u origin main
```
✔ The files appear on GitHub (`app`, `ci`, `jenkins`, `.github`, `Jenkinsfile`, …).

📸 **4.** The repository page on GitHub.

---

## Phase 3: GitHub Actions pipeline (15 min)

**3a. Allow deployment to GitHub Pages (one time):** repository → **Settings → Pages → Build and deployment → Source: GitHub Actions**.

**3b. Run it.** The push in Phase 2 already started a run (it may have failed at *Deploy to production* if Pages was not enabled yet). Go to the **Actions** tab → **CI/CD** → **Run workflow** → **Run workflow**.

Watch the jobs: `Test (Node 20)` and `Test (Node 22)` and `secret-scan` run **in parallel**, then `Build image + smoke test`, then `Deploy to staging`, then `Deploy to production (GitHub Pages)`.

✔ All jobs green.

📸 **5.** The run's graph with all jobs green.
📸 **6.** Click the **Build image + smoke test** job → open the **Push to GitHub Container Registry** step (shows the pushed image).
📸 **7.** Open the URL shown on the **Deploy to production** box (like `https://YOUR-USERNAME.github.io/bmw-m4-cicd/`): the live website. The CI/CD section says `Environment: github-pages`, `Version: 1.0.N`.
📸 **8.** Your GitHub profile → **Packages**: the `bmw-m4-site` image.

**3c. (Optional) Manual approval on GitHub:** Settings → Environments → **github-pages** → tick **Required reviewers**, add yourself → Save. Run the workflow again: it pauses before production with **Review deployments**. 📸 **9.** The waiting approval. Click **Approve and deploy**.

---

## Phase 4: Start Jenkins (10 min)

```powershell
cd jenkins
docker compose up -d --build
cd ..
```
The first time it downloads Jenkins and its plugins (2 to 5 minutes). Check it:
```powershell
docker ps --filter name=jenkins
```
✔ `jenkins ... Up ... 0.0.0.0:8080->8080/tcp`.

Open **http://localhost:8080**, login **`admin` / `admin123`** (no setup wizard: the admin user and plugins come from [`jenkins/casc.yaml`](jenkins/casc.yaml) and [`jenkins/plugins.txt`](jenkins/plugins.txt), *configuration as code*).

📸 **10.** The Jenkins dashboard after login.

> ℹ️ The Jenkins container has **Node.js** (for the tests) and the **Docker CLI**; it talks to Docker Desktop through the mounted Docker socket, so the images it builds and the containers it starts appear in your Docker Desktop.

---

## Phase 5: Create the Jenkins pipeline (5 min)

1. **New Item** → name **`bmw-m4-pipeline`** → **Pipeline** → OK.
2. Scroll to **Pipeline**:
   - Definition: **Pipeline script from SCM**
   - SCM: **Git**
   - Repository URL: `https://github.com/YOUR-USERNAME/bmw-m4-cicd.git`
   - Branch Specifier: `*/main`
   - Script Path: `Jenkinsfile`
3. **Save**.

📸 **11.** The Pipeline configuration (Git URL + `Jenkinsfile`).

---

## Phase 6: The first green pipeline (10 min)

1. Click **Build Now**.
2. It runs: *Checkout → Install → Quality gates (Unit tests ‖ Lint ‖ Secret scan) → Build image → Deploy to staging* and then **stops at Approval**.
3. Open **http://localhost:8082** (staging). ✔ Orange status boxes: `Environment: staging`, `Version: 1.0.1`.

📸 **12.** The Jenkins **Stage View** waiting at *Approval* (hover over the Approval box, or open the build → **Console Output**: `Ship it to production?`).
📸 **13.** The **staging** website on port 8082.

4. In Jenkins click **Ship it** (on the Stage View box, or in the Console Output).
5. ✔ The build ends **green**: `✅ 1.0.1 is live in production`. Open **http://localhost:8090**: green status boxes, `Environment: production`.

📸 **14.** The Stage View with **all stages green**.
📸 **15.** The **production** website on port 8090.

Also look at (and screenshot if you like): the build's **Test Result** (5 passed), **Build Artifacts → build-info.json** (version, image, commit), and:
```powershell
docker ps --filter name=bmw-m4
docker image ls bmw-m4-site
```
📸 **16.** The terminal showing both containers (staging :8082, production :8090) and the image versions.

> From now on the left menu shows **Build with Parameters** (`REQUIRE_APPROVAL`, `SIMULATE_BAD_RELEASE`): Jenkins learned them from the `Jenkinsfile` in the first build.

---

## Phase 7: Automated trigger: a `git push` ships itself (10 min)

Change the website title in [`app/public/index.html`](app/public/index.html): find `<h1>BMW <span class="outline">M4</span></h1>` and change it to `<h1>BMW <span class="outline">M4</span> CS</h1>`. Then:
```powershell
git commit -am "feat: show the CS badge"
git push
```
Without clicking anything:
- **GitHub Actions** starts at once (Actions tab), and Pages updates.
- **Jenkins** notices the commit within **2 minutes** (`pollSCM` in the Jenkinsfile) and starts build #2 by itself. The build page says *Started by an SCM change*. Press **Ship it** at Approval.

📸 **17.** Jenkins build #2 *Started by an SCM change* + GitHub Actions run for the same commit, and http://localhost:8090 showing **M4 CS** with `Version 1.0.2`.

---

## Phase 8: Break it on purpose (15 min)
A pipeline you have never seen fail is a pipeline you cannot trust. Each break below is stopped by a different gate.

### 8.1 A failing test → stopped at *Unit tests*
In [`app/src/server.js`](app/src/server.js) change `horsepower: 503,` to `horsepower: 999,`. Then:
```powershell
git commit -am "wrong horsepower"
git push
```
✔ **Both** pipelines go **red at the tests** (`✖ the M4 Competition makes 503 hp`). Nothing is built or deployed: production still answers with the old version.

📸 **18.** Jenkins Stage View red at *Quality gates*, and GitHub Actions red at *Test*.

Undo it:
```powershell
git revert --no-edit HEAD
git push
```

### 8.2 A leaked secret → stopped at *Secret scan*
Add this line at the end of `app/src/server.js`:
```js
const API_KEY = "AKIAABCDEFGHIJKLMNOP";
```
```powershell
git commit -am "oops"
git push
```
✔ Red at **Secret scan**, the log shows the line and `✖ possible secret(s) found above.`

📸 **19.** The Secret scan log.

Undo: `git revert --no-edit HEAD` then `git push`.

### 8.3 A bad release → automatic rollback in staging
In Jenkins: **bmw-m4-pipeline → Build with Parameters** → tick **SIMULATE_BAD_RELEASE** → **Build**.
The new version starts but its `/health` says `broken`. ✔ The *Deploy to staging* log shows:
```
✖ staging: 1.0.N failed its health check. Evidence:
{"status":"broken"}
↩ rolling back staging to bmw-m4-site:1.0.M
✔ rollback done: bmw-m4-site:1.0.M is serving again
```
http://localhost:8082 still shows the previous version, and production was never touched.

📸 **20.** The rollback lines in the Console Output.

---

## Phase 9: Jenkins vs GitHub Actions (write in your report)

| Concept | Jenkins | GitHub Actions |
|---|---|---|
| pipeline file | `Jenkinsfile` | `.github/workflows/ci-cd.yml` |
| trigger | `triggers { pollSCM(...) }` (or a webhook) | `on: push` |
| parallel steps | `parallel { }` | jobs without `needs`, `strategy.matrix` |
| build environment | the Jenkins server/agent you run | a fresh VM per job (`runs-on`) |
| manual approval | `input` step | environment with required reviewers |
| artifact | `archiveArtifacts` | `actions/upload-artifact` |
| secret | Jenkins Credentials | `secrets.GITHUB_TOKEN` / repo secrets |
| deploy target here | Docker containers on :8082 / :8090 | GHCR image + GitHub Pages |

*(GitLab CI equivalent: `.gitlab-ci.yml` with `stages:`, `parallel:matrix`, `when: manual`, `artifacts:`.)*

---

## Phase 10: Clean up
```powershell
docker rm -f bmw-m4-staging bmw-m4-production
cd jenkins
docker compose down -v
cd ..
```
(`-v` also deletes Jenkins' data. Leave it out to keep your build history.)

---

## 🧯 Troubleshooting
| Problem | Fix |
|---|---|
| `port is already allocated` for 8080 / 8082 / 8090 | another container or program uses it: `docker ps` and stop it |
| Jenkins: `docker: permission denied` / `Cannot connect to the Docker daemon` | Docker Desktop must be running; restart Jenkins: `cd jenkins; docker compose restart` |
| Jenkins checkout fails: `repository not found` | the GitHub repo must be **Public**, and the URL must end in `.git` |
| Jenkins did not start a build after `git push` | polling runs every ~2 min **after the first build**; wait, or press **Build Now** |
| Actions: *Deploy to production* fails with "Pages not enabled" / 404 | Settings → Pages → Source: **GitHub Actions**, then re-run |
| Actions: push to GHCR `denied` | Settings → Actions → General → Workflow permissions → **Read and write**, then re-run |
| Line-ending errors like `$'\r': command not found` | `.gitattributes` forces LF; run `git add --renormalize .` then commit and push |

## ✅ Definition of done
- [ ] Website runs locally and its tests pass
- [ ] GitHub Actions: parallel tests, image built and pushed, staging check, production on GitHub Pages
- [ ] Jenkins: pipeline from SCM, parallel quality gates, Docker image, staging, approval, production
- [ ] A `git push` alone started both pipelines
- [ ] I saw a test failure, a secret leak and a bad release each stopped by a different gate
