// Build the portable offline game. The game reads no files outside this HTML document.
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
const uri=(path,type)=>'data:'+type+';base64,'+fs.readFileSync(path).toString('base64');
const pictures=Object.fromEntries(fs.readdirSync('art')
  .filter(file=>file.endsWith('.webp'))
  .map(file=>[file.slice(0,-5),uri('art/'+file,'image/webp')]));
const css=read('style.css').replace(/url\("(vendor\/[^"]+\.woff2)"\)/g,(_,src)=>'url("'+uri(src,'font/woff2')+'")');
const licenses=fs.readdirSync('vendor').filter(f=>f.endsWith('LICENSE')).map(f=>f+'\n'+read('vendor/'+f)).join('\n\n');
const page=read('index.html')
  .replace('<link rel="preload" href="art/hero.webp" as="image">','')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/<link rel="stylesheet" href="(passengers|card-match|card|toy-room|finale|polish)\.css">/g,(_,name)=>'<style>'+read(name+'.css')+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,path)=>{
    let src=read(path);
    if(path==='atmosphere.js'){
      src='const pictures='+JSON.stringify(pictures)+';\n'+src.replace("'art/'+id+'.webp'",'pictures[id]');
    }
    return '<script>\n'+src.replaceAll('</script','<\\/script')+'\n</script>';
  })
  .replace('</body>',()=>'<script type="text/plain" id="licenses">'+licenses+'</script>\n</body>');
if(page.includes('src="vendor/')||page.includes('src="art/'))throw new Error('External assets in build');
fs.writeFileSync('North Pool Express.html',page);
console.log('North Pool Express by Game Changers AI · '+(Buffer.byteLength(page)/1e6).toFixed(1)+' MB');
