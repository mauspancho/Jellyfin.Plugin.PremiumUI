import type { PremiumUiConfig } from '../types';

/**
 * Reemplaza el icono y el nombre de la barra superior de Jellyfin.
 *
 * Jellyfin Web 12.4 dibuja la cabecera con React/MUI: dentro del enlace a
 * Inicio (`header a[href="#/"]`) hay un `img` con el icono nativo y un nodo de
 * texto con el nombre del servidor. Solo se cambian esos dos valores; el
 * enlace, sus eventos y el resto de la barra siguen intactos.
 *
 * React puede volver a pintar la cabecera al navegar, así que un
 * `MutationObserver` reaplica la marca cuando detecta un reemplazo. Las
 * escrituras se comparan antes de hacerse para no provocar bucles.
 */

const LINK_SELECTOR = 'header a[href="#/"]';
const LOGO_FLAG = 'puiBrandLogo';
const ORIGINAL_SRC = 'puiBrandOriginalSrc';
const ORIGINAL_TITLE = 'puiBrandOriginalTitle';
const MAX_TITLE_LENGTH = 48;

let observer: MutationObserver | null = null;
let observedHeader: HTMLElement | null = null;
let logo = '';
let title = '';

function readBranding(config: PremiumUiConfig): { logo: string; title: string } {
    const source = config.branding;
    const rawLogo = typeof source?.logo === 'string' ? source.logo.trim() : '';
    const rawTitle = typeof source?.title === 'string' ? source.title.trim() : '';

    return {
        // Mismo filtro que el backend: solo data URLs de imagen raster.
        logo: /^data:image\/(?:png|jpe?g|webp);base64,/i.test(rawLogo) ? rawLogo : '',
        title: rawTitle.slice(0, MAX_TITLE_LENGTH)
    };
}

function applyLogo(link: HTMLElement, value: string): void {
    const image = link.querySelector<HTMLImageElement>('img');

    if (value.length === 0) {
        if (!image) {
            return;
        }

        if (image.dataset[LOGO_FLAG] === 'on') {
            const original = image.dataset[ORIGINAL_SRC] ?? '';

            if (original.length > 0) {
                image.setAttribute('src', original);
            }

            delete image.dataset[LOGO_FLAG];
            delete image.dataset[ORIGINAL_SRC];
        }

        return;
    }

    if (!image) {
        // La cabecera actual siempre trae un `img`; si una versión futura lo
        // sustituye, se inserta un icono propio al principio del enlace.
        const created = document.createElement('img');
        created.alt = '';
        created.setAttribute('aria-hidden', 'true');
        created.style.maxHeight = '1.25em';
        created.style.maxWidth = '1.25em';
        created.dataset[LOGO_FLAG] = 'on';
        created.setAttribute('src', value);
        link.insertBefore(created, link.firstChild);
        return;
    }

    if (image.dataset[LOGO_FLAG] !== 'on') {
        const native = image.getAttribute('src');

        if (native) {
            image.dataset[ORIGINAL_SRC] = native;
        }

        image.dataset[LOGO_FLAG] = 'on';
    }

    if (image.getAttribute('src') !== value) {
        image.setAttribute('src', value);
    }
}

function directTextNode(link: HTMLElement): Text | null {
    for (const node of Array.from(link.childNodes)) {
        // Node.TEXT_NODE (3): se evita depender del global `Node`, que no
        // existe en todos los entornos donde se evalúa el bundle (jsdom).
        if (node.nodeType === 3 && (node.textContent ?? '').trim().length > 0) {
            return node as Text;
        }
    }

    return null;
}

function applyTitle(link: HTMLElement, value: string): void {
    const node = directTextNode(link);

    if (!node) {
        return;
    }

    const current = node.textContent ?? '';
    const original = link.dataset[ORIGINAL_TITLE];

    if (value.length === 0) {
        if (original !== undefined && current !== original) {
            node.textContent = original;
        }

        delete link.dataset[ORIGINAL_TITLE];
        return;
    }

    // React puede volver a pintar el nombre del servidor: si el texto no es
    // el que acabamos de aplicar, se conserva como valor nativo al que volver.
    if (current !== value && current !== original) {
        link.dataset[ORIGINAL_TITLE] = current;
    }

    if (node.textContent !== value) {
        node.textContent = value;
    }
}

function apply(): void {
    const header = document.querySelector<HTMLElement>('header');
    const link = header?.querySelector<HTMLElement>(LINK_SELECTOR);

    if (!header || !link) {
        return;
    }

    applyLogo(link, logo);
    applyTitle(link, title);
    watchHeader(header);
}

function watchHeader(header: HTMLElement): void {
    if (observedHeader === header && observer) {
        return;
    }

    observer?.disconnect();
    observedHeader = header;
    observer = new MutationObserver(() => apply());
    observer.observe(header, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['src', 'class']
    });
}

/** Aplica la marca configurada; con valores vacíos deja la cabecera nativa. */
export function applyBranding(config: PremiumUiConfig): void {
    const next = readBranding(config);
    logo = next.logo;
    title = next.title;
    apply();
}

/** Devuelve la cabecera a su estado nativo (plugin desactivado). */
export function resetBranding(): void {
    logo = '';
    title = '';
    apply();
}
