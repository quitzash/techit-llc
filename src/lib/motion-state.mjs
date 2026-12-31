export const clamp = value => Math.max(0, Math.min(1, value));

// Pinned chapters advance only through their sticky travel; unpinned sections
// use their visible journey through the viewport. Both keep CSS inputs bounded.
export function sectionProgress(top, height, viewportHeight, headerHeight = 80, pinned = true) {
  if (pinned && height > viewportHeight) {
    return clamp((headerHeight - top) / Math.max(1, height - viewportHeight + headerHeight));
  }
  return clamp((viewportHeight * .7 - top) / Math.max(1, height + viewportHeight * .35));
}
