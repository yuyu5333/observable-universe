import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = name => readFileSync(name.split('?')[0],'utf8');
const source = read('index.html');
// The root page is served directly by Pages. Give changed assets distinct
// URLs so a new document never loads the previous release's camera or UI.
if(process.argv.includes('--stamp')){
  const stamped = source.replace(/((?:src|href|data-survey|data-terrain)=")([\w/.-]+\.(?:css|js))(?:\?v=[\da-f]+)?"/g,
    (_,prefix,path) => prefix+path+'?v='+createHash('sha256').update(read(path)).digest('hex').slice(0,12)+'"');
  if(stamped!==source)writeFileSync('index.html',stamped);
}
const html = source
  .replace(/data-map="(catalog\/[\w-]+\/[\w-]+\.(jpg|png))"/g,(_,file,ext)=>
    'data-map="data:image/'+(ext==='jpg'?'jpeg':'png')+';base64,'+readFileSync(file).toString('base64')+'"')
  .replace(/<link rel="stylesheet" href="(.*?)">/g,(_,file)=>'<style>'+read(file)+'</style>')
  .replace(/<script (?:src|data-survey|data-terrain)="(.*?)"><\/script>/g,(_,file)=>'<script>\n'+read(file).replace(/<\/script/gi,'<\\/script')+'\n</script>');
if(/data-map="(?!data:image\/)/.test(html))throw Error('Missing map in the standalone build.');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/index.html',html);
console.log('Standalone HTML:',Buffer.byteLength(html),'bytes');
