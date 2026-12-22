const assert = require("node:assert/strict");

module.exports = async function checkKeys(contents, keys, workspace = false) {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push([url, options.method]);
    return Response.json({data: [{id: "model-b"}, {id: "model-a"}]});
  };
  try {
    await checkPicker(contents, keys, workspace, calls);
  } finally {
    global.fetch = originalFetch;
  }
};

async function checkPicker(contents, keys, workspace, calls) {
  const run = (code) => contents.executeJavaScript(code);
  const wait = async (condition) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await run(condition)) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw Error("API keys UI timeout for " + condition);
  };
  await wait(
    "document.querySelector('.top .keys')?.textContent.includes('API keys')",
  );
  await run("document.querySelector('.top .keys').click()");
  await wait(
    "!!document.querySelector('#provider-api-key[type=password]:enabled')",
  );
  const picker = "document.querySelector('.provider-key select')";
  const paste = `const data = new DataTransfer();
    data.setData('text/plain','fixture-paste');
    document.querySelector('#provider-api-key').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))`;
  const choose = `const picker = ${picker}; picker.value='OpenAI/model-b';
    picker.dispatchEvent(new Event('change',{bubbles:true}))`;
  await run("(()=>{" + paste + "})()");
  await wait("document.querySelector('#provider-api-key:enabled')?.value === '' && !!document.querySelector('.provider-key .row button')");
  assert.equal(keys.read("OpenAI"), "fixture-paste");
  if (workspace) {
    assert.equal(calls.length, 0);
    await run("document.querySelector('.connect input[type=checkbox]').click()");
  }
  await wait(picker + "?.options.length === 3");
  assert.deepEqual(calls.at(-1), ["https://api.openai.com/v1/models", "GET"]);
  await run("(()=>{" + choose + "})()");
  if (workspace) {
    await wait("window.fixture.state().config.model === 'OpenAI/model-b'");
    await run("document.querySelector('.panel header button').click()");
    console.log("Local Only, automatic model discovery and default model selection passed");
    return;
  }
  await wait("document.querySelector('.panel').textContent.includes('Selected OpenAI/model-b')");
  for (const value of ["fixture-first", "fixture-replacement"]) {
    await run(`document.querySelector('#provider-api-key').value = '${value}';
      document.querySelector('.provider-key form').requestSubmit()`);
    await wait(
      "document.querySelector('.provider-key form button:enabled')?.textContent === 'Replace key' && document.querySelector('#provider-api-key').value === ''",
    );
    assert.equal(keys.read("OpenAI"), value);
    await wait(picker + "?.options.length === 3");
    const row = keys.db.prepare("SELECT encrypted FROM provider_keys").get();
    assert.equal(Buffer.from(row.encrypted).includes(value), false);
  }
  await run(`document.querySelector('#provider-api-key').value = 'discard-me';
    const select = document.querySelector('.panel select');
    select.value='Gemini';
    select.dispatchEvent(new Event('change',{bubbles:true}))`);
  await wait(
    "document.querySelector('.provider-key form button:enabled')?.textContent === 'Save key' && document.querySelector('#provider-api-key').value === ''",
  );
  await run(`document.querySelector('.panel select').value='OpenAI';
    document.querySelector('.panel select').dispatchEvent(new Event('change',{bubbles:true}))`);
  await wait("!!document.querySelector('.provider-key .row button')");
  await run(`const confirmRemoval = window.confirm;
    window.confirm=()=>true;
    document.querySelector('.provider-key .row button').click();
    window.confirm=confirmRemoval;
    void 0`);
  await wait(
    "document.querySelector('.provider-key form button:enabled')?.textContent === 'Save key'",
  );
  assert.equal(keys.read("OpenAI"), undefined);
  await run("document.querySelector('.panel header button').click()");
  console.log(
    "Masked API key entry, protected storage, replacement and removal passed",
  );
};
