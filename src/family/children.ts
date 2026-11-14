/** Which of the Family's Children a device plays as or shows. Pure functions only. */
import type { ChildState, FamilyState, Membership } from "./transport";

/** The Child playing on this device, or undefined when nobody is (a Parent Device). */
export const playingChild = ({ state, playingChildId }: Membership): ChildState | undefined =>
  state.children.find((c) => c.child.id === playingChildId);

// shortcut: a Parent Device shows the first Child until the Progress page and Settings show each Child (#36, #37).
/** The Child this device shows: the Playing Child, else the first Child. */
export const shownChild = (membership: Membership): ChildState => playingChild(membership) ?? membership.state.children[0];

/** The Family state with the Child `childId` changed by `change`. */
export const withChild = (state: FamilyState, childId: string, change: (c: ChildState) => ChildState): FamilyState => ({
  ...state,
  children: state.children.map((c) => (c.child.id === childId ? change(c) : c)),
});
