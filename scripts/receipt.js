// The beli receipt's photo plate. Hovering, focusing or tapping a line that has photos slides the
// plate out beside the receipt with that place's first photo; the arrows, a tap on the photo or
// the arrow keys step through the rest. Without JS the receipt still opens, just without photos.
const pop = document.getElementById('receipt');
const plate = pop?.querySelector('.plate');

if (plate) {
    const rows = [...pop.querySelectorAll('.receipt [data-place]')];
    const photos = [...plate.querySelectorAll('img')];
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
        plate.querySelector('.plate-count').textContent = `${index + 1}/${own.length}`;
        plate.hidden = false;
    }

    for (const row of rows) {
        row.addEventListener('pointerenter', () => show(row.dataset.place));
        row.addEventListener('focus', () => show(row.dataset.place));
        row.addEventListener('click', () => show(row.dataset.place));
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
