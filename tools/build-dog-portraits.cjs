// Rebuild the offline picker and WebGL fallback from the real models.
// Run before build-app.cjs when changing the models or their order.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('../.tools/preview/node_modules/playwright');
const root = path.join(__dirname,'..');
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const cats = process.argv.includes('--cats');

(async () => {
    const browser = await chromium.launch({executablePath:fs.existsSync(chrome) ? chrome : undefined,
        headless:true, args:['--enable-unsafe-swiftshader']});
    try {
        const page = await browser.newPage({reducedMotion:'reduce'});
        page.on('pageerror',error=>console.error(error));
        await page.setContent('<div data-pet-scene="profile" data-animal="🐶" style="width:384px;height:384px"></div>');
        await page.locator('[data-pet-scene]').evaluate((slot,cats)=>slot.dataset.animal=cats?'🐱':'🐶',cats);
        for (const name of ['assets/vendor/three/three.runtime.min.js','dog-breeds.js','cat-breeds.js']) {
            await page.addScriptTag({path:path.join(root,name)});
        }
        // Capture the head only, without modifying the production renderer.
        const scene = fs.readFileSync(path.join(root,'pet-scene.js'),'utf8')
            .replace('document.currentScript.src', "'http://localhost/'")
            .replace('alpha: true','preserveDrawingBuffer: true, alpha: true')
            .replace('const head = group(pet,','torso.visible = floor.visible = false; const head = group(pet,');
        await page.addScriptTag({content:scene});
        const data = await page.evaluate(async cats => {
            const {models,columns} = cats ? PetCareCats : PetCareDogs, size = 128;
            const kind = cats ? 'cat' : 'dog';
            const slot = document.querySelector('[data-pet-scene]');
            const sheet = document.createElement('canvas'), sample = document.createElement('canvas');
            sheet.width = columns*size;
            sheet.height = Math.ceil(models.length/columns)*size;
            const ctx = sample.getContext('2d',{willReadFrequently:true});
            const frame = () => new Promise(requestAnimationFrame);
            for (const {id,index} of models) {
                slot.dataset[kind+'Model'] = id;
                const start = performance.now();
                let canvas;
                do {
                    if (performance.now()-start>8000) throw Error('Missing model '+id);
                    await frame();
                    canvas = slot.querySelector('canvas[data-model="'+kind+':'+id+'"]');
                } while (!canvas);
                sample.width = canvas.width;
                sample.height = canvas.height;
                ctx.drawImage(canvas,0,0);
                const {width:w,height:h,data} = ctx.getImageData(0,0,sample.width,sample.height);
                let l=w,t=h,r=0,b=0;
                for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
                    if(data[4*(y*w+x)+3] <= 16) continue;
                    l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y);
                }
                if (r-l<60 || b-t<60 || !t || !l || r===w-1 || b===h-1) throw Error('Empty or clipped model '+id+' '+[l,t,r,b]);
                const extent = Math.max(b-t,r-l)*1.065;
                sheet.getContext('2d').drawImage(sample,(r+l-extent)/2,(b+t-extent)/2,extent,extent,
                    index%columns*size,Math.floor(index/columns)*size,size,size);
            }
            return sheet.toDataURL('image/webp',.88);
        },cats);
        if (!data.startsWith('data:image/webp;')) throw Error('WebP encoding unavailable');
        fs.writeFileSync(path.join(root,cats?'assets/cat-models.webp':'assets/dog-models.webp'),Buffer.from(data.split(',')[1],'base64'));
    } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
