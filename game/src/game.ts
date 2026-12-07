export function createWorld() {
  return {
    groundSize: 120,
    block: { x: 0, z: 0, size: 1.6, highlighted: false },
    yaw: 0.6,
  };
}

export type World = ReturnType<typeof createWorld>;

export interface Actions {
  moveX: number;
  moveZ: number;
  look: number;
  interactions: number;
}

export function step(world: World, actions: Actions, seconds: number) {
  const { block, groundSize } = world;
  world.yaw += actions.look;
  const cos = Math.cos(world.yaw);
  const sin = Math.sin(world.yaw);
  const distance = 4 * seconds;
  const limit = (groundSize - block.size) / 2;
  const clamp = (value: number) => Math.max(-limit, Math.min(limit, value));
  block.x = clamp(block.x + distance * (actions.moveX * cos - actions.moveZ * sin));
  block.z = clamp(block.z + distance * (actions.moveX * sin + actions.moveZ * cos));
  for (let i = 0; i < actions.interactions; i++) block.highlighted = !block.highlighted;
}
