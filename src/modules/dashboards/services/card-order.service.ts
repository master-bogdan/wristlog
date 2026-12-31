/** Moves a card to the place of another one, which makes room for it. */
export const moveCard = (order: readonly string[], id: string, place: number): string[] => {
  const others = order.filter((other) => other !== id);
  const index = Math.min(Math.max(place, 0), others.length);

  return [...others.slice(0, index), id, ...others.slice(index)];
};
