/** Which of the Family's Children a device plays as or shows. Pure functions only. */
import { defaultPlayingChildId, type ChildState, type FamilyState, type Membership } from "./transport";

/** The Child with id `id` among `children`, or undefined. */
export const childById = (children: ChildState[], id: string | null | undefined): ChildState | undefined =>
  children.find((c) => c.child.id === id);

/** The Child playing on this device, or undefined when nobody is (a Parent Device). */
export const playingChild = ({ state, playingChildId }: Membership): ChildState | undefined => childById(state.children, playingChildId);

/** The Child this device shows: the Playing Child, else the first Child. */
export const shownChild = (membership: Membership): ChildState => playingChild(membership) ?? membership.state.children[0];

/** The Family state with the Child `childId` changed by `change`. */
export const withChild = (state: FamilyState, childId: string, change: (c: ChildState) => ChildState): FamilyState => ({
  ...state,
  children: state.children.map((c) => (c.child.id === childId ? change(c) : c)),
});

/**
 * The membership after a change of Family state: on a Play Device, a Playing Child no longer listed gives way to the only Child, or to asking who's playing.
 * A Parent Device keeps the gone Child's id, so it still acts as a Play Device and asks who's playing: only a deliberate hold switches it back to the Parent.
 */
export const stillPlaying = (m: Membership): Membership =>
  m.playingChildId === null || m.state.role === "parent" || m.state.children.some((c) => c.child.id === m.playingChildId) ? m : { ...m, playingChildId: defaultPlayingChildId(m.state) };
