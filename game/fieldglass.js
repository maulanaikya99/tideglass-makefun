'use strict';

function makeSurface(width = SURVEY_WIDTH, height = SURVEY_HEIGHT) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function paintPatch(target, plate, change) {
  const { x, y, rx, ry, sourceX = x, sourceY = y, filter = 'none' } = change;
  const tileWidth = rx * 2;
  const tileHeight = ry * 2;
  const tile = makeSurface(tileWidth, tileHeight);
  const tileContext = tile.getContext('2d');
  tileContext.filter = filter;
  tileContext.drawImage(plate, sourceX - rx, sourceY - ry, tileWidth, tileHeight, 0, 0, tileWidth, tileHeight);
  tileContext.filter = 'none';
  tileContext.globalCompositeOperation = 'destination-in';
  tileContext.save();
  tileContext.scale(rx, ry);
  const feather = tileContext.createRadialGradient(1, 1, .57, 1, 1, 1);
  feather.addColorStop(0, '#fff');
  feather.addColorStop(1, '#fff0');
  tileContext.fillStyle = feather;
  tileContext.fillRect(0, 0, 2, 2);
  tileContext.restore();
  target.drawImage(tile, x - rx, y - ry);
}

function paintDetail(ctx, change) {
  ctx.save();
  ctx.translate(change.x, change.y);
  ctx.strokeStyle = change.color;
  ctx.fillStyle = change.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (change.shape === 'birds') {
    for (const [x, y, size] of [[-18, 5, 8], [2, -5, 10], [19, 6, 6]]) {
      ctx.beginPath();
      ctx.lineWidth = 1.8;
      ctx.moveTo(x - size, y - size * .37);
      ctx.quadraticCurveTo(x - size * .55, y - size * .54, x, y);
      ctx.quadraticCurveTo(x + size * .57, y - size * .57, x + size, y - size * .43);
      ctx.stroke();
    }
  } else if (change.shape === 'beacon') {
    const light = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
    light.addColorStop(0, '#ffe9a5');
    light.addColorStop(.27, '#ff732c9d');
    light.addColorStop(1, '#ff732c00');
    ctx.fillStyle = light;
    ctx.fillRect(-15, -15, 30, 30);
  } else if (change.shape === 'stripe') {
    ctx.globalAlpha = .82;
    ctx.rotate(-.12);
    ctx.fillRect(-10, -6, 20, 3);
    ctx.fillRect(-10, 1, 20, 3);
  } else if (change.shape === 'tag') {
    ctx.rotate(-.2);
    ctx.fillRect(-10, -5, 20, 10);
    ctx.fillStyle = '#554536';
    ctx.fillRect(-6, -1, 11, 1.5);
  } else {
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#4b3431';
    ctx.beginPath();
    ctx.moveTo(-7, 14);
    ctx.lineTo(-2, -16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.quadraticCurveTo(6, -13, 15, -14);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function prepareSurveys(atlas, siteIndex) {
  const reference = makeSurface();
  const copy = makeSurface();
  const tileWidth = atlas.naturalWidth / 2;
  const tileHeight = atlas.naturalHeight / 2;
  reference.getContext('2d').drawImage(
    atlas, siteIndex % 2 * tileWidth, Math.floor(siteIndex / 2) * tileHeight,
    tileWidth, tileHeight, 0, 0, SURVEY_WIDTH, SURVEY_HEIGHT
  );
  const target = copy.getContext('2d');
  target.drawImage(reference, 0, 0);
  for (const change of SITES[siteIndex].changes) {
    if (change.kind === 'patch') paintPatch(target, reference, change);
    else paintDetail(target, change);
  }
  return [reference, copy];
}

function ellipsePath(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function drawFind(ctx, change, order, timeSince) {
  const { x, y, rx, ry } = change;
  const radiusX = Math.max(rx, 17) + 4;
  const radiusY = Math.max(ry, 17) + 4;
  ctx.save();
  ellipsePath(ctx, x, y, radiusX, radiusY);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#142c29';
  ctx.stroke();
  ctx.lineWidth = 3.6;
  ctx.strokeStyle = '#f5dc83';
  ctx.stroke();
  if (timeSince < 360) {
    ctx.globalAlpha = 1 - timeSince / 360;
    ellipsePath(ctx, x, y, radiusX + timeSince / 21, radiusY + timeSince / 21);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const badgeX = x + radiusX - 5;
  const badgeY = y - radiusY + 4;
  ellipsePath(ctx, badgeX, badgeY, 12, 12);
  ctx.fillStyle = '#f5dc83';
  ctx.fill();
  ctx.strokeStyle = '#142c29';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 13px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#142c29';
  ctx.fillText(order, badgeX, badgeY);
  ctx.restore();
}

function drawReticle(ctx, point, color, radius) {
  const { x, y } = point;
  ctx.save();
  ellipsePath(ctx, x, y, radius, radius);
  ctx.strokeStyle = '#202725';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.25;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - radius - 8, y);
  ctx.lineTo(x - radius + 5, y);
  ctx.moveTo(x + radius - 5, y);
  ctx.lineTo(x + radius + 8, y);
  ctx.moveTo(x, y - radius - 8);
  ctx.lineTo(x, y - radius + 5);
  ctx.moveTo(x, y + radius - 5);
  ctx.lineTo(x, y + radius + 8);
  ctx.stroke();
  ctx.restore();
}

function drawFieldglass(ctx, plate, point) {
  const radius = 70;
  const offset = point.y > SURVEY_HEIGHT - 175 ? -133 : 133;
  const lensX = Math.min(SURVEY_WIDTH - radius - 8, Math.max(radius + 8, point.x));
  const lensY = point.y + offset;
  ctx.save();
  ellipsePath(ctx, lensX, lensY, radius, radius);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1e3932';
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = '#1e3932';
  ctx.fillRect(lensX - radius, lensY - radius, radius * 2, radius * 2);
  ctx.translate(lensX - point.x * 2.6, lensY - point.y * 2.6);
  ctx.scale(2.6, 2.6);
  ctx.drawImage(plate, 0, 0);
  ctx.restore();
  drawReticle(ctx, { x: lensX, y: lensY }, '#fff1b5', 6);
}
