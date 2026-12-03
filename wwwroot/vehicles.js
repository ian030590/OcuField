function quadratic([ax, ay], [bx, by], [cx, cy]) {
  return Array.from(
    {
      length: 32,
    },
    (_, i) => {
      const t = (i + 1) / 32;
      const u = 1 - t;
      return [u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy];
    },
  );
}
function arc(x, y, radius, start, end) {
  return Array.from(
    {
      length: 129,
    },
    (_, i) => {
      const angle = start + ((end - start) * i) / 128;
      return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
    },
  );
}
function rounded(points, radius) {
  const unit = (x, y) => {
    const length = Math.hypot(x, y);
    return [x / length, y / length];
  };
  return points.flatMap(([x, y], i) => {
    const [px, py] = points.at(i - 1);
    const [nx, ny] = points[(i + 1) % points.length];
    const [ax, ay] = unit(px - x, py - y);
    const [bx, by] = unit(nx - x, ny - y);
    const angle = Math.acos(ax * bx + ay * by);
    const length = radius / Math.tan(angle / 2);
    const cx = x + ((ax + bx) * length) / (1 + Math.cos(angle));
    const cy = y + ((ay + by) * length) / (1 + Math.cos(angle));
    const start = Math.atan2(y + ay * length - cy, x + ax * length - cx);
    return arc(cx, cy, radius, start, start + Math.PI - angle);
  });
}
const front = [
  [51, 1.5],
  ...quadratic([51, 1.5], [55.5, 1.5], [57.8, 6.5]),
  [71.5, 38.5],
  ...quadratic([71.5, 38.5], [73.5, 43.5], [68, 44.5]),
  ...arc(54.5, 44.5, 12, 0, -Math.PI),
  [42.5, 46],
  [29.5, 46],
  ...arc(17.5, 44.5, 12, 0, -Math.PI),
];
const roof = [[14.2, 6.5], ...quadratic([14.2, 6.5], [16.5, 1.5], [21, 1.5])];
const rear = quadratic([5.5, 44.5], [-1.5, 43.5], [0.5, 38.5]);
const truck = [
  [38.8, 1.5],
  ...front,
  ...rear,
  [3.5, 31.5],
  [37.5, 31.5],
  [37.5, 3.5],
  ...quadratic([37.5, 3.5], [37.5, 1.5], [39.5, 1.5]),
];
export default {
  VEHICLE_BODY: {
    car: [[21, 1.5], ...front, ...rear, ...roof],
    truck,
  },
  CHOICE_BODY: {
    car: [
      [21, 1.5],
      ...front,
      [4.5, 44.5],
      ...quadratic([4.5, 44.5], [-1.5, 43.5], [0.5, 38.5]),
      ...roof,
    ],
    truck,
  },
  LEFT_WINDOW: rounded(
    [
      [21, 5.5],
      [33.2, 5.5],
      [33.2, 21.5],
      [15, 21.5],
    ],
    3.5,
  ),
  RIGHT_WINDOW: rounded(
    [
      [38.8, 5.5],
      [51, 5.5],
      [57, 21.5],
      [38.8, 21.5],
    ],
    3.5,
  ),
  WHEELS: [17.5, 54.5].map((x) => arc(x, 44.5, 8.5, 0, 2 * Math.PI)),
  CHOICE_LEFT_WINDOW: [
    [24.5, 5.5],
    [30.2, 5.5],
    ...quadratic([30.2, 5.5], [33.2, 5.5], [33.2, 8.5]),
    [33.2, 18.5],
    ...quadratic([33.2, 18.5], [33.2, 21.5], [30.2, 21.5]),
    [17.5, 21.5],
    ...quadratic([17.5, 21.5], [14.5, 21.5], [15.5, 18.5]),
    [20, 8.5],
    ...quadratic([20, 8.5], [21, 5.5], [24.5, 5.5]),
  ],
  CHOICE_RIGHT_WINDOW: [
    [41.8, 5.5],
    [47.5, 5.5],
    ...quadratic([47.5, 5.5], [51, 5.5], [52, 8.5]),
    [56.5, 18.5],
    ...quadratic([56.5, 18.5], [57.5, 21.5], [54.5, 21.5]),
    [41.8, 21.5],
    ...quadratic([41.8, 21.5], [38.8, 21.5], [38.8, 18.5]),
    [38.8, 8.5],
    ...quadratic([38.8, 8.5], [38.8, 5.5], [41.8, 5.5]),
  ],
};
