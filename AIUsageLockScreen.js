// AI 用量锁屏小部件 (Scriptable, iOS 16+ 锁屏)
// 数据来源: 和主屏幕版同一份 Google Drive usage.json,里面只有用量百分比和复位时间,
// 不含任何令牌或登录信息。脚本本身不向任何地方发送你的账号信息。
//
// 锁屏三种形状由你在锁屏编辑里选,脚本按形状自动排版:
//   accessoryCircular    圆形:只显示最少的那个服务的剩余百分比
//   accessoryRectangular 长方形:标题 + 各服务剩余% + 最少服务/复位时间
//   accessoryInline      单行:一行文字,最少服务剩余%和复位时间
// 在 Scriptable 里按 ▶︎ 运行一次,会按长方形版显示预览。

const JSON_URL = "https://drive.google.com/uc?export=download&id=FILE_ID";
const CACHE_FILE = "ai-usage-cache.json"; // 和主屏幕版共用同一份本地缓存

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
// 锁屏上用亮色,深色壁纸也看得清;颜色规则和主屏幕版一致:<=10% 红,<=25% 黄
const fg = new Color("#FFFFFF");
const sub = new Color("#C7C7CC");
const orange = new Color("#FF9F0A");

function pctColor(remaining) {
  if (remaining <= 10) return new Color("#FF453A");
  if (remaining <= 25) return new Color("#FFD60A");
  return new Color("#30D158");
}

function daysLeft(resetAt) {
  const ms = new Date(resetAt).getTime() - Date.now();
  const d = Math.ceil(ms / 86400000);
  return d <= 0 ? "今天复位" : "还剩 " + d + " 天";
}

// 剩余最少的服务(锁屏地方小,重点看它)
function minService(services) {
  let m = services[0];
  for (const s of services) {
    if (s.remaining_pct < m.remaining_pct) m = s;
  }
  return m;
}

function updatedLabel() {
  if (!data) return "";
  return (stale ? "缓存 " : "更新 ") + data.updated_at_label;
}

// ---------- 画小部件 ----------
const family = config.widgetFamily || "accessoryRectangular";
const widget = new ListWidget();

if (family === "accessoryInline") {
  // 单行:只放一行文字
  if (!data) {
    const t = widget.addText("AI 用量暂无数据");
    t.font = Font.systemFont(13);
    t.textColor = fg;
  } else {
    const m = minService(data.services);
    const txt = "最少 " + m.name + " " + m.remaining_pct + "% · "
      + m.reset_label.split(" ")[0] + "复位";
    const t = widget.addText(txt);
    t.font = Font.systemFont(13);
    t.textColor = fg;
  }
} else if (family === "accessoryCircular") {
  // 圆形:只放一个大百分比 + 服务名
  widget.backgroundColor = new Color("#000000", 0.35);
  widget.setPadding(2, 2, 2, 2);
  if (!data) {
    const t = widget.addText("—");
    t.font = Font.boldSystemFont(16);
    t.textColor = fg;
    t.centerAlignText();
  } else {
    const m = minService(data.services);
    const col = widget.addStack();
    col.layoutVertically();
    col.centerAlignContent();
    const pct = col.addText(m.remaining_pct + "%");
    pct.font = Font.boldSystemFont(17);
    pct.textColor = pctColor(m.remaining_pct);
    pct.centerAlignText();
    const name = col.addText(m.name);
    name.font = Font.systemFont(8);
    name.textColor = sub;
    name.centerAlignText();
  }
} else {
  // 长方形(默认,也是在 Scriptable 里运行时的预览)
  widget.backgroundColor = new Color("#000000", 0.35);
  widget.setPadding(10, 12, 10, 12);

  // 标题行:左 "AI 用量",右数据时间点
  const head = widget.addStack();
  head.layoutHorizontally();
  const title = head.addText("AI 用量");
  title.font = Font.semiboldSystemFont(12);
  title.textColor = fg;
  head.addSpacer();
  const t = head.addText(data ? updatedLabel() : "无数据");
  t.font = Font.systemFont(9);
  t.textColor = stale ? orange : sub;

  if (!data) {
    widget.addSpacer(6);
    const a = widget.addText("暂无数据,请检查网络后刷新。");
    a.font = Font.systemFont(10);
    a.textColor = sub;
  } else {
    const services = data.services || [];
    // 服务行:每行最多两个服务,像 "Muse 94%   Codex 3%"
    for (let i = 0; i < services.length; i += 2) {
      widget.addSpacer(4);
      const row = widget.addStack();
      row.layoutHorizontally();
      row.centerAlignContent();
      const pair = services.slice(i, i + 2);
      pair.forEach((s, j) => {
        if (j > 0) row.addSpacer(24);
        const name = row.addText(s.name);
        name.font = Font.systemFont(11);
        name.textColor = fg;
        const pct = row.addText(" " + s.remaining_pct + "%");
        pct.font = Font.boldSystemFont(11);
        pct.textColor = pctColor(s.remaining_pct);
        if (s.window_hours && s.window_hours <= 5) {
          const w = row.addText(" " + s.window_hours + "h");
          w.font = Font.systemFont(9);
          w.textColor = sub;
        }
      });
      row.addSpacer();
    }

    // 底部:最少服务 + 复位时间 + 还剩天数
    widget.addSpacer(4);
    const m = minService(services);
    const foot = widget.addStack();
    foot.layoutHorizontally();
    const f = foot.addText("最少: " + m.name + " · 复位 " + m.reset_label
      + " · " + daysLeft(m.reset_at));
    f.font = Font.systemFont(9);
    f.textColor = stale ? orange : sub;
  }
}

Script.setWidget(widget);
Script.complete();
