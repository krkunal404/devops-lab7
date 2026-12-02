// Shows which environment and version served this page (proof of each deployment).
fetch("api/info")
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  .then((info) => {
    document.getElementById("env").textContent = info.env;
    document.getElementById("version").textContent = info.version;
    document.getElementById("host").textContent = info.hostname;
    document.body.classList.add("env-" + info.env);
  })
  .catch(() => {
    // No API on GitHub Pages: it is the static build.
    document.getElementById("env").textContent = "github-pages";
    document.getElementById("version").textContent = document.body.dataset.version || "static build";
    document.getElementById("host").textContent = location.host;
  });
