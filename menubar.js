(function () {
  var DEFAULT_CONFIG = "menubar.cfg";
  var MIN_DROP_WIDTH = 120;

  var FONT = "\"Segoe UI\",Tahoma,sans-serif";
  var CSS =
    ".mb-bar{position:relative;z-index:9999;margin:0;padding:0;background:#fff;" +
      "border-bottom:1px solid #d9d9d9;font-family:" + FONT + " !important;font-size:12px;" +
      "line-height:21px;text-align:left;cursor:default;-ms-user-select:none;user-select:none}" +
    ".mb-wrap{float:left;position:relative}" +
    ".mb-btn{padding:0 8px;height:21px;line-height:21px;white-space:nowrap;cursor:default}" +
    ".mb-hover{background:#e5f3ff}" +
    ".mb-open{background:#cce8ff}" +
    ".mb-drop{display:none;position:absolute;left:0;top:21px;z-index:10000;line-height:normal;" +
      "background:#f2f2f2;border:1px solid #ccc;font-family:" + FONT + " !important;font-size:12px;" +
      "box-shadow:2px 2px 4px rgba(0,0,0,0.2)}" +
    ".mb-item{padding:4px 12px;white-space:nowrap;cursor:default}" +
    ".mb-item-hover{background:#91c9f7}";

  var std = (document.compatMode == "CSS1Compat");
  var errors = [];
  var bar = null;
  var openMenu = null;
  var preCode = null;
  var built = false;
  var cfgName = DEFAULT_CONFIG;

  function trim(s) {
    return s.replace(/^\s+|\s+$/g, "");
  }

  function errMsg(e) {
    return (e && (e.message || e.description)) || String(e);
  }

  function addEvent(obj, type, fn) {
    if (obj.addEventListener) obj.addEventListener(type, fn, false);
    else if (obj.attachEvent) obj.attachEvent("on" + type, fn);
  }

  function onReady(fn) {
    if (document.readyState == "complete") fn();
    else addEvent(window, "load", fn);
  }

  function hasCode(lines) {
    var i, t;
    for (i = 0; i < lines.length; i++) {
      t = trim(lines[i]);
      if (t !== "" && t.substring(0, 2) != "//") return true;
    }
    return false;
  }

  function runGlobal(code) {
    if (window.execScript) window.execScript(code, "JScript");
    else window.eval(code);
  }

  function isWordChar(c) {
    return /[A-Za-z0-9_$]/.test(c);
  }

  function rewriteExit(code) {
    var out = "";
    var i = 0, n = code.length;
    var prev = "";
    var prevWord = "";
    var nl = true;
    var c, d, j, k, ch, w, inClass;

    while (i < n) {
      c = code.charAt(i);
      d = code.charAt(i + 1);

      if (c == "/" && d == "/") {
        j = code.indexOf("\n", i);
        if (j < 0) j = n;
        out += code.substring(i, j);
        i = j;
        continue;
      }
      if (c == "/" && d == "*") {
        j = code.indexOf("*/", i + 2);
        j = (j < 0) ? n : j + 2;
        out += code.substring(i, j);
        i = j;
        continue;
      }
      if (c == "\"" || c == "'") {
        j = i + 1;
        while (j < n) {
          ch = code.charAt(j);
          if (ch == "\\") { j += 2; continue; }
          j++;
          if (ch == c || ch == "\n") break;
        }
        out += code.substring(i, j);
        i = j; prev = c; prevWord = ""; nl = false;
        continue;
      }
      if (c == "/" && (prev === "" || "(,=:[!&|?{};".indexOf(prev) >= 0)) {
        j = i + 1;
        inClass = false;
        while (j < n) {
          ch = code.charAt(j);
          if (ch == "\\") { j += 2; continue; }
          if (ch == "\n") break;
          j++;
          if (inClass) { if (ch == "]") inClass = false; }
          else if (ch == "[") inClass = true;
          else if (ch == "/") break;
        }
        out += code.substring(i, j);
        i = j; prev = ")"; prevWord = ""; nl = false;
        continue;
      }
      if (c == "\n") { nl = true; out += c; i++; continue; }
      if (c == " " || c == "\t" || c == "\r") { out += c; i++; continue; }

      if (isWordChar(c)) {
        j = i;
        while (j < n && isWordChar(code.charAt(j))) j++;
        w = code.substring(i, j);
        if (w == "exit") {
          k = j;
          while (k < n && (code.charAt(k) == " " || code.charAt(k) == "\t")) k++;
          if (code.charAt(k) == ";" &&
              (nl || prev === "" || ";{})".indexOf(prev) >= 0 || prevWord == "else")) {
            out += "window.close()";
            i = j; prev = ")"; prevWord = ""; nl = false;
            continue;
          }
        }
        out += w;
        i = j; prev = w.charAt(w.length - 1); prevWord = w; nl = false;
        continue;
      }

      out += c;
      prev = c; prevWord = ""; nl = false;
      i++;
    }
    return out;
  }

  function parseConfig(text) {
    var lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    var result = { preamble: [], menus: [], errors: [] };
    var sink = result.preamble;
    var curMenu = null;
    var i, m, level, label, item, menu;

    for (i = 0; i < lines.length; i++) {
      m = /^(#+)[ \t]+(.*\S)[ \t]*$/.exec(lines[i]);
      if (!m) {
        sink.push(lines[i]);
        continue;
      }
      level = m[1].length;
      label = m[2];

      if (level == 1) {
        curMenu = { label: label, line: i + 1, lines: [], items: [], childLine: 0 };
        result.menus.push(curMenu);
        sink = curMenu.lines;
      } else if (level == 2) {
        if (!curMenu) {
          result.errors.push("Line " + (i + 1) + ": \"" + label +
            "\" is a Heading 2 but there is no Heading above it. It was ignored.");
          sink = [];
        } else {
          if (!curMenu.childLine) curMenu.childLine = i + 1;
          item = { label: label, line: i + 1, lines: [] };
          curMenu.items.push(item);
          sink = item.lines;
        }
      } else {
        result.errors.push("Line " + (i + 1) + ": \"" + label +
          "\" uses a heading level that isn't supported (only # and ##). It was ignored.");
        sink = [];
      }
    }

    for (i = 0; i < result.menus.length; i++) {
      menu = result.menus[i];
      if (menu.items.length && hasCode(menu.lines)) {
        result.errors.push("Line " + menu.line + ": \"" + menu.label +
          "\" has JScript under it and also a Heading 2 dropdown (line " + menu.childLine +
          "). A button can't have both, so its own JScript was ignored.");
        menu.lines = [];
      }
    }
    return result;
  }

  function compile(lines, label, line) {
    var code;
    if (!hasCode(lines)) return null;
    code = rewriteExit(lines.join("\n"));
    try {
      return new Function(code);
    } catch (e) {
      errors.push("Line " + line + ": syntax error in the JScript for \"" + label + "\": " + errMsg(e));
      return null;
    }
  }

  function run(fn, label) {
    if (!fn) return;
    try {
      fn();
    } catch (e) {
      alert("Error in the JScript for \"" + label + "\":\n\n" + errMsg(e));
    }
  }

  function hostPath() {
    var href = window.location.href.split("#")[0].split("?")[0];
    var path;
    if (href.indexOf("file:///") === 0) path = href.substring(8);
    else if (href.indexOf("file://") === 0) path = "\\\\" + href.substring(7);
    else path = href;
    try { path = decodeURIComponent(path); } catch (e) { path = unescape(path); }
    return path.replace(/\//g, "\\");
  }

  function baseDir() {
    var path = hostPath();
    return path.substring(0, path.lastIndexOf("\\") + 1);
  }

  function fileExists(path) {
    try {
      return new ActiveXObject("Scripting.FileSystemObject").FileExists(path);
    } catch (e) {
      return false;
    }
  }

  function configPath() {
    var name = window.MENUBAR_CONFIG;
    var own, shared;
    if (name) {
      if (/^[A-Za-z]:[\\\/]/.test(name) || name.substring(0, 2) == "\\\\") return name;
      return baseDir() + name.replace(/\//g, "\\");
    }
    own = hostPath().replace(/\.[^\\.]*$/, "") + ".menubar.cfg";
    shared = baseDir() + DEFAULT_CONFIG;
    return (!fileExists(own) && fileExists(shared)) ? shared : own;
  }

  function readText(path) {
    var text, st, fso, f;
    try {
      st = new ActiveXObject("ADODB.Stream");
      st.Type = 2;
      st.Charset = "utf-8";
      st.Open();
      st.LoadFromFile(path);
      text = st.ReadText(-1);
      st.Close();
    } catch (e1) {
      fso = new ActiveXObject("Scripting.FileSystemObject");
      if (!fso.FileExists(path)) throw new Error("File not found.");
      f = fso.OpenTextFile(path, 1);
      text = f.AtEndOfStream ? "" : f.ReadAll();
      f.Close();
    }
    if (text.charCodeAt(0) == 65279) text = text.substring(1);
    return text;
  }

  function refresh(e) {
    e.btn.className = "mb-btn" + (openMenu === e ? " mb-open" : (e.hover ? " mb-hover" : ""));
  }

  function closeAll() {
    var e = openMenu;
    if (!e) return;
    openMenu = null;
    e.drop.style.display = "none";
    refresh(e);
  }

  function openIt(e) {
    var d;
    if (openMenu === e) return;
    closeAll();
    if (!e.drop) return;
    d = e.drop;
    openMenu = e;
    if (!e.sized) {

      d.style.visibility = "hidden";
      d.style.display = "block";
      if (d.offsetWidth < MIN_DROP_WIDTH) d.style.width = (MIN_DROP_WIDTH - (std ? 2 : 0)) + "px";
      d.style.visibility = "visible";
      e.sized = true;
    } else {
      d.style.display = "block";
    }
    refresh(e);
  }

  function topClick(e) {
    if (e.drop) {
      if (openMenu === e) closeAll(); else openIt(e);
    } else {
      closeAll();
      run(e.fn, e.label);
    }
  }

  function wireButton(e) {
    e.btn.onclick = function () { topClick(e); };
    e.btn.onmouseover = function () {
      e.hover = true;
      if (openMenu && openMenu !== e) {
        if (e.drop) openIt(e); else closeAll();
      }
      refresh(e);
    };
    e.btn.onmouseout = function () {
      e.hover = false;
      refresh(e);
    };
  }

  function wireItem(el, fn, label) {
    el.onclick = function () { closeAll(); run(fn, label); };
    el.onmouseover = function () { el.className = "mb-item mb-item-hover"; };
    el.onmouseout = function () { el.className = "mb-item"; };
  }

  function onDocClick(ev) {
    var t;
    ev = ev || window.event;
    t = ev.target || ev.srcElement;
    while (t) {
      if (t.mbWrap) return;
      t = t.parentNode;
    }
    closeAll();
  }

  function onDocKey(ev) {
    ev = ev || window.event;
    if (ev.keyCode == 27) closeAll();
  }

  function injectCss() {
    var s;
    if (document.createStyleSheet) {
      document.createStyleSheet().cssText = CSS;
      return;
    }
    s = document.createElement("style");
    s.type = "text/css";
    s.appendChild(document.createTextNode(CSS));
    document.getElementsByTagName("head")[0].appendChild(s);
  }

  function bleed() {
    var r;
    try {
      r = bar.getBoundingClientRect();
      bar.style.marginLeft = (-r.left) + "px";
      bar.style.marginRight = (-r.left) + "px";
      bar.style.marginTop = (-r.top) + "px";
    } catch (e) { }
  }

  function buildBar(list) {
    var i, j, m, e, it, wrap, btn, drop, el, label;

    bar = document.createElement("div");
    bar.className = "mb-bar";
    bar.style.height = std ? "21px" : "22px";
    bar.setAttribute("unselectable", "on");
    bar.onselectstart = function () { return false; };

    for (i = 0; i < list.length; i++) {
      m = list[i];
      e = { label: m.label, btn: null, drop: null, fn: null, hover: false, sized: false };

      wrap = document.createElement("div");
      wrap.className = "mb-wrap";
      wrap.mbWrap = true;

      btn = document.createElement("div");
      btn.className = "mb-btn";
      btn.appendChild(document.createTextNode(m.label));
      wrap.appendChild(btn);
      e.btn = btn;

      if (m.items.length) {
        drop = document.createElement("div");
        drop.className = "mb-drop";
        for (j = 0; j < m.items.length; j++) {
          it = m.items[j];
          label = m.label + " > " + it.label;
          el = document.createElement("div");
          el.className = "mb-item";
          el.appendChild(document.createTextNode(it.label));
          wireItem(el, compile(it.lines, label, it.line), label);
          drop.appendChild(el);
        }
        wrap.appendChild(drop);
        e.drop = drop;
      } else {
        e.fn = compile(m.lines, m.label, m.line);
      }

      wireButton(e);
      bar.appendChild(wrap);
    }

    document.body.insertBefore(bar, document.body.firstChild);
    layoutButtons(list.length ? bar.childNodes : []);
    bleed();
  }

  function layoutButtons(wraps) {
    var i, wrap, btn, w;
    for (i = 0; i < wraps.length; i++) {
      wrap = wraps[i];
      btn = wrap.firstChild;
      wrap.style.styleFloat = "left";
      wrap.style.cssFloat = "left";
      btn.style.display = "inline";
      w = btn.offsetWidth;
      btn.style.display = "block";
      if (w > 0) {
        btn.style.width = (std ? w - 16 : w) + "px";
        wrap.style.width = w + "px";
      }
    }
  }

  function build() {
    var path = configPath();
    var text, parsed;

    cfgName = path.substring(path.lastIndexOf("\\") + 1);

    try {
      text = readText(path);
    } catch (e) {
      alert("menubar.js could not read its config file:\n" + path + "\n\n" + errMsg(e));
      return;
    }

    parsed = parseConfig(text);
    errors = errors.concat(parsed.errors);

    if (hasCode(parsed.preamble)) {
      preCode = rewriteExit(parsed.preamble.join("\n"));
      try {
        new Function(preCode);
      } catch (e2) {
        errors.push("The JScript above the first heading has a syntax error: " + errMsg(e2));
        preCode = null;
      }
    }

    injectCss();
    buildBar(parsed.menus);
    addEvent(document, "click", onDocClick);
    addEvent(document, "keydown", onDocKey);
    built = true;
  }

  function finish() {
    if (!built) return;
    if (preCode) {
      try {
        runGlobal(preCode);
      } catch (e) {
        errors.push("The JScript above the first heading failed: " + errMsg(e));
      }
    }
    if (errors.length) {
      alert(cfgName + " has " + errors.length + " problem" + (errors.length == 1 ? "" : "s") +
        ":\n\n" + errors.join("\n\n"));
    }
  }

  window.Menubar = { parseConfig: parseConfig, rewriteExit: rewriteExit };

  if (document.body) {
    build();
    onReady(finish);
  } else {
    onReady(function () { build(); finish(); });
  }
})();