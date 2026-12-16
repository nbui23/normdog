// The beli receipt's photo plate. Hovering, focusing or tapping a line that has photos slides the
// plate out beside the receipt with that place's first photo; the arrows, a tap on the photo or
// the arrow keys step through the rest. On phones the plate opens inside the receipt under its line
// instead, and tapping that line again closes it. There the city is not a link (it filled half of each
// line, so taps opened maps instead of photos): the plate's map link carries it. Without JS the receipt still opens, just without photos.
const pop = document.getElementById('receipt');
const plate = pop?.querySelector('.plate');

if (plate) {
    const rows = [...pop.querySelectorAll('.receipt [data-place]')];
    const photos = [...plate.querySelectorAll('img')];
    const receipt = pop.querySelector('.receipt');
    const phone = matchMedia('(max-width: 700px)');
    let place = null;
    let index = 0;

    function show(nextPlace, step = 0) {
        const own = photos.filter(img => img.dataset.place === nextPlace);
        if (!own.length) return;
        index = nextPlace === place ? (index + step + own.length) % own.length : 0;
        place = nextPlace;
        photos.forEach(img => { img.hidden = img !== own[index]; });
        const row = rows.find(r => r.dataset.place === place);
        rows.forEach(r => r.classList.toggle('hot', r === row));
        plate.querySelector('.plate-name').textContent = [...row.children].map(c => c.textContent).join(' · ');
        plate.querySelector('.plate-map').href = row.querySelector('a').href;
        plate.querySelector('.plate-count').textContent = `${index + 1}/${own.length}`;
        plate.hidden = false;
        if (phone.matches) {
            if (plate.previousElementSibling !== row) row.after(plate);
            row.scrollIntoView({ block: 'nearest' });
        } else if (plate.parentElement !== pop) receipt.after(plate);
    }

    function hide() {
        plate.hidden = true;
        rows.forEach(r => r.classList.remove('hot'));
        place = null;
    }

    for (const row of rows) {
        // A tap on a phone also fires these before its click, which would then close what they opened.
        row.addEventListener('pointerenter', () => { if (!phone.matches) show(row.dataset.place); });
        row.addEventListener('focus', () => { if (!phone.matches) show(row.dataset.place); });
        row.addEventListener('click', event => {
            if (event.target.closest('a')) return;
            if (phone.matches && place === row.dataset.place && !plate.hidden) hide();
            else show(row.dataset.place);
        });
    }
    plate.addEventListener('click', event => {
        const button = event.target.closest('[data-step]');
        if (button) show(place, Number(button.dataset.step));
        else if (event.target.tagName === 'IMG') show(place, 1);
    });
    pop.addEventListener('keydown', event => {
        if (!place) return;
        if (event.key === 'ArrowRight') show(place, 1);
        if (event.key === 'ArrowLeft') show(place, -1);
    });
}
