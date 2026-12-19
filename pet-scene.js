// Classic script so animated pets also work when opening index.html directly.
(() => {
const rendererUrl = new URL('./assets/vendor/three/three.runtime.min.js?v=20261218-companions', document.currentScript.src).href;
let rendererPromise;
function loadRenderer() {
    if (window.PetCareThree) return Promise.resolve(window.PetCareThree);
    if (!rendererPromise) rendererPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = rendererUrl;
        script.onload = () => window.PetCareThree ? resolve(window.PetCareThree) : reject(new Error('Renderer unavailable'));
        script.onerror = () => { script.remove(); reject(new Error('Renderer unavailable')); };
        document.head.appendChild(script);
    }).catch(error => { rendererPromise = null; throw error; });
    return rendererPromise;
}
// A single canvas is shared by the visible pet card.
const slots = [...document.querySelectorAll('[data-pet-scene]')];
const coverDialog = document.getElementById('coverDialog');
let enginePromise;
let activeSlot;
let currentAnimal;
let visible = false;
let obscured = false;
let contextLost = false;
let animationId = 0;
let animationGeneration = 0;
let rotation = 0;
let tilt = 0;
let lastFrame = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const kinds = { '🐶': 'dog', '🐕': 'puppy', '🐱': 'cat', '🐰': 'rabbit', '🐹': 'hamster', '🐦': 'bird', '🦜': 'parrot', '🐢': 'turtle', '🐠': 'fish' };

async function createEngine() {
    const T = await loadRenderer();
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 1.7));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.domElement.className = 'pet-scene-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(2.4, 2.15, 5.8);
    camera.zoom = 1.05;
    scene.add(new T.HemisphereLight(0xfffcf0, 0xaab6a1, 2.1));
    const light = new T.DirectionalLight(0xfff4e3, 3.5);
    light.position.set(-3, 7, 5);
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    light.shadow.camera.left = light.shadow.camera.bottom = -3;
    light.shadow.camera.right = light.shadow.camera.top = 3;
    light.shadow.normalBias = 0.035;
    light.shadow.bias = -0.0001;
    light.shadow.radius = 4;
    scene.add(light);
    const rim = new T.DirectionalLight(0xd6e5ff, 2.4);
    rim.position.set(4, 3, -3);
    scene.add(rim);
    const modelRoot = new T.Group();
    scene.add(modelRoot);
    const materials = new Map();
    const geometry = new T.SphereGeometry(1, 22, 16);
    const mat = color => {
        if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.02 }));
        return materials.get(color);
    };
    const mesh = (parent, shape, color, x, y, z, sx = 1, sy = 1, sz = 1) => {
        const item = new T.Mesh(shape, mat(color));
        item.position.set(x, y, z);
        item.scale.set(sx, sy, sz);
        item.castShadow = true;
        item.receiveShadow = true;
        parent.add(item);
        return item;
    };
    const ball = (parent, color, x, y, z, sx, sy = sx, sz = sx) => mesh(parent, geometry, color, x, y, z, sx, sy, sz);
    const curve = (parent, color, points, radius) => mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), 24, radius, 10, false), color, 0, 0, 0);
    const pedestal = mesh(scene, new T.CylinderGeometry(1.06, 1.08, 0.16, 64), 0xf2e5d6, 0, -0.13, 0);
    const rimBase = mesh(scene, new T.CylinderGeometry(1.07, 1.09, 0.065, 64), 0x9b8270, 0, -0.235, 0);
    pedestal.castShadow = rimBase.castShadow = false;
    const floor = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShadowMaterial({ opacity: 0.09 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.275;
    floor.receiveShadow = true;
    scene.add(floor);
    let pet;
    let tail;
    let companion;
    const eye = (parent, x, y, z, scale = 1) => {
        ball(parent, 0x292c2c, x, y, z, 0.065 * scale, 0.09 * scale, 0.047 * scale);
        ball(parent, 0xffffff, x - 0.016 * scale, y + 0.028 * scale, z + 0.038 * scale, 0.021 * scale);
    };
    const muzzle = (head, base, noseColor = 0x382e2a, scale = 1) => {
        ball(head, base, -0.115, -0.14, 0.49, 0.205 * scale, 0.15 * scale, 0.14 * scale);
        ball(head, base, 0.115, -0.14, 0.49, 0.205 * scale, 0.15 * scale, 0.14 * scale);
        ball(head, noseColor, 0, -0.085, 0.614, 0.095, 0.065, 0.057);
        curve(head, 0x624a40, [[0, -0.12, 0.618], [0, -0.21, 0.621], [-0.07, -0.235, 0.606]], 0.012);
        curve(head, 0x624a40, [[0, -0.21, 0.621], [0.07, -0.235, 0.606]], 0.012);
    };
    // Wag around the attachment inside the body, not around the model origin.
    const tailJoint = (parent, x, y, z) => {
        const joint = new T.Group();
        joint.name = 'tail-joint';
        joint.position.set(x, y, z);
        parent.add(joint);
        return joint;
    };
    // A closed grid of rings. Neighboring rings share their vertices, including
    // the seam, so both the coat and the moving tongue have smooth normals.
    function rings(rows, sides, reverse = false) {
        const surface = new T.BufferGeometry();
        const indices = [];
        for (let i = 0; i < rows; i++) {
            for (let j = 0; j < sides; j++) {
                const a = i * sides + j, b = i * sides + (j + 1) % sides;
                indices.push(a, b, a + sides, b, b + sides, a + sides);
            }
        }
        surface.setIndex(reverse ? indices.reverse() : indices);
        for (const name of ['position', 'color']) {
            surface.setAttribute(name, new T.Float32BufferAttribute(new Float32Array((rows + 1) * sides * 3), 3));
        }
        return surface;
    }

    const clamp = t => Math.max(0, Math.min(1, t));
    const falloff = t => Math.exp(-t*t);
    const group = (parent, x, y, z) => {
        const node = new T.Group();
        node.position.set(x, y, z);
        parent.add(node);
        return node;
    };
    function painted(parent, shape, roughness = .88) {
        const key = 'paint:' + roughness;
        if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({vertexColors:true, roughness}));
        const item = new T.Mesh(shape, materials.get(key));
        item.castShadow = item.receiveShadow = true;
        parent.add(item);
        return item;
    }

    // Cross sections run from the bottom up: height, width and depth radii,
    // forward offset, lateral offset. Interpolate the profile between sections.
    function sculpt(parent, sections, color, paint, sides = 32, steps = 3, roughness = .88) {
        const rows = (sections.length - 1) * steps;
        const surface = rings(rows, sides);
        const { position, color: tint } = surface.attributes;
        const base = new T.Color(color), shade = new T.Color(), vertex = new T.Vector3();
        const section = (i, k) => sections[Math.max(0, Math.min(i, sections.length - 1))][k] || 0;
        for (let i = 0; i <= rows; i++) {
            const index = Math.floor(i / steps), t = i / steps - index;
            function sample(k) {
                const a = section(index - 1, k), b = section(index, k);
                const c = section(index + 1, k), d = section(index + 2, k);
                return b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(3*b-3*c+d-a)));
            }
            const y = sample(0), w = Math.max(.0001, sample(1)), h = Math.max(.0001, sample(2));
            const z = sample(3), x = sample(4);
            for (let j = 0; j < sides; j++) {
                const a = 2*Math.PI*j/sides, u = Math.sin(a), v = Math.cos(a);
                vertex.set(x + u*w, y, z + v*h);
                shade.copy(base);
                if (paint) paint(vertex, shade, u, v);
                position.setXYZ(i*sides+j, vertex.x, vertex.y, vertex.z);
                tint.setXYZ(i*sides+j, shade.r, shade.g, shade.b);
            }
        }
        surface.computeVertexNormals();
        return painted(parent, surface, roughness);
    }

    // Short, tapered guard hairs. All strands of a part share one draw call.
    function coat(item, length, spread = 1) {
        if (!length) return;
        const {position, normal, color} = item.geometry.attributes;
        const points = [], normals = [], colors = [];
        let seed = 1341;
        const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
            const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
            const size = length * (.45 + .65*random());
            const dx = (random() - .5)*size, dy = (random() - .5)*size;
            const tx = nz * size * .29, tz = -nx * size * .29;
            const red = color.getX(i), green = color.getY(i), blue = color.getZ(i);
            const value = .79 + .36*random();
            points.push(x+dx+tx, y+dy, z+tz, x+dx-tx, y+dy, z-tz,
                x+dx+size*(nx*.55+x*spread), y+dy+size*(ny*.45-.83), z+size*(nz*.51-.15));
            for (let j = 0; j < 3; j++) {
                normals.push(nx, ny, nz);
                const k = j === 2 ? value*1.14 : value;
                colors.push(red*k, green*k, blue*k);
            }
        }
        const shell = new T.BufferGeometry();
        shell.setAttribute('position', new T.Float32BufferAttribute(points, 3));
        shell.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
        shell.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        const hair = painted(item, shell);
        hair.castShadow = false;
    }

    // The tongue is a flexible volume. A section's upper surface follows
    // the curve normal, so the central groove also bends over the lower lip.
    function makeTongue(parent, cat, tipColor) {
        const rows = 24, sides = 24;
        const surface = rings(rows, sides, true);
        const {position, color} = surface.attributes;
        const root = new T.Color(tipColor ? 0x39263d : 0x792738);
        const tip = new T.Color(tipColor ?? (cat ? 0xe59493 : 0xd86f78));
        const tongue = painted(parent, surface, .34);
        const cross = Array.from({length:sides}, (_, j) => {
            const angle = j * 2*Math.PI/sides;
            const u = Math.sin(angle), v = Math.cos(angle);
            return {u, v, groove:falloff(u/.15)*Math.max(0,v)};
        });
        for (let i = 0; i <= rows; i++) {
            const t = i / rows;
            for (let j = 0; j < sides; j++) {
                const {v, groove} = cross[j];
                const shade = root.clone().lerp(tip, Math.sin(t*Math.PI*.5))
                    .multiplyScalar(1 + .13*v - .32*groove*Math.sin(t*Math.PI));
                color.setXYZ(i*sides+j, shade.r, shade.g, shade.b);
            }
        }
        tongue.frustumCulled = false;
        return (time, phase, lick) => {
            tongue.visible = !cat || lick > .01;
            if (!tongue.visible) return;
            for (let i = 0; i <= rows; i++) {
                const t = i / rows, bend = t*t;
                const wave = Math.sin(phase - t*.92);
                const round = Math.sqrt(1 - clamp((t-.72)/.28)**2);
                const width = (cat ? .053 : .091) * (1 + .12*Math.sin(t*Math.PI)) * round;
                const depth = (cat ? .017 : .031) * (1-.32*t) * round;
                let x, y, z, angle;
                if (cat) {
                    x = .049 * lick * bend;
                    y = -.238 + .181 * lick * bend;
                    z = .475 + .132 * Math.sqrt(lick) * Math.sin(t*1.89);
                    angle = t*2.15;
                } else {
                    x = bend*(.024 + .019*Math.sin(time*2.8) + .008*wave);
                    y = -.253 - .015*t - (.196+.036*wave)*bend + .010*wave;
                    z = .44 + (.345+.016*wave)*Math.sin(t*1.58) - .027*bend*bend;
                    angle = -.07 - 1.68*Math.pow(t,1.42) + .12*bend*wave;
                }
                const cos = Math.cos(angle), sin = Math.sin(angle);
                for (let j = 0; j < sides; j++) {
                    const {u, v, groove} = cross[j];
                    const h = depth*(v - .29*groove*Math.sin(t*Math.PI) + .21*u*u);
                    position.setXYZ(i*sides+j, x + width*u, y + h*cos, z - h*sin);
                }
            }
            position.needsUpdate = true;
            surface.computeVertexNormals();
        };
    }

    const earProfiles = {
        // Height, width, distance from crown to tip
        point:[.45,.184,.105], tall:[.57,.168,.069], small:[.337,.175,.124],
        round:[.50,.217,.219], bat:[.485,.171,.118], fan:[.49,.237,.309], tip:[.36,.184,.114]
    };

    // Carve locks into the existing surfaces, without adding meshes for each curl.
    function curls(p, shade) {
        const wave = Math.sin(p.x*45 + Math.sin(p.z*31))*Math.sin(p.y*44 + p.z*12)
            + .56*Math.cos(p.y*38+p.x*9)*Math.cos(p.z*42);
        p.x *= 1 + .058*wave;
        p.z *= 1 + .064*wave;
        p.y += .011*wave;
        shade.multiplyScalar(.94 + .12*wave);
    }

    function markings(style, p, shade, dark, light) {
        const {x,y,z} = p;
        if (style.merle) {
            const field = Math.sin(24*x + 7*z + Math.cos(y*33)) + Math.cos(20*y + Math.sin(z*30) + x*9);
            shade.lerp(dark,clamp((field-.67)*3));
            shade.lerp(light,clamp((-field-1.04)*2)*.38);
        }
        if (style.brindle) shade.lerp(dark,.64*clamp(Math.sin(55*x + 21*z + 12*y + 2*Math.sin(y*17))*1.6));
        if (style.ticks) shade.lerp(dark,clamp((Math.cos(73*x+z*28)+Math.sin(76*y+x*17)-1.29)*1.9));
    }

    // The head and torso meet at the collar for all leg lengths.

    function buildCompanion(kind, style) {
        const cat = kind === 'cat', puppy = kind === 'puppy';
        const fur = style.fur ?? (cat ? 0x788494 : puppy ? 0xd8aa7a : 0xc18a60);
        const cream = new T.Color(style.cream ?? (cat ? 0xfaf5ef : 0xffebd0));
        const dark = new T.Color(style.dark ?? (cat ? 0x353d50 : 0x643a2d));
        const light = new T.Color(style.light ?? (cat ? 0xb9c6cd : 0xefbd8a));
        const {fluff = 1, spots:spotted, flat:short, points:tan, mask, ruff = 0} = style;
        const tabby = cat && (style.tabby || !style.fur);
        const marmalade = style.calico || style.van ? new T.Color(0xe58432) : null;
        const bibbed = style.whiteV || style.socks;
        const white = bibbed ? new T.Color(0xfffaf1) : null;
        const height = (style.height || 1) * (puppy ? .88 : 1);
        const torso = group(pet, 0, (height-1)*.05, 0);
        torso.scale.set(style.chest || 1, height, style.length || 1);
        // Spots are defined on each curved surface, not floating decals.
        function spots(p, shade, centers) {
            for (const [x,y,z,r] of centers) {
                const d = (p.x-x)**2+(p.y-y)**2+(p.z-z)**2;
                if (d < r*r) shade.lerp(dark,clamp((1-d/(r*r))*5));
            }
        }
        const saddleSpots = [[.31,.53,.27,.11],[-.25,.78,.28,.078],[.09,.61,.39,.066],
            [.4,.64,-.19,.12],[-.39,.56,-.27,.1],[.21,.43,-.58,.12],[-.16,.65,-.48,.082],
            [.02,.29,-.66,.08],[-.29,.21,-.51,.1],[-.08,.82,.41,.057],[.34,.9,.08,.063]];
        const faceSpots = [[-.23,.06,.37,.163],[.32,.27,.23,.073],[.091,.39,.25,.056],
            [.45,-.04,.083,.073],[-.19,.44,-.15,.082],[-.387,.24,-.151,.066],
            [-.24,.16,-.39,.094],[.18,.27,-.38,.088],[.32,-.09,-.29,.066],[-.05,.01,-.454,.086]];
        const eyes = [], ears = [];
        const headHeight = cat ? 1.455 + .98*(height-1) : .974*height + .565 + (puppy ? .04 : 0);
        const sides = [-1, 1];
        const body = sculpt(torso, [
            [-.05,0,0,-.17],[-.016,.31,.36,-.17],[.13,.425,.485,-.16],
            [.35,.46,.54,-.14],[.62,.414,.48,-.076],[.83,.394,.407,.013],
            [1.01,.333,.33,.063],[1.22,.303,.30,.109],[1.36,0,0,.137]
        ], fur, (p, shade, u, v) => {
            const wave = Math.sin(17*p.y + 3*v + 2*Math.sin(5*v));
            if (style.rosettes) {
                const angle = Math.atan2(u,v);
                const dx = Math.sin(angle*7+.7*wave);
                const dy = Math.sin(17*p.y + Math.cos(5*angle));
                const ring = Math.hypot(dx,dy);
                shade.lerp(dark, .88*falloff((ring-.62)/.28)+.28*falloff(ring/.36));
            } else if (style.calico) {
                shade.lerp(marmalade,clamp((.59-Math.hypot(p.x-.34,p.y-.58))*13));
                shade.lerp(dark,clamp((.42-Math.hypot(p.x+.21,p.y-.32))*16));
            } else if (tabby) shade.lerp(dark, .71*clamp((wave-.1)*1.6)*clamp(1-v));
            else shade.lerp(dark, clamp(-v)*.37);
            const bib = .90 - .13*falloff((p.y-.71)/.27) + .038*Math.sin(19*u + wave);
            if (!style.point || style.whiteV) shade.lerp(cream, clamp((v-bib+.23)*6) * clamp(6*(p.y-.13)));
            if (style.saddle) shade.lerp(dark, clamp((.34-v+.13*wave)*5));
            if (spotted) spots(p,shade,saddleSpots);
            markings(style,p,shade,dark,light);
            if (cat && ruff) {
                const mane = ruff*falloff((p.y-.724)/.19);
                p.x *= 1 + .21*mane;
                p.z += .14*mane*v;
                p.y -= .105*mane*clamp(v)*(.9+.1*Math.cos(21*u));
            } else if (ruff) {
                const mane = ruff*falloff((p.y-.715)/.206);
                p.x *= 1+(.29+.059*wave)*mane;
                p.z += .06*mane*v;
            }
            if (style.curls) curls(p,shade);
            if (style.wavy) p.z += .021*wave*clamp(v)*clamp(p.y*2);
            shade.multiplyScalar(.95 - .37*falloff((p.y-.94)/.158) - .31*falloff((p.y-.13)/.13));
        }, style.rosettes ? 108 : spotted ? 84 : 54, spotted || style.rosettes ? 9 : 4);
        body.scale.x = cat ? .85 : 1;
        coat(body, .024*fluff);
        for (const side of sides) {
            const leg = group(torso, side*(cat ? .155 : .213), 0, .314);
            leg.scale.x = cat ? .78 : 1;
            const legSpots = [[.06*side,.42,.105,.052],[-.084*side,.625,.065,.064],[.122*side,.236,0,.052]];
            const thigh = sculpt(torso, [
                [-.047,0,0,-.132],[-.023,.155,.235,-.114],[.082,.238,.322,-.106],
                [.25,.252,.32,-.082],[.433,.205,.25,-.073],[.56,.102,.136,-.087],[.59,0,0,-.09]
            ], fur, (p, shade, u, v) => {
                if (tabby) shade.lerp(dark, .68*clamp(Math.sin(p.y*27+v*1.6)*2));
                else if (style.calico) shade.lerp(side>0 ? marmalade : dark,clamp((p.y+.06*u-.12)*9));
                else shade.lerp(light, .36*clamp(v));
                if (spotted) shade.lerp(dark,clamp((Math.cos(p.y*24 + side)+Math.sin(u*11+v*3)-1.38)*4));
                markings(style,p,shade,dark,light);
                shade.multiplyScalar(.84-.29*clamp(-u*side)+.17*clamp(p.y*3));
            });
            thigh.position.x = side * (cat ? .283 : .36);
            if (cat) thigh.scale.x = .86;
            coat(thigh, .018*fluff);
            const shin = sculpt(leg, [
                [.028,0,0],[.09,.135,.137,.005],[.246,.123,.123],
                [.51,.14,.164,-.031],[.74,.17,.185,-.092],[.896,.115,.119,-.145],[.925,0,0,-.15]
            ], fur, (p, shade, u, v) => {
                if (tabby) shade.lerp(dark, .64*clamp(1.7*Math.sin(p.y*35 + v)));
                if (style.point) shade.lerp(dark,clamp((.77-p.y+.06*u)*2.3));
                if (!style.point || bibbed) shade.lerp(bibbed ? white : cream, clamp((.38-p.y+.035*u)*7) * (cat ? 1 : .82));
                if (spotted) spots(p,shade,legSpots);
                markings(style,p,shade,dark,light);
                p.x += side*(p.y-.3)*.06;
                shade.multiplyScalar(1-.55*clamp((p.y-.68)*5)-.18*clamp(-v));
            }, spotted ? 36 : 24, spotted ? 8 : 4);
            coat(shin, cat ? .018*fluff : .018);
            for (const front of [true,false]) {
                const foot = sculpt(leg, [
                    [-.05,0,0,.117],[-.04,.151,.185,.127],[.028,.187,.213,.113],
                    [.105,.158,.17,.09],[.15,.12,.128,.043],[.168,0,0,.028]
                ], bibbed ? 0xfffaf1 : style.point ? style.dark : style.cream ?? (cat ? 0xfaf5ef : 0xf5d9b7), (p, shade, u, v) => {
                    const toes = falloff((Math.abs(u)-.32)/.069)*clamp(v);
                    p.z -= .023*toes;
                    p.y -= .012*toes;
                    shade.multiplyScalar(.94-.32*toes+.09*v);
                }, 40);
                if (!front) {
                    foot.position.set(side*(cat ? .33 : .234), 0, -.201);
                    foot.scale.set(.92,.94,.87);
                    foot.rotation.y = side*.22;
                }
            }
        }

        // The band sits around the narrower base of the neck.
        const band = group(torso, 0, .974, .061);
        band.scale.x = cat ? .85 : 1;
        const collarColor = style.collar ?? (cat ? 0x8e4351 : 0x29536a);
        const trim = new T.Color(cat ? 0xcf8581 : 0x729ba5);
        sculpt(band, [
            [-.058,.362,.364],[-.047,.375,.374],[.037,.36,.359],[.047,.343,.337]
        ], collarColor, (p, shade) => {
            shade.lerp(trim, .8*falloff((Math.abs(p.y+.005)-.042)/.006));
        }, 40, 6);
        const furDepth = cat ? .09*ruff : 0;
        const tag = group(band, 0, -.135, .382 + furDepth);
        tag.rotation.x = -.108 - 4.7*furDepth;
        ball(tag, 0xbb7941, 0, 0, 0, .089, .089, .023);
        ball(tag, 0xf3c680, 0, 0, .015, .078, .078, .015);
        mesh(tag, new T.TorusGeometry(.026,.008,8,18), 0xc58b51, 0, .085, -.009 - .25*furDepth);
        // A paw in the brass tag stays legible when the model turns.
        for (const [x,y,w,h] of [[0,-.021,.036,.027],[-.038,.017,.013,.017],[0,.036,.014,.018],[.038,.017,.013,.017]]) {
            const pad = ball(tag, 0x754429, x, y, .029, w, h, .005);
            pad.castShadow = false;
            pad.rotation.z = -x*10;
        }
        const head = group(pet, 0, headHeight, .171);
        head.scale.setScalar(puppy ? 1.15 : cat ? 1.086 : 1.064);
        head.scale.x *= style.width || 1;
        const eyeX = cat ? .207 : .215;
        const skull = sculpt(head, cat ? [
            [-.394,0,0,.11],[-.356,.209,.204,.095],[-.249,.407,.362,.033],
            [-.126,.528,.425,0],[.044,.493,.439,-.012],[.237,.419,.377,-.039],
            [.373,.263,.26,-.054],[.428,.127,.123,-.058],[.442,0,0,-.057]
        ] : [
            [-.422,0,0,.041],[-.361,.215,.247,.043],[-.239,.361,.365,.037],
            [-.104,.458,.439,.018],[.053,.476,.455,0],[.188,.455,.442,-.022],
            [.336,.392,.381,-.045],[.445,.259,.256,-.064],[.495,.125,.129,-.061],[.51,0,0,-.059]
        ], fur, (p, shade, u, v) => {
            const x = Math.abs(p.x), y = p.y;
            const socket = falloff((x-eyeX)/.116)*falloff((y-.042)/.105)*clamp(v*2);
            const brow = falloff((x-eyeX)/.137)*falloff((y-.164+.042*u*u)/.062)*clamp(v*2);
            p.z += .035*brow - .015*socket;
            if (cat && style.point) {
                // A colourpoint mask wraps from the nose around both eyes.
                const edge = .368 - Math.hypot(.87*x,y+.037) + .048*Math.cos(14*x);
                shade.lerp(dark,clamp((edge+.085)*5.5)*clamp(v*2));
            }
            if (tabby) {
                const stripe = Math.cos(16*u+3.1*u*Math.sin(13*y)+.49*Math.sin(21*y));
                const crown = clamp((y-.157)*13 + .65*Math.cos(20*u))*clamp(1.13-1.42*Math.abs(u));
                const cheeks = clamp((x-.27)*9) * clamp(6*(.14-y)) * clamp(1+v);
                const bars = Math.cos(46*y + 7*Math.abs(u));
                shade.lerp(dark, .81*Math.max(clamp((stripe-.14)*2.1)*crown, clamp(bars*1.65)*cheeks));
                if (!style.point) shade.lerp(cream, clamp(v*2)*clamp(1.17-4.6*x - 3.8*y));
                shade.lerp(light, (style.point ? .33 : .88)*brow);
            } else if (cat) {
                if (style.calico || style.van) {
                    // Offset the patches on the two sides of the face.
                    const edge = .028+.072*Math.sin(y*11)-.54*y;
                    shade.lerp(marmalade,clamp((p.x-edge)*21)*clamp((y+(style.van ? -.10 : .14))*16));
                    shade.lerp(dark,clamp((-p.x-edge-.053)*19)*clamp((y+(style.van ? -.12 : .07))*17));
                } else if (style.shaded) {
                    shade.lerp(dark,.74*clamp((y-.06)*2+.27*Math.cos(7*u)));
                    shade.lerp(cream,clamp((.14-y-.24*x)*9)*clamp(v*2));
                }
                shade.lerp(light, (style.point ? .2 : .58)*brow);
            } else if (spotted) {
                spots(p, shade, faceSpots);
            } else if (mask || short || tan) {
                markings(style,p,shade,dark,light);
                if (mask) shade.lerp(dark, clamp((.19-y+.11*Math.cos(u*6))*8)*clamp(v*2)+
                    .7*clamp((y-.34)*7)*clamp(.65-v));
                if (short) {
                    shade.lerp(dark,clamp((.26-y-.38*x)*8)*clamp(v*2));
                    p.z += .01*Math.cos(88*y)*falloff((y-.2)/.08)*clamp(v);
                }
                shade.lerp(light,clamp(brow*(tan ? 2 : 1.15)));
                if (tan) shade.lerp(light,clamp(1.7*falloff((y+.15)/.09)*falloff((x-.312)/.08))*clamp(v*2));
            } else if (style.nordic || style.cheeks) {
                const husky = style.nordic;
                const browLine = .14 + .07*falloff((x-.215)/.113) - .17*falloff(x/.087);
                const cheeks = clamp((browLine-y)*28)*clamp((v-.12)*3);
                shade.lerp(cream,husky ? Math.max(cheeks,falloff(x/.047)*clamp(v*2)*clamp((.35-y)*10))
                    : clamp((-.014-y+.11*x)*10)*clamp((v+.3)*2));
                if (husky) shade.lerp(dark,clamp((x-.23)*6)*falloff((y-.062)/.048)*clamp(v*4));
                else shade.lerp(cream,brow);
                p.x *= 1+.115*falloff((y+.132)/.125);
            } else if (style.fur && !style.blaze) {
                markings(style,p,shade,dark,light);
                shade.lerp(light,.66*brow+.44*clamp(.11-y));
                if (style.wavy) p.y += .011*Math.cos(u*17)*clamp((y-.32)*8);
            } else {
                shade.lerp(light, .7*brow);
                shade.lerp(cream, clamp((-y-.023)*4.8)*clamp(v*1.8));
            }
            if (style.whiteV) {
                const blaze = .112 - .72*y - x + .012*Math.cos(26*y);
                shade.lerp(white,clamp(22*blaze)*clamp(2*v));
            }
            if (style.cheek) p.x *= 1 + style.cheek*falloff((y-.02)/.30)*clamp(1.8-2*v);
            if (style.ripple) p.z += .011*Math.sin(y*73+u*5)*clamp(1-v);
            if (!cat && (style.blaze || !style.fur)) {
                const blaze = falloff((p.x-.015*Math.sin(y*12))/(.066+.038*falloff((y-.24)/.09)));
                shade.lerp(cream, (style.blaze ? clamp(2.5*blaze) : .92*blaze)*clamp(2*v)*clamp((.36-y)*6));
            }
            if (style.patch) shade.lerp(dark,clamp((.23-Math.hypot(p.x+.275,y-.118+.026*Math.sin(26*u)))*26)*clamp(3*v));
            if (style.wrinkles) {
                const fold = Math.cos(69*y+23*x*x)*falloff((y-.266)/.113)*clamp(2*v);
                p.z += .017*fold;
                shade.multiplyScalar(.96+.12*fold);
            }
            if (style.bridge) p.z += .078*falloff(x/.159)*falloff((y-.14)/.24)*clamp(2*v);
            if (style.curls && y>.19) {
                const volume = clamp((y-.19)*7);
                p.x *= 1+.21*volume;
                p.z *= 1+.19*volume;
                p.y += .127*volume*clamp((y-.24)*4);
                if (y>.23) curls(p,shade);
            }
            if (cat && (ruff || style.cheek)) {
                const volume = (ruff || .3)*clamp((.88-v)*3);
                const curve = .12*falloff((y-.07)/.27)+.14*falloff((y+.27)/.125);
                p.x *= 1 + volume*curve;
                p.y -= volume*.06*falloff((y+.12)/.19);
                p.z *= 1 + volume*.08;
            } else if (ruff) {
                const volume = ruff*falloff((y+.095)/.287)*clamp((.86-v)*3);
                p.x *= 1+volume*(.216+.04*Math.cos(37*y+v*4));
                p.y -= .04*volume;
                p.z *= 1+.17*volume;
            }
            shade.lerp(dark, .89*socket);
            shade.multiplyScalar(1 - .41*clamp((-y-.235)*6) - .24*clamp((x-.32)*8));
        }, 80, 5);
        coat(skull, (cat ? .021 : .016)*fluff, 1.4);

        if (style.crest) {
            const crown = sculpt(head, [
                [.225,0,0],[.284,.33,.32],[.36,.452,.396],[.473,.413,.363],
                [.573,.284,.265],[.61,.12,.124],[.626,0,0]
            ], style.cream, (p, shade, u, v) => {
                p.x *= .86+.093*Math.sin(v*22+u*7);
                p.y -= .065*Math.sin(u*19)*clamp(v)*clamp((.44-p.y)*6);
                shade.multiplyScalar(.84+.19*clamp((p.y-.27)*4));
            }, 52, 5);
            coat(crown,.041,1.9);
        }
        if (style.topknot) {
            ball(head,style.light,0,.487,0,.133,.154,.13);
            for (const sign of sides) {
                const loop = ball(head,0xc3364b,sign*.074,.47,.167,.083,.05,.043);
                loop.rotation.z = sign*.3;
            }
            ball(head,0xffac76,0,.47,.19,.042);
        }
        const innerEar = new T.Color(mask || short ? 0x844743 : 0xe59a88);
        const eyeSize = style.eyeSize || (cat ? 1 : short ? .985 : .85);
        const upright = !!style.ears;
        const [earHeight,earWidth,earLean] = earProfiles[style.ears] || [];
        for (const side of sides) {
            const eye = group(head, side*eyeX, cat ? .031 : .059, cat ? .348 : .363);

            eye.rotation.y = side*.385;
            eye.rotation.z = side*(cat ? .155 : .034);
            eye.scale.setScalar(eyeSize);
            const liner = 0x21181a;
            ball(eye, liner, 0, .002, 0, .112, .104, .055);
            const iris = (side === 1 && style.secondEye) || style.eyes || (cat ? 0x8ac9b1 : 0xb46a32);
            const ring = cat ? (style.eyes ? new T.Color(iris).multiplyScalar(.42).getHex() : 0x3e7976) : style.eyes ? 0x277495 : 0x6a392a;
            ball(eye, ring, 0, -.006, .014, .099, .093, .05);
            ball(eye, iris, 0, -.024, .023, .087, .069, .042);
            const pupil = group(eye, 0, .006, .034);
            eyes.push({eye, pupil});
            ball(pupil, 0x100d0e, 0, 0, 0, cat ? .059 : .076, .081, .045);
            const gleam = ball(pupil, 0xffffff, -.026, .035, .043, .020, .022, .007);
            gleam.castShadow = gleam.receiveShadow = false;
            ball(pupil, 0xfff9df, .033, -.031, .042, .008);
            const ear = group(head, side*(cat ? .308 : upright ? .305 : .386), cat ? .205 : upright ? .264 : .247, -.059);
            ears.push({ear, side});
            const shape = style.folded ? [
                [-.112,0,0,.252,.132],[-.067,.095,.074,.244,.117],
                [.071,.176,.144,.186,.06],[.196,.148,.118,.128,.018],
                [.264,.072,.062,.105,-.023],[.284,0,0,.097,-.038]
            ] : cat ? [
                [-.104,0,0],[-.045,.203,.15],[.054,.211,.157,.003],
                [.193,.148,.098,.005,.056],[.342,.078,.054,.013,.124],
                [.414,.031,.023,.004,.157],[.427,0,0,.001,.169]
            ] : upright ? [
                [-.13,0,0],[-.045,earWidth*.88,.119],[.051,earWidth,.146,0,.026],
                [.42*earHeight,earWidth*(short ? 1 : .86),.105,-.017,earLean*.58],
                [.74*earHeight,earWidth*(short ? .89 : .54),.069,-.018,earLean*.85],
                [.93*earHeight,earWidth*(short ? .55 : .255),.042,-.011,earLean],
                [earHeight,0,0,0,earLean]
            ] : style.fold ? [
                [-.55,0,0,.356,.025],[-.47,.051,.056,.337,.044],
                [-.26,.105,.094,.279,.075],[-.04,.137,.133,.188,.088],
                [.096,.14,.151,.093,.063],[.162,.097,.118,.049,.015],[.187,0,0,.026,-.013]
            ] : [
                [-.635,0,0,.044,.123],[-.594,.083,.125,.061,.14],
                [-.49,.13,.205,.07,.159],[-.342,.127,.221,.042,.192],
                [-.097,.140,.211,.018,.172],[.065,.139,.166,-.007,.106],
                [.119,.089,.118,-.012,.024],[.137,0,0,-.013,.002]
            ];
            const earTone = style.calico ? (side > 0 ? 0xda712e : style.dark) : style.ear ?? (cat ? style.fur ?? 0x5c697d : 0x955337);
            const flap = sculpt(ear, shape, earTone, (p, shade, u, v) => {
                if (upright) {
                    const h = p.y/earHeight;
                    const cup = clamp((v-.51)*4)*clamp((.92-h)*9)*clamp(7*h);
                    p.z -= .113*cup*v;
                    shade.lerp(cream,clamp((v-.26)*5)*clamp(1-h)*.75);
                    shade.lerp(innerEar,cup*.86);
                    shade.lerp(dark,clamp((h-.7)*2));
                    if (style.ears === 'tip') {
                        const tip = clamp((h-.56)*2.3);
                        p.z += tip*.18;
                        p.y -= tip*tip*.24;
                    }
                    if (style.fringe) {
                        const wisps = clamp(u*3)*(.5+.5*Math.cos(p.y*64+v*3));
                        p.x += wisps*.07;
                        p.y -= wisps*.086;
                    }
                } else if (style.folded) {
                    shade.lerp(dark,.68*clamp((.11-p.y)*6));
                    shade.lerp(light,.51*clamp(v)*falloff((p.y-.18)/.06));
                } else if (cat) {
                    const cup = clamp((v-.32)*2.5)*clamp((.386-p.y)*9)*clamp(8*p.y+.45);
                    p.z -= .127*cup*v;
                    shade.lerp(light, (style.point || style.calico || style.van ? .18 : .79)*clamp(v*1.3));
                    shade.lerp(innerEar, clamp(cup*1.44));
                    shade.lerp(dark, clamp((p.y-.318)*8));
                } else {
                    if (!style.fold) p.x -= .051*falloff((v-.45)/.29)*clamp(u*3);
                    if (style.wavy) p.x += .031*Math.sin(p.y*29+v*5)*clamp(-p.y*4);
                    if (style.curls) {
                        p.x += .04*u;
                        p.z *= 1.21;
                        curls(p,shade);
                    }
                    if (spotted && side===1) shade.lerp(cream,clamp(2*Math.sin(16*p.y+u*4)));
                    shade.lerp(dark, .39*clamp(.24-p.y) + .47*clamp(-u));
                    shade.lerp(light, .23*clamp((p.y+.22)*3));
                }
            }, 36, 4);
            flap.scale.x = side*(style.wideEars || 1);
            flap.scale.y = style.flap || 1;
            coat(flap,.016*fluff);
            if (style.lynx) {
                // Tufts share the ear pivot, including its listening animation.
                for (const i of [-1,0,1]) {
                    const tuft = ball(flap,style.dark,.167+i*.017,.434-.018*Math.abs(i),0,.012,.104-.022*Math.abs(i),.01);
                    tuft.rotation.z = -.37-i*.2;
                }
            }
            if (style.brows) {
                const tuft = sculpt(head, [
                    [-.04,0,0],[-.021,.114,.048],[.016,.138,.064],[.053,.091,.042],[.069,0,0]
                ], style.light, (p,shade,u) => {
                    p.y -= .061*u*u+.011*Math.sin(u*14);
                    p.z -= .058*side*u;
                }, 24, 3);
                tuft.position.set(side*.226,.219,.348);
                coat(tuft,.035);
            }
        }

        // Move nose, lips, jaw pivot and animated tongue as a unit.
        const face = group(head, 0, 0, .35*(1-(style.muzzle || 1)));
        face.scale.z = style.muzzle || 1;
        face.scale.x = style.narrow ? .815 : short || style.wrinkles ? 1.12 : 1;
        const snout = group(face, 0, 0, 0);
        const jaw = group(face, 0, -.17, .211);
        if (cat) {
            ball(jaw, style.cream ?? 0xf4eeeb, 0, -.093, .196, .172, .093, .104);
            ball(jaw, 0x462928, 0, -.04, .274, .085, .029, .028);
            sculpt(snout, [
                [-.256,0,0,.433],[-.224,.156,.086,.438],[-.168,.238,.115,.427],
                [-.098,.213,.115,.411],[-.017,.11,.073,.386],[.127,0,0,.335]
            ], style.cream ?? 0xfaf5ef, (p, shade, u, v) => {
                p.z -= .022*falloff(u/.2)*clamp(v);
                shade.lerp(style.point && !style.whiteV ? dark : light, clamp((p.y+.139)*6));
            }, 48);
            for (const side of sides) {
                curve(snout, 0x775039, [[0,-.122,.527],[0,-.188,.532],[side*.068,-.217,.528],[side*.126,-.202,.511]],.007);
                for (let i = -1; i <= 1; i++) {
                    const h = -.162 + .033*i;
                    curve(snout, 0xf5ebd6, [[side*(.139+.016*i),h,.498],[side*.33,h+.025*i,.543],[side*.537,h+.052*i-.01,.505],[side*.688,h+.08*i-.06,.444]],.0042).castShadow = false;
                }
            }
        } else {
            // The smile recedes into the cheeks. The jaw pivots at the rear
            // of the muzzle and supports the tongue at its point of emergence.
            sculpt(jaw,[
                [-.267,0,0,.217],[-.245,.138,.152,.19],[-.192,.197,.191,.192],
                [-.159,.17,.19,.175],[-.116,.151,.164,.149],[-.09,0,0,.17]
            ], mask || short ? 0x463436 : style.cream ?? 0xfadcbf, (p, shade, u) => {
                p.y += .042*u*u;
                p.z -= .028*u*u;
                shade.multiplyScalar(.77);
            });
            sculpt(jaw,[
                [-.192,0,0,.201],[-.167,.148,.176,.242],[-.124,.172,.181,.235],
                [-.038,.208,.213,.228],[.014,.236,.127,.186],[.046,0,0,.158]
            ], 0x401920, (p, shade, u, v) => {
                p.y += .059*u*u;
                p.z -= .036*u*u;
                shade.multiplyScalar(.62+clamp(-6*p.y)*.65);
            });
            sculpt(snout, [
                [-.262,0,0,.523],[-.239,.153,.127,.526],[-.202,.239,.181,.506],
                [-.127,.263,.211,.482],[-.054,.211,.219,.463],[.022,.135,.173,.421],
                [.102,.108,.103,.38],[.17,0,0,.339]
            ], mask || short ? 0x443437 : style.cream ?? 0xf6d8b8, (p, shade, u, v) => {
                p.z -= .015*falloff(u/.17)*clamp(v);
                p.y += .03*falloff(u/.22)*clamp(-p.y*6);
                p.y += .042*u*u*clamp(-p.y*7);
                p.z -= .026*Math.pow(u,4);
                if (!mask && !short && !spotted) shade.lerp(light, clamp((p.y+.144)*6.5)*clamp(Math.abs(u)*1.6));
                if (tan) shade.lerp(dark,clamp((p.y+.114)*13));
                if (spotted) shade.lerp(dark,clamp((.05-Math.hypot(p.x-.15,p.y+.134))*62));
                shade.lerp(dark, .42*clamp((-p.y-.199)*24)*clamp(1.1-v));
            }, 56, 4);
            curve(snout, 0x573025, [[0,-.113,.678],[0,-.171,.674],[0,-.21,.646],[0,-.236,.586]],.009);
            for (const side of sides) {
                if (style.beard) {
                    const whiskers = sculpt(snout, [
                        [-.35,0,0,.463,.278],[-.306,.083,.072,.46,.257],
                        [-.203,.132,.093,.48,.225],[-.095,.133,.086,.467,.19],
                        [-.03,.095,.073,.424,.163],[.013,0,0,.405,.148]
                    ],style.cream,(p,shade,u,v) => {
                        p.y *= style.beard;
                        p.y += .041*Math.sin(u*14)*clamp(-p.y*4);
                        p.z -= .065*u;
                        shade.multiplyScalar(.94+.09*v+.09*Math.sin(u*18));
                    },32,4);
                    whiskers.scale.x = side;
                    coat(whiskers,.035);
                }
                curve(snout, 0x452224, [[side*.11,-.236,.596],[side*.182,-.211,.573],[side*.235,-.173,.55],[side*.254,-.162,.491]],.011);
                for (const [x,y,z] of [[.105,-.161,.669],[.157,-.139,.648],[.15,-.178,.631]]) {
                    ball(snout,0xb67945,side*x,y,z,.009);
                }
            }
        }
        const nose = group(snout, 0, cat ? -.095 : -.066, cat ? .526 : .688);
        if (cat) nose.scale.set(.52,.49,.5);
        sculpt(nose, [
            [-.077,0,0,.014],[-.059,.052,.05,.016],[-.016,.106,.073,.013],
            [.03,.12,.074],[.065,.089,.055,-.005],[.076,0,0,-.013]
        ], cat ? style.nose ?? 0xc76c68 : 0x241d1c, (p, shade, u, v) => {
            const nostril = falloff((Math.abs(u)-.63)/.21)*falloff(p.y/.027)*clamp(v*3);
            p.z -= .024*nostril;
            shade.multiplyScalar(1-.94*nostril+clamp(p.y*18)*.37);
        }, 40, 4, .39);
        for (const side of sides) {
            const pit = ball(nose, cat ? 0x863934 : 0x100b0b, side*.066, -.006, .059, .027, .019, .011);
            pit.rotation.z = side*.41;
            pit.rotation.y = side*.55;
        }
        const tongue = makeTongue(face, cat, style.tongue);

        const path = new T.CatmullRomCurve3((style.bobtail ? [
            [0,0,0],[.28,.01,-.11],[.47,.113,-.084],[.48,.24,-.05]
        ] : style.plumed ? [
            [0,0,0],[.30,.008,-.15],[.565,.20,-.11],[.66,.47,.03],[.61,.71,.105],[.525,.837,.135]
        ] : cat ? [
            [0,0,0],[.31,-.038,-.18],[.556,.154,-.148],[.671,.547,.031],[.62,.782,.088],[.48,.813,.137]
        ] : style.curl ? [
            [0,0,0],[.344,.092,-.243],[.604,.39,-.214],[.664,.69,-.092],[.485,.84,.019],[.31,.718,.044],[.367,.598,.049]
        ] : short ? [
            [0,0,0],[.074,.039,-.188],[.144,.088,-.246],[.132,.153,-.239]
        ] : tan || mask ? [
            [0,0,0],[.362,-.06,-.279],[.706,-.117,-.194],[.868,-.047,.041],[.895,.157,.257]
        ] : [
            [0,0,0],[.284,.029,-.215],[.56,.183,-.205],[.745,.458,-.079],[.782,.702,.068]
        ]).map(p => new T.Vector3(...p)));
        tail = tailJoint(torso, .142, .258, -.399);
        const steps = 52, radial = 14;
        const tube = new T.TubeGeometry(path, steps, 1, radial);
        const coords = tube.attributes.position;
        const tint = new T.Float32BufferAttribute(new Float32Array(coords.count*3), 3);
        tube.setAttribute('color',tint);
        const color = new T.Color();
        for (let i = 0; i <= steps; i++) {
            const t = i/steps, center = path.getPointAt(t);
            const catRadius = (style.plumed ? .065+.07*Math.sin(t*Math.PI) : .105-.032*t)*(style.tail || 1);
            const radius = (cat ? catRadius : (style.tail || 1)*(.104+.035*Math.sin(t*Math.PI)-.062*t)) *
                Math.sqrt(1-clamp((t-.916)/.084)**2);
            color.set(fur);
            if (style.van) color.copy(marmalade).lerp(dark,clamp(2*Math.cos(t*28))*.7);
            else if (style.calico) color.copy(t<.51 ? marmalade : dark).lerp(cream,clamp((t-.86)*16));
            else if (style.point) color.lerp(dark,clamp(t*6));
            else if (tabby) color.lerp(dark, Math.max(clamp((t-.886)*33),clamp(2*Math.cos(t*38))*.91));
            else if (cat) color.lerp(dark,(style.shaded ? 1 : .25)*clamp((t-.65)*4));
            else if (mask || tan) color.lerp(dark,clamp(t*2));
            else if (spotted) color.lerp(dark,clamp(Math.sin(t*23)*2));
            else color.lerp(cream, clamp((t-.42)*(style.blaze ? 8 : 1.65)));
            for (let j = 0; j <= radial; j++) {
                const n = i*(radial+1)+j;
                coords.setXYZ(n, center.x+(coords.getX(n)-center.x)*radius,
                    center.y+(coords.getY(n)-center.y)*radius, center.z+(coords.getZ(n)-center.z)*radius);
                tint.setXYZ(n,color.r,color.g,color.b);
            }
        }
        tube.computeVertexNormals();
        coat(painted(tail, tube), (cat ? .017 : .029)*fluff, .17);

        // Independent, overlapping gestures keep breathing, looking around and
        // blinking on different rhythms. No geometry is allocated while moving.
        const pulse = (t, start, duration) => Math.sin(Math.PI*clamp((t-start)/duration))**2;
        companion = time => {
            const t = time/1000*(style.speed || 1)*(puppy ? 1.13 : 1);
            const breath = Math.sin(t*(cat ? 2.24 : 2.71));
            const phase = t*9.1 + .83*Math.sin(t*1.85);
            const pant = Math.sin(phase);
            const lick = cat ? pulse(t%8.6, 2.1, .77) : 0;
            const listen = cat ? pulse(t%10.5, 1, 2.41) - .67*pulse(t%10.5, 5.2, 2.3)
                : pulse(t%10.5, 3.2, 2.81) - .61*pulse(t%10.5, 7.31, 2.75);
            const blink = Math.max(pulse(t%8.6, cat ? 2.23 : 1.62, cat ? .46 : .22),
                pulse(t%8.6, 6.35, cat ? .38 : .24), .73*pulse(t%8.6, 6.72, .19));
            body.scale.y = 1+.013*breath;
            body.scale.z = 1+.019*breath;
            tag.rotation.z = .09*listen+.04*breath;
            head.position.y = headHeight + .014*breath + (cat ? 0 : .005*pant);
            head.rotation.set(-.101+.02*breath-.058*listen-.084*lick,
                .251+.095*Math.sin(t*.92)+.14*listen, (cat ? .042 : -.042)+.036*Math.sin(t*1.28)-.153*listen);
            for (const {eye, pupil} of eyes) {
                eye.scale.y = eyeSize*(1-.96*blink);
                eye.position.y = (cat ? .031 : .059) - blink*.015;
                pupil.position.x = .006*Math.sin(t*1.86) + .008*listen;
                pupil.visible = blink < .82;
            }
            for (const {ear, side} of ears) {
                const twitch = pulse(t%5.9, side > 0 ? 1.2 : 4.7, .39);
                ear.rotation.z = side*(cat || upright ? -.059-.191*twitch : .04+.093*twitch+.022*pant);
                ear.rotation.y = side*(cat || upright ? .33+.26*twitch : -.038+.04*breath);
                ear.rotation.x = cat || upright ? .09*twitch+.095*listen : .039*Math.sin(phase-.65)+.037*listen;
            }
            jaw.rotation.x = cat ? .076*lick : .053 - .048*pant;
            tongue(t, phase, lick);
            tail.rotation.y = cat ? .23*Math.sin(t*1.42) : (style.curl ? .24 : .42)*Math.sin(t*6.92+.86*breath);
            tail.rotation.z = cat ? .042*Math.sin(t*2.35) : .083*Math.sin(t*6.92-.43);
        };
    }


    let builtKind;
    function buildAnimal(key) {
        // Opening the wallpaper picker moves the same animal to a different slot.
        if (builtKind === key) return;
        const [kind,breed] = key.split(':');
        if (pet) {
            pet.traverse(item => { if (item.isMesh && item.geometry !== geometry) item.geometry.dispose(); });
            modelRoot.remove(pet);
        }
        pet = new T.Group();
        modelRoot.add(pet);
        tail = companion = null;
        const domestic = ['dog','puppy','cat'].includes(kind);
        const catalog = kind === 'cat' ? PetCareCats : PetCareDogs;
        const style = catalog.byId.get(breed)?.style || {};
        const top = kind === 'cat' ? .25+.43*((style.flap || 1)-1)+(style.lynx ? .12 : 0)
            : earProfiles[style.ears]?.[0] || (style.curls || style.crest || style.topknot ? .37 : .25);
        const rise = (style.height || 1) - 1 + (top-.25)*1.12;
        camera.zoom = domestic ? Math.max(.91, Math.min(1.22, 1.1-.48*rise)) : 1.05;
        camera.updateProjectionMatrix();
        const cream = 0xffe6bd, pink = 0xe9a39d;
        if (domestic) {
            buildCompanion(kind, style);
        } else if (['rabbit','hamster'].includes(kind)) {
            const rabbit = kind === 'rabbit', hamster = kind === 'hamster';
            const fur = rabbit ? 0xf4ece0 : 0xdca262;
            const head = new T.Group();
            head.position.set(0, hamster ? 1.1 : 1.48, 0.08);
            head.rotation.z = -0.07;
            pet.add(head);
            ball(pet, fur, 0, hamster ? 0.55 : 0.64, -0.05, hamster ? 0.58 : 0.44, hamster ? 0.54 : 0.62, 0.4);
            ball(pet, cream, 0, 0.57, 0.27, 0.30, 0.42, 0.155);
            for (const side of [-1, 1]) {
                ball(pet, fur, side * 0.37, 0.18, 0.06, 0.23, 0.23, 0.28);
                ball(pet, rabbit ? cream : fur, side * 0.23, 0.22, 0.32, 0.16, 0.27, 0.20);
                for (let toe = -1; toe <= 1; toe++) ball(pet, cream, side * 0.23 + toe * 0.055, 0.08, 0.445, 0.035, 0.034, 0.043);
            }
            ball(head, fur, 0, 0, 0, hamster ? 0.61 : 0.59, hamster ? 0.48 : 0.53, 0.51);
            for (const side of [-1, 1]) {
                eye(head, side * 0.22, 0.04, 0.465);
                ball(head, pink, side * 0.36, -0.14, 0.407, 0.075, 0.04, 0.025);
                if (rabbit) {
                    const ear = new T.Group(); ear.position.set(side * 0.26, 0.53, -0.06); ear.rotation.z = side * -0.18; head.add(ear);
                    ball(ear, fur, 0, 0.30, 0, 0.16, 0.48, 0.12);
                    ball(ear, pink, 0, 0.31, 0.095, 0.085, 0.34, 0.04);
                } else if (hamster) {
                    ball(head, fur, side * 0.43, 0.35, -0.06, 0.19, 0.21, 0.12);
                    ball(head, pink, side * 0.43, 0.36, 0.04, 0.115, 0.13, 0.04);
                    ball(head, cream, side * 0.31, -0.17, 0.34, 0.23, 0.18, 0.18);
                }
            }
            muzzle(head, cream, 0xbb7f76, hamster ? 0.9 : 1);
            ball(pet, cream, 0.23, 0.39, -0.34, 0.19);
            if (hamster) {
                ball(pet, fur, -0.21, 0.6, 0.43, 0.13, 0.16, 0.12);
                ball(pet, fur, 0.21, 0.6, 0.43, 0.13, 0.16, 0.12);
                ball(pet, 0xb68b51, 0, 0.57, 0.51, 0.15, 0.18, 0.1);
            }
            if (rabbit) pet.scale.setScalar(0.87);
            if (hamster) pet.scale.setScalar(1.10);
        } else if (kind === 'bird' || kind === 'parrot') {
            const parrot = kind === 'parrot', body = parrot ? 0x61a891 : 0x7eacc1, wing = parrot ? 0x3b817d : 0x547caa;
            ball(pet, body, 0, 0.80, 0, 0.46, 0.63, 0.42);
            ball(pet, parrot ? 0xcce6a5 : 0xd8e7d7, 0, 0.75, 0.30, 0.31, 0.41, 0.15);
            ball(pet, body, 0, 1.5, 0.07, 0.46, 0.47, 0.43);
            for (const side of [-1, 1]) {
                const w = ball(pet, wing, side * 0.39, 0.83, -0.04, 0.19, 0.46, 0.30); w.rotation.z = side * 0.22;
                ball(pet, 0xf2e6c7, side * 0.21, 1.51, 0.41, 0.13, 0.16, 0.055);
                eye(pet, side * 0.21, 1.51, 0.454, 0.87);
                ball(pet, 0xe8ba70, side * 0.2, 0.13, 0.16, 0.085, 0.11, 0.09);
                for (let toe = -1; toe <= 1; toe++) ball(pet, 0xe8ba70, side * 0.2 + toe * 0.06, 0.065, 0.25, 0.035, 0.04, 0.13);
            }
            const beak = ball(pet, parrot ? 0xe2aa58 : 0xf2c15b, 0, 1.35, 0.50, 0.15, 0.18, 0.20); beak.rotation.x = -0.35;
            ball(pet, 0xac764c, 0, 1.25, 0.51, 0.09, 0.09, 0.12);
            for (let i = -1; i <= 1; i++) { const plume = ball(pet, parrot ? 0x81b7a0 : body, i * 0.10, 1.94 + (i === 0 ? 0.07 : 0), -0.03, 0.07, 0.19, 0.10); plume.rotation.z = -i * 0.26; }
            tail = tailJoint(pet, 0, 0.64, -0.22);
            ball(tail, body, 0, 0, 0, 0.18, 0.20, 0.17);
            for (let i = -1; i <= 1; i++) { const feather = ball(tail, wing, i * 0.10, -0.22, -0.20, 0.10, 0.45, 0.12); feather.rotation.x = 0.55; }
        } else if (kind === 'turtle') {
            const green = 0x91b492;
            for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.4]) ball(pet, green, x, 0.18, z, 0.21, 0.18, 0.25);
            ball(pet, 0xdfd6a9, 0, 0.34, -0.08, 0.63, 0.22, 0.67);
            ball(pet, 0x427d65, 0, 0.5, -0.13, 0.62, 0.48, 0.63);
            ball(pet, 0x64966b, 0, 0.91, -0.13, 0.27, 0.095, 0.31);
            for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const plate = ball(pet, i % 2 ? 0x7ba277 : 0x60956a, Math.cos(a) * 0.41, 0.69, -0.13 + Math.sin(a) * 0.42, 0.19, 0.17, 0.21); plate.rotation.y = -a; }
            ball(pet, green, 0, 0.65, 0.67, 0.34, 0.33, 0.37);
            for (const s of [-1, 1]) { eye(pet, s * 0.17, 0.73, 0.955, 0.82); ball(pet, 0xdfb59d, s * 0.23, 0.57, 0.91, 0.065, 0.035, 0.025); }
            curve(pet, 0x4c725c, [[-0.08, 0.54, 1.005], [0, 0.51, 1.018], [0.08, 0.54, 1.005]], 0.012);
            pet.scale.setScalar(1.35);
            pet.position.y = 0.04;
        } else {
            ball(pet, 0xf0af71, 0, 1.0, 0, 0.63, 0.48, 0.38);
            ball(pet, 0xffddb4, 0.12, 0.88, 0.12, 0.46, 0.26, 0.28);
            tail = tailJoint(pet, -0.48, 1, 0);
            ball(tail, 0xf0af71, -0.04, 0, 0, 0.20, 0.14, 0.13);
            for (const y of [-1, 1]) { const fin = ball(tail, 0xdf8767, -0.18, y * 0.20, 0, 0.27, 0.29, 0.06); fin.rotation.z = y * -0.42; }
            ball(pet, 0xe88f6b, 0, 1.42, -0.02, 0.3, 0.14, 0.07);
            const fin = ball(pet, 0xdd8869, 0, 0.98, 0.37, 0.22, 0.16, 0.06); fin.rotation.z = -0.5;
            ball(pet, 0xfff3d7, 0.39, 1.11, 0.27, 0.17, 0.18, 0.10);
            eye(pet, 0.42, 1.12, 0.345, 1.1);
            ball(pet, 0xdb8467, 0.59, 0.99, 0.035, 0.08, 0.065, 0.075);
            for (const [x, y, z, r] of [[0.7,1.65,0,0.07],[-0.55,1.8,0,0.10],[0.8,1.9,-0.2,0.045]]) ball(pet, 0xb7d8d5, x,y,z,r);
        }
        modelRoot.rotation.y = -0.1;
        builtKind = key;
        renderer.domElement.dataset.model = key;
    }

    let viewWidth, viewHeight;
    function resize() {
        if (!activeSlot || contextLost) return false;
        const width = activeSlot.clientWidth, height = activeSlot.clientHeight;
        if (!width || !height || (viewWidth === width && viewHeight === height)) return false;
        viewWidth = width;
        viewHeight = height;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        return true;
    }
    // attach already draws once. The initial resize notification must not
    // allocate another buffer or draw the previous animal in the new slot.
    const resizeObserver = new ResizeObserver(() => {
        if (resize() && visible && !obscured && !document.hidden) renderer.render(scene, camera);
    });
    function attach(slot) {
        if (renderer.domElement.parentElement !== slot) {
            resizeObserver.disconnect();
            pedestal.visible = rimBase.visible = !['profile', 'cover'].includes(slot.dataset.petScene);
            floor.position.y = pedestal.visible ? -.275 : -.05;
            camera.lookAt(0, pedestal.visible ? .90 : 1.08, 0);
            slot.prepend(renderer.domElement);
            resizeObserver.observe(slot);
            slots.forEach(item => item.classList.toggle('has-model', item === slot));
        }
        resize();
    }
    function draw(time = 0, snap = false) {
        const gentle = reducedMotion.matches;
        modelRoot.rotation.y += ((rotation + tilt - 0.1) - modelRoot.rotation.y) * (snap ? 1 : 0.10);
        if (companion) companion(gentle ? 0 : time);
        else {
            if (pet) pet.rotation.z = gentle ? 0 : Math.sin(time * 0.0008) * 0.014;
            if (tail) tail.rotation.y = gentle ? 0 : Math.sin(time * 0.0022) * 0.14;
        }
        renderer.render(scene, camera);
    }
    renderer.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        contextLost = true;
        cancelAnimationFrame(animationId);
        activeSlot?.classList.remove('has-model');
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
        contextLost = false;
        renderer.domElement.parentElement?.classList.add('has-model');
        resize();
        resume();
    });
    return { attach, buildAnimal, draw };
}

function canDraw() {
    return visible && !document.hidden && !obscured && !contextLost;
}

function resume(alreadyDrawn = false) {
    const generation = ++animationGeneration;
    cancelAnimationFrame(animationId);
    if (!canDraw() || !enginePromise) return;
    enginePromise.then(engine => {
        if (!engine || !canDraw() || generation !== animationGeneration) return;
        if (reducedMotion.matches) { if (alreadyDrawn !== true) engine.draw(0, true); return; }
        const tick = time => {
            if (!canDraw() || generation !== animationGeneration) return;
            if (time - lastFrame > 32) { engine.draw(time); lastFrame = time; }
            animationId = requestAnimationFrame(tick);
        };
        animationId = requestAnimationFrame(tick);
    });
}

async function chooseSlot() {
    const slot = slots.find(item => !item.hidden && (!coverDialog?.open || item.dataset.petScene === 'cover')
        && item.getClientRects().length && item.closest('.page')?.style.display !== 'none');
    if (!slot) { activeSlot = null; visible = false; resume(); return; }
    const kind = kinds[slot.dataset.animal] || 'dog';
    const breed = kind === 'cat' ? slot.dataset.catModel : slot.dataset.dogModel;
    const animal = kind + (breed ? ':' + breed : '');
    const sameModel = activeSlot === slot && currentAnimal === animal;
    activeSlot = slot;
    currentAnimal = animal;
    const rect = slot.getBoundingClientRect();
    visible = rect.bottom > 0 && rect.top < innerHeight;
    if (sameModel && enginePromise) { resume(); return; }
    if (!enginePromise && !visible) return;
    if (!enginePromise) enginePromise = createEngine().catch(error => { enginePromise = null; console.warn('PetCare 3D unavailable:', error.name); return null; });
    const engine = await enginePromise;
    if (!engine || activeSlot !== slot || currentAnimal !== animal) return;
    rotation = tilt = 0;
    engine.attach(slot);
    engine.buildAnimal(animal);
    if (canDraw()) engine.draw(performance.now(), true);
    resume(true);
}

const visibilityObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.target === activeSlot) {
        visible = entry.isIntersecting;
        if (visible && !enginePromise) chooseSlot();
        else resume();
    }
});
const mutationObserver = new MutationObserver(() => {
    obscured = !!document.querySelector('dialog[open]:not(#coverDialog)');
    if (obscured) resume();
    else chooseSlot();
});
document.querySelectorAll('dialog').forEach(dialog => mutationObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
slots.forEach(slot => {
    visibilityObserver.observe(slot);
    mutationObserver.observe(slot, { attributes: true, attributeFilter: ['data-animal', 'data-dog-model', 'data-cat-model', 'hidden'] });
    slot.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || slot !== activeSlot || reducedMotion.matches) return;
        const rect = slot.getBoundingClientRect(); tilt = ((event.clientX - rect.left) / rect.width - 0.5) * 0.45;
    });
    slot.addEventListener('pointerleave', () => { tilt = 0; });
    slot.querySelector('[data-pet-rotate]')?.addEventListener('click', () => {
        rotation += Math.PI / 2;
        if (reducedMotion.matches) enginePromise?.then(engine => engine?.draw(0, true));
    });
});
document.querySelectorAll('.page').forEach(page => mutationObserver.observe(page, { attributes: true, attributeFilter: ['style'] }));
document.addEventListener('visibilitychange', resume);
reducedMotion.addEventListener('change', resume);
chooseSlot();
})();
