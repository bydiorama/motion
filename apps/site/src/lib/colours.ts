/** Resolves stylesheet roles to plain colours a canvas can use: roles may hold light-dark() or color-mix(). */
export function colours(near: Element, roles: readonly string[]) {
  const probe = document.createElement('i');
  probe.hidden = true;
  near.after(probe);
  const resolved = roles.map(role => {
    probe.style.color = `var(${role})`;
    return getComputedStyle(probe).color;
  });
  probe.remove();
  return resolved;
}

/** The band's four tiles, faintest first. */
export const bandRoles = ['--band-1', '--band-2', '--band-3', '--band-4'] as const;
