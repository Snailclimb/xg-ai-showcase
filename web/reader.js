"use strict";
const get = id => document.getElementById(id);
const { cases, ideas } = JSON.parse(get("data").textContent);
const screenBox = get("screen"), paper = get("paper"), actions = get("actions");
let scene, run, video, offset = 0;

function add(container, tag, text = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  container.append(el);
  return el;
}
function link(container, text, url, download = false) {
  const a = add(container, "a", text);
  a.href = url;
  if (download) a.download = url.split("/").at(-1);
  return a;
}
function button(container, text, handler) {
  const b = add(container, "button", text);
  b.type = "button";
  b.onclick = handler;
  return b;
}
function pressed(container, selected) {
  for (const b of container.children) b.setAttribute("aria-pressed", String(b === selected));
}
function figure(label, src) {
  const a = link(paper, "", src);
  a.target = "_blank";
  a.rel = "noopener";
  const img = add(a, "img");
  img.alt = label;
  img.src = src;
}

function playVersion(index, first = false) {
  const comparison = index === -1;
  const cut = comparison ? run.compare : run.versions[index];
  const prevTime = (video?.currentTime || 0) + offset;
  const resume = Boolean(video && !video.paused);
  video?.pause();
  screenBox.replaceChildren();
  screenBox.className = comparison ? "compare" : "";
  offset = comparison ? cut.start : 0;
  const player = add(screenBox, "video");
  if (video) {
    player.muted = video.muted;
    player.volume = video.volume;
    player.playbackRate = video.playbackRate;
  }
  video = player;
  player.playsInline = true;
  player.preload = first && cut.file.startsWith("https:") ? "none" : "metadata";
  player.setAttribute("aria-label", scene.title + " · " + (cut.name || "同步对比"));
  player.onerror = () => {
    if (player !== video) return;
    screenBox.className = "error";
    screenBox.replaceChildren();
    add(screenBox, "p", "视频暂时无法播放，可以直接打开视频文件，或先阅读分镜。");
    link(screenBox, "打开视频文件", cut.file);
  };
  player.onloadedmetadata = () => {
    if (player !== video || first) return;
    const seek = prevTime - offset;
    player.currentTime = seek >= 0 && seek < player.duration - .03 ? seek : 0;
  };
  if (first) {
    if (run.cover && index === run.versions.length - 1) player.poster = run.cover;
    const b = button(screenBox, "▶", () => {
      player.controls = true;
      b.remove();
      player.play().catch(() => {});
    });
    b.className = "play";
    b.setAttribute("aria-label", "播放" + scene.title);
    player.onclick = () => { player.onclick = null; if (b.isConnected) b.click(); };
  } else {
    player.controls = true;
  }
  player.src = cut.file;
  if (resume && !first) player.play().catch(() => {});
  get("focus").textContent = (comparison
    ? "原片第 " + cut.start + "–" + cut.end + " 秒。上方是初版，下方是成片，声音来自成片。"
    : "") + (run.focus || scene.focus);
  pressed(get("versions"), get("versions").children[comparison ? run.versions.length : index]);
}

function showPoster(url) {
  screenBox.className = "poster";
  const play = button(screenBox, "", () => {
    screenBox.replaceChildren();
    screenBox.className = "screening";
    const player = add(screenBox, "video");
    video = player;
    player.controls = true;
    player.playsInline = true;
    player.setAttribute("aria-label", scene.title);
    player.onerror = () => {
      if (video !== player) return;
      screenBox.className = "error";
      screenBox.replaceChildren();
      add(screenBox, "p", "预览暂时无法播放。请检查网络，或使用下方的原片下载链接。");
    };
    player.src = url;
    player.play().catch(() => {}); // Native controls remain available if playback needs another gesture.
  });
  const img = add(play, "img");
  img.src = scene.poster;
  img.alt = "播放《" + scene.title + "》";
}

function showOutputs() {
  const demos = get("demos"), downloads = get("downloads");
  demos.replaceChildren();
  downloads.replaceChildren();
  for (const demo of scene.demos || []) {
    const row = add(demos, "div");
    add(row, "strong", demo.model);
    const open = link(row, "打开 3D ↗", demo.file);
    open.target = "_blank";
    open.rel = "noopener";
    open.setAttribute("aria-label", "打开 " + demo.model + " 互动展品");
    const size = demo.kb + " KiB";
    if (location.protocol === "file:") add(row, "small", "离线 HTML · " + size);
    else {
      const save = link(row, "下载 HTML · " + size, demo.file, true);
      save.setAttribute("aria-label", "下载 " + demo.model + " 离线 HTML");
    }
  }
  if (scene.downloads?.length) {
    add(downloads, "strong", "下载");
    for (const item of scene.downloads) {
      const type = item.url.split(".").at(-1).toUpperCase();
      link(downloads, item.label + " · " + type, item.url, true);
    }
  }
}

function populatePlayer() {
  video?.pause();
  video = null;
  offset = 0;
  const versions = get("versions");
  versions.replaceChildren();
  screenBox.replaceChildren();
  screenBox.className = "";
  const film = get("film");
  const videoUrl = scene.film?.url;
  film.hidden = !videoUrl;
  if (videoUrl) {
    film.href = videoUrl;
    film.download = videoUrl.split("/").at(-1);
    film.textContent = "↓ 下载 " + scene.film.label;
  } else {
    film.removeAttribute("href");
    film.removeAttribute("download");
    film.textContent = "";
  }
  showOutputs();
  const preview = videoUrl?.startsWith("https:") ? scene.preview : videoUrl;
  if (scene.poster && preview && !run?.versions.some(v => v.file)) {
    showPoster(preview);
    get("focus").textContent = run?.description || scene.focus;
    return;
  }
  if (scene.kind === "interactive") {
    screenBox.className = "question interactive";
    add(screenBox, "small", scene.scenes?.length ? "提示词中的场景" : "展品设想");
    const list = add(screenBox, "ul");
    for (const name of scene.scenes?.length ? scene.scenes : [scene.title]) add(list, "li", name);
    get("focus").textContent = scene.focus;
    return;
  }
  const available = run?.versions.filter(v => v.file) || [];
  if (!available.length) {
    screenBox.className = "question";
    screenBox.style.setProperty("--ratio", "2.1");
    const label = videoUrl ? "短片 · " + scene.duration + " 秒" : "成片效果 · 文字版";
    add(screenBox, "small", run ? label : "画面设想");
    add(screenBox, "blockquote", (scene.quote || scene.title).replace("，", "，\n"));
    get("focus").textContent = run?.description || scene.focus;
    return;
  }
  const ratio = run.resolution?.split("×").map(Number) || [];
  screenBox.style.setProperty("--ratio", String(ratio[0] / ratio[1] || 16/9));
  run.versions.forEach((v, i) => { button(versions, v.name, () => playVersion(i)).disabled = !v.file; });
  if (run.compare?.file) button(versions, "同步对比", () => playVersion(-1));
  playVersion(run.versions.indexOf(available.at(-1)), true);
}

function copyControl(text, label, download) {
  const b = button(actions, label, async () => {
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = "已复制";
    } catch {
      const input = document.createElement("textarea");
      input.value = text;
      input.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.append(input);
      input.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch {}
      input.remove();
      b.focus();
      if (!ok) {
        const selected = window.getSelection(), range = document.createRange();
        range.selectNodeContents(paper);
        selected.removeAllRanges();
        selected.addRange(range);
      }
      b.textContent = ok ? "已复制" : "请手动复制原文";
    }
    setTimeout(() => { b.textContent = label; }, 1700);
  });
  b.setAttribute("aria-live", "polite");
  if (download) {
    const ext = download.split(".").at(-1).toUpperCase();
    const a = link(actions, "下载 " + ext, download, true);
    // Browsers may navigate to a file: URL instead of downloading the local text.
    if (location.protocol === "file:") {
      const mime = ext === "JSON" ? "application/json" : "text/plain";
      a.href = "data:" + mime + ";charset=utf-8," + encodeURIComponent(text + "\n");
    }
  }
}
function promptPane(short) {
  const text = short ? scene.brief : scene.prompt;
  for (let block of text.trim().split(/\n\s*\n/)) {
    const part = block.match(/^(\d+\s*[-–]\s*\d+秒)[：:]\s*/);
    if (part) {
      add(paper, "h3", part[1].replace("-", "–").replace("秒", " 秒"));
      block = block.slice(part[0].length);
    }
    const section = block.match(/^(【[^】\n]+】)\n/);
    if (section) {
      add(paper, "h3", section[1]);
      block = block.slice(section[0].length);
    }
    add(paper, "p", block);
  }
  copyControl(text, short ? "复制简短提示词" : "复制完整提示词", short ? scene.shortUrl : scene.textUrl);
}
function imagePane() {
  const text = run.imagePrompts;
  let blocks = text.split(/\n\s*\n/).map(block => {
    const [heading, ...body] = block.split("\n");
    return /\.(png|jpe?g|webp)$/i.test(heading) ? [heading, body.join("\n")] : ["", block];
  });
  if (run.materials.endsWith(".json")) {
    try {
      const entries = Object.entries(JSON.parse(text));
      if (entries.length && entries.every(([, body]) => typeof body === "string")) blocks = entries;
    } catch {
      // Keep the original text readable even if a contributed file is malformed.
    }
  }
  for (const [heading, body] of blocks) {
    if (heading) add(paper, "h3", heading);
    add(paper, "p", body);
  }
  copyControl(text, "复制全部生图提示词", run.materials);
}
function filePane() {
  add(paper, "h3", "模型与规格");
  add(paper, "p", [run.date, run.client, run.model, run.effort].filter(Boolean).join(" · "));
  if (run.resolution) add(paper, "small", "原片 " + run.resolution);
  if (run.tools?.length) add(paper, "small", run.tools.join(" · "));
  add(paper, "h3", "成片效果");
  add(paper, "p", run.description);
  for (const v of run.versions) {
    if (v.followup) link(paper, "下载补充提示词", v.followup, true);
    if (v.reference) {
      figure("参考图", v.reference);
      link(paper, "下载参考图", v.reference, true);
    }
  }
  for (const still of run.stills || []) {
    if (still.file) link(paper, "下载" + still.name + "原图", still.file, true);
  }
  const projects = run.versions.filter(v => v.bundle && !scene.downloads?.some(item => item.url === v.bundle));
  if (projects.length) {
    add(paper, "h3", "制作工程");
    for (const v of projects) {
      link(paper, v.name + "工程 · ZIP" + (v.mb ? " · " + v.mb + " MiB" : ""), v.bundle, true);
    }
    add(paper, "small", "解压后先阅读包内的 README.md。");
  }
  const clips = run.versions.filter(v => v.file);
  if (clips.length || run.compare?.file) add(paper, "h3", "视频预览");
  for (const v of clips) link(paper, "下载" + v.name + "预览 · MP4", v.file, true);
  if (run.compare?.file) link(paper, "下载同步对比视频 · MP4", run.compare.file, true);
}
function tabs() {
  const area = get("tabs");
  area.replaceChildren();
  function tab(name, view) {
    const btn = button(area, name, () => {
      pressed(area, btn);
      paper.replaceChildren();
      actions.replaceChildren();
      view();
      paper.scrollTop = 0;
    });
  }
  tab(scene.kind === "interactive" ? "完整提示词" : "分镜提示词", () => promptPane(false));
  if (scene.brief) tab("简短版", () => promptPane(true));
  if (run?.imagePrompts) tab("生图提示词", imagePane);
  if (run) tab("作品信息", filePane);
  area.firstChild.click();
}
function showCase() {
  scene = cases.find(c => c.id === location.hash.slice(1)) || cases[0];
  run = scene.runs[0];
  document.title = scene.title + " · XG AI Showcase";
  for (const a of get("works").children) {
    if (a.hash === "#" + scene.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  get("name").textContent = scene.title;
  const interactive = scene.kind === "interactive";
  get("credit").textContent = scene.source + "  ·  " + (interactive
    ? "互动 3D" + (scene.film || scene.demos?.length ? "" : "  ·  仅收录提示词")
    : scene.duration + " 秒" + (run ? "" : "  ·  开放题"));
  get("collection").textContent = interactive ? "互动 3D" : "当古诗文有了画面";
  const model = get("model");
  model.replaceChildren();
  const label = r => [r.client, r.model, r.effort].filter(Boolean).join(" · ");
  if (scene.runs.length > 1) {
    const select = add(model, "select");
    select.setAttribute("aria-label", "切换模型");
    scene.runs.forEach((r, i) => { add(select, "option", label(r) + " · " + r.date).value = i; });
    select.onchange = () => { run = scene.runs[select.value]; populatePlayer(); tabs(); };
  } else if (run) model.textContent = label(run);
  else if (interactive && scene.film) model.textContent = scene.video_label || "";
  populatePlayer();
  tabs();
  const next = cases[(cases.indexOf(scene) + 1) % cases.length];
  get("pagination").replaceChildren();
  if (cases.length > 1) link(get("pagination"), "下一件作品　" + next.title + "　→", "#" + next.id);
  window.scrollTo(0, 0);
}
for (const c of cases) link(get("works"), c.nav || c.title, "#" + c.id);
for (const group of ideas) {
  add(get("ideas"), "h3", group.title);
  for (const [title, detail] of group.rows) {
    const row = add(get("ideas"), "p");
    add(row, "b", title);
    add(row, "span", detail);
  }
}
get("library").onclick = () => {
  video?.pause();
  get("choices").showModal();
};
window.addEventListener("hashchange", showCase);
showCase();
