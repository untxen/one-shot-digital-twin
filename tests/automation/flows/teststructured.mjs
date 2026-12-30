import assert from 'node:assert/strict'
import {createST,lintST,parseST,runST,stBlockExample,stTypes} from '../../../src/automation/flows/structured-text.js'
import {Flow,normalize} from '../../../src/automation/flows/flow-engine.js'
import {restoreObjectSettings,writeObjectSettings} from '../../../src/openusd/object-settings.js'

const check=(code,pattern,inputs={})=>{
 const d=lintST(code,inputs).diagnostics[0]
 assert.ok(d?.line>=1&&d.column>=1&&d.severity==='error',code)
 assert.match(d.message,pattern)
 assert.throws(()=>runST(code,inputs),pattern)
}
assert.deepEqual(stTypes,['BOOL','INT','DINT','REAL','LREAL','TIME'])
assert.deepEqual(runST('half := 1 / 2; IF value THEN on := TRUE; ELSIF half > 0 THEN on := FALSE; END_IF;', {value:false}),{half:.5,on:false})
assert.deepEqual(runST('elapsed := time - start;',{time:2.75,start:1}),{elapsed:1.75})
assert.deepEqual(runST('VAR a : REAL := 0.1; b : LREAL := 0.1; END_VAR'),{a:Math.fround(.1),b:.1})
const mode=[
 'PROGRAM Machine',
 'VAR_INPUT state : INT; END_VAR',
 'VAR_OUTPUT mode : INT := -1; active : BOOL; speed : LREAL; END_VAR',
 'VAR ratio : REAL := 1.5; command : DINT; delay : TIME := T#1m_2s250ms; END_VAR',
 'CASE state OF',
 ' -2, 0: command := 10;',
 ' 1..3: command := 20;',
 ' 4: command := 30;',
 ' ELSE command := 0;',
 'END_CASE;',
 'IF command = 10 THEN mode := 1;',
 'ELSIF command = 20 THEN mode := 2;',
 'ELSIF command = 30 THEN mode := 3;',
 'ELSE mode := -1; END_IF;',
 'active := mode >= 0;',
 'speed := command * ratio;',
 'END_PROGRAM'
].join('\n')
const machine=createST(mode)
assert.equal(machine.read().values.delay,62250)
for(const [state,m] of [[-2,1],[0,1],[1,2],[3,2],[4,3],[8,-1]]){
 assert.deepEqual(machine.scan({STATE:state}),{mode:m,active:m>0,speed:m>0?15*m:0})
}
assert.equal(machine.read().cycle,6)
assert.equal(machine.read().timeMs,600)
machine.reset()
assert.equal(machine.read().values.mode,-1)
assert.equal(machine.read().timeMs,0)
assert.deepEqual(machine.read().trace,[])
assert.deepEqual(runST('VAR a : INT; b : DINT; END_VAR a := -7 / 3; b := a MOD 2;'),{a:-2,b:0})
assert.deepEqual(runST('VAR t : TIME; END_VAR t := TIME#1.5s + T#500ms;'),{t:2000})
assert.deepEqual(runST('VAR_OUTPUT value: BOOL := TRUE; END_VAR'),{value:true})
assert.deepEqual(runST('PROGRAM Empty END_PROGRAM'),{})

for(const en of [true,false]){
 const {code,inputs}=stBlockExample(en)
 const {symbols,diagnostics}=lintST(code,inputs)
 assert.deepEqual(diagnostics,[])
 const first=symbols.find(s=>s.name==='first')
 assert.equal(first.scope,'Conveyors')
 assert.equal(first.type,'FEEDER')
 assert.equal(first.role,'block')
 assert.deepEqual(first.members.map(s=>s.name),['request','running'])
 assert.deepEqual(symbols.find(s=>s.name==='delay').members.map(s=>s.name),['IN','PT','Q','ET'])
 const cell=createST(code)
 assert.deepEqual(cell.scan(inputs),{motorA:false,motorB:false})
 assert.deepEqual(cell.scan(inputs),{motorA:false,motorB:false})
 assert.deepEqual(cell.scan({...inputs,startB:true}),{motorA:true,motorB:false})
 assert.equal(cell.read().values['first.delay.ET'],300)
 assert.equal(cell.read().values['second.delay.ET'],100)
 assert.ok(cell.read().trace.some(s=>s.value===true&&s.name==='motorA'&&s.line&&s.column))
 assert.deepEqual(cell.scan({startA:false,startB:true},200),{motorA:false,motorB:true})
 cell.reset()
 assert.equal(cell.read().values['first.delay.ET'],0)
}
const timing=[
 'PROGRAM Control',
 'VAR_INPUT signal, clear : BOOL; END_VAR',
 'VAR_OUTPUT rise, fall, ready, retainPower, full : BOOL; count : INT; elapsed : TIME; END_VAR',
 'VAR up : R_TRIG; down : F_TRIG; power : TOF; waitOn : TON; pulses : CTU; END_VAR',
 'up(CLK := signal, Q => rise);',
 'down(CLK := signal, Q => fall);',
 'waitOn.IN := signal; waitOn(PT:=T#200ms);',
 'waitOn(Q=>ready,ET=>elapsed);',
 'power(IN:=signal, PT:= T#300ms, Q=>retainPower);',
 'pulses(CU:=signal, R:=clear, PV:=2, Q=>full);',
 'count := pulses.CV;',
 'END_PROGRAM'
].join('\n')
const controller=createST(timing)
const scan=(signal,clear=false)=>controller.scan({signal,clear})
assert.deepEqual(scan(false),{rise:false,fall:false,ready:false,retainPower:false,full:false,count:0,elapsed:0})
assert.deepEqual(scan(true),{rise:true,fall:false,ready:false,retainPower:true,full:false,count:1,elapsed:100})
assert.deepEqual(scan(true),{rise:false,fall:false,ready:true,retainPower:true,full:false,count:1,elapsed:200})
assert.deepEqual(scan(false),{rise:false,fall:true,ready:false,retainPower:true,full:false,count:1,elapsed:0})
assert.equal(scan(false).retainPower,true)
assert.equal(scan(false).retainPower,false)
assert.equal(scan(true).full,true)
assert.equal(scan(true,true).count,0)
assert.equal(scan(true).count,0)
assert.equal(scan(false).fall,true)
assert.equal(scan(true).count,1)

// A failed scan leaves its previous timers, memory, trace and clock intact.
const atomic=createST('VAR_INPUT d : REAL; END_VAR VAR_OUTPUT n : DINT; x : REAL; END_VAR n := n+1; x := 1/d;')
assert.deepEqual(atomic.scan({d:4}),{n:1,x:.25})
const before=atomic.read()
assert.throws(()=>atomic.scan({d:0}),/Division by zero/)
assert.deepEqual(atomic.read(),before)
assert.deepEqual(atomic.scan({d:2}),{n:2,x:.5})
for(const dt of [-1,0,1.5,NaN,60001])assert.throws(()=>atomic.scan({},dt),/milliseconds/)

check('PROGRAM Bad\nVAR x : BOOL; END_VAR\n  x := 1;\nEND_PROGRAM',/Cannot assign/)
const report=lintST('PROGRAM Bad\r\nVAR x : BOOL; END_VAR\r\n  x := missing;\r\nEND_PROGRAM')
assert.equal(report.diagnostics[0].line,3)
assert.equal(report.diagnostics[0].column,8)
assert.equal(report.symbols[0].name,'x')
check('PROGRAM A VAR value : STRING; END_VAR END_PROGRAM',/Unknown type/)
check('PROGRAM A VAR a, A : INT; END_VAR END_PROGRAM',/Duplicate/)
check('PROGRAM A VAR x : INT := 32768; END_VAR END_PROGRAM',/out of range/)
check('VAR x : DINT := 2147483648; END_VAR',/out of range/)
check('VAR x : INT; END_VAR x := 1.5;',/Cannot assign/)
check('VAR x : BOOL; END_VAR IF 4 THEN x := TRUE; END_IF;',/BOOL/)
check('VAR x : BOOL; END_VAR IF FALSE THEN x := badName; END_IF;',/Unknown variable/)
check('VAR x : TIME; END_VAR x:=T#1s2s;',/TIME/)
check('VAR_INPUT x : TIME; END_VAR',/milliseconds/,{x:-1})
check('VAR_INPUT x : DINT; END_VAR x := 1;',/read-only/)
check('VAR_INPUT x : BOOL; END_VAR',/BOOL/,{x:2})
check('VAR_INPUT x : BOOL; END_VAR',/BOOL/,{x:'false'})
check('VAR x : BOOL; END_VAR x := 1;',/Cannot assign/)
check('VAR_INPUT x : BOOL; END_VAR',/VAR_INPUT/,{y:true})
check('VAR t : TON; END_VAR t(pulse := TRUE);',/Unknown input/)
check('VAR t : TON; END_VAR t.Q := FALSE;',/read-only/)
check('VAR t : TON; END_VAR t(IN:=TRUE,IN:=FALSE);',/Duplicate/)
check('VAR t : TON; END_VAR t(IN:=TRUE,PT:=300);',/Cannot assign/)
check('VAR t : TON; END_VAR t(IN:=TRUE,Q=>oops);',/Unknown variable/)
check('VAR t : TON; END_VAR t(IN := TRUE); x:= t.Secret;',/no public member/)
check('CASE 2 OF 1..3: x:=1; 2: x:=0; END_CASE;',/overlapping/)
check('x := unknown;',/Unknown variable/)
check('x := true; x := 1;',/Cannot assign/)
check('x := 1; (* unclosed',/Unclosed/)
check('x := constructor;',/identifier/)
check('x := globalThis.fetch();',/Expected/)
check('FUNCTION_BLOCK A VAR b : B; END_VAR END_FUNCTION_BLOCK FUNCTION_BLOCK B VAR a : A; END_VAR END_FUNCTION_BLOCK',/Recursive/)
check('A := 1;'.repeat(300),/1,024/)
check('PROGRAM A '+' '.repeat(65535)+' END_PROGRAM',/65,536/)
assert.doesNotThrow(()=>parseST('PROGRAM A VAR n : DINT; END_VAR '+'n := 0;'.repeat(1500)+' END_PROGRAM'))
const heavy=['FUNCTION_BLOCK Leaf VAR x:INT; END_VAR '+'x:=1;'.repeat(250)+' END_FUNCTION_BLOCK',
 'PROGRAM Plant VAR item:Leaf; END_VAR '+'item();'.repeat(100)+' END_PROGRAM'].join('\n')
assert.throws(()=>runST(heavy),/Execution limit/)
const manyExpressions='FUNCTION_BLOCK Sum VAR y:DINT; END_VAR y := '+'1+'.repeat(100)+'1; END_FUNCTION_BLOCK '+
 'PROGRAM Plant VAR item:Sum; END_VAR '+'item();'.repeat(510)+' END_PROGRAM'
assert.throws(()=>runST(manyExpressions),/Expression evaluation limit/)

// The same declared FB at two node ids has different retained memory.
const {code,inputs}=stBlockExample()
const graph={version:1,name:'Nested timers',nodes:[
 {id:'seed',command:'flow.set',params:{name:'go',value:inputs.startA},next:'a'},
 {id:'a',command:'flow.st',params:{code,inputs:{startA:'$go'},dtMs:150},as:'left',next:'b'},
 {id:'b',command:'flow.st',params:{code,inputs},as:'right',next:'a'}
]}
const session=new Flow(graph)
await session.step()
await session.step();await session.step()
assert.equal(session.vars.left.motorA,false)
assert.equal(session.vars.right.motorA,false)
await session.step();await session.step()
assert.equal(session.vars.left.motorA,true)
assert.equal(session.vars.right.motorA,false)
await session.step();await session.step()
assert.equal(session.vars.right.motorA,true)
session.stop()
assert.equal(session.st.size,0)
const again=new Flow(graph)
await again.step();await again.step()
assert.equal(again.vars.left.motorA,false)
graph.nodes[1].params.dtMs=0
assert.throws(()=>normalize(graph),/dtMs/)

// Verify the actual per-robot USD payload preserves a long program, mixed
// line endings, Unicode comments and bindings. No motion is executed on load.
const longCode='PROGRAM Demo\r\n(* '+'válvula · presión / θ '.repeat(1900)+' *)\n'+
 'VAR_INPUT sensor:BOOL; pressure:LREAL; END_VAR\n'+
 'VAR_OUTPUT active:BOOL; seen:DINT; END_VAR\n'+
 'active := sensor AND pressure >= 1.5;\nIF active THEN seen := seen + 1; END_IF;\nEND_PROGRAM'
const sensorGraph={version:1,name:'Sensor test',nodes:[
 {id:'sample',command:'signal.read',params:{name:'PLC.valve'},as:'sample',next:'logic'},
 {id:'logic',command:'flow.st',params:{code:longCode,inputs:{sensor:'$sample.value',pressure:'$sample.bar'},dtMs:25},as:'control',next:'sample'}
]}
const attrs=[],robot={userData:{kind:'Xform'}}
writeObjectSettings({robotFlow:sensorGraph},false,attrs)
restoreObjectSettings(robot,{robotFlow:JSON.parse(attrs[0].split(' = ')[1])})
const recovered=robot.userData.robotFlow
assert.equal(recovered.nodes[1].params.code,longCode)
assert.equal(recovered.nodes[1].params.dtMs,25)
let input
const flow=new Flow(recovered,async()=>input)
for(const [value,bar,active,seen] of [[true,1.8,true,1],[0,2,false,1],[1,1.75,true,2],[true,1.25,false,2],[false,2.1,false,2]]){
 input={value,bar}
 await flow.step()
 assert.deepEqual(await flow.step(),{active,seen})
}
assert.equal(flow.st.get('logic').read().timeMs,125)
input={value:null,bar:2.1}
await flow.step()
await assert.rejects(flow.step(),/BOOL/)
assert.equal(flow.st.get('logic').read().cycle,5)
console.log('ST · declarations, CASE, ELSIF, function blocks, timing, counters, diagnostic locations, bounded scans and Flow memory OK')
