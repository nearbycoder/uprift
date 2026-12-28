import {chromium} from 'playwright';
import {createServer} from 'vite';
import sharp from 'sharp';
import {mkdirSync} from 'node:fs';
const server=await createServer({server:{port:0},logLevel:'error'});
await server.listen();
const browser=await chromium.launch({headless:true,channel:'chromium',args:['--no-sandbox','--ignore-gpu-blocklist','--use-angle=vulkan','--enable-features=Vulkan','--use-vulkan=native','--enable-unsafe-webgpu']});
try{
 const w=+(process.env.WIDTH??1360),h=Math.round(w*9/16);
 const page=await browser.newPage({viewport:{width:w,height:h}});
 page.on('pageerror',e=>console.error(e));page.on('console',c=>{if(!['debug','info','log'].includes(c.type()))console.log(c.type(),c.text().slice(0,200))});
 await page.goto(server.resolvedUrls.local[0]+'play/?q=2&studio');
 await page.waitForFunction(()=>window.lab,undefined,{timeout:45000});
 await page.addStyleTag({content:'#ui,#instruments,.hud{display:none!important}'});
 mkdirSync('build/captures',{recursive:true});
 const list=process.argv.slice(2).length?process.argv.slice(2).map(Number):[-1,12,24,36,48,60,72,84,96,108];
 const frames=[];
 for(const [i,j] of list.entries()){
   await page.evaluate(j=>{const {goto,view}=window.lab;goto(j);view.chase.pitch=0.14},j);
   await page.waitForTimeout(1370);
   const data=await page.screenshot({path:'build/captures/'+j+'.png'});
   console.log(j,await page.evaluate(()=>[lab.view.backend,lab.view.renderer.info.render.triangles,lab.sim.bodies.length]));
   frames.push({input:await sharp(data).resize(450).png().toBuffer(),left:(i%2)*450,top:Math.floor(i/2)*253});
 }
 await sharp({create:{width:900,height:Math.ceil(list.length/2)*253,channels:3,background:'black'}}).composite(frames).jpeg().toFile('build/regions.jpg');
}finally{await browser.close();await server.close()}
