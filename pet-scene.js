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
const studio = document.getElementById('petStudio');
const studioSlot = studio?.querySelector('[data-pet-scene]');
const homeSlot = slots.find(slot => slot.dataset.petScene === 'profile');
const spinButton = document.getElementById('studioSpin');
const fullTurn = Math.PI*2;
let clock = 0, greetingStart = -Infinity;
let paused = false, spinning = false, drag = null;
let gazeX = 0, gazeY = 0, lookX = 0, lookY = 0;
let enginePromise;
let activeSlot;
let currentAnimal;
let visible = false;
let obscured = false;
let contextLost = false;
let animationId = 0;
let animationGeneration = 0;
let rotation = 0, elevation = 0;
let tilt = 0;
let lastFrame = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const kinds = { '🐶': 'dog', '🐕': 'puppy', '🐱': 'cat', '🐰': 'rabbit', '🐹': 'hamster', '🐦': 'bird', '🦜': 'parrot', '🐢': 'turtle', '🐠': 'fish' };

async function createEngine() {
    const T = await loadRenderer();
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    // Some WebKit builds lose the visible buffer if it is resized after the
    // first frame. Keep one bounded surface there and fit the camera instead.
    const fixedSurface = !window.OffscreenCanvas && navigator.vendor?.startsWith('Apple');
    const maxRatio = fixedSurface ? 1.25 : matchMedia('(pointer: coarse)').matches ? 1.5 : 1.7;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, maxRatio));
    if (fixedSurface) renderer.setSize(400, 400, false);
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
    scene.add(new T.HemisphereLight(0xfffaf4, 0xb7a196, 1.94));
    const light = new T.DirectionalLight(0xfff2e4, 3.56);
    light.position.set(-3, 6, 5);
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    light.shadow.camera.left = light.shadow.camera.bottom = -3;
    light.shadow.camera.right = light.shadow.camera.top = 3;
    light.shadow.normalBias = 0.035;
    light.shadow.bias = -0.0001;
    light.shadow.radius = 4;
    scene.add(light);
    const rim = new T.DirectionalLight(0xdcecff, 3.45);
    rim.position.set(3.3, 3.8, -4);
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
    const curve = (parent, color, points, radius, tapered = false) => {
        const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
        const tube = new T.TubeGeometry(path,24,radius,10,false);
        if (tapered) {
            const vertices = tube.attributes.position;
            for (let ring=1;ring<=24;ring++) {
                const u = ring/24, center = path.getPointAt(u), width = 1-.93*u*u;
                for (let i=ring*11;i<(ring+1)*11;i++) {
                    vertices.setXYZ(i,center.x+(vertices.getX(i)-center.x)*width,
                        center.y+(vertices.getY(i)-center.y)*width,center.z+(vertices.getZ(i)-center.z)*width);
                }
            }
        }
        return mesh(parent,tube,color,0,0,0);
    };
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
    const pulse = (t, start, duration) => Math.sin(Math.PI*clamp((t-start)/duration))**2;

    // Sample a new direction, duration and strength only between gestures.
    // The animation clock stops on pause, so a held pose can be viewed from
    // any direction without a random change between frames.
    function behavior(kind) {
        const range = (low,high) => low+Math.random()*(high-low);
        function cue(first, rest, duration) {
            let start = 0, span = 0;
            const event = {u:0,side:1,power:0,variant:0};
            return t => {
                if (t >= start+span) {
                    start = t + (span ? range(...rest) : range(...first));
                    span = range(...duration);
                    event.side = Math.random()<.5 ? -1 : 1;
                    event.power = range(.55,1);
                    event.variant = Math.random();
                }
                event.u = clamp((t-start)/span);
                return event;
            };
        }
        const glance = cue([.4,1.3],[.45,2.4],[1.3,3.8]);
        const blink = cue([1,2.6],[1.6,4.6],kind === 'cat' ? [.26,.54] : [.17,.29]);
        const ears = cue([.7,2.2],[1.3,4.8],[.31,.68]);
        const play = cue([1.2,3.1],[1.5,4.1],[1.2,2.4]);
        const pose = {};
        return seconds => {
            const look = glance(seconds), eye = blink(seconds), ear = ears(seconds), action = play(seconds);
            // Eyes lead, then the head catches up, holds and settles back.
            const focus = ease(look.u*7)*ease((1-look.u)*4);
            const turn = ease((look.u-.04)*3.9)*ease((1-look.u)*3.2);
            pose.gaze = look.side*look.power*focus;
            pose.turn = look.side*look.power*turn;
            pose.tilt = pose.turn*(look.variant>.45 ? 1 : -.42);
            pose.lift = (look.variant*2-1)*turn;
            pose.blink = eye.variant<.19 ? Math.max(pulse(eye.u,0,.42),.81*pulse(eye.u,.55,.45)) : pulse(eye.u,0,1);
            pose.flick = ear.side*pulse(ear.u,0,1)*ear.power;
            pose.energy = action.power*pulse(action.u,0,1);
            pose.sniff = action.variant<.4 ? pose.energy : 0;
            pose.stretch = action.variant>.7 ? pose.energy : 0;
            pose.lick = action.variant<=.7 ? pulse(action.u,.18,.47) : 0;
            pose.chirp = Math.max(pulse(action.u,.1,.22),pulse(action.u,.42,.18),action.variant>.5 ? pulse(action.u,.72,.21) : 0);
            pose.beat = Math.sin(action.u*Math.PI*5)*pose.energy;
            return pose;
        };
    }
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
            const size = length * (.53 + .56*random());
            const dx = (random() - .5)*size, dy = (random() - .5)*size;
            const tx = nz * size * .29, tz = -nx * size * .29;
            const red = color.getX(i), green = color.getY(i), blue = color.getZ(i);
            const value = .81 + .31*random();
            points.push(x+dx+tx, y+dy, z+tz, x+dx-tx, y+dy, z-tz,
                x+dx+size*(nx*.55+x*spread), y+dy+size*(ny*.53-.66), z+size*(nz*.59-.12));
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
        return hair;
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
        return (time, phase, lick, hello) => {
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
                    const curl = .5+.5*Math.sin(phase-.83);
                    x = bend*(.025 + .024*Math.sin(time*2.8) + .009*wave + .023*hello);
                    y = -.253 - .018*t - (.201+.034*wave+.022*hello)*bend + .017*curl*bend*bend;
                    z = .44 + (.347+.013*wave)*Math.sin(t*1.58) - (.029-.027*curl)*bend*bend;
                    angle = -.07 - 1.68*Math.pow(t,1.42) + .35*bend*bend*curl;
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
        const headHeight = cat ? 1.44 + .98*(height-1) : .974*height + .519 + (puppy ? .04 : 0);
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
            const spine = falloff(p.x/.25)*clamp(-v*2);
            shade.multiplyScalar(.96 - .39*falloff((p.y-.94)/.158) - .32*falloff((p.y-.13)/.13)
                - .13*spine + .052*clamp(v)*falloff((p.y-.52)/.25));
        }, style.rosettes ? 108 : spotted ? 84 : 54, spotted || style.rosettes ? 9 : 4);
        body.scale.x = cat ? .85 : 1;
        coat(body, .024*fluff);
        let wavingArm, wrist;
        for (const side of sides) {
            const hip = group(torso, side*(cat ? .155 : .213), 0, .314);
            const shoulder = group(hip, 0, .74, -.09);
            const leg = group(shoulder, 0, -.74, .09);
            if (side === 1) wavingArm = shoulder;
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
                const foot = sculpt(front ? leg : hip, [
                    [-.05,0,0,.117],[-.04,.151,.185,.127],[.028,.187,.213,.113],
                    [.105,.158,.17,.09],[.15,.12,.128,.043],[.168,0,0,.028]
                ], bibbed ? 0xfffaf1 : style.point ? style.dark : style.cream ?? (cat ? 0xfaf5ef : 0xf5d9b7), (p, shade, u, v) => {
                    const toes = falloff((Math.abs(u)-.32)/.069)*clamp(v);
                    p.z -= .03*toes;
                    p.y -= .016*toes;
                    shade.multiplyScalar(.95-.38*toes+.075*v-.24*clamp(-p.y*21));
                }, 40);
                if (!front) {
                    foot.position.set(side*(cat ? .33 : .234)*leg.scale.x, 0, -.201);
                    foot.scale.set(.92*leg.scale.x,.94,.87);
                    foot.rotation.y = side*.22;
                } else if (side === 1) {
                    wrist = foot;
                    const pad = cat ? 0xd7817b : 0x69403b;
                    ball(foot, pad, 0, -.043, .088, .078, .013, .059);
                    for (let toe = -1; toe <= 1; toe++) {
                        ball(foot, pad, toe*.074, -.039, .218-.027*Math.abs(toe), .03, .012, .038);
                    }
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
        ], collarColor, (p, shade, u, v) => {
            const edge = Math.abs(p.y+.005);
            const stitch = .5+.5*Math.cos(Math.atan2(u,v)*48);
            shade.lerp(trim, .82*falloff((edge-.043)/.005) + .55*stitch*falloff((edge-.028)/.005));
            shade.multiplyScalar(.84+.23*falloff(p.y/.036));
        }, 128, 6,.63);
        // A rounded buckle follows the curve of the collar on the back.
        const buckle = group(band,0,-.006,-.38);
        buckle.rotation.x = .18;
        curve(buckle,0xd49459,[[-.067,.05,0],[.067,.05,0],[.079,.036,0],[.079,-.036,0],[.067,-.05,0],
            [-.067,-.05,0],[-.079,-.036,0],[-.079,.036,0],[-.067,.05,0]],.011);
        ball(buckle,0xf2bc74,.014,0,-.011,.012,.057,.012);
        ball(buckle,0xf2bc74,-.046,0,-.009,.013);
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
        const eyeX = cat ? .21 : .222;
        const skull = sculpt(head, cat ? [
            [-.394,0,0,.11],[-.356,.209,.204,.095],[-.249,.407,.362,.033],
            [-.126,.513,.433,0],[.044,.499,.439,-.012],[.237,.431,.377,-.039],
            [.373,.263,.26,-.054],[.428,.127,.123,-.058],[.442,0,0,-.057]
        ] : [
            [-.422,0,0,.041],[-.361,.215,.247,.043],[-.239,.361,.365,.037],
            [-.104,.473,.439,.018],[.053,.483,.455,0],[.188,.462,.442,-.022],
            [.336,.392,.381,-.045],[.445,.259,.256,-.064],[.495,.125,.129,-.061],[.51,0,0,-.059]
        ], fur, (p, shade, u, v) => {
            const x = Math.abs(p.x), y = p.y;
            const socket = falloff((x-eyeX)/.116)*falloff((y-.042)/.105)*clamp(v*2);
            const brow = falloff((x-eyeX)/.137)*falloff((y-.164+.042*u*u)/.062)*clamp(v*2);
            p.z += .031*brow - .018*socket + .016*falloff((x-.27)/.17)*falloff((y+.096)/.126)*clamp(v*2);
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
            const temple = falloff((x-.41)/.1)*falloff((y-.06)/.32);
            shade.lerp(dark, .89*socket);
            shade.multiplyScalar(1+.15*brow-.12*temple-.41*clamp((-y-.235)*6)-.24*clamp((x-.32)*8)
                -.14*clamp(-v*3)*falloff((y+.22)/.16));
        }, 80, 5);
        coat(skull, (cat ? .026 : .021)*fluff, 1.35);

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
        const eyeSize = (style.eyeSize || (cat ? 1 : short ? .985 : .85))*(cat ? 1.06 : 1.14);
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
            // A shaded iris with a dark rim and a brighter lower crescent.
            const lens = new T.SphereGeometry(1,32,20);
            const vertices = lens.attributes.position;
            const shades = new T.Float32BufferAttribute(new Float32Array(vertices.count*3),3);
            const hue = new T.Color(iris);
            for (let i=0; i<vertices.count; i++) {
                const x=vertices.getX(i), y=vertices.getY(i);
                const stripe = .93+.12*Math.cos(15*Math.atan2(x,y));
                const light = stripe*(.31+1.42*clamp(.55-.64*y))*(1-.68*clamp((x*x+y*y-.76)*4));
                shades.setXYZ(i,hue.r*light,hue.g*light,hue.b*light);
            }
            lens.setAttribute('color', shades);
            const irisMesh = painted(eye, lens, .27);
            irisMesh.scale.set(.099,.094,.051);
            irisMesh.position.set(0,-.006,.014);
            const pupil = group(eye, 0, .006, .034);
            eyes.push({eye, pupil});
            ball(pupil, 0x100d0e, 0, 0, 0, cat ? .061 : .071, .079, .045);
            const gleam = ball(pupil, 0xffffff, -.024, .032, .041, .026, .024, .009);
            gleam.castShadow = gleam.receiveShadow = false;
            const glint = ball(pupil, 0xfff9df, .031, -.028, .040, .011);
            glint.castShadow = glint.receiveShadow = false;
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
                    curve(snout, 0xf5ebd6, [[side*(.139+.016*i),h,.498],[side*.33,h+.025*i,.543],[side*.537,h+.052*i-.01,.505],[side*.688,h+.08*i-.06,.444]],.0054,true).castShadow = false;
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
            const highlight=falloff((u+.32)/.38)*falloff((p.y-.035)/.015)*clamp(v*2);
            shade.multiplyScalar(1-.94*nostril+clamp(p.y*18)*.37).lerp(cream,highlight*(cat ? .23 : .085));
        }, 48, 5, .31);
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
        const tailFur = coat(painted(tail, tube), (cat ? .017 : .024)*fluff, .17);
        // The hair triangles follow the same rings as the skin. Rotate from
        // the rest pose each frame so the root stays fixed and drift-free.
        const layers = [tube, tailFur?.geometry].filter(Boolean).map((shape,index) => {
            const {position, normal} = shape.attributes;
            return {position, normal, rest:position.array.slice(), normals:normal.array.slice(),
                stride:(radial+1)*(index ? 9 : 3)};
        });
        function swish(phase, amount) {
            for (let ring=1; ring<=steps; ring++) {
                const u = ring/steps;
                const angle = u*u*amount*Math.sin(phase-u*1.35);
                const c = Math.cos(angle), s = Math.sin(angle);
                for (const {position,normal,rest,normals,stride} of layers) {
                    for (let k=ring*stride; k<(ring+1)*stride; k+=3) {
                        position.array[k] = c*rest[k]+s*rest[k+2];
                        position.array[k+2] = c*rest[k+2]-s*rest[k];
                        normal.array[k] = c*normals[k]+s*normals[k+2];
                        normal.array[k+2] = c*normals[k+2]-s*normals[k];
                    }
                }
            }
            for (const layer of layers) layer.position.needsUpdate = layer.normal.needsUpdate = true;
        }

        // Independent, overlapping gestures keep breathing, looking around and
        // blinking on different rhythms. No geometry is allocated while moving.
        companion = (time, hello, elapsed, pose) => {
            const t = time/1000*(style.speed || 1)*(puppy ? 1.13 : 1);
            const breath = Math.sin(t*(cat ? 2.24 : 2.71));
            const idle = 1-hello;
            const sniff = pose.sniff*idle, sniffBeat = sniff*Math.sin(16*t);
            const phase = t*8.6 + .83*Math.sin(t*1.85) + .58*hello + .45*pose.beat;
            const pant = Math.sin(phase);
            const lick = cat ? pose.lick*idle : 0;
            const listen = pose.turn*idle;
            const blink = Math.max(cat ? hello*pulse(elapsed,.77,.52) : 0, pose.blink, .44*lick);
            const paw = hello + .46*idle*pose.stretch;
            const wave = hello*Math.sin(elapsed*(cat ? 8 : 10.5));
            wavingArm.rotation.set(-(cat ? 1.19 : 1.32)*paw+.084*wave, -.14*paw, .29*paw+.14*wave);
            wrist.rotation.x = -.35*paw-.105*wave;
            wrist.rotation.z = .134*wave;
            body.position.x = -.032*paw + .014*listen;
            body.scale.y = 1+.013*breath;
            body.scale.z = 1+.019*breath+.025*sniff;
            tag.rotation.z = .135*listen+.04*breath+.125*wave;
            tag.rotation.y = .12*listen+.055*pose.beat;
            head.position.x = -.068*paw + .041*listen;
            head.position.y = headHeight+.014*breath+(cat ? 0 : .005*pant)+.024*hello-.046*sniff+.013*sniffBeat;
            head.position.z = .171+.065*sniff+.013*sniffBeat;
            head.rotation.set(-.101+.02*breath-.125*pose.lift*idle-.084*lick+.085*lookY-.052*hello+.128*sniff+.024*sniffBeat,
                .265+.04*Math.sin(t*.92)+.32*listen+.158*lookX+.096*hello,
                (cat ? .042 : -.042)+.022*Math.sin(t*1.28)-.215*pose.tilt*idle+.128*paw);
            nose.scale.x = (cat ? .52 : 1)*(1+.042*sniffBeat);
            for (const {eye, pupil} of eyes) {
                eye.scale.y = eyeSize*(1-.96*blink);
                eye.position.y = (cat ? .031 : .059) - blink*.015;
                pupil.position.x = .003*Math.sin(t*1.86)+.011*pose.gaze*idle+.011*lookX;
                pupil.position.y = .006-.009*lookY+.006*pose.lift*idle;
                pupil.scale.x = 1-.105*pose.energy;
                pupil.visible = blink < .82;
            }
            for (const {ear, side} of ears) {
                const twitch = Math.max(side*pose.flick, .22*side*listen, hello*(.65+.25*wave));
                ear.rotation.z = side*(cat || upright ? -.059-.191*twitch : .04+.093*twitch+.022*pant);
                ear.rotation.y = side*(cat || upright ? .33+.26*twitch : -.038+.04*breath);
                ear.rotation.x = cat || upright ? .13*twitch+.095*listen : .039*Math.sin(phase-.65)+.063*listen+.12*twitch;
            }
            jaw.rotation.x = cat ? .076*lick : .053 - .048*pant + .05*hello;
            tongue(t, phase, lick, hello);
            const wag = (cat ? t*1.52+.55*hello : t*6.42+.72*breath+.65*hello)+.56*pose.beat;
            const swing = .8+.42*pose.energy+.22*hello+.1*Math.sin(t*1.27);
            tail.rotation.y = (cat ? .12 : style.curl ? .14 : .24)*swing*Math.sin(wag);
            tail.rotation.z = (cat ? .052 : .078)*Math.sin(wag-.43)+.055*hello;
            swish(wag, (cat ? .2 : style.curl ? .15 : .24)*swing + .095*hello);
        };
    }


    let builtKind, naturalZoom = 1.05, orbitFit = 1, center = 1.08, pitch = 0, samplePose;
    // Orbit the camera on a sphere. The feet stay on the ground even when
    // looking down at the pet, and the lens stays above the shadow plane.
    function orbitCamera(angle) {
        pitch = angle;
        const distance = Math.hypot(2.4,5.8), height = 2.15-center;
        const c = Math.cos(pitch), s = Math.sin(pitch);
        const scale = c-height*s/distance;
        camera.position.set(2.4*scale,center+height*c+distance*s,5.8*scale);
        camera.lookAt(0,center,0);
    }
    function frameModel() {
        const turtle = builtKind?.startsWith('turtle:');
        const fish = builtKind?.startsWith('fish:');
        // The turtle is low and wide. Keep it clear of the rotation control on the home screen.
        const bird = builtKind?.startsWith('bird:') || builtKind?.startsWith('parrot:');
        center = turtle ? (pedestal.visible ? .68 : .45) : pedestal.visible ? .90 : 1.08;
        orbitCamera(activeSlot === studioSlot ? elevation : 0);
        camera.zoom = turtle ? Math.min(1.09,camera.aspect*1.14)
            : fish ? Math.min(1.23,camera.aspect*1.29)
            : bird ? Math.min(naturalZoom,camera.aspect*1.26) : naturalZoom;
        // Leave room for broad shoulders and a raised paw throughout an orbit.
        // Keep the framing constant so the pet doesn't pulse as it turns.
        if (activeSlot === studioSlot) camera.zoom = Math.min(camera.zoom*.98*orbitFit, camera.aspect*1.14);
        if (activeSlot === homeSlot) camera.zoom = Math.min(camera.zoom, camera.aspect*1.1);
        camera.updateProjectionMatrix();
    }
    function buildAnimal(key) {
        // Opening the wallpaper picker moves the same animal to a different slot.
        const [kind,breed] = key.split(':');
        samplePose = behavior(kind);
        if (builtKind === key) return;
        if (pet) {
            pet.traverse(item => { if (item.isMesh && item.geometry !== geometry) item.geometry.dispose(); });
            modelRoot.remove(pet);
        }
        pet = new T.Group();
        modelRoot.add(pet);
        tail = companion = null;
        const domestic = ['dog','puppy','cat'].includes(kind);
        const catalog = domestic ? (kind === 'cat' ? PetCareCats : PetCareDogs)
            : kind === 'crocodile' ? PetCareWinter : PetCareSmall.get(activeSlot.dataset.animal);
        const style = catalog?.byId.get(breed)?.style || (domestic ? {} : catalog?.models[0].style || {});
        const top = kind === 'cat' ? .25+.43*((style.flap || 1)-1)+(style.lynx ? .12 : 0)
            : earProfiles[style.ears]?.[0] || (style.curls || style.crest || style.topknot ? .37 : .25);
        const rise = (style.height || 1) - 1 + (top-.25)*1.12;
        naturalZoom = domestic ? Math.max(.91, Math.min(1.22, 1.1-.48*rise)) : 1.05;
        orbitFit = domestic ? 1-.52*clamp((style.chest || 1)-1) : kind === 'crocodile' ? .96 : 1;
        if (domestic) buildCompanion(kind, style);
        else companion = buildSmallPet({T,pet,group,ball,curve,sculpt,coat,clamp,falloff},kind,style);
        modelRoot.rotation.y = -0.1;
        builtKind = key;
        frameModel();
        renderer.domElement.dataset.model = key;
    }

    let viewWidth, viewHeight;
    function resize() {
        if (!activeSlot || contextLost) return false;
        const width = activeSlot.clientWidth, height = activeSlot.clientHeight;
        if (!width || !height || (viewWidth === width && viewHeight === height)) return false;
        viewWidth = width;
        viewHeight = height;
        if (!fixedSurface) renderer.setSize(width, height, false);
        camera.aspect = width / height;
        frameModel();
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
            pedestal.visible = rimBase.visible = !['profile', 'cover', 'studio'].includes(slot.dataset.petScene);
            floor.position.y = pedestal.visible ? -.275 : -.05;
            frameModel();
            slot.prepend(renderer.domElement);
            resizeObserver.observe(slot);
            slots.forEach(item => item.classList.toggle('has-model', item === slot));
        }
        resize();
    }
    function draw(time = 0, snap = false, dt = 33) {
        const follow = snap ? 1 : 1 - Math.exp(-dt/(drag ? 42 : 138));
        modelRoot.rotation.y += ((rotation + tilt - 0.1) - modelRoot.rotation.y) * follow;
        if (pitch !== elevation) {
            orbitCamera(Math.abs(elevation-pitch)<.0001 ? elevation : pitch+(elevation-pitch)*follow);
        }
        lookX += (gazeX-lookX)*follow;
        lookY += (gazeY-lookY)*follow;
        const elapsed = (time-greetingStart)*.001;
        const greeting = elapsed >= 0 && elapsed < 1.75;
        const hello = greeting ? ease(elapsed/.4)*(1-ease((elapsed-1.09)/.66)) : 0;
        if (companion) companion(time, hello, greeting ? elapsed : 0,samplePose(time*.001));
        else {
            if (pet) pet.rotation.z = Math.sin(time * 0.0008) * 0.014;
            if (tail) tail.rotation.y = Math.sin(time * 0.0022) * 0.14;
        }
        renderer.render(scene, camera);
    }
    function ease(x) {
        const u = clamp(x);
        return u*u*(3-2*u);
    }
    renderer.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        contextLost = true;
        cancelAnimationFrame(animationId);
        activeSlot?.classList.remove('has-model');
        if (studio?.open) studio.close();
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

function still() {
    return studio?.open ? paused : reducedMotion.matches;
}

function resume(alreadyDrawn = false) {
    const generation = ++animationGeneration;
    cancelAnimationFrame(animationId);
    if (!canDraw() || !enginePromise) return;
    enginePromise.then(engine => {
        if (!engine || !canDraw() || generation !== animationGeneration) return;
        if (still()) { if (alreadyDrawn !== true) engine.draw(clock, true); return; }
        lastFrame = performance.now();
        const tick = time => {
            if (!canDraw() || generation !== animationGeneration) return;
            const dt = time - lastFrame;
            if (dt >= (drag || spinning || clock-greetingStart<1750 ? 15 : 32)) {
                lastFrame = time;
                const step = Math.min(dt,80);
                clock += step;
                if (spinning && activeSlot === studioSlot) rotation += step*fullTurn/13000;
                engine.draw(clock,false,step);
            }
            animationId = requestAnimationFrame(tick);
        };
        animationId = requestAnimationFrame(tick);
    });
}

async function chooseSlot() {
    if (studio?.open && (homeSlot.hidden || !homeSlot.getClientRects().length)) studio.close();
    const slot = slots.find(item => !item.hidden && (!coverDialog?.open || item.dataset.petScene === 'cover')
        && (studio?.open ? item === studioSlot : item !== studioSlot)
        && item.getClientRects().length && item.closest('.page')?.style.display !== 'none');
    if (!slot) { activeSlot = null; visible = false; resume(); return; }
    const kind = slot.dataset.animal === '🐊' && PetCareExperience.hasWinterPet() ? 'crocodile' : kinds[slot.dataset.animal] || 'dog';
    const breed = kind === 'crocodile' || PetCareSmall.has(slot.dataset.animal) ? slot.dataset.smallPetModel
        : kind === 'cat' ? slot.dataset.catModel : slot.dataset.dogModel;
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
    rotation = elevation = tilt = gazeX = gazeY = lookX = lookY = clock = 0;
    greetingStart = -Infinity;
    drag = null;
    engine.attach(slot);
    engine.buildAnimal(animal);
    if (canDraw()) engine.draw(clock, true);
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
    obscured = !!document.querySelector('dialog[open]:not(#coverDialog):not(#petStudio)');
    if (obscured) resume();
    else chooseSlot();
});
document.querySelectorAll('dialog').forEach(dialog => mutationObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
slots.forEach(slot => {
    visibilityObserver.observe(slot);
    mutationObserver.observe(slot, { attributes: true, attributeFilter: ['data-animal', 'data-dog-model', 'data-cat-model', 'data-small-pet-model', 'hidden'] });
    slot.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || slot !== activeSlot || still() || drag || spinning) return;
        const rect = slot.getBoundingClientRect();
        gazeX = (event.clientX - rect.left)/rect.width*2-1;
        gazeY = (event.clientY - rect.top)/rect.height*2-1;
        tilt = slot === studioSlot ? 0 : gazeX*.16;
    });
    slot.addEventListener('pointerleave', () => { tilt = gazeX = gazeY = 0; });
    slot.querySelector('[data-pet-rotate]')?.addEventListener('click', () => turn(Math.PI/2));
});
function setSpin(value) {
    if (spinning === value) return;
    spinning = value;
    spinButton?.setAttribute('aria-pressed',String(value));
    gazeX = gazeY = tilt = 0;
}
function turn(angle, pitch = 0) {
    setSpin(false);
    rotation += angle;
    elevation = Math.max(-.14,Math.min(.57,elevation+pitch));
    if (still()) resume();
}
function centerView() {
    setSpin(false);
    rotation = Math.round(rotation/fullTurn)*fullTurn;
    elevation = gazeX = gazeY = tilt = 0;
    if (still()) resume();
}
if (studioSlot && homeSlot) {
    const launch = document.getElementById('openPetStudio');
    const pauseButton = document.getElementById('studioPause');
    const greetButton = document.getElementById('studioGreet');
    function setPaused(value) {
        if (value) setSpin(false);
        paused = value;
        studio.classList.toggle('is-paused',paused);
        pauseButton.setAttribute('aria-label',paused ? 'Продолжить анимацию' : 'Приостановить анимацию');
        if (studio.open) resume(true);
    }
    function greet() {
        if (activeSlot !== studioSlot || !canDraw()) return;
        // Bring the pet back to face the viewer by the shortest turn.
        centerView();
        if (paused) {
            // A single, still pose is also available with reduced motion.
            greetingStart = clock-greetingStart < 1750 ? -Infinity : clock-670;
            resume();
        } else if (clock-greetingStart >= 1750) greetingStart = clock;
    }
    let draggedHome = false;
    launch.addEventListener('click', event => {
        if (draggedHome && event.detail) { draggedHome = false; return; }
        if (studio.open || activeSlot !== homeSlot || contextLost) return;
        const {animal} = homeSlot.dataset;
        for (const key of ['animal','dogModel','catModel','smallPetModel']) {
            studioSlot.dataset[key] = homeSlot.dataset[key] || '';
        }
        greetButton.lastElementChild.textContent = ['🐶','🐕','🐱'].includes(animal) ? 'Дай лапу'
            : animal === '🐊' ? 'Помаши' : 'Поиграть';
        setPaused(reducedMotion.matches);
        studio.showModal();
    });
    document.getElementById('studioClose').addEventListener('click', () => studio.close());
    document.getElementById('studioTurn').addEventListener('click', () => turn(Math.PI/2));
    document.getElementById('studioCenter').addEventListener('click',centerView);
    spinButton.addEventListener('click', () => {
        setSpin(!spinning);
        if (spinning && paused) setPaused(false);
    });
    pauseButton.addEventListener('click', () => setPaused(!paused));
    greetButton.addEventListener('click',greet);
    studio.addEventListener('keydown',event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        switch (event.key) {
            case 'ArrowLeft': turn(-Math.PI/8); break;
            case 'ArrowRight': turn(Math.PI/8); break;
            case 'ArrowUp': turn(0,.1); break;
            case 'ArrowDown': turn(0,-.1); break;
            case 'Home': centerView(); break;
            default: return;
        }
        event.preventDefault();
    });
    // Keep vertical scrolling native on the dashboard. Inside the studio the
    // second axis controls camera elevation instead.
    for (const target of [launch,studioSlot]) {
        const inStudio = target === studioSlot;
        target.addEventListener('pointerdown',event => {
            if (!event.isPrimary || event.button !== 0 || drag) return;
            if (!inStudio) draggedHome = false;
            setSpin(false);
            target.setPointerCapture(event.pointerId);
            drag = {id:event.pointerId,x:event.clientX,y:event.clientY,angle:rotation+tilt,pitch:elevation,moved:false};
            gazeX = gazeY = tilt = 0;
        });
        target.addEventListener('pointermove',event => {
            if (drag?.id !== event.pointerId) return;
            const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
            if (!drag.moved && (inStudio ? Math.hypot(dx,dy)<5 : Math.abs(dx)<Math.max(7,Math.abs(dy)))) return;
            drag.moved = true;
            rotation = drag.angle + dx*fullTurn/target.clientWidth;
            if (inStudio) elevation = Math.max(-.14,Math.min(.57,drag.pitch+dy*1.1/target.clientHeight));
            else draggedHome = true;
            if (still()) resume();
        });
        target.addEventListener('pointerup',event => {
            if (drag?.id !== event.pointerId) return;
            const tap = !drag.moved;
            drag = null;
            if (inStudio && tap) greet();
        });
        const cancel = event => { if (drag?.id === event.pointerId) drag = null; };
        target.addEventListener('pointercancel',cancel);
        target.addEventListener('lostpointercapture',cancel);
    }
    studio.addEventListener('close', () => {
        setSpin(false);
        drag = null;
        // The trigger is temporarily hidden when its canvas moves to the dialog.
        if (activeSlot === homeSlot && !studio.open &&
            (document.activeElement === document.body || studio.contains(document.activeElement))) {
            document.getElementById('openPetStudio').focus({preventScroll:true});
        }
    });
    window.addEventListener('petcare:account-reset', () => studio.close());
    reducedMotion.addEventListener('change', () => setPaused(reducedMotion.matches));
}
document.querySelectorAll('.page').forEach(page => mutationObserver.observe(page, { attributes: true, attributeFilter: ['style'] }));
document.addEventListener('visibilitychange', resume);
reducedMotion.addEventListener('change', resume);
chooseSlot();
})();
