// Rebuild the offline picker and WebGL fallback from the real models.
// Run before build-app.cjs when changing the models or their order.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('../.tools/preview/node_modules/playwright');
const root = path.join(__dirname,'..');
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const cats = process.argv.includes('--cats');
const small = process.argv.includes('--small');
const winter = process.argv.includes('--winter');

(async () => {
    const browser = await chromium.launch({executablePath:fs.existsSync(chrome) ? chrome : undefined,
        headless:true, args:['--enable-unsafe-swiftshader']});
    try {
        const page = await browser.newPage({reducedMotion:'reduce'});
        page.on('pageerror',error=>console.error(error));
        await page.setContent('<div data-pet-scene="profile" data-animal="🐶" style="width:384px;height:384px"></div>');
        await page.locator('[data-pet-scene]').evaluate((slot,cats)=>slot.dataset.animal=cats?'🐱':'🐶',cats);
        for (const name of ['assets/vendor/three/three.runtime.min.js','dog-breeds.js','cat-breeds.js','small-pets.js','small-pet-models.js']) {
            await page.addScriptTag({path:path.join(root,name)});
        }
        // Full bodies for small pets, head portraits for cats and dogs.
        const scene = fs.readFileSync(path.join(root,'pet-scene.js'),'utf8')
            .replace('document.currentScript.src', "'http://localhost/'")
            .replace('alpha: true','preserveDrawingBuffer: true, alpha: true')
            .replace('scene.add(floor);','scene.add(floor); floor.visible = false;')
            .replace('const head = group(pet,','torso.visible = false; const head = group(pet,');
        if (winter) await page.evaluate(()=>window.PetCareExperience = {hasWinterPet:()=>true});
        await page.addScriptTag({content:scene});
        const data = await page.evaluate(async ({cats,small,winter}) => {
            const catalog = winter ? PetCareWinter : cats ? PetCareCats : PetCareDogs, size = winter ? 256 : 128;
            const columns = small ? 6 : catalog.columns;
            const models = small ? [...PetCareSmall.values()].flatMap(({models,kind,animal,row})=>
                models.map(m=>({...m,kind,animal,index:row*columns+m.index}))) : catalog.models;
            const slot = document.querySelector('[data-pet-scene]');
            const sheet = document.createElement('canvas'), sample = document.createElement('canvas');
            sheet.width = columns*size;
            sheet.height = Math.ceil(models.length/columns)*size;
            const ctx = sample.getContext('2d',{willReadFrequently:true});
            const frame = () => new Promise(requestAnimationFrame);
            for (const {id,index,animal,kind=cats?'cat':'dog'} of models) {
                if(small || winter) slot.dataset.animal = winter ? catalog.animal : animal;
                slot.dataset[small || winter?'smallPetModel':kind+'Model'] = id;
                const start = performance.now();
                let canvas;
                do {
                    if (performance.now()-start>8000) throw Error('Missing model '+id);
                    await frame();
                    canvas = slot.querySelector('canvas[data-model="'+(winter?catalog.kind:kind)+':'+id+'"]');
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
        },{cats,small,winter});
        if (!data.startsWith('data:image/webp;')) throw Error('WebP encoding unavailable');
        const target = winter ? 'winter-companion' : small ? 'small-pets' : cats ? 'cat-models' : 'dog-models';
        fs.writeFileSync(path.join(root,'assets',target+'.webp'),Buffer.from(data.split(',')[1],'base64'));
    } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
