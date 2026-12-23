import { DomainError } from './errors';

export type TransitionMap<S extends string> = Readonly<Record<S, readonly S[]>>;

export function canTransition<S extends string>(map: TransitionMap<S>, from: S, to: S): boolean {
  return map[from]?.includes(to) ?? false;
}

export function assertTransition<S extends string>(entity: string, map: TransitionMap<S>, from: S, to: S): void {
  if (!canTransition(map, from, to)) {
    throw new DomainError('INVALID_TRANSITION', `${entity} cannot move from ${from} to ${to}`, { from, to });
  }
}
