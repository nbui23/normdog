// Puts the page inside an Xteink X4: each <hr> in the Markdown starts a new screen, and the
// front keys, side rocker and arrow keys turn pages with an e-ink flash. Without JS the page
// stays a normal scrolling page.
const DEVICE_HEIGHT = 987; // logical px: a 480x800 screen in a 69x114 mm body
const DEVICE_WIDTH = 598;
const narrow = matchMedia('(max-width: 600px)'); // phones drop the side bezels (styles.css)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function button(className, label, onClick) {
    const element = document.createElement('button');
    element.className = className;
    element.type = 'button';
    element.setAttribute('aria-label', label);
    element.addEventListener('click', onClick);
    return element;
}

function buildPages() {
    const pages = [document.createElement('section')];
    for (const node of [...document.body.childNodes]) {
        if (node.nodeName === 'SCRIPT') continue;
        if (node.nodeName === 'HR') {
            node.remove();
            pages.push(document.createElement('section'));
        }
        else pages.at(-1).append(node);
    }
    pages.forEach(page => { page.className = 'x4-page'; });
    return pages;
}

function mount() {
    const title = document.querySelector('h1')?.textContent ?? document.title;
    const pages = buildPages();
    let current = 0;

    const screen = document.createElement('div');
    screen.className = 'x4-screen';
    const status = document.createElement('div');
    status.className = 'x4-status';
    screen.append(...pages, status);

    function show(index) {
        current = Math.max(0, Math.min(pages.length - 1, index));
        pages.forEach((page, i) => { page.hidden = i !== current; });
        status.innerHTML = `<span></span><span>${current + 1} / ${pages.length}</span>`;
        status.firstChild.textContent = title;
        status.style.setProperty('--progress', `${((current + 1) / pages.length) * 100}%`);
    }

    function turn(index) {
        if (index === current || index < 0 || index >= pages.length) return;
        if (reducedMotion) return show(index);
        screen.classList.add('x4-flash');
        setTimeout(() => { show(index); screen.classList.remove('x4-flash'); }, 120);
    }

    const goHome = () => { location.href = 'index.html'; };
    const prev = () => turn(current - 1);
    const next = () => turn(current + 1);

    // On-screen labels over the front keys. They are tappable too, since most people expect a touchscreen.
    const hints = document.createElement('div');
    hints.className = 'x4-hints';
    for (const [text, onClick] of [['home', goHome], ['cover', () => turn(0)], ['‹ prev', prev], ['next ›', next]]) {
        const hint = button('', text, onClick);
        hint.textContent = text;
        hints.append(hint);
    }
    screen.append(hints);

    const device = document.createElement('div');
    device.className = 'x4';
    const leftKey = document.createElement('div');
    leftKey.className = 'x4-key x4-key-left';
    leftKey.append(button('', 'home', goHome), button('', 'cover', () => turn(0)));
    const rightKey = document.createElement('div');
    rightKey.className = 'x4-key x4-key-right';
    rightKey.append(button('', 'previous page', prev), button('', 'next page', next));
    const rocker = document.createElement('div');
    rocker.className = 'x4-rocker';
    rocker.append(button('', 'previous page', prev), button('', 'next page', next));
    const power = document.createElement('span');
    power.className = 'x4-power';
    const edge = document.createElement('span');
    edge.className = 'x4-edge';
    device.append(screen, leftKey, rightKey, rocker, power, edge);

    const stage = document.createElement('div');
    stage.className = 'x4-stage';
    stage.append(device);
    document.body.prepend(stage);
    document.body.classList.add('x4-body');

    addEventListener('keydown', event => {
        if (event.target.closest?.('button, a')) return; // let Space and Enter press the focused control
        if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') next();
        else if (event.key === 'ArrowLeft' || event.key === 'PageUp') prev();
        else return;
        event.preventDefault();
    });
    let touchX = null;
    screen.addEventListener('touchstart', event => { touchX = event.touches[0].clientX; }, { passive: true });
    screen.addEventListener('touchend', event => {
        const dx = event.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    });

    // Scale the whole device to fit the window, so every screen lays out the same everywhere.
    const fit = () => {
        device.style.zoom = narrow.matches
            ? Math.min(1, innerWidth / 480, innerHeight / (DEVICE_HEIGHT - 49))
            : Math.min(1, (innerHeight - 32) / DEVICE_HEIGHT, (innerWidth - 24) / DEVICE_WIDTH);
    };
    addEventListener('resize', fit);
    fit();
    show(0);
}

mount();
