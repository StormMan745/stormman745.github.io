const assert = require('node:assert/strict');

module.exports = async ({page,context,profiles,uid,setAvailable}) => {
    page.setDefaultTimeout(9000);
    await page.emulateMedia({reducedMotion:'reduce'});
    const el = selector => page.locator(selector);
    const render = async (id,slot='profile') => {
        await el('[data-pet-scene="'+slot+'"] canvas[data-model="'+id+'"]').waitFor();
        assert.equal(await el('.pet-scene canvas').count(),1);
    };
    const open = async () => {
        await el('#coverOpen').click();
        await el('#coverModes [aria-controls="dogChoices"]').click();
    };
    const choose = id => el('#dogChoices [data-cat="'+id+'"]').click();
    const save = async () => {
        await el('#coverSave').click();
        await el('#coverDialog').waitFor({state:'hidden'});
    };
    const create = async name => {
        await page.evaluate(()=>openPetForm(true));
        await el('#animalInput').selectOption('🐱');
        await el('#nameInput').fill(name);
        await render('cat:tabby','preview');
    };
    const finish = async () => {
        await el('#savePetButton').click();
        await el('#petPage').waitFor();
        return page.evaluate(()=>{showHome();return getActivePetKey();});
    };
    await create('Луна');
    const breed = el('#breedInput'), model = el('#dogModelInput');
    const ids = await page.evaluate(()=>PetCareCats.models.map(m=>m.id));
    assert(ids.length>=30 && new Set(ids).size===ids.length);
    assert.deepEqual(await page.evaluate(()=>PetCareCats.models.flatMap(m=>m.words.filter(w=>
        PetCareCats.match(w)!==m || !PetCareCats.search(w).includes(m)))),[]);
    assert.equal(await model.locator('option').count(),ids.length+1);
    for(const [name,id] of [['Siamese','siamese'],['Шотландская вислоухая','fold'],
        ['Канадский сфинкс','sphynx'],['Рэгдолл','ragdoll'],['Мейн-кун','maine']]){
        await breed.fill(name);
        await render('cat:'+id,'preview');
    }
    await model.selectOption('calico');
    await render('cat:calico','preview');
    await el('#animalInput').selectOption('🐶');
    assert.equal(await model.inputValue(),'');
    await el('#animalInput').selectOption('🐱');
    assert.equal(await model.inputValue(),'calico');
    const first = await finish();
    await render('cat:calico');
    assert.equal(profiles.get(uid).data.pet.breed,'Мейн-кун');
    await open();
    assert.equal(await el('#dogCount').textContent(),String(ids.length));
    assert.equal(await el('#dogChoices [data-cat]').count(),ids.length+1);
    assert.equal(await el('#dogChoices [data-dog]').count(),0);
    for (const id of ids) {
        await choose(id);
        await render('cat:'+id,'cover');
    }
    for (const width of [320,390,1280]){
        await page.setViewportSize({width,height:width===320?568:844});
        assert(await el('#dogChoices').evaluate(e=>e.clientWidth>=e.scrollWidth-1));
    }
    await el('#dogSearch').fill('рыж');
    await choose('ginger');
    await render('cat:ginger','cover');
    await el('#coverCancel').click();
    await render('cat:calico');
    await open();
    await choose('');
    await save();
    await render('cat:maine');
    await create('Мурзик');
    await breed.fill('Британская');
    const second = await finish();
    await render('cat:british');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    setAvailable(false);
    await context.setOffline(true);
    await open();
    await el('#dogSearch').fill('bengal');
    await choose('bengal');
    await save();
    await render('cat:bengal');
    await page.reload();
    await render('cat:bengal');
    await page.evaluate(async()=>{
        const image = new Image();
        image.src = getComputedStyle(document.querySelector('.hero-pet-scene .cat-portrait')).backgroundImage.split('"')[1];
        await image.decode();
        const {columns,models}=PetCareCats;
        if(image.width!==128*columns || image.height!==128*Math.ceil(models.length/columns))throw Error('Missing cat portraits');
    });
    setAvailable(true);
    await context.setOffline(false);
    await page.evaluate(()=>PetCareSync.flush());
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.equal(profiles.get(uid).data.pet.catModel,'bengal');
    assert.equal(profiles.get(uid).data.pet.breed,'Британская');
    for (const [pet,id] of [[first,'cat:maine'],['pet-one','dog:classic'],[second,'cat:bengal']]) {
        await page.evaluate(key=>switchPet(key),pet);
        await render(id);
    }
    console.log('PASS:',ids.length,'cat models, matching, manual preview, cancel, search, offline reload and sync, three separate pet profiles.');
};
