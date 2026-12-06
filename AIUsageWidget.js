// AI 用量小部件 (Scriptable, Medium 尺寸)
// 数据来源: Google Drive 链接共享的 usage.json,里面只有用量百分比和复位时间,
// 不含任何令牌或登录信息。脚本本身不向任何地方发送你的账号信息。
//
// 使用前把下面 JSON_URL 里的 FILE_ID 换成你的 Drive 文件 ID:
//   https://drive.google.com/uc?export=download&id=FILE_ID

const JSON_URL = "https://drive.google.com/uc?export=download&id=FILE_ID";
const CACHE_FILE = "ai-usage-cache.json";

// ---------- 读取数据:在线优先,失败用本地缓存 ----------
async function fetchRemote() {
  const req = new Request(JSON_URL);
  req.timeoutInterval = 15;
  req.headers = { "Cache-Control": "no-cache" };
  return await req.loadJSON();
}

function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
}

function loadCache() {
  try {
    const fm = FileManager.local();
    const p = cachePath();
    if (!fm.fileExists(p)) return null;
    return JSON.parse(fm.readString(p));
  } catch (e) { return null; }
}

function saveCache(data) {
  try {
    FileManager.local().writeString(cachePath(), JSON.stringify(data));
  } catch (e) { /* 缓存失败不影响显示 */ }
}

let data = null;
let stale = false;
try {
  data = await fetchRemote();
  if (!data || !data.services) throw new Error("bad data");
  saveCache(data);
} catch (e) {
  data = loadCache();
  stale = true;
}

// ---------- 工具 ----------
const dark = Device.isUsingDarkAppearance();
const fg = new Color(dark ? "#FFFFFF" : "#000000");
const sub = new Color(dark ? "#98989D" : "#8E8E93");
const track = new Color(dark ? "#3A3A3C" : "#E9E9EE");

function barColor(remaining) {
  if (remaining <= 10) return new Color("#FF3B30"); // 红
  if (remaining <= 25) return new Color("#FFCC00"); // 黄
  return new Color(dark ? "#30D158" : "#34C759");   // 绿
}

function daysLeft(resetAt) {
  const ms = new Date(resetAt).getTime() - Date.now();
  const d = Math.ceil(ms / 86400000);
  return d <= 0 ? "今天复位" : "还剩 " + d + " 天";
}

// 用 DrawContext 画一条圆角进度条
function drawBar(remaining, color) {
  const w = 332, h = 8;
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  ctx.setFillColor(track);
  ctx.fillRect(new Rect(0, 0, w, h));
  const fillW = Math.max(0, Math.min(w, Math.round(w * remaining / 100)));
  if (fillW > 0) {
    ctx.setFillColor(color);
    ctx.fillRect(new Rect(0, 0, fillW, h));
  }
  return ctx.getImage();
}

// ---------- 画小部件 ----------
const widget = new ListWidget();
widget.setPadding(16, 16, 16, 16);
widget.backgroundColor = new Color(dark ? "#1C1C1E" : "#FFFFFF");

// 标题行:左 "AI 用量",右数据时间点
const head = widget.addStack();
head.layoutHorizontally();
const title = head.addText("AI 用量");
title.font = Font.semiboldSystemFont(17);
title.textColor = fg;
head.addSpacer();
if (data) {
  const t = head.addText((stale ? "缓存 " : "更新 ") + data.updated_at_label);
  t.font = Font.systemFont(11);
  t.textColor = stale ? new Color("#FF9500") : sub;
} else {
  const t = head.addText("无数据");
  t.font = Font.systemFont(11);
  t.textColor = sub;
}
widget.addSpacer(10);

if (!data) {
  const a = widget.addText("暂无数据");
  a.font = Font.boldSystemFont(15);
  a.textColor = fg;
  widget.addSpacer(4);
  const b = widget.addText("网络异常且暂无缓存,请检查网络后刷新小部件。");
  b.font = Font.systemFont(11);
  b.textColor = sub;
} else {
  const services = data.services || [];
  services.forEach((s, i) => {
    if (i > 0) widget.addSpacer(14);
    const remaining = s.remaining_pct;
    const color = barColor(remaining);

    // 服务行:名 + (5小时窗口小字) + 百分比
    const row = widget.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    const name = row.addText(s.name);
    name.font = Font.boldSystemFont(15);
    name.textColor = fg;
    if (s.window_hours && s.window_hours <= 5) {
      const w = row.addText("  " + s.window_hours + "小时窗口");
      w.font = Font.systemFont(11);
      w.textColor = sub;
    }
    row.addSpacer();
    const pct = row.addText(remaining + "%");
    pct.font = Font.boldSystemFont(15);
    pct.textColor = color;

    widget.addSpacer(6);
    widget.addImage(drawBar(remaining, color));
    widget.addSpacer(5);

    // 复位时间 + 还剩天数
    const line = widget.addStack();
    line.layoutHorizontally();
    const r = line.addText("复位 " + s.reset_label + "  ·  " + daysLeft(s.reset_at));
    r.font = Font.systemFont(11);
    r.textColor = sub;
    if (s.note) {
      line.addSpacer();
      const n = line.addText(s.note);
      n.font = Font.systemFont(11);
      n.textColor = sub;
    }
  });

  if (stale) {
    widget.addSpacer(8);
    const warn = widget.addText("网络异常,显示上次缓存数据。");
    warn.font = Font.systemFont(11);
    warn.textColor = new Color("#FF9500");
  }
}

Script.setWidget(widget);
Script.complete();
