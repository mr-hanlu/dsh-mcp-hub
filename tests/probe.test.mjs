import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testConnection } from '../src/host/probe.js';

test('missing variables prevent any process or network connection',async()=>{
  let called=false;
  const result=await testConnection({get:()=>undefined},'demo',{transport:'streamable-http',url:'https://example.com/mcp',headers:{Authorization:'${MISSING}'}},{env:{},probe:async()=>{called=true;}});
  assert.equal(result.ok,false);assert.equal(called,false);
});
test('a successful handshake without confirmed cleanup does not pass',async()=>{
  const result=await testConnection({},'demo',{transport:'streamable-http',url:'https://example.com/mcp'},{probe:async()=>({ok:true,toolNames:[],closeConfirmed:false})});
  assert.equal(result.ok,false);assert.equal(result.checks.at(-1).ok,false);
});
test('a connect-stage failure reported by the host probe is shown as not connected',async()=>{
  const host={probe:async()=>({ok:false,stage:'connect',message:'not an MCP server',closeConfirmed:true,durationMs:1})};
  const result=await testConnection({get:name=>name==='mcpClientHost'?host:undefined},'not-mcp',{transport:'stdio',command:process.execPath,args:['-e','process.exit(0)'],env:{}},{timeoutMs:2000});
  assert.equal(result.ok,false);assert.equal(result.connectionOk,false);assert.equal(result.checks.find(check=>check.label==='MCP 连接').ok,false);
});
test('a missing mcpClientHost service fails gracefully instead of throwing',async()=>{
  const result=await testConnection({get:()=>undefined},'demo',{transport:'streamable-http',url:'https://example.com/mcp'},{timeoutMs:2000});
  assert.equal(result.ok,false);assert.equal(result.connectionOk,false);assert.equal(result.capability,'skipped');
  assert.match(result.checks.find(check=>check.label==='MCP 连接').detail,/mcpClientHost/);
});
test('a tools/list failure still counts as connected and can be added',async()=>{
  const result=await testConnection({},'demo',{transport:'streamable-http',url:'https://example.com/mcp'},{probe:async()=>({ok:false,stage:'list',message:'tools unavailable',toolNames:[],closeConfirmed:true})});
  assert.equal(result.connectionOk,true);assert.equal(result.cleanupOk,true);assert.equal(result.capability,'failed');
  assert.equal(result.ok,true);assert.equal(result.checks.find(check=>check.label==='工具发现').ok,false);
});

test('probe reports the entry that would be written',async()=>{
  const result=await testConnection({},'demo',{transport:'streamable-http',url:'https://e.com/mcp',headers:{Authorization:'Bearer ${env:TOKEN}'}},{env:{TOKEN:'x'},probe:async()=>({ok:true,toolNames:[],closeConfirmed:true})});
  assert.equal(result.entry.headers.Authorization,'Bearer ${credential:TOKEN}');
});
