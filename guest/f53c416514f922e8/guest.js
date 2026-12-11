const guestPages = [...document.querySelectorAll('[data-guest-page]')];
const guestMenuLinks = document.querySelectorAll('.guest-menu a');

function showGuestPage(moveFocus) {
    const activePage = guestPages.find(page => `#${page.id}` === window.location.hash) ?? guestPages[0];

    for (const page of guestPages) {
        page.style.display = page === activePage ? 'block' : 'none';
    }

    for (const link of guestMenuLinks) {
        if (link.hash === `#${activePage.id}`) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    }

    if (moveFocus) {
        activePage.querySelector('h1, h2').focus({ preventScroll: true });
        window.scrollTo(0, 0);
    }
}

showGuestPage(false);
window.addEventListener('hashchange', () => showGuestPage(true));
