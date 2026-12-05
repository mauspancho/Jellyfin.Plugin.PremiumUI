/**
 * Mantiene sincronizada la altura real de la barra superior.
 *
 * En Inicio la cabecera mide 48 px, pero en Películas y Series React monta un
 * segundo `MuiToolbar` (título, paginación, "Reproducir todo") y la barra pasa
 * a medir 96 px o más. El espaciador nativo que Jellyfin coloca bajo el
 * `header` ya refleja esa altura, pero el plugin lo reemplaza para sumarle la
 * separación flotante. Si se usara un valor fijo, la barra taparía la primera
 * fila de tarjetas.
 *
 * `ResizeObserver` es event-driven: no hay polling. Reacciona cuando la barra
 * gana o pierde el segundo toolbar, al cambiar el ancho (responsive) o al
 * navegar; y se vuelve a enlazar si React sustituye el elemento `header`.
 */

const HEADER_SELECTOR = 'header.MuiAppBar-root';

let observed: HTMLElement | null = null;
let observer: ResizeObserver | null = null;

function updateHeight(): void {
    if (!observed) {
        return;
    }

    const height = Math.ceil(observed.getBoundingClientRect().height);

    if (height > 0) {
        document.documentElement.style.setProperty('--pui-header-height', `${height}px`);
    }
}

function findHeader(): HTMLElement | null {
    return document.querySelector<HTMLElement>(HEADER_SELECTOR);
}

/** Enlaza el observador con la cabecera actual y publica su altura. */
export function applyHeaderLayout(): void {
    const header = findHeader();

    if (!header) {
        return;
    }

    if (header !== observed) {
        observer?.disconnect();
        observed = header;

        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(updateHeight);
            observer.observe(header);
        }
    }

    updateHeight();
}

/** Suelta el observador (plugin desactivado). */
export function resetHeaderLayout(): void {
    observer?.disconnect();
    observer = null;
    observed = null;
    document.documentElement.style.removeProperty('--pui-header-height');
}
