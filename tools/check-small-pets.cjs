const assert = require('node:assert/strict');

module.exports = async ({page,context,profiles,uid,setAvailable}) => {
    page.setDefaultTimeout(9500);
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
    const close = async action => {
        await el('#cover'+action).click();
        await el('#coverDialog').waitFor({state:'hidden'});
    };
    const list = await page.evaluate(()=>[...PetCareSmall.values()].map(({kind,animal,models})=>({
        kind,animal,ids:models.map(m=>m.id)
    })));
    assert.equal(list.length,6);
    assert.deepEqual(await page.evaluate(()=>[...PetCareSmall.values()].flatMap(c=>c.models.flatMap(m=>
        m.words.filter(w=>c.match(w)!==m || !c.search(w).includes(m))))),[]);
    const pets = [];
    for (const [index,{kind,animal,ids}] of list.entries()) {
        assert.equal(new Set(ids).size,6);
        const breed=['Голландский','Джунгарик','Лазоревка','Корелла','Индийская звёздчатая','Рыба-клоун'][index];
        const automatic=['dutch','winter','tit','cockatiel','star','clown'][index];
        await page.setViewportSize({width:390,height:844});
        await page.evaluate(()=>openPetForm(true));
        await el('#animalInput').selectOption(animal);
        const model=el('#dogModelInput');
        assert.equal(await model.locator('option').count(),7);
        await render(kind+':'+ids[0],'preview');
        await el('#nameInput').fill('Тест '+index);
        await el('#breedInput').fill(breed);
        await render(kind+':'+automatic,'preview');
        await model.selectOption(ids[4]);
        await render(kind+':'+ids[4],'preview');
        await el('#animalInput').selectOption('🐱');
        await render('cat:tabby','preview');
        await el('#animalInput').selectOption(animal);
        assert.equal(await model.inputValue(),ids[4]);
        await el('#savePetButton').click();
        await el('#petPage').waitFor();
        const key=await page.evaluate(()=>{showHome();return getActivePetKey();});
        pets.push({key,kind,breed,choice:ids[5]});
        await render(kind+':'+ids[4]);
        assert.equal(profiles.get(uid).data.pet.smallPetModel,ids[4]);
        await open();
        const choices = el('#dogChoices');
        assert.equal(await choices.locator('.small-portrait').count(),6);
        for (const id of ids) {
            await choices.locator('button[value="'+id+'"]').click();
            await render(kind+':'+id,'cover');
        }
        for(const [width,height] of [[320,568],[390,844],[1280,790]]){
            await page.setViewportSize({width,height});
            assert(await choices.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
            assert(await el('#coverDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
        }
        await close('Cancel');
        await render(kind+':'+ids[4]);
        await open();
        await choices.locator('button[value=""]').click();
        await close('Save');
        await render(kind+':'+automatic);
        await open();
        await el('#dogSearch').fill(breed);
        assert.equal(await choices.locator('button').first().getAttribute('value'),automatic);
        await el('#dogSearch').fill('');
        await choices.locator('button[value="'+ids[5]+'"]').click();
        if(index===list.length-1){
            await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
            setAvailable(false);
            await context.setOffline(true);
        }
        await close('Save');
        await render(kind+':'+ids[5]);
    }
    await page.reload();
    await render('fish:angel');
    await page.evaluate(async()=>{
        const img=new Image();
        img.src=getComputedStyle(document.querySelector('.hero-pet-scene .small-portrait')).backgroundImage.split('"')[1];
        await img.decode();
        if(img.width!==768||img.height!==768)throw Error('Missing small pet portraits');
    });
    setAvailable(true);
    await context.setOffline(false);
    await page.evaluate(()=>PetCareSync.flush());
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    for (const {key,kind,breed,choice} of pets) {
        const pet=profiles.get(uid).data.pets.find(p=>p.id===key);
        assert.equal(pet.breed,breed);
        assert.equal(pet.smallPetModel,choice);
        await page.evaluate(id=>switchPet(id),key);
        await render(kind+':'+choice);
    }
    await page.evaluate(()=>switchPet('pet-one'));
    await render('dog:classic');
    console.log('PASS: 36 models, all six types, matching, switching and separate choices, search, preview, automatic selection, cancel and offline reload/sync.');
};
