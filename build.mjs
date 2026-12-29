import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = name => readFileSync(name,'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="(.*?)">/g,(_,file)=>'<style>'+read(file)+'</style>')
  .replace(/<script src="(.*?)"><\/script>/g,(_,file)=>'<script>\n'+read(file).replace(/<\/script/gi,'<\\/script')+'\n</script>');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/index.html',html);
console.log('Standalone HTML:',Buffer.byteLength(html),'bytes');
