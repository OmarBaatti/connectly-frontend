import type { MapPin } from './types'

const initial = (name: string) => name.charAt(0).toUpperCase() || '?'

function avatar(name: string, image: string | undefined, size: number): HTMLElement {
  const holder = document.createElement('span')
  holder.className = 'grid place-items-center overflow-hidden rounded-full bg-gradient-to-br from-brand to-accent-strong font-semibold text-brand-ink'
  holder.style.width = holder.style.height = `${size}px`
  holder.style.fontSize = `${size * 0.42}px`
  if (image) {
    const img = document.createElement('img')
    img.src = image
    img.alt = ''
    img.className = 'size-full object-cover'
    // A photo that fails to load falls back to the initial.
    img.onerror = () => {
      img.remove()
      holder.textContent = initial(name)
    }
    holder.append(img)
  } else {
    holder.textContent = initial(name)
  }
  return holder
}

/**
 * What a pin is made of. MapLibre positions the element it is given by rewriting its `transform` on every move, so
 * that element must carry no transition or scale of its own: a transition makes the pin glide behind the map, and a
 * hover scale moves it off the cursor. The anchor is therefore a bare box, and the button inside it takes the hover.
 */
function pin(kind: string, button: HTMLButtonElement): HTMLElement {
  const anchor = document.createElement('div')
  anchor.dataset.pin = kind
  button.type = 'button'
  button.classList.add('cursor-pointer', 'transition-transform', 'hover:scale-110', 'focus-visible:scale-110')
  anchor.append(button)
  return anchor
}

/** A single person: their photo (or initial) in a ring. */
export function personElement(user: NonNullable<MapPin['user']>): HTMLElement {
  const button = document.createElement('button')
  button.setAttribute('aria-label', `${user.username} on the map`)
  button.classList.add('block', 'rounded-full', 'border-2', 'border-brand', 'bg-glass-strong', 'p-0.5', 'shadow-glass')
  button.append(avatar(user.username, user.profileImageUrl, 30))
  return pin('person', button)
}

/** Several people close together: a bubble with how many, bigger the more there are. */
export function clusterElement(count: number): HTMLElement {
  const size = Math.round(Math.min(72, 38 + Math.log2(count) * 7))
  const button = document.createElement('button')
  button.setAttribute('aria-label', `${count} people, zoom in`)
  button.classList.add('glass', 'grid', 'place-items-center', 'rounded-full', 'font-semibold', 'text-ink')
  button.style.width = button.style.height = `${size}px`
  button.style.background = 'color-mix(in oklab, var(--accent) 58%, transparent)'
  button.textContent = count > 999 ? `${Math.round(count / 100) / 10}k` : String(count)
  return pin('cluster', button)
}

/** Your own place: highlighted and labelled, so you can tell it from everyone else. */
export function ownElement(username: string, image: string | undefined): HTMLElement {
  const element = document.createElement('div')
  element.dataset.pin = 'own'
  element.setAttribute('aria-label', 'Your place on the map')
  element.className = 'flex flex-col items-center'
  const ring = document.createElement('span')
  ring.className = 'own-pin-ring rounded-full border-[3px] border-brand bg-glass-strong p-0.5'
  ring.append(avatar(username, image, 36))
  const label = document.createElement('span')
  label.className = 'glass mt-1 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold'
  label.textContent = 'You'
  element.append(ring, label)
  return element
}
