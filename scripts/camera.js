// Shows the gallery's photo strip on the back screen of an old compact camera. The strip keeps
// its scroll-snap, so swiping still works; the 4-way pad and arrow keys step one photo at a
// time. In a portrait window the camera is held sideways (styles.css). Without JS the page
// stays a plain sideways strip.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function button(className, label, text, onClick) {
    const element = document.createElement('button');
    element.className = className;
    element.type = 'button';
    element.setAttribute('aria-label', label);
    element.textContent = text;
    element.addEventListener('click', onClick);
    return element;
}

function part(className, text = '') {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = text;
    element.setAttribute('aria-hidden', 'true');
    return element;
}

function mount() {
    const strip = document.querySelector('.filmstrip');
    if (!strip) return;
    const count = strip.querySelectorAll('img').length;

    const lcd = document.createElement('div');
    lcd.className = 'cam-lcd';
    const fileNumber = part('cam-osd cam-osd-top');
    const counter = part('cam-osd cam-osd-bottom');
    const camera = document.createElement('div');
    camera.className = 'camera';
    strip.replaceWith(camera);
    lcd.append(strip, fileNumber, counter);

    const index = () => Math.round(strip.scrollLeft / strip.clientWidth);
    const go = step => strip.scrollBy({ left: step * strip.clientWidth, behavior: 'smooth' });
    const update = () => {
        const n = index() + 1;
        fileNumber.textContent = `▶ 100-${String(n).padStart(4, '0')}`;
        counter.textContent = `${n}/${count}`;
    };
    strip.addEventListener('scroll', update, { passive: true });

    const snap = () => {
        if (!reducedMotion) strip.animate([{ filter: 'brightness(4)' }, { filter: 'none' }], { duration: 300 });
    };
    const top = document.createElement('div');
    top.className = 'cam-top';
    top.append(part('cam-dial'), part('cam-power'), button('cam-shutter', 'take a picture', '', snap));

    const head = document.createElement('div');
    head.className = 'cam-head';
    head.append(part('cam-viewfinder'), part('cam-led'));

    const pad = document.createElement('div');
    pad.className = 'cam-pad';
    pad.append(
        button('cam-pad-left', 'previous photo', '◀', () => go(-1)),
        button('cam-pad-ok', 'first photo', 'OK', () => strip.scrollTo({ left: 0, behavior: 'smooth' })),
        button('cam-pad-right', 'next photo', '▶', () => go(1)),
    );
    const buttons = document.createElement('div');
    buttons.className = 'cam-buttons';
    buttons.append(
        button('cam-btn', 'back to home', 'MENU', () => { location.href = 'index.html'; }),
        button('cam-btn', 'show or hide the photo number', 'DISP', () => lcd.classList.toggle('cam-osd-off')),
    );
    const zoom = part('cam-zoom');
    zoom.append(part('', 'W'), part('', 'T'));

    const controls = document.createElement('div');
    controls.className = 'cam-controls';
    controls.append(head, zoom, pad, buttons, part('cam-speaker'), part('cam-grip'));

    camera.append(top, lcd, controls);

    addEventListener('keydown', event => {
        if (document.activeElement === strip || event.target.closest?.('button, a')) return;
        if (event.key === 'ArrowRight') go(1);
        else if (event.key === 'ArrowLeft') go(-1);
        else return;
        event.preventDefault();
    });
    update();
}

mount();
