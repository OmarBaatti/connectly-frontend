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

/** A single person: their photo (or initial) in a ring. */
export function personElement(user: NonNullable<MapPin['user']>): HTMLElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.dataset.pin = 'person'
  element.setAttribute('aria-label', `${user.username} on the map`)
  element.className = 'cursor-pointer rounded-full border-2 border-brand bg-glass-strong p-0.5 shadow-glass transition-transform hover:scale-110'
  element.append(avatar(user.username, user.profileImageUrl, 30))
  return element
}

/** Several people close together: a bubble with how many, bigger the more there are. */
export function clusterElement(count: number): HTMLElement {
  const size = Math.round(Math.min(72, 38 + Math.log2(count) * 7))
  const element = document.createElement('button')
  element.type = 'button'
  element.dataset.pin = 'cluster'
  element.setAttribute('aria-label', `${count} people, zoom in`)
  element.className = 'glass grid cursor-pointer place-items-center rounded-full font-semibold text-ink transition-transform hover:scale-110'
  element.style.width = element.style.height = `${size}px`
  element.style.background = 'color-mix(in oklab, var(--accent) 58%, transparent)'
  element.textContent = count > 999 ? `${Math.round(count / 100) / 10}k` : String(count)
  return element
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
