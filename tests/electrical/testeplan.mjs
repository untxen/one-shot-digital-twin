import assert from 'node:assert/strict'
import {zipSync,strToU8} from 'fflate'
import {parseEplan,readEplan,writeEplan} from '../../src/electrical/eplan-import.js'

const csv='\uFEFFsep=;\r\nNova Cola · conexiones\r\n'+
 'Designación de conexión;Cable;Origen;Borne origen;Destino;Borne destino;Función;Color;Potencial;Sección;Longitud;Ruta XYZ (m)\r\n'+
 'W1;-W03;=S2+HMI-X1;1:2;-S2;A:1;"Marcha; ""L1""\r\nRetorno";BU;+24V;0,75 mm²;1,20 m;[[1,2.1,3],[2,2,3],[-1,0,3]]\r\n'+
 'W2;-W03;@Salida;X1;-S2;A:2;Estado;GN/YE;PE;0,75 mm²;1,20 m;\r\n'
const result=parseEplan(csv)
assert.deepEqual(result.warnings,[])
assert.deepEqual(result.rows[0],{id:'W1',cable:'-W03',source:'=S2+HMI-X1',sourceTerminal:'1:2',target:'-S2',targetTerminal:'A:1',
 description:'Marcha; "L1"\r\nRetorno',color:'BU',potential:'+24V',section:'0,75 mm²',length:'1,20 m',route:[[1,2.1,3],[2,2,3],[-1,0,3]]})
const exported=writeEplan(result.rows)
assert.ok(exported.startsWith('\uFEFF'))
for(const literal of ['-W03','=S2+HMI-X1','+24V','@Salida'])assert.ok(exported.includes("\"'"+literal+'"'))
assert.deepEqual(parseEplan(exported),result)
assert.deepEqual(await readEplan(new File([exported],'Conexiones.csv')),result)
const quoted={...result.rows[0],source:"'=inicial",description:"'Texto"}
assert.deepEqual(parseEplan(writeEplan([quoted])).rows,[quoted])
assert.throws(()=>writeEplan([{...quoted,route:[[1,2,3]]}]),/ruta/)
assert.throws(()=>writeEplan([{...quoted,source:''}]),/origen/)

const english='Source,Target,Connection designation,Cable DT,Name of potential,Connection color / number,Connection: Cross-section / diameter with unit,Connection: Length with unit\n"=X:1, L","=Y:2",W4,K1,L1,BL,0.75 mm²,700 mm'
const en=parseEplan(english).rows[0]
assert.equal(en.source,'=X:1, L')
assert.equal(en.length,'700 mm')
assert.equal(en.cable,'K1')
assert.equal(en.section,'0.75 mm²')
assert.equal(en.potential,'L1')
assert.equal(en.color,'BL')
const de='Quelle\tZiel\tVerbindungsbezeichnung\tVerbindungsfarbe / -nummer\tVerbindungsquerschnitt / -durchmesser\tPotenzialname\tVerbindung: Länge\n-X1:4\t-M1:2\tA1\tBK\t2,5\tN\t3,4'
const decoded=await readEplan(new File([Buffer.from('\uFEFF'+de,'utf16le')],'Leitungen.txt'))
assert.deepEqual(decoded.rows[0],{id:'A1',source:'-X1:4',target:'-M1:2',sourceTerminal:'',targetTerminal:'',description:'',potential:'N',section:'2,5',length:'3,4 m',color:'BK',cable:''})
assert.deepEqual(await readEplan(Buffer.from(de,'utf16le')),decoded)
assert.deepEqual(await readEplan(Buffer.from(de,'latin1')),decoded)
assert.deepEqual(await readEplan(Buffer.from('\uFEFF'+de,'utf16le').swap16()),decoded)
const properties=parseEplan('Source <31019>;<31020>;31011;31004;31002;31009;33000;31000;31003\nA;B;C;D;E;F;G;5;5000 mm').rows[0]
assert.deepEqual(properties,{id:'C',cable:'',source:'A',target:'B',sourceTerminal:'',targetTerminal:'',description:'F',potential:'G',section:'E',length:'5000 mm',color:'D'})
assert.equal(parseEplan('CONNECTION_SOURCE\tCONNECTION_DESTINATION\tCONNECTION_WIRECROSSSECTION_WITH_UNIT\na\tb\t1 mm²').rows[0].section,'1 mm²')

const badRows=parseEplan('Origen;Destino;ID;Ruta XYZ (m)\nA;B;11;\nA;B;11;\nC;D;11;[[0,0,0],[0,0,0]]\nE;F;11-2;[[0,0,0],[0,1e99,1]]\nA;;;')
assert.deepEqual(badRows.rows.map(r=>r.id),['11','11-2','11-2-2'])
assert.equal(badRows.warnings.length,4)
assert.ok(badRows.rows.every(r=>!r.route))
assert.throws(()=>parseEplan('Origen;Destino\nX;"Unclosed'),/comillas/)
assert.throws(()=>parseEplan('Origen;Destino\nX;'),/completas/)
assert.throws(()=>parseEplan('Origen;Cosa\nX;Y'),/31019/)
assert.throws(()=>parseEplan('Origen;Destino\n'+Array.from({length:2001},(_,i)=>'Q;Z'+i).join('\n')),/2.000/)
assert.throws(()=>parseEplan('Origen;Destino\nX;'+'a'.repeat(8193)),/8192/)
for(const ext of ['elk','ZW1','xls','xlsm'])await assert.rejects(readEplan(new File([csv],'p.'+ext)),/Fichero → Exportar/)
await assert.rejects(readEplan({name:'x.csv',size:9*1024**2,arrayBuffer:()=>assert.fail()}),/8 MiB/)

// XLSX fixture with hidden sheet, sparse columns, shared/rich strings,
// literal XML entities, numeric and inline values and formula caches.
const files={
 'xl/workbook.xml':strToU8('<workbook><sheets><sheet r:id="r1" state="hidden"/><sheet r:id="r2"/><sheet r:id="r3"/></sheets></workbook>'),
 'xl/_rels/workbook.xml.rels':strToU8('<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Target="/xl/worksheets/sheet2.xml"/><Relationship Id="r3" Target="worksheets/sheet3.xml"/></Relationships>'),
 'xl/sharedStrings.xml':strToU8('<sst><si><t>Origen</t></si><si><t>Destino</t></si><si><r><t>-M</t></r><r><t>01&amp;A</t></r></si></sst>'),
 'xl/worksheets/sheet1.xml':strToU8('<worksheet><row><c><v>Origen</v></c><c><v>Destino</v></c></row><row><c><v>Oculto</v></c><c><v>Oculto</v></c></row></worksheet>'),
 'xl/worksheets/sheet2.xml':strToU8('<?xml version="1.0"?><x:worksheet><sheetData>'+
  '<row r="2"><c r="B2" t="s"><v>0</v></c><c r="D2" t="s"><v>1</v></c><c r="E2"><v>31000</v></c><c r="F2"><v>33000</v></c></row>'+
  '<row r="3"><c r="B3" t="s"><v>2</v></c><c r="D3" t="inlineStr"><is><t>Q&#49;</t></is></c><c r="E3"><v>2.32</v></c><c r="F3"><f>1+1</f><v>2</v></c></row>'+
  '<row r="4"><c r="B4"><f>EXTERNAL()</f><v>DO_NOT_USE</v></c><c r="D4" t="str"><v>Y</v></c></row></sheetData></x:worksheet>'),
 'xl/worksheets/sheet3.xml':strToU8('<worksheet/>'),
 'xl/externalLinks/externalLink1.xml':strToU8('ignored')
}
const file=(sheet=files['xl/worksheets/sheet2.xml'])=>new File([zipSync({...files,'xl/worksheets/sheet2.xml':sheet})],'Conexiones.xlsx')
const book=await readEplan(file())
assert.equal(book.rows.length,1)
assert.equal(book.rows[0].source,'-M01&A')
assert.equal(book.rows[0].target,'Q1')
assert.equal(book.rows[0].length,'2.32 m')
assert.equal(book.rows[0].potential,'')
assert.ok(book.warnings.some(w=>w.includes('fórmulas')))
assert.ok(book.warnings.some(w=>w.includes('primera hoja')))
await assert.rejects(readEplan(file(strToU8('<!DOCTYPE xml><worksheet/>'))),/XLSX/)
await assert.rejects(readEplan(file(strToU8('<worksheet><row><c t="s"><v>5000</v></c></row></worksheet>'))),/XLSX/)
await assert.rejects(readEplan(file(new Uint8Array(8*1024**2+1))),/XLSX/)
await assert.rejects(readEplan(new File([csv],'invalid.xlsx')),/XLSX/)
console.log('EPLAN · CSV, TSV, TXT, XLSX, ES/DE/EN, identificadores, bornes, rutas 3D, repetidos, límites y reimportación correctos')
