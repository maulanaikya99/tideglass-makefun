'use strict';

const SURVEY_WIDTH = 768;
const SURVEY_HEIGHT = 512;

function tint(name, clue, x, y, rx, ry, filter) {
  return { name, clue, x, y, rx, ry, kind: 'patch', filter };
}

function replace(name, clue, x, y, rx, ry, sourceX, sourceY) {
  return { name, clue, x, y, rx, ry, kind: 'patch', sourceX, sourceY };
}

function detail(name, clue, x, y, rx, ry, shape, color) {
  return { name, clue, x, y, rx, ry, kind: 'detail', shape, color };
}

const SITES = [
  {
    name: 'Spice Harbor', region: 'The western harbor', difficulty: 'Open water', time: 200,
    note: 'Inspect the spice wharf and the boats moored beyond it.',
    changes: [
      tint('Hibiscus petals', 'Check the flower in the upper left.', 65, 53, 35, 34, 'hue-rotate(298deg) saturate(1.8)'),
      tint('Hanging basket', 'Look under the wharf roof.', 205, 150, 32, 41, 'saturate(.35) brightness(.72)'),
      replace('Missing skiff', 'Compare the smaller boats at the waterline.', 267, 329, 55, 15, 342, 342),
      detail('Swallows offshore', 'Scan the sky above the rightmost hill.', 721, 49, 30, 16, 'birds', '#354b55'),
      tint('Ochre sail', 'One of the pinisi sails changed tone.', 574, 220, 34, 35, 'sepia(.65) saturate(2.2) hue-rotate(330deg) brightness(.9)'),
      tint('Chili basket', 'Check the peppers nearest the wharf edge.', 161, 412, 56, 24, 'hue-rotate(64deg) saturate(1.48)'),
      detail('Painted mooring post', 'Look for a mark on the near right piling.', 689, 422, 17, 14, 'stripe', '#efe0b0'),
    ],
  },
  {
    name: 'Lantern Market', region: 'The south road', difficulty: 'Crowded street', time: 185,
    note: 'Follow the market lane from the produce stalls down to the sunset.',
    changes: [
      tint('Magenta bougainvillea', 'Look above the nearest awning.', 141, 105, 37, 50, 'hue-rotate(322deg) saturate(1.5)'),
      tint('Jade lantern', 'Check the largest lamp on the left.', 230, 192, 27, 30, 'hue-rotate(82deg) saturate(1.45)'),
      tint('Striped awning', 'Follow the broad awning over the fruit stand.', 141, 236, 38, 21, 'hue-rotate(155deg) saturate(.8)'),
      detail('Gulls at dusk', 'Check the sky left of the sun.', 472, 117, 29, 17, 'birds', '#563547'),
      replace('Veiled sun', 'Compare the bright disc above the water.', 571, 156, 32, 30, 521, 151),
      tint('Banana crop', 'Inspect the green fruit in the foreground.', 103, 373, 41, 27, 'hue-rotate(315deg) saturate(1.6)'),
      tint('Indigo scarf', 'Look at the clothing of the closest walker.', 351, 406, 12, 21, 'hue-rotate(180deg) saturate(1.7)'),
      detail('Fish stall tag', 'Compare the tray on the far right.', 708, 442, 19, 13, 'tag', '#e2d8ad'),
    ],
  },
  {
    name: 'Storm Station', region: 'The northern headland', difficulty: 'Low visibility', time: 170,
    note: 'A squall has reached the radio outpost. Watch the windows and roofline.',
    changes: [
      replace('Dish reflection', 'The face of the dish is worth a look.', 106, 141, 24, 19, 105, 153),
      tint('Rust-red roof', 'Check the steep roof above the main windows.', 200, 126, 45, 35, 'sepia(.65) saturate(2.4) hue-rotate(324deg) brightness(1.35)'),
      tint('Amber equipment bay', 'One radio window has a different light.', 217, 267, 22, 35, 'hue-rotate(218deg) saturate(1.55)'),
      detail('Antenna signal', 'Follow the red lattice tower upward.', 319, 57, 20, 16, 'beacon', '#ffc782'),
      replace('Station porch lamp', 'Look under the eaves to the right of the windows.', 350, 258, 9, 8, 364, 258),
      detail('Trail blaze', 'Inspect the stone steps leading to the porch.', 337, 409, 19, 10, 'stripe', '#e1c088'),
      tint('Fern frond', 'Scan the ferns nearest the foot of the steps.', 159, 375, 38, 24, 'hue-rotate(296deg) saturate(1.9)'),
      replace('Clouded moon', 'Check the clearing in the upper right.', 703, 84, 22, 22, 678, 115),
      tint('Aqua tide pool', 'Look at the water at the tip of the headland.', 718, 375, 33, 16, 'hue-rotate(325deg) saturate(1.95)'),
    ],
  },
  {
    name: 'Salt Flats', region: 'The eastern salt pans', difficulty: 'Fine detail', time: 155,
    note: 'Trace the salt pans by their reflections before dawn closes the survey.',
    changes: [
      tint('Pandan fruit', 'Find the fruit hanging over the hut.', 269, 86, 21, 24, 'hue-rotate(265deg) saturate(1.7)'),
      detail('Cloud drift', 'Study the patch of sky above the summit.', 565, 49, 35, 18, 'birds', '#625979'),
      tint('Roof panel', 'Look along the front of the near thatched roof.', 113, 216, 31, 18, 'hue-rotate(337deg) saturate(1.55) brightness(.85)'),
      tint('Hut door', 'Check the light below the roof of the near hut.', 150, 282, 21, 33, 'hue-rotate(62deg) saturate(1.55)'),
      replace('Offshore rock', 'Scan the line where surf breaks on the rocks.', 453, 263, 19, 11, 473, 274),
      tint('Reflecting pan', 'Find a shift in the water behind the near salt basket.', 344, 373, 27, 14, 'hue-rotate(329deg) saturate(1.6)'),
      replace('Far salt pile', 'Compare the little white heaps across the pans.', 489, 317, 23, 13, 530, 313),
      detail('Survey flag', 'Look for a marker along the right-hand pan.', 625, 389, 20, 19, 'flag', '#9d443f'),
      tint('Foreground salt', 'Look at the piled salt in the closest basket.', 169, 424, 41, 19, 'hue-rotate(325deg) saturate(2) brightness(.89)'),
      tint('Lavender inlet', 'Inspect the water below the volcano on the far right.', 711, 245, 32, 15, 'hue-rotate(30deg) saturate(1.6)'),
    ],
  },
];
