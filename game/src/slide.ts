// Нормаль направлена от препятствия. При ударе под 45° и круче
// поперечный ход не меньше продольного и скольжения уже нет.
export function slide(dx: number, dz: number, nx: number, nz: number) {
  const inward = -(dx * nx + dz * nz);
  const along = dx * nz - dz * nx;
  if (inward <= 0 || inward >= Math.abs(along) - 1e-10) return;
  return { x: along * nz, z: -along * nx };
}

// Скорость при длительном контакте с полной тягой стремится к доле предельной.
// Повторная проекция самой скорости на каждом шаге остановила бы транспорт.
export function slideSpeed(speed: number, acceleration: number, limit: number, dt: number, fraction: number) {
  return speed * Math.exp(-acceleration / (limit * fraction) * dt);
}
