// Фильтр новых площадок по той же геометрии, которую строит игра.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
import {pathToFileURL} from 'node:url';
const {postroitParkovku,ploshchad}=await import(pathToFileURL(path.join(root,'dist/parkovkaGeometriya.js')));
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const out={};
for(const {cid,lot} of input.lots){
 const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(input.dist,'pavlodar',cid+'.bin'))));
 const r=postroitParkovku(lot,d);
 out[lot.id]={area:r.asfalt.reduce((s,p)=>s+Math.abs(ploshchad(p)),0),visible:r.linii.length,linii:r.linii};
}
process.stdout.write(JSON.stringify(out));
