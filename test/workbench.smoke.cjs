const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { setTimeout: wait } = require("node:timers/promises");

module.exports = async function workbench(win) {
  const contents = win.webContents;
  const run = (code) =>
    contents.executeJavaScript(
      "(async()=>{const {state,open,save,layout,update,refresh,closeDoc,toggleTerminal}=window.fixture;const s=state(),editor=s.doc?.editor,call=window.vcode.call;" +
        code +
        "})()",
    );
  async function until(condition) {
    for (let i = 0; i < 120; i++) {
      if (await run("return !!(" + condition + ")")) return;
      await wait(60);
    }
    throw Error(
      "Timed out: " +
        condition +
        " " +
        (await run(
          "return JSON.stringify([s.error,s.inlineStatus,s.inlineDetail,editor?.getValue().slice(0,50)])",
        )),
    );
  }
  const capture = async (name) => {
    if (!process.env.VCODE_CAPTURE) return;
    contents.invalidate();
    await wait(1000);
    const screenshot = await contents.capturePage(undefined, {
      stayHidden: true,
      stayAwake: true,
    });
    const target = path.join(os.tmpdir(), "vcode-" + name + ".png");
    fs.writeFileSync(target, screenshot.toPNG());
    console.log(target);
  };
  const key = async (keyCode) => {
    contents.sendInputEvent({ type: "keyDown", keyCode });
    contents.sendInputEvent({ type: "keyUp", keyCode });
    await wait(150);
  };
  await run(
    "await call('mkdir','src');await call('save',{name:'src/index.js',before:null,content:'export function add(a, b) {\\n  return a + b;\\n}\\n'});await call('rename',{name:'src/index.js',destination:'src/math.js'});await refresh();await open('src/math.js')",
  );
  await until("s.doc.name==='src/math.js'&&editor");
  const clickTitle = title => run("document.querySelector('button[title=\"" + title + "\"]').click()");
  await clickTitle("Collapse all folders");
  await until("document.querySelector('aside [aria-expanded=false]')");
  await clickTitle("Expand all folders");
  await until("document.querySelector('aside [aria-expanded=true]')");
  await clickTitle("Extensions");
  await until("document.querySelector('.panel')?.textContent.includes('No snippet extensions installed')");
  await run("document.querySelector('.panel header button').click()");
  const copilot = require("../desktop/copilot.cjs");
  if (process.env.VCODE_CHECK_SDK) {
    const status = await copilot.client().getAuthStatus();
    assert.equal(typeof status.isAuthenticated, "boolean");
    await copilot.stop();
    console.log("Electron SDK authentication bridge passed");
  }
  const { catalog, login } = copilot;
  let signedIn = false;
  copilot.login = async () => { signedIn = true; };
  copilot.catalog = async () => ({ signedIn, models:signedIn ? [
    {id:"Copilot/test", name:"Test model"}, {id:"Copilot/fast", name:"Fast model"}
  ] : [] });
  try {
    await clickTitle("GitHub Copilot");
    await until("Array.from(document.querySelectorAll('.panel button')).some(b => b.textContent === 'Sign in with GitHub' && !b.disabled)");
    await run("Array.from(document.querySelectorAll('.panel button')).find(b=>b.textContent==='Sign in with GitHub').click()");
    await until("document.querySelector('.panel select')?.options.length===3");
    await run("const pick=document.querySelector('.panel select');pick.value='Copilot/test';pick.dispatchEvent(new Event('change',{bubbles:true}))");
    await run("document.querySelector('.panel button.primary').click()");
    await until("s.config.model==='Copilot/test'&&!s.panel&&!s.hasShell");
  } finally { Object.assign(copilot, {catalog, login}); }
  await run("update({config:await call('config',{...s.config,theme:'Jellyfish'}),left:170})");
  await until("document.querySelector('main')?.dataset.theme==='Jellyfish'");
  await run("document.querySelector('.dir span').textContent='A VERY LONG WORKSPACE NAME TO TEST FOLDER OVERFLOW'");
  await until("document.querySelector('.dir span').offsetHeight<=22 && document.querySelector('.dir small').offsetHeight<=22");
  await capture("jellyfish");
  await clickTitle("Search");
  await until("document.querySelector('aside form')");
  await until("document.querySelector('aside form').scrollWidth<=document.querySelector('aside').clientWidth && document.querySelector('aside form').offsetHeight>50");
  await capture("search-first-frame");
  await capture("search");
  await clickTitle("Explorer");
  await run("layout({left:240})");
  console.log("Copilot login fixture, discovery without terminal and narrow Jellyfish panels passed");
  console.log("Explorer fold controls, Extensions and GitHub panel passed");
  await run(
    "editor.pushUndoStop();editor.executeEdits('test',[{range:{startLineNumber:2,startColumn:10,endLineNumber:2,endColumn:10},text:'2 + '}]);editor.pushUndoStop();await save(s.doc);await open('README.md')",
  );
  await until("s.doc.name==='README.md'&&editor");
  await run("await open('src/math.js')");
  await until("s.doc.name==='src/math.js'&&editor");
  assert.equal(await run("return editor.getValue().includes('2 + ')"), true);
  await run("editor.trigger('keyboard','undo');await save(s.doc)");
  assert.equal(
    await run("return await call('read','src/math.js')"),
    "export function add(a, b) {\n  return a + b;\n}\n",
  );
  await run("layout({split:s.docs[0]})");
  await until("document.querySelectorAll('.pane .monaco-editor').length>=2");
  await run("layout({split:null});await open('icon.png')");
  await until("document.querySelector('.paper img')?.naturalWidth>0");
  await run("await open('sample.pdf')");
  await until("document.querySelector('.paper canvas')?.width>300");
  await run("await open('src/math.js')");
  await until("editor");
  console.log("Image and PDF preview passed");
  await run(
    "await call('save',{name:'sample.pcy',before:null,content:'magic'});await refresh()",
  );
  await run("await open('sample.pcy')");
  await until("s.doc.name==='sample.pcy'");
  await run("await open('src/math.js')");
  await until("editor");
  await run("layout({aiOnly:true,showChat:true})");
  await until("document.querySelector('.chat.aiOnly') && !document.querySelector('aside') && !document.querySelector('.center')");
  await run("layout({aiOnly:false,showChat:true,hideFiles:false})");
  await until("document.querySelector('aside') && document.querySelector('.center')");
  await run("document.querySelector('button[title=\"New file\"]').click()");
  await until("document.querySelector('.treeInput')");
  await run(
    "const inp=document.querySelector('.treeInput');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(inp,'CON');inp.dispatchEvent(new Event('input',{bubbles:true}))",
  );
  await until("document.querySelector('.treeValidation.error')");
  await run(
    "document.querySelector('.treeInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))",
  );
  await until("!document.querySelector('.treeInput')");
  console.log("AI-only mode and inline Explorer creation validation passed");
  await run(
    "document.querySelector('.sash').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))",
  );
  await until("s.left===252");
  await run(
    "document.querySelector('button[title=\"Toggle sidebar\"]').click()",
  );
  await until("!document.querySelector('aside')");
  await run("layout({hideFiles:false});toggleTerminal()");
  await until("document.querySelector('.xterm')");
  await until(
    "document.querySelector('.xterm-rows')?.innerText.includes('PS ') || document.querySelector('.xterm-rows')?.innerText.includes('bash')",
  );
  await run("document.querySelector('button[title=\"New terminal\"]').click()");
  await until("document.querySelectorAll('.xterm').length===2");
  await until(
    "document.querySelectorAll('.xterm-rows')[1]?.innerText.includes('PS ') || document.querySelectorAll('.xterm-rows')[1]?.innerText.includes('bash')",
  );
  await capture("workspace");
  await run("toggleTerminal()");
  await run(
    "window.dispatchEvent(new KeyboardEvent('keydown',{key:'=',code:'Equal',ctrlKey:true,bubbles:true,cancelable:true}))",
  );
  await until("s.zoom===0.5 && document.querySelector('.bar')?.textContent.includes('110%')");
  await run(
    "window.dispatchEvent(new KeyboardEvent('keydown',{key:'+',code:'Equal',ctrlKey:true,shiftKey:true,bubbles:true,cancelable:true}))",
  );
  await until("s.zoom===1");
  await run(
    "window.dispatchEvent(new KeyboardEvent('keydown',{key:'-',code:'Minus',ctrlKey:true,bubbles:true,cancelable:true}))",
  );
  await until("s.zoom===0.5");
  await run(
    "window.dispatchEvent(new KeyboardEvent('keydown',{key:'0',code:'Digit0',ctrlKey:true,bubbles:true,cancelable:true}))",
  );
  await until("s.zoom===0");
  console.log(
    "Zoom in/out/reset shortcuts passed",
  );
  console.log(
    "File management, editing, undo across tabs, split, resize, collapse and terminal panes passed",
  );

  let requests = 0;
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const part of req) raw += part;
    requests++;
    const body = JSON.parse(raw);
    const stale = body.messages.at(-1).content.includes("stale <CURSOR>");
    if (stale) await wait(450);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        choices: [
          { message: { content: stale ? "obsolete" : "continuation" } },
        ],
      }),
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run(
      "const config=await call('config',{...s.config,autocomplete:true,acceptInline:true,model:'Local/fixture',delay:180,url:'http://127.0.0.1:" +
        server.address().port +
        "/v1'});update({config});await open('inline.txt')",
    );
    await until("s.doc.name==='inline.txt'&&editor");
    contents.focus();
    const trigger = async (word) => {
      await run(
        "editor.focus();editor.setValue('" +
          word +
          " ');editor.setPosition({lineNumber:1,column:editor.getModel().getLineMaxColumn(1)});editor.trigger('keyboard','editor.action.inlineSuggest.trigger',{explicit:true})",
      );
    };
    const ghost =
      "document.querySelector('.ghost-text-decoration,.ghost-text')";
    await run("editor.focus()");
    for (const keyCode of "first ")
      contents.sendInputEvent({ type: "char", keyCode });
    await until(ghost);
    assert.equal(requests, 1, "rapid typing should produce one request");
    await key("Tab");
    await until("editor.getValue()==='first continuation'");
    await trigger("second");
    await until(ghost);
    await wait(400);
    await key("Escape");
    await until("!" + ghost);
    assert.equal(await run("return editor.getValue()"), "second ");
    await trigger("stale");
    await until("s.inlineStatus==='Generating…'");
    await run("editor.trigger('keyboard','type',{text:'x'})");
    await wait(650);
    assert.equal(
      await run(
        "return document.querySelector('.view-lines').textContent.includes('obsolete')",
      ),
      false,
    );
    console.log(
      "Inline ghost text, Tab, Escape and stale response suppression passed. Requests:",
      requests,
    );
    await run("await save(s.doc)");
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'W',ctrlKey:true,shiftKey:true,bubbles:true}))");
    await until("!s.docs.length && !s.doc");
    console.log("Close all editors passed");
  } finally {
    server.closeAllConnections();
    server.close();
  }
};
