// Each builder returns a pose function. Geometry and paint are generated once per model.
function buildSmallPet({T,pet,group,ball,curve,sculpt,coat,clamp,falloff},kind,s) {
    const sides = [-1,1], milk = 0xfff3d9, ink = 0x251d25;
    const cream = new T.Color(milk), snow = new T.Color(0xfffaf0);
    const pulse = (t,start,duration) => Math.sin(Math.PI*clamp((t-start)/duration))**2;
    const eyes = [];
    function eye(head,side,x,y,z,r,turn,iris) {
        const orbit = group(head,side*x,y,z);
        orbit.rotation.y = side*turn;
        orbit.scale.setScalar(r);
        const lid = group(orbit,0,0,0);
        ball(lid,ink,0,0,0,1.02,1.115,.57);
        ball(lid,iris,0,-.055,.058,.95,1.005,.56);
        const pupil=group(lid,0,0,0);
        eyes.push({lid,pupil});
        ball(pupil,0x15111a,0,.057,.225,.765,.843,.48);
        const shine = ball(pupil,0xffffff,-.288,.388,.64,.224,.222,.083);
        shine.castShadow = shine.receiveShadow = false;
        const gleam=ball(pupil,0xfff9df,.302,-.298,.634,.095);
        gleam.castShadow=gleam.receiveShadow=false;
    }

    function buildMammal() {
        const rabbit = kind==='rabbit', {fur,ear,fluff=1,mane=0,lop} = s;
        const cocoa = new T.Color(s.patch || s.stripe || ear);
        const torso = group(pet,0,0,0), headY = rabbit ? 1.33 : 1.04;
        const head = group(pet,0,headY,.104);
        const ears = [], paws = [];
        pet.scale.setScalar(rabbit ? (lop ? 1.11 : .955) : 1.19);
        const body = sculpt(torso,[
            [-.05,0,0,-.12],[.006,.37,.398,-.12],[.225,.49,.5,-.13],
            [.56,.473,.468,-.068],[.88,.364,.36,.056],[1.14,0,0,.1]
        ],fur,(p,c,u,v)=>{
            c.lerp(cream,clamp((v-.51+.12*Math.cos(p.y*6))*4));
            if (s.belt) c.lerp(snow,clamp((p.y-.39)*9));
            if (s.stripe) c.lerp(cocoa,clamp(-v*2)*falloff(u/.22));
            c.multiplyScalar(.77+.21*Math.sin(p.y*3.1));
        },48,6);
        body.scale.x = rabbit ? .9 : s.round ? 1.24 : 1.14;
        coat(body,.025*fluff);
        const skull = sculpt(head,[
            [-.439,0,0,.078],[-.385,.285,.271,.063],[-.284,.49,.431,.042],
            [-.123,.573,.504,0],[.078,.533,.51,-.008],[.265,.439,.418,-.04],
            [.412,.321,.291,-.059],[.506,.16,.17,-.061],[.531,0,0,-.062]
        ],fur,(p,c,u,v)=>{
            const x=Math.abs(p.x), y=p.y;
            const cheek = falloff((y+.149)/.156);
            if (!rabbit) p.x*=1+.105*cheek;
            if (mane) {
                const r=clamp((.78-v)*4)*mane;
                p.x*=1+r*(.12+.05*Math.sin(30*y+u*5));
                p.y+=r*.112*Math.sin(4*y);
            }
            if (s.stripe) c.lerp(cocoa,.9*falloff(x/.063)*clamp((y-.084)*7+clamp(-v)));
            if (s.patch) c.lerp(cocoa,clamp((x-.394)*11)*cheek*.85);
            if (s.brow) c.lerp(snow,falloff((x-.257)/.14)*falloff((y-.19)/.073)*clamp(v*4));
            if (s.blaze) c.lerp(snow,clamp((.078-.34*y+.014*Math.sin(y*11)-x)*23)*clamp(v*4));
            const bib = rabbit ? -.165 : -.079+.035*Math.cos(8*u);
            c.lerp(cream,clamp((bib-y)*12)*clamp((v-.1)*2));
            const orbit = falloff((x-.263)/.117)*falloff((y-.043)/.112)*clamp(v*4);
            p.z-=.014*orbit;
            c.multiplyScalar(1-.39*orbit-.18*clamp(-y*3));
        },68,6);
        coat(skull,.024*fluff,1.6);
        if(s.tuft || mane) for(const i of [-1,0,1]){
            const wisp = ball(head,fur,.074*i,.461,-.01,.087,.141-.034*Math.abs(i),.109);
            wisp.rotation.z = -.37*i+.13;
        }
        const muzzle = group(head,0,-.102,.477);
        for (const side of sides) {
            eye(head,side,.264,.039,.434,.1,.51,s.iris || 0x713b24);
            const pad=ball(muzzle,milk,side*.075,-.056,.016,.133,.107,.101);
            pad.rotation.z=side*.16;
            curve(muzzle,0x784132,[[0,.002,.109],[0,-.056,.123],[side*.053,-.08,.12],[side*.096,-.066,.116]],.008);
            for (const i of [-1,0,1]) {
                const y = -.067+.036*i;
                curve(muzzle,0xd1ad89,[[side*.142,y,.094],[side*.247,y+i*.02,.101],[side*.42,y+i*.065,.075],[side*.556,y+i*.09-.035,.008]],.005,true).castShadow=false;
            }
            const pivot=group(head,side*(lop ? .39 : rabbit ? .227 : .393),lop ? .253 : .365,-.082);
            ears.push({pivot,side});
            const shape=lop ? [
                [-.735,0,0,.23,.255],[-.672,.123,.078,.23,.26],[-.49,.18,.115,.18,.274],
                [-.205,.171,.118,.123,.249],[.063,.16,.132,.065,.18],[.178,.128,.116,.032,.082],[.202,0,0,0,.04]
            ] : rabbit ? [
                [-.14,0,0],[-.022,.119,.105],[.31,.16,.125],[.618,.16,.124],
                [.785,.118,.103],[.876,.048,.052],[.893,0,0]
            ] : [[-.108,0,0],[-.047,.113,.083],[.072,.174,.107],[.173,.148,.086],[.238,.081,.057],[.259,0,0]];
            const pink=new T.Color(0xf39d97);
            const flap=sculpt(pivot,shape,ear,(p,c,u,v)=>{
                const h = rabbit ? p.y : p.y*3;
                const cup = clamp((v-.44)*4)*clamp(h*7)*clamp((.815-h)*6);
                if (!lop) {
                    p.z-=(rabbit ? .098 : .051)*cup*v;
                    c.lerp(pink,cup);
                } else c.lerp(cocoa,.25*clamp(u*2));
            },32,6);
            flap.scale.x=side;
            flap.scale.y=s.ears || 1;
            coat(flap,.013*fluff);
            const hip=ball(torso,fur,side*(rabbit ? .341:.397),.242,-.118,.224,.292,.333);
            hip.rotation.z=-side*.19;
            const foot=group(pet,side*(rabbit ? .318:.275),.045,.158);
            foot.rotation.y=side*.24;
            ball(foot,rabbit?milk:0xf9bdab,0,.018,0,.153,.115,.284);
            for(const i of [-1,0,1]) ball(foot,rabbit?milk:0xf9bdab,i*.066,-.008,.204,.062,.07,.092);
            const paw=group(torso,side*(rabbit ? .174:.216),rabbit ? .637:.604,.287);
            paws.push({paw,side});
            if(rabbit) {
                ball(paw,s.belt?milk:fur,0,-.206,.048,.118,.324,.126);
                ball(paw,milk,0,-.486,.104,.137,.144,.186);
            } else {
                ball(paw,fur,0,-.067,.095,.134,.167,.122);
                ball(paw,0xffc7b1,-side*.084,-.116,.19,.094,.084,.085);
                for(const i of [-1,0,1]) ball(paw,0xffc7b1,-side*.128,-.123+i*.035,.214,.057,.028,.052);
            }
        }
        sculpt(muzzle,[[-.032,0,0,.104],[-.008,.038,.023,.112],[.029,.064,.036,.102],[.053,.038,.027,.093],[.055,0,0,.091]],0xe17b76);
        if (rabbit) ball(torso,milk,.081,.234,-.599,.181);
        const snack=group(torso,0,.497,.533);
        if (!rabbit) {
            sculpt(snack,[[-.191,0,0],[-.142,.1,.084],[-.049,.132,.111],[.099,.088,.071],[.188,.03,.021],[.205,0,0]],0xa95929,(p,c,u)=>{
                c.lerp(cream,.82*clamp((Math.cos(14*u)-.28)*3));
            });
            snack.rotation.z=-.135;
        }
        return (t,hello,motion)=>{
            const sniff=Math.sin(18*t)*(.32+.68*motion.energy);
            const nibble=rabbit?0:Math.max(hello,motion.energy);
            const look=motion.turn*(1-hello);
            head.rotation.set(.044*Math.sin(t*2.7)+.13*nibble-.13*motion.lift,.245+.37*look,-.044+.185*motion.tilt);
            head.position.y=headY+.017*Math.sin(t*3)-.033*nibble+.05*hello;
            head.rotation.z+=.185*hello;
            torso.scale.y=1+.022*Math.sin(t*3);
            muzzle.position.y=-.102+.009*sniff;
            const lift=.118*nibble+.011*nibble*sniff;
            snack.position.y=.497+lift;
            for(const {paw,side} of paws) if(!rabbit) paw.position.y=.604+lift;
            for(const {pivot,side} of ears) {
                const flick=Math.max(side*motion.flick,hello*(.68+.3*Math.sin(t*9+side)));
                pivot.rotation.z=side*(lop ? .057*flick:rabbit?-.175-.13*flick+.095*look:-.42-.12*flick);
                pivot.rotation.x=.066*Math.sin(t*2+side)+.18*flick;
                pivot.rotation.y=side*(.29+look*.13);
            }
        };
    }

    function buildBird() {
        const parrot = kind==='parrot';
        const torso=group(pet,0,.24,-.05);
        const head=group(pet,0,1.43,.124);
        const wings=[], crest=[], plumage=new T.Color(s.chest), accent=new T.Color(s.accent||milk);
        const bar=new T.Color(s.bar || ink);
        if(s.plump)torso.scale.x=1.09;
        sculpt(torso,[
            [-.134,0,0,-.064],[-.086,.228,.226,-.053],[.068,.398,.424,-.032],
            [.327,.515,.525,.009],[.592,.538,.525,.05],[.848,.45,.436,.105],
            [1.01,.283,.304,.125],[1.098,0,0,.094]
        ],s.body,(p,c,u,v)=>{
            c.lerp(plumage,clamp((v-.14+.28*p.y)*2));
            if(s.bar)c.lerp(bar,clamp(v*4)*falloff((p.y-.638-.069*u*u)/.044));
            if(s.ruff)c.lerp(bar,.4*clamp((p.y-.62)*6)*clamp(Math.sin(p.y*44+Math.sin(17*u))*2));
            if(s.waves)c.lerp(bar,.6*clamp(Math.cos(55*p.y+5*Math.sin(6*u)))*clamp(-v*2));
            c.multiplyScalar(.94-.24*clamp((p.y-.65)*4)+.065*Math.cos(21*p.y+1.5*Math.cos(u*11)));
        },64,7);
        const cap=new T.Color(s.cap || s.body), mask=new T.Color(s.mask||milk);
        sculpt(head,[
            [-.453,0,0,.037],[-.393,.242,.28,.036],[-.244,.453,.437,.01],
            [-.022,.515,.47,0],[.185,.481,.434,-.019],[.364,.363,.321,-.033],
            [.464,.229,.208,-.034],[.502,.11,.103,-.026],[.514,0,0,-.021]
        ],s.face,(p,c,u,v)=>{
            const x=Math.abs(u),y=p.y;
            const crown = y-(s.cap ? .112:.365)+.105*x-.048*v;
            c.lerp(cap,clamp(crown*13+.42));
            if(s.band)c.lerp(bar,.92*falloff((y-.038)/.099)*clamp(x*4));
            if(s.mask)c.lerp(mask,clamp((.69-x)*6)*clamp((y+.333)*10)*clamp(v*4));
            if(s.waves)c.lerp(bar,clamp((x-.69)*7)*clamp(Math.sin(56*y+3*u))*clamp((y+.18)*9)*.85);
            if(s.big)c.lerp(cream,.53*falloff((y-.035)/.177)*clamp(v*3));
            c.multiplyScalar(1-.17*clamp(-y*3));
        },68,7);
        for(const side of sides){
            if (s.big) ball(head,0xfff0ce,side*.286,.027,.366,.128,.139,.042).rotation.y=side*.57;
            eye(head,side,.291,.045,s.big ? .403 : .384,s.plump ? .094:.086,.59,s.iris||0x754028);
            if (s.cheek) ball(head,s.cheek,side*.363,-.111,.31,.095,.086,.036).rotation.y=side*.847;
            if (s.waves) for(let i=0;i<3;i++) ball(head,ink,side*(.14+i*.066),-.299+.017*i,.363-.027*i,.02);
            if (s.big) for(let i=0;i<3;i++){
                const y=-.083-.043*i;
                curve(head,s.body,[[side*.174,y,.427],[side*.253,y+.008,.396],[side*.327,y+.025,.343]],.007);
            }
            const wing=group(torso,side*.424,.795,.017);
            wings.push({wing,side});
            const shoulder=sculpt(wing,[
                [-.839,0,0,-.377],[-.671,.096,.147,-.273],[-.377,.166,.317,-.097],
                [-.095,.184,.324,-.016],[.094,.109,.212,.013],[.176,0,0]
            ],s.wing,(p,c,u,v)=>{
                const y=p.y;
                if(s.waves || s.ruff)c.lerp(cream,.61*clamp(Math.sin(32*y+3*v))*clamp(u*side*3));
                if(s.dots)c.lerp(snow,clamp((Math.cos(y*41)+Math.sin(13*v)-1.21)*3));
                if(s.accent || s.cap)c.lerp(accent,.91*falloff((y+.312-.095*v)/.059));
            },36,7);
            shoulder.scale.x=.94;
            for(let i=0;i<4;i++){
                const f=ball(wing,i===1 && s.accent ? s.accent:s.wing,side*(.056+i*.011),-.433-.043*i,.057-.109*i,.094,.341,.113);
                f.rotation.x=.52+i*.065;
            }
            const foot=group(pet,side*.201,.035,.092);
            ball(foot,0xc17a40,0,.094,0,.059,.148,.061);
            for(let i=-1;i<=1;i++) curve(foot,0xe29d52,[[0,.049,0],[i*.047,.019,.084],[i*.077,-.025,.163],[i*.086,-.043,.184]],.032);
        }
        const beak=group(head,0,-.06,.448);
        if (s.big)beak.scale.setScalar(1.23);
        const tip = new T.Color(s.big?0x171423:0x9d4426);
        sculpt(beak,parrot ? [
            [-.188,0,0,.164],[-.13,.061,.071,.149],[-.026,.129,.135,.087],
            [.057,.116,.103,.057],[.105,.056,.05,.018],[.117,0,0,0]
        ] : [
            [-.061,0,0,.117],[-.046,.102,.127,.072],[.001,.119,.149,.061],
            [.079,.072,.077,.034],[.098,0,0,.012]
        ],s.beak,(p,c,u,v)=>{
            c.lerp(tip,.72*clamp(-p.y*5));
            c.lerp(cream,.32*falloff(u/.26)*clamp(v*2)*clamp(7*p.y));
        },40,4,.4);
        const lower=ball(beak,s.big?ink:0xc96727,0,-.067,.05,.091,.057,.087);
        if(s.waves) ball(beak,0x697abf,0,.081,.109,.082,.041,.046);
        if(s.crest || s.tuft)for(let i=-2;i<=2;i++){
            const root=group(head,i*.062,.419,-.013-.026*Math.abs(i));
            const length=s.crest ? .47-.063*Math.abs(i) : .195-.036*Math.abs(i);
            const plume=ball(root,s.crest||s.face,0,length*.4,0,.067,length*.63,.077);
            plume.rotation.z=-i*.16;
            crest.push(root);
        }
        const train=group(torso,0,.279,-.347);
        for(let i=-2;i<=2;i++){
            const feather=ball(train,s.tail || (i===0?s.body:s.wing),i*.075,0,-.406,.086,.055,parrot ? .552:.45);
            feather.rotation.y=i*-.17;
        }
        pet.scale.setScalar(s.crest ? .945:1.04);
        pet.position.z=.09;
        pet.rotation.y=-.12;
        return (t,hello,motion)=>{
            const chirp=Math.max(hello*(.6+.4*Math.sin(13*t)),motion.chirp);
            const listen=motion.turn*(1-hello);
            const flutter=Math.max(hello,motion.stretch+.33*motion.energy)*(.44+.24*Math.cos(22*t));
            head.position.y=1.43+.021*Math.sin(t*3)+.046*chirp;
            head.rotation.set(.053*Math.sin(t*2.7)-.088*chirp-.13*motion.lift,.202+.64*listen,-.061+.25*motion.tilt);
            lower.position.y=-.067-.041*chirp;
            torso.scale.y=1+.016*Math.sin(t*3);
            for(const {wing,side} of wings)wing.rotation.z=side*(.072+.019*Math.sin(t*3)+flutter);
            for(const plume of crest)plume.rotation.x=-.59+.42*chirp-.196*listen;
            train.rotation.set(-.35+.057*Math.sin(t*2.7)+.18*motion.beat,-.29+.12*Math.sin(t*2)-.13*listen,0);
        };
    }

    function buildTurtle() {
        const dome=(s.dome||1)*(s.aquatic ? .83:1);
        const shell=group(pet,0,.401,-.209);
        const plate=new T.Color(s.plate),rim=new T.Color(s.rim),groove=new T.Color(s.shell);
        // Locate the nearest shield in a staggered lattice on the curved carapace.
        sculpt(shell,[
            [-.123,0,0],[-.086,.61,.695],[.015,.807,.916],[.10,.798,.899],
            [.269,.729,.816],[.475,.583,.656],[.611,.398,.43],[.674,.187,.21],[.693,0,0]
        ],s.shell,(p,c,u,v)=>{
            const a=p.x/.348, b=p.z/.39, row=Math.round(b/.866);
            let d=10, dx=0, dz=0;
            for(let i=row-1;i<=row+1;i++){
                const x=a-i*.5-Math.round(a-i*.5),z=b-.866*i;
                if(x*x+z*z<d){dx=x;dz=z;d=x*x+z*z;}
            }
            const edge=Math.max(Math.abs(dx),.5*Math.abs(dx)+.866*Math.abs(dz));
            const h=clamp((.51-edge)*16);
            p.y+=.035*h*(1-edge);
            c.lerp(plate,h*(.78+.204*Math.cos(23*edge)));
            if(s.star)c.lerp(rim,clamp(Math.cos(Math.atan2(dx,dz)*6)*4-2.25)*h);
            else if(s.spots)c.lerp(groove,.96*clamp((Math.sin(54*p.z)+Math.cos(61*p.x)-.71)*3));
            else c.lerp(rim,.52*h*falloff((edge-.263)/.055));
            if(p.y<.15)c.lerp(groove,clamp((.15-p.y)*11));
        },120,12).scale.y=dome;
        sculpt(shell,[[-.229,0,0],[-.15,.664,.729],[-.042,.824,.919],[.027,.834,.94],[.083,.785,.88],[.091,0,0]],s.rim,(p,c,u,v)=>{
            c.lerp(cream,.81*clamp(-p.y*6));
            c.lerp(groove,.61*clamp(10*Math.cos(24*Math.atan2(u,v))-8.4));
        },120,3);
        const neck=group(pet,0,.568,.404);
        ball(neck,s.skin,0,.024,.18,.251,.223,.384);
        const head=group(neck,0,.16,.431);
        const stripe=new T.Color(s.mark||s.rim);
        sculpt(head,[
            [-.33,0,0,.057],[-.271,.247,.251,.055],[-.162,.395,.427,.035],
            [.043,.421,.438,0],[.212,.361,.367,-.017],[.318,.223,.21,-.019],[.37,0,0]
        ],s.skin,(p,c,u,v)=>{
            c.lerp(cream,clamp((-.115-p.y-.034*u*u)*12));
            if(s.mark){
                const line=p.y+.093+.064*v;
                const band=falloff(line/.022)+falloff((line+.063)/.023);
                c.lerp(rim,.88*clamp((.84-v)*4)*clamp(band));
                c.lerp(stripe,falloff((p.y-.04-.118*v)/.082)*clamp((.57-v)*8));
            } else c.lerp(groove,.32*clamp((Math.cos(31*p.x)+Math.cos(47*p.y)-1.2)*3));
        },72,8);
        const feet=[];
        for(const side of sides){
            eye(head,side,.247,.048,.342,.094,.63,0x985121);
            ball(head,0x49332b,side*.048,-.007,.446,.013,.012,.014);
            for(const front of [true,false]){
                const foot=group(pet,side*(front ? .511:.486),.209,front ? .175:-.592);
                feet.push({side,front,foot});
                const limb=sculpt(foot,[[-.247,0,0,.084],[-.21,.154,.184,.078],[-.067,.182,.251,.043],[.126,.165,.22,-.019],[.219,0,0,-.093]],s.skin,(p,c,u,v)=>{
                    const scales=Math.cos(38*p.y+u*3)+Math.sin(9*Math.atan2(u,v));
                    c.lerp(rim,.55*clamp(scales-1.08));
                },44,5);
                if (s.aquatic) limb.scale.z=1.19;
                for(let i=-1;i<=1;i++)ball(foot,0xf5dca0,.084*i,-.192,.21-.036*Math.abs(i),.038,.052,.09);
            }
        }
        curve(head,0x453531,[[-.154,-.089,.431],[-.085,-.127,.465],[0,-.139,.471],[.085,-.127,.465],[.154,-.089,.431]],.012);
        ball(pet,s.skin,0,.324,-1.092,.107,.079,.186);
        pet.rotation.y=-.408;
        pet.scale.setScalar(1.13);
        return (t,hello,motion)=>{
            const look=motion.turn*(1-hello);
            const peek=motion.energy;
            head.rotation.set(.052*Math.sin(1.89*t)-.065-.14*motion.lift,.522+.32*look,.105*motion.tilt);
            neck.position.z=.404-.132*peek;
            neck.rotation.x=-.14+.068*Math.sin(1.49*t)+.169*peek-hello*(.15+.1*Math.sin(t*8));
            head.rotation.z+=.17*hello;
            for(const {foot,front,side} of feet){
                foot.rotation.y=side*(front ? .78:2.33)+.146*Math.sin(1.9*t)*(front?1:-1);
                foot.rotation.z=-side*.22;
            }
        };
    }

    function buildFish() {
        const body=group(pet,.073,1.061,0), depth=s.depth||1;
        const dark=new T.Color(s.dark), belly=new T.Color(s.belly), edge=new T.Color(s.edge);
        // The sculptor runs along local Y. Rotating the finished surface puts the snout on +X.
        const trunk=sculpt(body,[
            [-.746,0,0],[-.69,.122,.106],[-.494,.246,.177],[-.239,.437,.298],
            [.061,.484,.359],[.342,.395,.304],[.544,.249,.191],[.657,.091,.069],[.678,0,0]
        ],s.body,(p,c,u,v)=>{
            const x=p.y,y=-p.x;
            c.lerp(belly,clamp((-y-.091)*3.16));
            if(s.bands){
                const d=Math.min(Math.abs(x-.303+.123*y),Math.abs(x+.111+.208*Math.cos(6*y)),Math.abs(x+.565));
                c.lerp(dark,.64*clamp((.095-d)*51));
                c.lerp(snow,clamp((.073-d)*67));
            }else if(s.ribbon){
                const stripe=y-.128-.117*Math.sin(x*5);
                c.lerp(dark,clamp((.113-Math.abs(stripe))*36));
                c.lerp(dark,clamp((.071-Math.abs(y+.035))*34)*clamp(-x*5));
            }else if(s.patch){
                c.lerp(dark,clamp((.198-Math.hypot(x-.34,y-.28))*36));
                c.lerp(dark,clamp((.231-Math.hypot(x+.037,y+.07))*22));
                c.lerp(dark,clamp((-x-.317-.068*Math.sin(y*12))*15));
            }else if(s.high){
                c.lerp(dark,.93*clamp(Math.cos(16*x+2*y)*3-1.15));
                c.lerp(edge,clamp((y+.171+x-.58)*7));
            }else c.lerp(dark,clamp((y-.188)*3));
            const scales = Math.cos(47*y+2.18*Math.cos(38*x));
            c.multiplyScalar(.95+.099*scales+.094*y);
            p.x*=depth;
        },60,10);
        trunk.rotation.z=-Math.PI/2;
        const fins=[];
        // A fluted fan tapers into the joint. The wavy rim follows individual fin rays.
        function fan(parent,x,y,z,length,spread,angle,tip,base=s.fin) {
            const pivot=group(parent,x,y,z);
            const fin=sculpt(pivot,[
                [-.08,0,0],[0,.152,.073],[.31,.478,.071],[.69,.816,.061],[.91,1,.038],[1,.946,.01],[1.026,0,0]
            ],base,(p,c,u,v)=>{
                const ray=Math.cos(23*u),t=p.y;
                c.lerp(edge,clamp((t-.72)*4));
                c.multiplyScalar(.91+.14*ray);
                p.z+=.031*ray*t;
                p.y+=t*t*(tip*u*u+.028*ray);
                p.x*=spread;p.y*=length;
            },56,4);
            fin.rotation.z=angle;
            return pivot;
        }
        const caudal=fan(body,-.63,0,0,.416*s.fan,.391*s.fan,Math.PI/2,s.veil?-.17:.59,s.ribbon?s.edge:s.fin);
        const height=s.high ? .672:s.veil ? .607:.365;
        fan(body,-.019,.303*depth,0,height,.227,.86,s.high?-.48:-.24);
        fan(body,-.039,-.294*depth,0,height*.97,.207,Math.PI-.88,-.32);
        for(const side of sides){
            const iris=group(body,.412,.07*depth,.246*side);
            iris.rotation.y=side>0 ? .61:Math.PI-.61;
            ball(iris,milk,0,0,0,.143,.15,.058);
            eye(iris,1,0,0,.036,.101,0,0x714124);
            const fin=fan(body,.168,-.065,.271*side,.289,.144,2.17,.029,s.ribbon?s.edge:s.fin);
            fins.push({fin,side});
            if(s.high)curve(body,milk,[[.212,-.251,side*.158],[.056,-.644,side*.161],[-.184,-.93,side*.23]],.012);
        }
        const mouth=group(body,.628,-.025,0);
        ball(mouth,0xf38f6b,0,.016,0,.061,.041,.092);
        const jaw=ball(mouth,0xe47253,-.01,-.044,0,.053,.039,.079);
        const bubbles=[];
        for(let i=0;i<3;i++){
            const bubble=group(pet,.97,1,0);
            ball(bubble,0x85e2f2,0,0,0,.059);
            ball(bubble,0xffffff,-.01,.028,.046,.017);
            bubbles.push(bubble);
        }
        pet.scale.setScalar(.962);
        return (t,hello,motion)=>{
            const swim=t*4.86+.7*motion.beat;
            body.position.y=1.062+.089*Math.sin(t*1.83)+.143*hello+.116*motion.lift;
            body.position.x=.073+.077*Math.sin(t*1.27)+.09*motion.turn;
            body.rotation.y=-.047+.145*Math.sin(t*2.016)+.36*motion.turn;
            body.rotation.z=.067*Math.sin(t*1.35)+.19*hello*Math.sin(t*5)+.095*motion.lift;
            caudal.rotation.y=(.46+.18*motion.energy)*Math.sin(swim)+.24*hello*Math.sin(t*11);
            for(const {fin,side} of fins)fin.rotation.y=side*(.56+.31*Math.sin(swim+.84));
            jaw.position.y=-.044-.023*pulse(t%2,.34,.6);
            bubbles.forEach((bubble,i)=>{
                const rise=(t*.267+i/3+.046)%1;
                bubble.position.set(.873+.047*Math.sin(10*rise)+rise*.071+.08*motion.turn*(1-rise),
                    1.081+rise*1.063+.15*motion.lift*(1-rise),-.24*motion.turn*(1-rise));
                bubble.scale.setScalar((.321+.93*rise)*clamp((1-rise)*6));
            });
        };
    }

    function buildCrocodile() {
        pet.position.x=-.075;
        const pine=0x27826c, jade=0x46b786, mint=0x9fe48e, butter=0xfff3d9;
        const {look='frost',mink=0x834638,trim:ivory=0xfff1de,wool=0x406ccb,knit=0x699ef7}=s;
        const sable=0x542c2a, ice=0xe6faff, lab=look==='labrador';
        const light=new T.Color(s.light || 0xbf7661), moss=new T.Color(mint), accent=new T.Color(knit);
        const body=group(pet,0,0,-.08);
        const head=group(body,0,1.505,.012);
        const tint=(p,c,u,v)=>c.lerp(moss,.13+.27*Math.max(0,v)+.12*Math.max(0,p.y));
        // Tapered cross sections follow the spine through the rounded tail tip.
        const tail=group(pet,.05,.27,-.32);
        const path=new T.CatmullRomCurve3([[0,0,0],[.17,-.08,-.28],[.51,-.14,-.38],
            [.83,-.16,-.28],[.982,-.064,-.04],[1.062,.087,.075],[1.077,.244,.09]].map(v=>new T.Vector3(...v)));
        const tailSkin=sculpt(tail,[[0,0,0],[.05,.26,.23],[.28,.197,.18],[.57,.14,.131],
            [.82,.08,.08],[.96,.038,.045],[1,0,0]],jade,(p,c,u,v)=>{
            const pos=path.getPoint(p.y), tangent=path.getTangent(p.y);
            const outward=new T.Vector3(tangent.z,0,-tangent.x).normalize();
            const up=new T.Vector3().crossVectors(tangent,outward);
            const width=p.x, height=p.z;
            p.copy(pos.addScaledVector(outward,-width).addScaledVector(up,height));
            c.lerp(moss,clamp(-v*.95));
        },24,7,.54);
        tailSkin.name='curled-tail';
        for(let i=0;i<8;i++){
            const t=.18+i*.102, point=path.getPoint(t), r=.099*(1-t)+.017;
            const crest=sculpt(tail,[[-r,0,0],[-.32*r,r,r],[.38*r,.76*r,.72*r],
                [1.12*r,.31*r,.37*r],[1.23*r,0,0]],pine,null,12,2);
            crest.position.set(point.x,point.y+.218*(1-t)+.013,point.z);
            crest.rotation.z=.38;
        }
        // A plush coat with vertical fur locks, a turned hem and a pair of lapels.
        const fur=(p,c,u,v)=>{
            const streak=Math.cos(19*Math.atan2(u,v)+p.y*1.6);
            c.lerp(light,.13+.12*streak+.1*v).multiplyScalar(.92+.055*Math.sin(p.y*40+u*5));
            if(s.plaid) c.multiplyScalar(.62+.19*Math.cos(p.y*37)+.19*Math.cos(16*Math.atan2(u,v)));
            if(look==='sailor' && p.y<.59) c.lerp(snow,clamp(2*Math.cos(p.y*58)));
            if(look==='dj') c.lerp(accent,.7*falloff((p.y-.57-.1*Math.abs(u))/.033));
        };
        function fleece(parent,x,y,z,w,h,d,color=ivory){
            const trim=sculpt(parent,[[-h,0,0],[-h*.78,w*.76,d*.76],[0,w,d],
                [h*.77,w*.76,d*.76],[h,0,0]],color,(p,c,u,v)=>{
                const k=1+.026*Math.sin(13*Math.atan2(u,v)+9*p.y);
                p.x*=k;p.z*=k;c.multiplyScalar(.94+.09*v+.07*Math.sin(35*u+22*p.y));
            },36,4);
            trim.position.set(x,y,z);
            coat(trim,.039);
            return trim;
        }
        const jacket=sculpt(body,[[.273,0,0],[.304,.47,.343],[.395,.544,.418],[.62,.534,.417],
            [.93,.47,.358],[1.119,.454,.31],[1.21,.23,.22],[1.23,0,0]],mink,fur,60,6);
        coat(jacket,.034);
        fleece(body,0,.288,0,.596,.118,.461);
        curve(body,look==='frost' ? sable : wool,[[0,.315,.409],[0,.58,.422],[0,.81,.39],[0,1,.335]],.015);
        ball(body,wool,0,1.124,.122,.41,.191,.329);
        curve(body,knit,[[-.27,1.19,.347],[.04,1.137,.451],[.3,1.176,.328]],.032);
        for(const y of [.505,.713]){
            const z=y<.6?.423:.414;
            ball(body,sable,0,y,z,.092,.092,.029);
            ball(body,wool,0,y,z+.017,.078,.078,.031);
            for(const sign of sides)ball(body,0x1d3255,sign*.026,y,z+.046,.013);
            curve(body,ice,[[-.026,y,z+.048],[0,y,z+.055],[.026,y,z+.048]],.008);
        }
        const arms=[];
        for(const side of sides){
            const foot=group(pet,side*.294,.088,.144);
            foot.rotation.y=side*.19;
            ball(foot,jade,0,0,0,.215,.136,.308);
            for(const i of [-1,0,1]){
                const z=.226-.034*i*i;
                ball(foot,0x6abf78,.103*i,-.028,z,.083,.086,.131);
                ball(foot,butter,.105*i,-.034,z+.108,.037,.031,.051);
            }
            const lapel=fleece(body,side*.264,1.073,.323,.162,.369,.137);
            lapel.rotation.z=-side*.773;
            lapel.rotation.x=-.48;
            fleece(body,side*.325,1.188,-.079,.229,.148,.343).rotation.z=side*.09;
            const arm=group(body,side*.45,.972,.012);
            arms.push(arm);
            const sleeve=sculpt(arm,[[-.467,0,0],[-.42,.19,.19],[-.281,.193,.19],
                [-.03,.187,.178],[.095,.138,.14],[.143,0,0]],look==='panda'?wool:mink,fur,30,4);
            coat(sleeve,.04);
            fleece(arm,0,-.422,0,.212,.113,.211);
            ball(arm,jade,0,-.54,.014,.134,.152,.147);
            for(const i of [-1,0,1])ball(arm,0x72be74,i*.067,-.634+.021*i*i,.066,.049,.091,.063);
            ball(arm,mint,-side*.11,-.543,.103,.057,.086,.058);
        }
        // Accessories are attached to the head and wrist joints, so the pose stays coherent.
        const hat=group(head,0,.393,-.135);
        hat.rotation.set(-.365,0,.206);
        const trims=[];
        function pom(parent,x,y,z,r,color) {
            const pivot=group(parent,x,y,z);
            fleece(pivot,0,r*.73,0,r,r,r,color);
            trims.push(pivot);
        }
        function glint(parent,x,y,z,r,color) {
            for(let i=0;i<3;i++) ball(parent,color,x,y,z,r*.17,r,.012).rotation.z=i*Math.PI/3;
        }
        const stitch=(p,c,u,v)=>{
            const a=Math.atan2(u,v);
            const rib=Math.cos(38*a+.28*Math.sin(52*p.y));
            const k=1+.016*rib;
            p.x*=k;p.z*=k;
            c.multiplyScalar(.94+.114*rib+.023*Math.sin(92*p.y));
        };
        function beanie(){
            sculpt(hat,[[-.063,0,0],[.008,.455,.385],[.151,.472,.399],
                [.292,.374,.337,0,-.047],[.389,.215,.206,-.02,-.124],
                [.423,0,0,-.025,-.18]],wool,stitch,114,6);
            const brim=sculpt(hat,[[-.07,0,0],[-.069,.424,.347],[-.042,.522,.423],
                [.07,.533,.439],[.124,.506,.426],[.137,.457,.398],[.14,0,0]],knit,stitch,114,4);
            coat(brim,.012);
            pom(hat,-.169,.379,.012,.178,ice);
            // A stitched snowflake follows the knit cap as the head tilts.
            const patch=group(hat,.234,.039,.398);
            patch.rotation.y=.432;
            glint(patch,0,0,0,.074,ice);
        }
        function roundCap(color,depth=.34) {
            const crown=sculpt(hat,[[-.081,0,0],[.008,.48,.434],[depth*.49,.485,.42],
                [depth*.86,.336,.324],[depth,0,0]],color,stitch,80,5);
            coat(crown,.012);
        }
        function trapper() {
            hat.rotation.z=.034;
            roundCap(wool,.37);
            for(const side of sides){
                const flap=fleece(head,side*.541,.174,-.046,.117,.354,.266,look==='aviator'?wool:knit);
                flap.rotation.z=side*-.22;
                ball(head,ivory,side*.64,.098,-.034,.058,.176,.173);
            }
            if(look==='earflaps'){
                fleece(hat,0,.131,.333,.504,.179,.156);
                ball(hat,wool,0,.137,.482,.103,.101,.031);
                glint(hat,0,.137,.514,.074,ice);
            } else {
                ball(hat,sable,0,.124,0,.517,.077,.466);
                for(const side of sides){
                    const lens=group(hat,side*.225,.135,.385);
                    lens.rotation.y=side*.38;
                    ball(lens,0x372a30,0,0,0,.222,.187,.091);
                    ball(lens,ivory,0,0,.038,.201,.165,.078);
                    ball(lens,0x14798a,0,0,.062,.17,.138,.074);
                    ball(lens,knit,0,.022,.079,.153,.103,.061);
                    ball(lens,ice,-.064,.058,.135,.017,.05,.009).rotation.z=-.49;
                }
                ball(hat,ivory,0,.118,.433,.061,.039,.037);
            }
        }
        function sailor() {
            hat.rotation.z=-.128;
            const navy=0x203254;
            ball(hat,navy,0,.019,.269,.483,.05,.344);
            sculpt(hat,[[-.065,0,0],[.015,.471,.403],[.148,.506,.422],[.217,.592,.51],
                [.298,.556,.469],[.368,.379,.304],[.39,0,0]],0xfffaf0,null,56,4);
            ball(hat,navy,0,.109,0,.522,.091,.448);
            ball(hat,navy,0,.18,.458,.133,.122,.043);
            curve(hat,ice,[[-.077,.163,.499],[0,.103,.499],[.077,.163,.499]],.014);
            ball(hat,ice,0,.173,.504,.014,.078,.013);
            ball(hat,ice,0,.229,.502,.029);
            ball(hat,ice,0,.193,.501,.046,.01,.01);
        }
        function mushroom() {
            hat.rotation.z=.12;
            ball(hat,butter,0,.068,0,.73,.147,.645);
            sculpt(hat,[[.036,0,0],[.039,.589,.532],[.073,.743,.663],[.138,.719,.65],
                [.316,.562,.524],[.434,.373,.347],[.517,.194,.168],[.535,0,0]],wool,null,56,5,.57);
            for(let i=0;i<9;i++){
                const a=i*Math.PI*2/9;
                const spot=group(hat,.627*Math.sin(a),.233,.567*Math.cos(a));
                spot.rotation.y=a;
                ball(spot,0xfff1d8,0,0,0,i%2?.078:.108,.039,i%2?.094:.127).rotation.x=.84;
            }
            for(let i=0;i<5;i++){
                const a=i*Math.PI*.4+.32;
                const spot=group(hat,.34*Math.sin(a),.446,.311*Math.cos(a));
                spot.rotation.y=a;
                ball(spot,butter,0,0,0,.076,.028,.098).rotation.x=.419;
            }
        }
        function hood() {
            const panda=look==='panda';
            hat.rotation.z=.02;
            roundCap(panda ? 0xfff9f0 : knit,.424);
            fleece(hat,0,.035,0,.522,.087,.445,panda ? 0xfff9f0 : ivory);
            for(const side of sides){
                if(panda){
                    fleece(hat,side*.378,.301,0,.159,.154,.124,wool);
                    ball(hat,wool,side*.164,.212,.374,.084,.096,.043).rotation.z=side*.53;
                    ball(hat,0xffffff,side*.158,.237,.415,.019);
                }else{
                    const ear=group(hat,side*.184,.274,-.049);
                    const shell=group(ear,0,0,0);
                    shell.rotation.z=-side*(side>0?.77:.38);
                    fleece(shell,0,.181,0,.127,.319,.08);
                    ball(shell,knit,0,.188,.072,.062,.219,.026);
                    trims.push(ear);
                    ball(hat,ivory,side*.046,.107,.444,.067,.042,.034).rotation.z=-side*.55;
                }
            }
            ball(hat,wool,0,panda?.13:.105,.46,.05,.031,.028);
        }
        function wizard() {
            hat.rotation.z=.09;
            ball(hat,mink,0,.047,-.051,.674,.082,.611);
            sculpt(hat,[[0,0,0],[.028,.493,.438],[.186,.398,.359],[.372,.284,.265,-.04,-.055],
                [.565,.155,.145,-.079,-.194],[.639,.083,.086,-.086,-.35],[.651,0,0,-.074,-.507]],wool,null,48,5);
            ball(hat,knit,0,.128,0,.446,.065,.406);
            glint(hat,-.462,.615,-.03,.128,ice);
            glint(hat,.151,.288,.27,.078,ice);
            glint(hat,-.14,.42,.202,.048,knit);
            for(const side of sides)glint(body,side*.348,.592,.321,.071,ice);
        }
        function citrus() {
            const fruit=0xff8527;
            ball(hat,fruit,0,.157,0,.552,.267,.488);
            ball(hat,0xffaf39,0,.011,0,.51,.074,.461);
            curve(hat,wool,[[0,.401,0],[.013,.493,-.022],[.044,.558,-.018]],.031);
            for(const side of sides){
                const leaf=ball(hat,side>0?knit:wool,side*.181,.49,.022,.222,.068,.134);
                leaf.rotation.z=side*.364;
                leaf.rotation.x=.39;
            }
            for(let i=0;i<5;i++)ball(hat,0xe9601a,-.25+i*.06,.135+(i%2)*.059,.488-.014*(i-4)**2*.36,.013);
        }
        function headphones() {
            hat.rotation.set(0,0,0);
            const arc=[[-.62,.17,0],[-.512,.495,-.04],[0,.681,-.066],[.512,.495,-.04],[.62,.17,0]];
            curve(head,mink,arc,.074);
            curve(head,knit,arc.map(([x,y,z])=>[x,y,z+.064]),.019);
            for(const side of sides){
                const cup=group(head,side*.598,.16,.008);
                cup.rotation.z=side*.16;
                ball(cup,ivory,0,0,0,.116,.242,.233);
                ball(cup,mink,side*.097,0,0,.092,.218,.204);
                ball(cup,knit,side*.158,0,0,.049,.153,.152);
                ball(cup,mink,side*.177,0,0,.043,.125,.126);
                for(const i of [-1,0,1])ball(cup,knit,side*.218,0,i*.05,.01,i?.039:.078,.012);
            }
        }
        function chef() {
            hat.rotation.z=-.153;
            sculpt(hat,[[-.044,0,0],[.003,.461,.403],[.19,.456,.415],
                [.33,.468,.415],[.381,0,0]],0xfff8eb,stitch,86,4);
            for(let i=0;i<7;i++){
                const a=i*Math.PI*2/7;
                ball(hat,0xfff8eb,.336*Math.sin(a),.339,.284*Math.cos(a),.243,.209+.029*Math.cos(3*a),.215);
            }
            ball(hat,0xfff8eb,0,.391,0,.354,.22,.33);
        }
        const hats={earflaps:trapper,aviator:trapper,sailor,toadstool:mushroom,panda:hood,bunny:hood,
            orange:citrus,dj:headphones,wizard,chef};
        (hats[look] || beanie)();
        if(['wizard','chef','dj','bunny'].includes(look)){
            const prop=group(arms[0],-.032,-.563,.138);
            prop.rotation.z=.71;
            const stick=look==='bunny'?pine:look==='chef'?0xbf6834:look==='dj'?ink:knit;
            ball(prop,stick,0,.097,0,.034,.372,.036);
            if(look==='chef') ball(prop,stick,0,.468,0,.118,.172,.051);
            if(look==='wizard'){
                glint(prop,0,.478,0,.171,ice);
                ball(prop,knit,0,.478,0,.082);
            }
            if(look==='dj'){
                ball(prop,ivory,0,.416,0,.121,.154,.123);
                ball(prop,knit,0,.38,0,.127,.023,.127);
            }
            if(look==='bunny'){
                for(let i=0;i<6;i++)ball(prop,ivory,.107*Math.sin(i*Math.PI/3),.414+.107*Math.cos(i*Math.PI/3),0,.068);
                ball(prop,wool,0,.414,.021,.078);
            }
        }
        function reptileFace(){
            sculpt(head,[[-.353,0,0],[-.325,.352,.32],[-.189,.561,.444],[.022,.608,.485],
                [.263,.521,.414],[.427,.345,.317],[.479,0,0]],jade,tint,44,5,.59);
            for(let i=0;i<3;i++)ball(head,pine,0,.132-i*.083,-.418-i*.017,.065,.091,.092);
            const jaw=group(head,0,-.11,.115);
            const chin=group(jaw,0,0,0);
            chin.rotation.x=Math.PI/2;
            sculpt(chin,[[-.181,0,0],[0,.41,.107,.033],[.23,.447,.116,.071],
                [.444,.412,.098,.081],[.604,.369,.092,.072],[.722,.257,.081,.055],[.799,0,0,.026]],butter,null,36,4,.58);
            ball(jaw,0x592036,0,.022,.399,.399,.087,.367);
            const tongue=group(jaw,0,.023,.564);
            sculpt(tongue,[[-.05,0,0],[-.023,.128,.213,.04],[.012,.151,.225,.046],
                [.04,.107,.188,.038],[.053,0,0,.025]],0xfa828c,p=>{p.y-=1.57*Math.max(0,p.z-.116)**2;},28,4,.42);
            curve(tongue,0xe25873,[[0,.054,.047],[0,.05,.106],[0,.035,.186]],.006);
            const muzzle=group(head,0,0,0);
            muzzle.rotation.x=Math.PI/2;
            sculpt(muzzle,[[.02,0,0],[.195,.524,.179,-.05],[.372,.51,.151,-.013],
                [.536,.441,.136,.013],[.704,.448,.158,.016],[.825,.414,.16,-.016],
                [.894,.339,.142,-.037],[.958,0,0,-.025]],jade,tint,44,5,.56);
            for(const side of sides){
                ball(head,jade,side*.27,.26,.169,.286,.311,.265);
                eye(head,side,.26,.29,.376,.196,.183,0x5daac5);
                const blush=ball(head,0xf39786,side*.486,.033,.316,.104,.051,.035);
                blush.rotation.y=side*.828;
                ball(head,0x83d988,side*.211,.127,.805,.104,.074,.113);
                ball(head,0x23634c,side*.211,.173,.855,.045,.036,.043);
                curve(head,0x245440,[[side*.515,-.047,.315],[side*.491,-.093,.393],
                    [side*.413,-.118,.514],[side*.375,-.101,.617]],.011);
                ball(head,pine,side*.515,-.047,.315,.024);
                for(const [x,y,z,r] of [[.581,.094,.084,.044],[.588,.032,.011,.029],[.55,.122,-.096,.036],
                    [.573,.002,-.112,.024],[.441,.012,.607,.018],[.441,.065,.706,.022]]){
                    ball(head,0x368561,side*x,y,z,r*.55,r,r);
                }
                sculpt(head,[[-.09,0,0],[-.082,.021,.022],[-.037,.044,.04],[.042,.04,.034],
                    [.049,0,0]],0xfff9ef,null,16,3,.42).position.set(side*.29,-.091,.883);
            }
            return (t,breath,hello)=>{
                jaw.rotation.x=.165+.029*breath+.074*hello;
                tongue.rotation.x=.05+.099*Math.sin(t*5.2);
            };
        }
        // A broad retriever muzzle, hinged lower jaw and hanging ears on a crocodile body.
        function labradorFace() {
            const biscuit=0xf0bc77, caramel=0xb36a37, pale=0xffebc3;
            const skull=sculpt(head,[[-.39,0,0,.037],[-.335,.351,.322,.058],[-.169,.535,.447,.031],
                [.071,.569,.49],[.278,.518,.449,-.021],[.463,.346,.322,-.047],[.532,0,0,-.071]],
                biscuit,(p,c,u,v)=>c.lerp(cream,clamp((v-.23)*.51+(.12-p.y)*.65)),54,6);
            coat(skull,.018);
            const ears=[];
            for(const side of sides){
                const ear=group(head,side*.415,.308,-.008);
                ears.push(ear);
                const flap=sculpt(ear,[[-.688,0,0,.173,side*.232],[-.638,.091,.092,.183,side*.226],
                    [-.472,.13,.177,.167,side*.215],[-.266,.138,.212,.12,side*.19],
                    [-.063,.154,.193,.054,side*.133],[.049,.127,.146,.039,side*.065],[.081,0,0,.027]],
                    caramel,(p,c,u,v)=>c.lerp(light,.055*(v+1)).multiplyScalar(.93+p.y*.34+.062*Math.cos(u*11)),32,5);
                coat(flap,.021);
                eye(head,side,.264,.14,.407,.138,.32,0xad6332);
                ball(head,0xf5c580,side*.258,.32,.334,.094,.035,.038).rotation.z=side*.035;
            }
            const mouth=group(head,0,-.15,.326);
            ball(mouth,pale,0,-.091,.211,.284,.138,.244);
            ball(mouth,0x572536,0,-.017,.232,.305,.131,.255);
            const tongue=group(mouth,0,-.04,.347);
            sculpt(tongue,[[-.06,0,0,.066],[-.034,.112,.156,.064],[.016,.134,.18,.061],
                [.048,.093,.149,.06],[.057,0,0,.046]],0xff7c91,p=>{p.y-=2.2*Math.max(0,p.z-.053)**2;},36,4,.46);
            curve(tongue,0xc84864,[[0,.057,.064],[0,.047,.119],[0,.015,.174]],.006);
            ball(head,0xffd798,0,.017,.503,.218,.153,.196);
            for(const side of sides){
                ball(head,pale,side*.14,-.066,.564,.219,.172,.208);
                for(const [x,y,z] of [[.18,-.087,.767],[.244,-.06,.742],[.215,-.129,.745]]) {
                    ball(head,0xb06c49,side*x,y,z,.012);
                }
                curve(head,0x572536,[[side*.287,-.193,.541],[side*.332,-.155,.481],[side*.362,-.095,.373]],.014);
            }
            const nose=sculpt(head,[[-.102,0,0,.754],[-.056,.116,.068,.745],[.024,.173,.104,.736],
                [.081,.149,.083,.716],[.112,0,0,.702]],0x33262b,null,36,5,.36);
            nose.position.y=.045;
            for(const side of sides) ball(head,0x151218,side*.088,.057,.819,.04,.027,.018).rotation.z=side*.3;
            return (t,breath,hello)=>{
                mouth.rotation.x=.24+.08*breath+.066*Math.sin(t*5.7);
                tongue.rotation.x=.09*Math.sin(t*5.7+.6);
                ears.forEach((ear,i)=>{
                    ear.rotation.x=.038*Math.sin(t*3.1+i)+.09*hello;
                    ear.rotation.z=sides[i]*(.043+.04*Math.sin(t*2.7+i)+.09*hello);
                });
            };
        }
        const facePose=lab ? labradorFace() : reptileFace();
        return (t,greeting,motion)=>{
            const breath=Math.sin(t*2.35), glance=.45*Math.sin(t*1.14)+1.2*motion.turn;
            const hello=Math.max(greeting,motion.stretch);
            body.scale.y=1+.01*breath;
            head.rotation.set(.013+.042*breath-.036*hello-.09*motion.lift,.013+.146*glance,.065*Math.sin(t*1.65)+.116*hello+.128*motion.tilt);
            trims.forEach((pivot,i)=>pivot.rotation.z=.16*Math.sin(t*2.7+i)+.32*hello*Math.sin(t*8+i));
            facePose(t,breath,hello);
            if(look==='dj')head.rotation.x+=.105*Math.sin(t*6.8);
            tail.rotation.y=lab ? .218*Math.sin(5.5*t) : .097*Math.sin(2*t);
            arms[0].rotation.set(-.27+.041*glance,0,-.264);
            arms[1].rotation.set(-.37-.27*hello,0,.34+hello*(1.71+.25*Math.sin(t*11)));
        };
    }

    const pose=kind==='crocodile' ? buildCrocodile() : kind==='fish' ? buildFish() : kind==='turtle' ? buildTurtle()
        : kind==='bird' || kind==='parrot' ? buildBird() : buildMammal();
    return (ms,hello,elapsed,motion)=>{
        const t=ms*.001;
        pose(t,hello,motion);
        for(const {lid,pupil} of eyes){
            if(kind!=='fish') lid.scale.y=1-.961*motion.blink;
            pupil.position.x=.086*motion.gaze;
            pupil.position.y=.065*motion.lift;
        }
        if(kind==='crocodile')eyes[1].lid.scale.y*=1-.964*motion.stretch**5;
    };
}
