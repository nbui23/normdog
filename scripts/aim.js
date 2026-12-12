// A hidden aim trainer on the homepage. Scroll to the very bottom and hit one of the red dots to
// open a three.js desk: a Neo65 keyboard, a Hitscan Hyperlight on an Artisan Raiden pad, and a
// monitor on an arm. The monitor runs a micro version of the Kovaak's scenario 1wall6targets TE:
// six small targets on a small wall, and each hit spawns a new one, for 60 seconds. The round
// uses pointer lock, and the 3D mouse follows the crosshair across the pad. Esc ends a round,
// and Esc again leaves. The visitor's best round stays in localStorage.
export const ROUND_MS = 60000;
export const TARGET_COUNT = 6;
// The monitor's picture is a 2D canvas. The wall is a small box in its middle.
export const SCREEN = { w: 1280, h: 720 };
export const WALL = { x: 460, y: 250, w: 360, h: 220 };
export const TARGET_R = 12;
const SENSITIVITY = 0.5; // canvas px per mouse count
const METERS_PER_PX = 0.00024; // how far the 3D mouse moves for one canvas px of crosshair
const BEST_KEY = 'aim-best';
// Your own score, shown for visitors to beat, for example { hits: 120, accuracy: 95, ttk: 500 }.
// Leave null to hide it.
const NORMAN_BEST = null;

/** A random spot on the wall that keeps clear of the other targets (gives up after 50 tries). */
export function spawn(others, rand = Math.random) {
    let x, y;
    for (let tries = 0; tries < 50; tries++) {
        x = WALL.x + TARGET_R + rand() * (WALL.w - TARGET_R * 2);
        y = WALL.y + TARGET_R + rand() * (WALL.h - TARGET_R * 2);
        if (others.every(t => Math.hypot(t.x - x, t.y - y) > TARGET_R * 3)) break;
    }
    return { x, y };
}

/** The index of the target under (x, y), or -1 for a miss. */
export function hitIndex(targets, x, y) {
    return targets.findIndex(t => Math.hypot(t.x - x, t.y - y) <= TARGET_R);
}

export function score(hits, clicks, ttks) {
    return {
        hits,
        accuracy: clicks ? Math.round((hits / clicks) * 100) : 0,
        ttk: ttks.length ? Math.round(ttks.reduce((a, b) => a + b) / ttks.length) : 0,
    };
}

const summary = s => `${s.hits} hits · ${s.accuracy}% · ${s.ttk} ms`;

function loadBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY)); } catch { return null; }
}

// 65% ANSI rows in key units (1u = 19.05 mm), 16u wide.
const ROWS = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 1],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25, 1],
    [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75, 1, 1],
    [1.25, 1.25, 1.25, 6.25, 1.5, 1.5, 1, 1, 1],
];
const ORANGE = 0xe2621b; // Artisan's Daidai orange

/** Walnut grain. */
const woodTexture = THREE => drawnTexture(THREE, 512, 512, ctx => {
    ctx.fillStyle = '#4a3226';
    ctx.fillRect(0, 0, 512, 512);
    for (let n = 0; n < 140; n++) {
        const y = Math.random() * 512;
        ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? '30,18,12' : '110,78,58'},${0.15 + Math.random() * 0.25})`;
        ctx.lineWidth = 0.5 + Math.random() * 2.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, y + Math.sin(x / 90 + n) * 4);
        ctx.stroke();
    }
});

/** A soft round glow, for the bias light behind the monitor. */
const glowTexture = THREE => drawnTexture(THREE, 256, 256, ctx => {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(255,150,90,0.9)');
    gradient.addColorStop(0.5, 'rgba(200,80,140,0.35)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
});

/** A texture drawn once on a canvas. */
function drawnTexture(THREE, w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

// MacBook Pro keyboard rows in key units (pitch about 18.5 mm), 14.5u wide. 0.5 marks the
// half-height up and down arrows, which share one column.
const MAC_ROWS = [
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75],
    [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
    [1, 1, 1, 1.25, 5, 1.25, 1, 1, 0.5, 1],
];

/** A Claude Code session in a terminal window, for the laptop screen. */
function drawTerminal(ctx, w, h) {
    ctx.fillStyle = '#3a4a6b';
    ctx.fillRect(0, 0, w, h); // desktop
    ctx.fillStyle = '#2b2c31';
    ctx.fillRect(0, 0, w, 28); // menu bar
    ctx.fillStyle = '#c9c9cc';
    for (let n = 0; n < 5; n++) ctx.fillRect(40 + n * 70, 10, 44, 8);
    for (let n = 0; n < 4; n++) ctx.fillRect(w - 60 - n * 50, 10, 30, 8);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 90, 0, 180, 30, [0, 0, 12, 12]); // the notch
    ctx.fill();

    const x0 = 60, y0 = 60, ww = w - 120, wh = h - 110;
    ctx.fillStyle = '#1c1c1e';
    ctx.beginPath();
    ctx.roundRect(x0, y0, ww, wh, 14);
    ctx.fill();
    ctx.fillStyle = '#2c2c2e';
    ctx.beginPath();
    ctx.roundRect(x0, y0, ww, 40, [14, 14, 0, 0]);
    ctx.fill();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((color, n) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x0 + 26 + n * 24, y0 + 20, 7, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.fillStyle = '#9a9aa0';
    ctx.font = '20px Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('claude · normdog', w / 2, y0 + 27);
    ctx.textAlign = 'left';

    const orange = '#d97757';
    const left = x0 + 30;
    ctx.strokeStyle = orange;
    ctx.lineWidth = 2;
    ctx.strokeRect(left, y0 + 70, 560, 110);
    ctx.font = '24px Menlo, monospace';
    ctx.fillStyle = orange;
    ctx.fillText('✻', left + 20, y0 + 112);
    ctx.fillStyle = '#e6e6e6';
    ctx.fillText('Welcome to Claude Code!', left + 56, y0 + 112);
    ctx.fillStyle = '#8a8a90';
    ctx.font = '20px Menlo, monospace';
    ctx.fillText('cwd: ~/Desktop/normdog', left + 56, y0 + 150);

    const lines = [
        ['#8a8a90', '> the mouse still looks really weird'],
        ['', ''],
        ['#e6e6e6', '⏺ The shell is a smooth white blob. Adding the'],
        ['#e6e6e6', '  button split, a wheel slot and side buttons.'],
        ['', ''],
        ['#4ec9b0', '⏺ Update(scripts/aim.js)'],
        ['#8a8a90', '  ⎿  Updated scripts/aim.js with 18 additions'],
        ['', ''],
        ['#4ec9b0', '⏺ Bash(node scripts/test_aim.mjs)'],
        ['#8a8a90', '  ⎿  aim ok'],
    ];
    lines.forEach(([color, text], n) => {
        ctx.fillStyle = color || '#e6e6e6';
        ctx.fillText(text, left, y0 + 240 + n * 32);
    });

    ctx.strokeStyle = '#5a5a60';
    ctx.beginPath();
    ctx.roundRect(left, y0 + wh - 110, ww - 60, 56, 8);
    ctx.stroke();
    ctx.fillStyle = '#e6e6e6';
    ctx.fillText('>', left + 18, y0 + wh - 74);
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(left + 44, y0 + wh - 92, 12, 24); // cursor
    ctx.fillStyle = '#6a6a70';
    ctx.font = '17px Menlo, monospace';
    ctx.fillText('? for shortcuts', left + 4, y0 + wh - 22);
}

/** MacBook Pro 16 (M1 Pro, 2021) in space gray: 355.7 x 248.1 x 16.8 mm, open. Front toward +z. */
function buildLaptop(THREE, mat, rbox) {
    const W = 0.3557, D = 0.2481, base = 0.0115;
    const gray = mat(0x7b7c81, 0.32, 0.85);
    const black = mat(0x0e0f11, 0.55);
    const laptop = new THREE.Group();
    laptop.add(rbox(W, base, D, 0.004, gray, 0, base / 2 + 0.0008, 0));
    for (const [x, z] of [[-0.15, -0.1], [0.15, -0.1], [-0.15, 0.1], [0.15, 0.1]]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.0008, 16), black);
        foot.position.set(x, 0.0004, z);
        laptop.add(foot);
    }
    const deck = base + 0.0008;

    // Ports: MagSafe, two Thunderbolt and headphone on the left. HDMI, Thunderbolt and SD on the right.
    const port = (x, z, w) => laptop.add(rbox(0.001, 0.0035, w, 0.0005, black, x, deck / 2 + 0.0008, z));
    port(-W / 2, 0.07, 0.016); port(-W / 2, 0.035, 0.009); port(-W / 2, 0.015, 0.009); port(-W / 2, -0.08, 0.006);
    port(W / 2, 0.07, 0.014); port(W / 2, 0.04, 0.009); port(W / 2, -0.01, 0.026);

    // Black keys in the 14 inch layout, with speaker grilles either side.
    const pitch = 0.0185, gap = 0.0026, top = -0.105;
    const keyGeometries = new Map();
    const keyGeometry = (w, d) => {
        const id = `${w}x${d}`;
        if (!keyGeometries.has(id)) keyGeometries.set(id, new THREE.BoxGeometry(w, 0.0008, d));
        return keyGeometries.get(id);
    };
    MAC_ROWS.forEach((row, r) => {
        let x = (-14.5 * pitch) / 2;
        const z = top + r * pitch + pitch / 2;
        for (const width of row) {
            const span = width === 0.5 ? 1 : width;
            const halves = width === 0.5 ? [-pitch / 4, pitch / 4] : [0];
            for (const dz of halves) {
                const d = width === 0.5 ? pitch / 2 - gap / 2 : pitch - gap;
                const key = new THREE.Mesh(keyGeometry(span * pitch - gap, d), black);
                key.position.set(x + (span * pitch) / 2, deck + 0.0004, z + dz);
                laptop.add(key);
            }
            x += span * pitch;
        }
    });
    const grille = drawnTexture(THREE, 140, 512, (ctx, w, h) => {
        ctx.fillStyle = '#7b7c81';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#2a2b2e';
        for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) ctx.fillRect(x, y, 3, 3);
    });
    for (const side of [-1, 1]) {
        const speaker = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.11), mat(0xffffff, 0.5, 0.6, { map: grille }));
        speaker.rotation.x = -Math.PI / 2;
        speaker.position.set(side * 0.155, deck + 0.0001, top + 0.055);
        laptop.add(speaker);
    }
    laptop.add(rbox(0.16, 0.0004, 0.1, 0.006, mat(0x85868b, 0.18, 0.8), 0, deck + 0.0001, 0.065));

    // Hinge, then the lid opened about 106 degrees, with a black bezel and the editor on the display.
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, W - 0.06, 16), black);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, deck - 0.002, -D / 2 + 0.003);
    laptop.add(hinge);
    const lid = new THREE.Group();
    lid.position.set(0, deck, -D / 2 + 0.002);
    lid.rotation.x = -0.28;
    lid.add(rbox(W, D, 0.0048, 0.004, gray, 0, D / 2, -0.0024));
    lid.add(rbox(W - 0.004, D - 0.004, 0.0004, 0.003, mat(0x050505, 0.15), 0, D / 2, 0.0002));
    const display = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3456, 0.2234),
        new THREE.MeshBasicMaterial({ map: drawnTexture(THREE, 1728, 1117, drawTerminal), toneMapped: false, color: 0xbbbbbb }),
    );
    display.position.set(0, D / 2 + 0.0048, 0.0005);
    lid.add(display);
    laptop.add(lid);
    return laptop;
}

/**
 * A book lying flat, its length along x (top to the left) and its spine facing the camera (+z).
 * cover() draws the front cover upright, spine() draws the spine reading left to right.
 */
function buildBook(THREE, mat, [length, thickness, width], color, { cover, spine }) {
    const coverTexture = drawnTexture(THREE, 1024, Math.round((1024 * width) / length), (ctx, w, h) => {
        // Turn the upright cover so its top points to -x and its spine edge to +z.
        ctx.setTransform(0, -1, 1, 0, 0, h);
        cover(ctx, h, w);
    });
    const spineTexture = drawnTexture(THREE, 1024, Math.round((1024 * thickness) / length), spine);
    const pages = mat(0xeee6d4, 0.9);
    const board = mat(color, 0.7);
    // Box faces: +x, -x, +y, -y, +z, -z.
    return new THREE.Mesh(new THREE.BoxGeometry(length, thickness, width), [
        pages, pages, mat(0xffffff, 0.6, 0, { map: coverTexture }), board, mat(0xffffff, 0.7, 0, { map: spineTexture }), pages,
    ]);
}

/**
 * The Hitscan Hyperlight shell from its EloShapes numbers: 118 x 61 x 38.8 mm, symmetrical, a
 * slight hump toward the back, a moderate front flare, and sides that lean inward. Built as rings
 * along its length, with the front toward -z.
 */
function buildMouse(THREE, mat) {
    const L = 0.118, W = 0.061, H = 0.0388, rings = 60, around = 36;
    // Superellipse ends: a higher p gives a blunter end.
    const end = (t, p) => Math.max(0, 1 - Math.abs(2 * t - 1) ** p) ** (1 / p);
    // Top view: round at both ends, a touch wider at the front, a shallow waist.
    const rawWidth = t => end(t, 3) * (1 + 0.04 * (0.5 - t)) * (1 - 0.025 * Math.exp(-(((t - 0.55) / 0.15) ** 2)));
    // Side view: a blunt front under the buttons, the hump just behind center, a long slope at the back.
    const rawHeight = t => (1 - 0.5 * ((t - 0.62) / 0.62) ** 2) * end(t, t < 0.5 ? 5 : 2.2);
    const samples = Array.from({ length: 101 }, (_, n) => n / 100);
    const widthScale = W / 2 / Math.max(...samples.map(rawWidth));
    const heightScale = H / Math.max(...samples.map(rawHeight));
    const halfWidth = t => rawWidth(t) * widthScale;
    const height = t => rawHeight(t) * heightScale;

    const positions = [], index = [];
    for (let i = 0; i <= rings; i++) {
        const t = i / rings, hw = halfWidth(t), h = height(t);
        for (let j = 0; j <= around; j++) {
            const a = (j / around) * Math.PI, c = Math.cos(a), s = Math.sin(a);
            const y = h * s ** 0.6;
            const x = hw * Math.sign(c) * Math.abs(c) ** 0.8 * (1 - 0.1 * (h ? (y / h) ** 2 : 0));
            positions.push(x, y, (t - 0.5) * L);
        }
    }
    for (let i = 0; i < rings; i++) {
        for (let j = 0; j < around; j++) {
            const a = i * (around + 1) + j, b = a + around + 1;
            index.push(a, a + 1, b, b, a + 1, b + 1);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();

    const mouse = new THREE.Group();
    mouse.add(new THREE.Mesh(geometry, mat(0xf3f3f0, 0.32, 0, { side: THREE.DoubleSide })));
    // The groove between the two main buttons, along the top of the front 40%.
    const groove = new THREE.CatmullRomCurve3(
        samples.filter(t => t > 0.03 && t < 0.4).map(t => new THREE.Vector3(0, height(t) + 0.0002, (t - 0.5) * L)),
    );
    const dark = mat(0x3a3a3a, 0.7);
    mouse.add(new THREE.Mesh(new THREE.TubeGeometry(groove, 40, 0.0007, 6), dark));
    // Most of the wheel sits inside the shell, in a dark slot: about 3 mm shows above it.
    const slope = Math.atan2(height(0.29) - height(0.25), 0.04 * L);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.002, 0.024), mat(0x151515, 0.9));
    slot.position.set(0, height(0.27) - 0.0007, (0.27 - 0.5) * L);
    slot.rotation.x = -slope;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 24), mat(0x222222, 0.8));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, height(0.27) - 0.006, (0.27 - 0.5) * L);
    mouse.add(slot, wheel);
    // Two side buttons on the left flank, white with a dark outline. At 58% of the height the
    // inward-leaning side sits at about 90% of the half width.
    for (const t of [0.38, 0.5]) {
        const button = new THREE.Mesh(new THREE.CapsuleGeometry(0.0022, 0.011, 4, 12), mat(0xf3f3f0, 0.32));
        button.rotation.x = Math.PI / 2;
        button.position.set(-halfWidth(t) * 0.89, height(t) * 0.58, (t - 0.5) * L);
        const outline = new THREE.Mesh(new THREE.CapsuleGeometry(0.0026, 0.0115, 4, 12), dark);
        outline.rotation.x = Math.PI / 2;
        outline.position.set(-halfWidth(t) * 0.88, height(t) * 0.58, (t - 0.5) * L);
        mouse.add(outline, button);
    }
    return mouse;
}

/** The desk, in meters, with the desk top at y = 0. Returns the parts the game moves. */
function buildDesk({ THREE, RoundedBoxGeometry, RoomEnvironment }, renderer, screenCanvas) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0e12);
    scene.fog = new THREE.Fog(0x0d0e12, 1.6, 3.2);
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.3;

    const mat = (color, roughness = 0.6, metalness = 0, extra = {}) =>
        new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    const rbox = (w, h, d, r, material, x, y, z) => {
        const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), material);
        mesh.position.set(x, y, z);
        return mesh;
    };
    const rod = (a, b, r, material) => {
        const dir = new THREE.Vector3().subVectors(b, a);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 20), material);
        mesh.position.copy(a).addScaledVector(dir, 0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        return mesh;
    };
    const ball = (r, material, at) => {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12), material);
        mesh.position.copy(at);
        return mesh;
    };

    // Warm key light from the upper left, a cool fill, and the glow of the screen.
    const key = new THREE.SpotLight(0xffd6a8, 9, 0, 0.7, 0.8, 1.5);
    key.position.set(-0.7, 1.2, 0.5);
    key.target.position.set(0, 0, -0.1);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.002;
    scene.add(key, key.target);
    scene.add(new THREE.HemisphereLight(0x8a9ad0, 0x2a1a10, 0.35));
    const screenGlow = new THREE.PointLight(0xa8b8ff, 0.25, 1.0, 2);
    screenGlow.position.set(0, 0.37, -0.2);
    scene.add(screenGlow);

    // Wall, glow behind the monitor, and a walnut desk.
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), mat(0x1a1b22, 1));
    wall.position.set(0, 0.6, -0.62);
    scene.add(wall);
    const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 0.9),
        new THREE.MeshBasicMaterial({ map: glowTexture(THREE), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    glow.position.set(0, 0.4, -0.61);
    scene.add(glow);
    scene.add(rbox(1.7, 0.036, 0.78, 0.01, mat(0xffffff, 0.55, 0, { map: woodTexture(THREE) }), 0, -0.018, -0.17));

    // LG UltraGear 32GS95UE on an arm clamped to the back of the desk: 714.1 x 411.8 mm without the
    // stand, a 697.3 x 392.2 mm OLED panel, thin bezels, and the electronics in a housing behind.
    const black = mat(0x1b1c20, 0.45, 0.2);
    const metal = mat(0x2a2c31, 0.35, 0.8);
    const monitor = new THREE.Group();
    monitor.userData.label = 'lg ultragear 32gs95ue (click it to play)';
    monitor.add(rbox(0.7141, 0.4118, 0.008, 0.004, black, 0, 0.37, -0.34));
    monitor.add(rbox(0.42, 0.26, 0.05, 0.02, black, 0, 0.35, -0.367));
    const texture = new THREE.CanvasTexture(screenCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.6973, 0.3922),
        new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
    );
    screen.position.set(0, 0.3729, -0.3359);
    monitor.add(screen);
    scene.add(monitor);
    const clamp = new THREE.Vector3(0.36, 0, -0.5);
    const top = new THREE.Vector3(0.36, 0.44, -0.5);
    const elbow = new THREE.Vector3(0.17, 0.4, -0.47);
    const vesa = new THREE.Vector3(0, 0.36, -0.4);
    const arm = new THREE.Group();
    arm.userData.label = 'monitor arm';
    arm.add(rbox(0.06, 0.06, 0.09, 0.008, metal, 0.36, -0.02, -0.5));
    arm.add(rod(clamp, top, 0.016, metal), rod(top, elbow, 0.013, metal), rod(elbow, vesa, 0.013, metal));
    arm.add(ball(0.02, metal, top), ball(0.018, metal, elbow), ball(0.016, metal, vesa));
    scene.add(arm);

    // Neo65: a silver aluminum case, turned a little, in GMK DMG 3: cream alphas, gray mods, and
    // Game Boy magenta on Esc and Enter.
    const u = 0.01905;
    const keyboard = new THREE.Group();
    keyboard.add(rbox(16 * u + 0.02, 0.024, 5 * u + 0.02, 0.004, mat(0xc9ccd1, 0.28, 0.9), 0, 0.012, 0));
    const capGeometries = new Map();
    const alpha = mat(0xe6dfcd, 0.75);
    const mod = mat(0x8b8c90, 0.75);
    const accent = mat(0x9b2257, 0.7);
    const capColor = (r, c, width, row) => {
        if ((r === 0 && c === 0) || (r === 2 && c === 12)) return accent;
        if (r === 4) return width === 6.25 ? alpha : mod;
        return width !== 1 || c === row.length - 1 || (r === 3 && c === 12) ? mod : alpha;
    };
    ROWS.forEach((row, r) => {
        let x = -8 * u;
        row.forEach((width, c) => {
            if (!capGeometries.has(width)) capGeometries.set(width, new RoundedBoxGeometry(width * u - 0.0028, 0.011, u - 0.0028, 2, 0.002));
            const cap = new THREE.Mesh(capGeometries.get(width), capColor(r, c, width, row));
            cap.position.set(x + (width * u) / 2, 0.0295, (r - 2) * u);
            keyboard.add(cap);
            x += width * u;
        });
    });
    keyboard.position.set(-0.2, 0, 0.04);
    keyboard.rotation.y = 0.14;
    keyboard.userData.label = 'neo65 sonic he+ with gmk dmg 3';
    scene.add(keyboard);

    // Artisan Raiden L in Daidai orange, 420 x 330 mm.
    const padCenter = new THREE.Vector3(0.21, 0.004, 0.04);
    const pad = new THREE.Group();
    pad.userData.label = 'artisan raiden, daidai orange';
    pad.add(rbox(0.42, 0.004, 0.33, 0.0019, mat(0x9c3c0e, 0.9), padCenter.x, 0.002, padCenter.z));
    pad.add(rbox(0.414, 0.0042, 0.324, 0.0019, mat(0xd9561a, 0.95), padCenter.x, 0.0021, padCenter.z));
    scene.add(pad);

    const mouse = buildMouse(THREE, mat);
    mouse.position.y = 0.004;
    mouse.userData.label = 'hitscan hyperlight';
    scene.add(mouse);

    const laptop = buildLaptop(THREE, mat, rbox);
    laptop.position.set(-0.55, 0, -0.3);
    laptop.rotation.y = 0.42;
    laptop.userData.label = 'macbook pro 16 (m1 pro), running claude code';
    scene.add(laptop);

    // House of Leaves with Murdle on top, spines to the camera, and the Xteink X4 on Murdle.
    const hol = buildBook(THREE, mat, [0.234, 0.033, 0.178], 0x34353b, {
        cover(ctx, w, h) {
            ctx.fillStyle = '#34353b';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = '#26272b';
            ctx.lineWidth = 6;
            for (let n = 0; n < 40; n++) {
                const x = (n * 97) % w, y = (n * 61) % h;
                ctx.strokeRect(x, y, 60 + (n % 5) * 30, 40 + (n % 3) * 50);
            }
            ctx.font = '64px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#8fa3e0';
            ctx.fillText('HOUSE', w / 2 - 110, h * 0.36);
            ctx.fillStyle = '#e8e8e8';
            ctx.fillText('OF LEAVES', w / 2 + 110, h * 0.36);
            ctx.fillStyle = '#d9c24a';
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.5, 22, 0, Math.PI * 2);
            ctx.fill();
        },
        spine(ctx, w, h) {
            ctx.fillStyle = '#2c2d32';
            ctx.fillRect(0, 0, w, h);
            ctx.font = `${h * 0.3}px Georgia, serif`;
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#8fa3e0';
            ctx.fillText('HOUSE', 60, h / 2);
            ctx.fillStyle = '#e8e8e8';
            ctx.fillText('OF LEAVES', 60 + ctx.measureText('HOUSE ').width, h / 2);
            ctx.textAlign = 'right';
            ctx.font = `${h * 0.24}px Georgia, serif`;
            ctx.fillText('DANIELEWSKI', w - 60, h / 2);
        },
    });
    hol.position.set(0.6, 0.0165, -0.32);
    hol.rotation.y = 0.08;
    const murdle = buildBook(THREE, mat, [0.231, 0.028, 0.155], 0xe23b2a, {
        cover(ctx, w, h) {
            ctx.fillStyle = '#e23b2a';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#f4ead6';
            ctx.fillRect(w * 0.07, h * 0.05, w * 0.86, h * 0.9);
            ctx.fillStyle = '#151515';
            ctx.textAlign = 'center';
            ctx.font = `bold ${w * 0.2}px Arial, sans-serif`;
            ctx.fillText('MURDLE', w / 2, h * 0.2);
            ctx.font = `italic ${w * 0.08}px Georgia, serif`;
            ctx.fillText('Volume 1', w / 2, h * 0.28);
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.62, w * 0.14, 0, Math.PI * 2);
            ctx.fill();
        },
        spine(ctx, w, h) {
            ctx.fillStyle = '#e23b2a';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#151515';
            ctx.font = `bold ${h * 0.5}px Arial, sans-serif`;
            ctx.textBaseline = 'middle';
            ctx.fillText('MURDLE', 60, h / 2);
            ctx.textAlign = 'right';
            ctx.font = `${h * 0.36}px Arial, sans-serif`;
            ctx.fillText('G.T. KARBER', w - 60, h / 2);
        },
    });
    murdle.position.set(0.6, 0.033 + 0.014, -0.325);
    murdle.rotation.y = -0.06;
    hol.userData.label = 'house of leaves';
    murdle.userData.label = 'murdle volume 1';
    scene.add(hol, murdle);
    const stack = 0.033 + 0.028;
    const reader = new THREE.Group();
    reader.add(rbox(0.069, 0.006, 0.114, 0.003, mat(0xf2f1ee, 0.7), 0, 0.003, 0));
    const page = drawnTexture(THREE, 240, 400, (ctx, w, h) => {
        ctx.fillStyle = '#e7e6e0';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#2a2a2a';
        for (let line = 0; line < 22; line++) ctx.fillRect(18, 30 + line * 16, line % 6 === 5 ? 120 : 204, 5);
    });
    const inkScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.092), mat(0xffffff, 0.9, 0, { map: page }));
    inkScreen.rotation.x = -Math.PI / 2;
    inkScreen.position.set(0, 0.0061, -0.005);
    reader.add(inkScreen);
    reader.position.set(0.6, stack, -0.32);
    reader.rotation.y = -0.25;
    reader.userData.label = 'xteink x4 running crosspoint';
    scene.add(reader);

    // YETI Rambler 10 oz mug in navy: a tapered steel body, a steel rim and a D handle, lid off,
    // with orange pekoe tea and the tea bag's tag hanging over the rim.
    const mug = new THREE.Group();
    const navy = mat(0x1f2c48, 0.75, 0.1);
    const steel = mat(0xc4c8cc, 0.25, 1);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.037, 0.084, 48, 1, true), navy);
    cup.position.y = 0.042;
    const inside = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0415, 0.0355, 0.084, 48, 1, true),
        mat(0xb9bdc2, 0.3, 1, { side: THREE.BackSide }),
    );
    inside.position.y = 0.044;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0423, 0.0013, 8, 48), steel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.0855;
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.041, 48), mat(0x6e3510, 0.08));
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.074;
    // The tea bag string runs over the rim toward the camera, and the tag hangs on the outside.
    const paper = mat(0xf3efe4, 0.9);
    const string = rod(new THREE.Vector3(0, 0.074, 0.01), new THREE.Vector3(0, 0.087, 0.0425), 0.0004, paper);
    const hang = rod(new THREE.Vector3(0, 0.087, 0.0425), new THREE.Vector3(0, 0.062, 0.0445), 0.0004, paper);
    const label = drawnTexture(THREE, 128, 160, (ctx, w, h) => {
        ctx.fillStyle = '#f3efe4';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#c0581c';
        ctx.fillRect(0, 0, w, 34);
        ctx.fillStyle = '#5a3a20';
        ctx.font = 'italic 24px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('orange', w / 2, 86);
        ctx.fillText('pekoe', w / 2, 116);
    });
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.001), [
        paper, paper, paper, paper, mat(0xffffff, 0.9, 0, { map: label }), paper,
    ]);
    tag.position.set(0, 0.052, 0.0455);
    tag.rotation.x = 0.07;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 12, 24, Math.PI), navy);
    handle.scale.set(1, 1, 0.6);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.04, 0.045, 0);
    mug.add(cup, inside, rim, tea, string, hang, tag, handle);
    mug.position.set(0.58, 0, -0.04);
    mug.rotation.y = -0.49; // tag toward the home camera
    mug.userData.label = 'yeti rambler 10 oz mug, orange pekoe tea';
    scene.add(mug);

    scene.traverse(object => {
        if (object.isMesh && !object.material.isMeshBasicMaterial && object !== wall) object.castShadow = object.receiveShadow = true;
    });
    wall.receiveShadow = true;

    const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.01, 10);
    const items = [monitor, arm, keyboard, pad, mouse, laptop, hol, murdle, reader, mug];
    return { scene, camera, texture, mouse, padCenter, items, monitor };
}

async function open() {
    const controller = new AbortController();
    const { signal } = controller;
    const overlay = document.createElement('div');
    overlay.className = 'aim-overlay';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'aim-close';
    close.textContent = '← back to the page';
    const about = document.createElement('p');
    about.className = 'aim-about';
    about.textContent = "you found my desk (more or less). drag to look around and hover over things to see what they are. the monitor's running a micro version of 1wall6targets TE from kovaak's, six targets on a tiny wall for 60 seconds, so click it to play and see how you do";
    overlay.append(close, about);
    document.body.append(overlay);

    let lib;
    try {
        const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }, { OrbitControls }] = await Promise.all([
            import('three'),
            import('three/addons/geometries/RoundedBoxGeometry.js'),
            import('three/addons/environments/RoomEnvironment.js'),
            import('three/addons/controls/OrbitControls.js'),
        ]);
        lib = { THREE, RoundedBoxGeometry, RoomEnvironment, OrbitControls };
    } catch {
        overlay.append('Could not load three.js.');
        close.addEventListener('click', () => overlay.remove(), { signal });
        return;
    }

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = SCREEN.w;
    screenCanvas.height = SCREEN.h;
    const ctx = screenCanvas.getContext('2d');
    const { THREE } = lib;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    const { scene, camera, texture, mouse, padCenter, items, monitor } = buildDesk(lib, renderer, screenCanvas);
    const canvas = renderer.domElement;
    overlay.prepend(canvas);
    const tip = document.createElement('div');
    tip.className = 'aim-tip';
    overlay.append(tip);

    // Drag to orbit and scroll to zoom, kept above the desk and in front of the wall. A round
    // snaps back to the home view.
    const eye = new THREE.Vector3(0.02, 0.84, 1.2);
    const look = new THREE.Vector3(0.0, 0.25, -0.12);
    const controls = new lib.OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 0.3;
    controls.maxDistance = 1.6;
    controls.maxPolarAngle = 1.45;
    controls.minAzimuthAngle = -1.2;
    controls.maxAzimuthAngle = 1.2;
    function home() {
        camera.position.copy(eye);
        controls.target.copy(look);
        controls.update();
    }
    home();

    // What is under the pointer: the labelled item it hits first.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    function itemAt(event) {
        pointer.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        let object = raycaster.intersectObjects(items, true)[0]?.object;
        while (object && !object.userData.label) object = object.parent;
        return object;
    }

    let mode = 'idle'; // idle, playing, done
    let crosshair = { x: SCREEN.w / 2, y: SCREEN.h / 2 };
    let targets = [], hits = 0, clicks = 0, ttks = [], start = 0, last = 0, result = null;
    let unlockedAt = 0, frame;

    function startRound() {
        targets = [];
        for (let n = 0; n < TARGET_COUNT; n++) targets.push(spawn(targets));
        hits = 0; clicks = 0; ttks = [];
        crosshair = { x: SCREEN.w / 2, y: SCREEN.h / 2 };
        start = last = performance.now();
        mode = 'playing';
        tip.textContent = '';
        controls.enabled = false;
        home();
    }

    function endRound() {
        mode = 'done';
        const s = score(hits, clicks, ttks);
        const best = loadBest();
        const isBest = hits > 0 && (!best || hits > best.hits);
        if (isBest) localStorage.setItem(BEST_KEY, JSON.stringify(s));
        result = [
            `${summary(s)}${isBest ? ' (new best)' : ''}`,
            best && !isBest ? `your best: ${summary(best)}` : '',
            NORMAN_BEST ? `norman: ${summary(NORMAN_BEST)}` : '',
        ].filter(Boolean);
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        controls.enabled = true;
    }

    function text(lines, y) {
        ctx.fillStyle = '#e8e8e8';
        ctx.font = '26px Arial, sans-serif';
        ctx.textAlign = 'center';
        lines.forEach((line, n) => ctx.fillText(line, SCREEN.w / 2, y + n * 34));
    }

    function draw(now) {
        ctx.fillStyle = '#202226';
        ctx.fillRect(0, 0, SCREEN.w, SCREEN.h);
        ctx.fillStyle = '#596069';
        ctx.fillRect(WALL.x, WALL.y, WALL.w, WALL.h);
        if (mode === 'playing') {
            const left = Math.max(0, ROUND_MS - (now - start));
            text([`${(left / 1000).toFixed(1)}s · ${hits} hits`], WALL.y - 20);
            ctx.fillStyle = '#ff3b3b';
            for (const t of targets) {
                ctx.beginPath();
                ctx.arc(t.x, t.y, TARGET_R, 0, Math.PI * 2);
                ctx.fill();
            }
        } else {
            text(['1wall6targets TE, micro', 'click to start'], WALL.y - 50);
            if (mode === 'idle') text(['esc to leave'], WALL.y + WALL.h + 50);
            if (mode === 'done') text([...result, 'esc to leave'], WALL.y + WALL.h + 50);
        }
        ctx.strokeStyle = '#3cff6e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(crosshair.x - 7, crosshair.y); ctx.lineTo(crosshair.x + 7, crosshair.y);
        ctx.moveTo(crosshair.x, crosshair.y - 7); ctx.lineTo(crosshair.x, crosshair.y + 7);
        ctx.stroke();
        texture.needsUpdate = true;
    }

    function loop(now) {
        if (mode === 'playing' && now - start >= ROUND_MS) endRound();
        draw(now);
        mouse.position.set(
            padCenter.x + (crosshair.x - SCREEN.w / 2) * METERS_PER_PX,
            padCenter.y,
            padCenter.z + (crosshair.y - SCREEN.h / 2) * METERS_PER_PX,
        );
        controls.update();
        renderer.render(scene, camera);
        frame = requestAnimationFrame(loop);
    }

    function leave() {
        cancelAnimationFrame(frame);
        controller.abort();
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        renderer.dispose();
        controls.dispose();
        renderer.forceContextLoss();
        overlay.remove();
    }

    // The lock needs the click's user activation, so request it before anything else.
    // Chrome refuses a new lock for about a second after the last one ends: the next click works.
    // Only a click on the monitor plays: a drag that ends on it only turned the camera.
    let downAt = null;
    canvas.addEventListener('pointerdown', event => { downAt = [event.clientX, event.clientY]; }, { signal });
    canvas.addEventListener('click', event => {
        const dragged = downAt && Math.hypot(event.clientX - downAt[0], event.clientY - downAt[1]) > 5;
        if (mode !== 'playing' && !dragged && itemAt(event) === monitor) canvas.requestPointerLock()?.catch(() => {});
    }, { signal });
    canvas.addEventListener('pointerleave', () => { tip.textContent = ''; }, { signal });
    document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement === canvas) startRound();
        else {
            unlockedAt = performance.now();
            if (mode === 'playing') endRound();
        }
    }, { signal });
    document.addEventListener('mousemove', event => {
        if (document.pointerLockElement !== canvas) {
            if (event.target !== canvas) return;
            const item = itemAt(event);
            tip.textContent = item?.userData.label ?? '';
            tip.style.left = `${event.clientX}px`;
            tip.style.top = `${event.clientY}px`;
            // On the right half the label sits left of the pointer so it never runs off screen.
            tip.style.transform = event.clientX > innerWidth / 2 ? 'translate(calc(-100% - 14px), 14px)' : '';
            canvas.style.cursor = item === monitor ? 'pointer' : 'grab';
            return;
        }
        crosshair.x = Math.min(SCREEN.w, Math.max(0, crosshair.x + event.movementX * SENSITIVITY));
        crosshair.y = Math.min(SCREEN.h, Math.max(0, crosshair.y + event.movementY * SENSITIVITY));
    }, { signal });
    canvas.addEventListener('mousedown', event => {
        if (mode !== 'playing' || event.button !== 0) return;
        clicks++;
        const index = hitIndex(targets, crosshair.x, crosshair.y);
        if (index < 0) return;
        const now = performance.now();
        ttks.push(now - last);
        last = now;
        hits++;
        targets[index] = spawn(targets.filter((_, n) => n !== index));
    }, { signal });
    // Some browsers also send the Esc that released the lock. Only a later Esc leaves.
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && mode !== 'playing' && performance.now() - unlockedAt > 300) leave();
    }, { signal });
    addEventListener('resize', () => {
        renderer.setSize(innerWidth, innerHeight);
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
    }, { signal });
    close.addEventListener('click', leave, { signal });

    frame = requestAnimationFrame(loop);
}

if (typeof document !== 'undefined' && matchMedia('(pointer: fine)').matches && 'requestPointerLock' in Element.prototype) {
    // At the very bottom of the page the cursor turns into a crosshair and red dots float up.
    // Hitting one opens the desk.
    setInterval(() => {
        const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
        document.documentElement.classList.toggle('aim-page', atBottom);
        if (!atBottom || document.querySelector('.aim-overlay')) return;
        const dot = document.createElement('div');
        dot.className = 'aim-dot';
        dot.style.left = `${5 + Math.random() * 90}vw`;
        dot.style.animationDuration = `${3 + Math.random() * 3}s`;
        dot.addEventListener('animationend', () => dot.remove());
        dot.addEventListener('mousedown', () => {
            document.querySelectorAll('.aim-dot').forEach(d => d.remove());
            open();
        });
        document.body.append(dot);
    }, 500);
}
