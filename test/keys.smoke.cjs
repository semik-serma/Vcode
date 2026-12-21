const assert = require("node:assert/strict");

module.exports = async function checkKeys(contents, keys) {
  const run = (code) => contents.executeJavaScript(code);
  const wait = async (condition) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await run(condition)) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw Error("API keys UI timeout for " + condition);
  };
  await wait(
    "document.querySelector('.top button:last-child')?.textContent.includes('API keys')",
  );
  await run("document.querySelector('.top button:last-child').click()");
  await wait(
    "!!document.querySelector('#provider-api-key[type=password]:enabled')",
  );
  for (const value of ["fixture-first", "fixture-replacement"]) {
    await run(`document.querySelector('#provider-api-key').value = '${value}';
      document.querySelector('.provider-key form').requestSubmit()`);
    await wait(
      "document.querySelector('.provider-key form button:enabled')?.textContent === 'Replace key' && document.querySelector('#provider-api-key').value === ''",
    );
    assert.equal(keys.read("OpenAI"), value);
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
