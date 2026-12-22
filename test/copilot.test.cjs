const test = require("node:test");
const assert = require("node:assert/strict");
const copilot = require("../desktop/copilot.cjs");
const { defaults, route, Ledger } = require("../desktop/provider.cjs");

test("Copilot checks login and retains model policy", async () => {
  const sdk = {getAuthStatus: async () => ({isAuthenticated:false})};
  assert.deepEqual((await copilot.catalog(sdk)).models, []);
  sdk.getAuthStatus = async () => ({isAuthenticated:true, login:"test"});
  sdk.listModels = async () => [{id:"vendor/model"}, {id:"other",policy:{state:"disabled"}}];
  const {models} = await copilot.catalog(sdk);
  assert.equal(models[0].id,"Copilot/vendor/model");
  assert.equal(models[1].policy,"disabled");
});

test("Copilot model routing, streaming, accounting and isolated agent requests",async t=>{
  const config = {...defaults,model:"Copilot/chat",models:{Complete:"Copilot/fast"}};
  assert.throws(()=>route(config,"Agent"), /Local Only/);
  config.localOnly = false;
  const used = [], records = [], deleted = [], chunks = [];
  const sdk = {
    createSession:async options=>{
      used.push(options.model);
      assert.deepEqual(options.tools.availableTools,[]);
      assert.equal(options.enableConfigDiscovery,false);
      const handlers = {};
      return {sessionId:"test", on:(name,fn)=>handlers[name]=fn,
        sendAndWait:async ({prompt})=>{
          assert.equal(prompt,"hello");
          handlers["assistant.message_delta"]?.({data:{deltaContent:"world"}});
          handlers["assistant.usage"]({data:{inputTokens:4,outputTokens:1}});
          return {data:{content:"world"}};
        },disconnect:async()=>{}};
    },
    deleteSession:async id=>deleted.push(id),
  };
  const infer = copilot.infer;
  t.mock.method(copilot,"infer",(...args)=>infer(...args,sdk));
  const ledger = new Ledger({list:()=>[],put:(_,entry)=>records.push(entry)});
  for(const mode of ["Ask","Agent","Complete"]) {
    const run = {config,id:mode,mode,used:0,tokens:10000,signal:new AbortController().signal,
      onDelta:mode==="Ask" ? text=>chunks.push(text) : undefined};
    assert.equal(await ledger.complete(run,[{role:"user",content:"hello"}]),"world");
    assert.equal(run.used,5);
  }
  assert.deepEqual(used,["chat","chat","fast"]);
  assert.deepEqual(chunks,["world"]);
  assert.equal(deleted.length,3);
  assert.equal(records.length,3);
});
