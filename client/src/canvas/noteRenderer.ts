export type NoteFigure = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';

export function getNoteFigure(beats: number): NoteFigure {
  if (beats >= 3.5) return 'whole';
  if (beats >= 1.75) return 'half';
  if (beats >= 0.85) return 'quarter';
  if (beats >= 0.45) return 'eighth';
  return 'sixteenth';
}

export interface DrawNoteFigureParams {
  ctx: CanvasRenderingContext2D;
  headX: number;
  headY: number;
  rx: number;
  ry: number;
  figure: NoteFigure;
  stemDirection: 'up' | 'down';
  label: string;
  status?: 'pending' | 'hit' | 'missed';
  isStaffStyle?: boolean;
  isLightMode?: boolean;
  suppressFlag?: boolean;
  customStemEndY?: number;
  alpha?: number;
  isMissed: boolean;
  isBlack: boolean;
  inHitZone: boolean;
  isNeonStage: boolean;
  isVintageStage: boolean;
  neonCyan: boolean;
  showSharpSymbol?: boolean;
  drawTrailDirection?: 'up' | 'right' | 'none';
}

export function drawMusicalNoteFigure({
  ctx,
  headX,
  headY,
  rx,
  ry,
  figure,
  stemDirection,
  label,
  status = 'pending',
  isStaffStyle = false,
  isLightMode = false,
  suppressFlag = false,
  customStemEndY,
  alpha = 1,
  isMissed,
  isBlack,
  inHitZone,
  isNeonStage,
  isVintageStage,
  neonCyan,
  showSharpSymbol = false,
  drawTrailDirection = 'up',
}: DrawNoteFigureParams): void {
  const isHollow = figure === 'whole' || figure === 'half';
  const hasStem = figure !== 'whole';
  const flagCount =
    suppressFlag ? 0 : figure === 'eighth' ? 1 : figure === 'sixteenth' ? 2 : 0;

  const tilt = -0.32;
  const stemH = hasStem ? Math.max(32, rx * 2.7) : 0;
  const stemW = Math.max(2.8, rx * 0.22);

  const isUp = stemDirection === 'up';
  const stemX = isUp ? headX + rx * 0.84 : headX - rx * 0.84;
  const stemStartY = isUp ? headY - ry * 0.22 : headY + ry * 0.22;
  const stemEndY =
    customStemEndY !== undefined
      ? customStemEndY
      : isUp
        ? stemStartY - stemH
        : stemStartY + stemH;
  const stemTopY = Math.min(stemStartY, stemEndY);
  const stemBottomY = Math.max(stemStartY, stemEndY);
  const isHit = status === 'hit';

  const glowColor = isLightMode
    ? 'transparent'
    : isMissed
      ? 'rgba(244, 63, 94, 0.85)'
      : isHit
        ? 'rgba(88, 204, 2, 0.92)'
        : isStaffStyle
          ? inHitZone
            ? 'rgba(250, 204, 21, 0.88)'
            : isBlack
              ? 'rgba(192, 132, 252, 0.72)'
              : 'rgba(56, 189, 248, 0.72)'
          : isNeonStage
            ? neonCyan
              ? 'rgba(34, 211, 238, 0.9)'
              : 'rgba(236, 72, 153, 0.9)'
            : inHitZone
              ? 'rgba(250, 204, 21, 0.88)'
              : isBlack
                ? 'rgba(192, 132, 252, 0.78)'
                : 'rgba(74, 222, 128, 0.8)';

  const rimColor = isLightMode
    ? isMissed
      ? '#E11D48'
      : isHit
        ? '#15803D'
        : '#0F172A'
    : isMissed
      ? 'rgba(253, 164, 175, 0.92)'
      : isHit
        ? 'rgba(190, 242, 100, 0.98)'
        : isStaffStyle
          ? inHitZone
            ? 'rgba(254, 240, 138, 0.98)'
            : isBlack
              ? 'rgba(233, 213, 255, 0.92)'
              : 'rgba(186, 230, 253, 0.95)'
          : isNeonStage
            ? neonCyan
              ? 'rgba(165, 243, 252, 0.96)'
              : 'rgba(251, 207, 232, 0.96)'
            : isVintageStage
              ? isBlack
                ? 'rgba(253, 230, 138, 0.92)'
                : 'rgba(217, 249, 157, 0.92)'
              : inHitZone
                ? 'rgba(254, 240, 138, 0.98)'
                : isBlack
                  ? 'rgba(233, 213, 255, 0.9)'
                  : 'rgba(187, 247, 208, 0.95)';

  ctx.save();
  if (alpha < 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  }

  // Subtle motion trail
  if (!isMissed && drawTrailDirection === 'up') {
    const trailTop = (hasStem ? stemTopY : headY - ry) - 42;
    const trailBottom = headY;
    const trailGrad = ctx.createLinearGradient(0, trailBottom, 0, trailTop);
    trailGrad.addColorStop(
      0,
      isNeonStage
        ? neonCyan
          ? 'rgba(34, 211, 238, 0.24)'
          : 'rgba(236, 72, 153, 0.24)'
        : isBlack
          ? 'rgba(206, 130, 255, 0.2)'
          : 'rgba(74, 222, 128, 0.2)'
    );
    trailGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = trailGrad;
    ctx.fillRect(headX - rx * 0.9, trailTop, rx * 1.8, trailBottom - trailTop);
  } else if (!isMissed && drawTrailDirection === 'right') {
    const trailLeft = headX;
    const trailRight = headX + 46;
    const trailGrad = ctx.createLinearGradient(trailLeft, 0, trailRight, 0);
    trailGrad.addColorStop(
      0,
      isNeonStage
        ? neonCyan
          ? 'rgba(34, 211, 238, 0.24)'
          : 'rgba(236, 72, 153, 0.24)'
        : isBlack
          ? 'rgba(206, 130, 255, 0.2)'
          : 'rgba(74, 222, 128, 0.2)'
    );
    trailGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = trailGrad;
    ctx.fillRect(trailLeft, headY - ry * 0.85, trailRight - trailLeft, ry * 1.7);
  }

  // Body gradient
  const gradTop = hasStem ? stemTopY : headY - ry;
  const gradBottom = hasStem ? stemBottomY : headY + ry;
  const bodyGrad = ctx.createLinearGradient(
    headX - rx,
    gradTop,
    headX + rx,
    gradBottom
  );
  if (isLightMode) {
    if (isMissed) {
      bodyGrad.addColorStop(0, '#FB7185');
      bodyGrad.addColorStop(1, '#E11D48');
    } else if (isHit) {
      bodyGrad.addColorStop(0, '#4ADE80');
      bodyGrad.addColorStop(1, '#16A34A');
    } else {
      bodyGrad.addColorStop(0, '#1E293B');
      bodyGrad.addColorStop(1, '#0F172A');
    }
  } else if (isMissed) {
    bodyGrad.addColorStop(0, 'rgba(251, 113, 133, 0.85)');
    bodyGrad.addColorStop(1, 'rgba(190, 18, 60, 0.92)');
  } else if (isHit) {
    bodyGrad.addColorStop(0, 'rgba(134, 239, 172, 0.96)');
    bodyGrad.addColorStop(0.5, 'rgba(88, 204, 2, 0.94)');
    bodyGrad.addColorStop(1, 'rgba(21, 128, 61, 0.96)');
  } else if (isStaffStyle) {
    if (inHitZone) {
      bodyGrad.addColorStop(0, 'rgba(253, 224, 71, 0.96)');
      bodyGrad.addColorStop(1, 'rgba(202, 138, 4, 0.94)');
    } else if (isBlack) {
      bodyGrad.addColorStop(0, 'rgba(192, 132, 252, 0.94)');
      bodyGrad.addColorStop(1, 'rgba(107, 33, 168, 0.94)');
    } else {
      bodyGrad.addColorStop(0, 'rgba(125, 211, 252, 0.94)');
      bodyGrad.addColorStop(1, 'rgba(14, 116, 144, 0.94)');
    }
  } else if (isNeonStage) {
    if (neonCyan) {
      bodyGrad.addColorStop(0, 'rgba(103, 232, 249, 0.92)');
      bodyGrad.addColorStop(1, 'rgba(14, 116, 144, 0.94)');
    } else {
      bodyGrad.addColorStop(0, 'rgba(244, 114, 182, 0.92)');
      bodyGrad.addColorStop(1, 'rgba(131, 24, 67, 0.94)');
    }
  } else if (isVintageStage) {
    if (isBlack) {
      bodyGrad.addColorStop(0, 'rgba(245, 158, 11, 0.92)');
      bodyGrad.addColorStop(1, 'rgba(120, 53, 15, 0.94)');
    } else {
      bodyGrad.addColorStop(0, 'rgba(190, 242, 100, 0.9)');
      bodyGrad.addColorStop(1, 'rgba(63, 98, 18, 0.92)');
    }
  } else if (isBlack) {
    bodyGrad.addColorStop(0, 'rgba(192, 132, 252, 0.92)');
    bodyGrad.addColorStop(1, 'rgba(88, 28, 135, 0.94)');
  } else if (inHitZone) {
    bodyGrad.addColorStop(0, 'rgba(190, 242, 100, 0.95)');
    bodyGrad.addColorStop(1, 'rgba(21, 128, 61, 0.95)');
  } else {
    bodyGrad.addColorStop(0, 'rgba(110, 231, 183, 0.92)');
    bodyGrad.addColorStop(0.5, 'rgba(34, 197, 94, 0.86)');
    bodyGrad.addColorStop(1, 'rgba(20, 83, 45, 0.94)');
  }

  ctx.save();
  if (!isLightMode) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = inHitZone || isNeonStage ? 18 : 14;
  }

  // Stem & flags
  if (hasStem) {
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    ctx.roundRect(
      stemX - stemW / 2,
      stemTopY,
      stemW,
      stemBottomY - stemTopY,
      stemW / 2
    );
    ctx.fill();
    ctx.stroke();

    for (let f = 0; f < flagCount; f++) {
      const flagW = Math.max(10, rx * 1.05);
      const flagDrop = stemH * 0.54;
      const anchorX = stemX + stemW / 2 - 0.5;

      if (isUp) {
        const fy = stemTopY + f * (stemH * 0.27);
        ctx.beginPath();
        ctx.moveTo(anchorX, fy);
        ctx.bezierCurveTo(
          stemX + flagW * 0.95,
          fy + flagDrop * 0.25,
          stemX + flagW * 1.05,
          fy + flagDrop * 0.65,
          stemX + flagW * 0.35,
          fy + flagDrop
        );
        ctx.bezierCurveTo(
          stemX + flagW * 0.72,
          fy + flagDrop * 0.58,
          stemX + flagW * 0.58,
          fy + flagDrop * 0.34,
          anchorX,
          fy + stemH * 0.22
        );
        ctx.closePath();
      } else {
        const fy = stemBottomY - f * (stemH * 0.27);
        ctx.beginPath();
        ctx.moveTo(anchorX, fy);
        ctx.bezierCurveTo(
          stemX + flagW * 0.95,
          fy - flagDrop * 0.25,
          stemX + flagW * 1.05,
          fy - flagDrop * 0.65,
          stemX + flagW * 0.35,
          fy - flagDrop
        );
        ctx.bezierCurveTo(
          stemX + flagW * 0.72,
          fy - flagDrop * 0.58,
          stemX + flagW * 0.58,
          fy - flagDrop * 0.34,
          anchorX,
          fy - stemH * 0.22
        );
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    }
  }

  // Tilted oval notehead
  ctx.beginPath();
  ctx.ellipse(headX, headY, rx, ry, tilt, 0, Math.PI * 2);
  if (isHollow) {
    ctx.fillStyle = isLightMode ? '#FFFFFF' : 'rgba(13, 25, 32, 0.76)';
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2.8;
    ctx.stroke();
  } else {
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = isLightMode ? 1.2 : 1.8;
    ctx.stroke();
  }
  ctx.restore();

  // Inner top highlight on filled noteheads
  if (!isHollow && !isLightMode) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      headX - rx * 0.14,
      headY - ry * 0.28,
      rx * 0.55,
      ry * 0.34,
      tilt,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.fill();
    ctx.restore();
  }

  // Sharp accidental (#) on the left when in staff mode
  if (showSharpSymbol) {
    ctx.save();
    if (!isLightMode) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = isLightMode
      ? isMissed
        ? '#E11D48'
        : isHit
          ? '#16A34A'
          : '#0F172A'
      : isMissed
        ? '#FDA4AF'
        : '#E9D5FF';
    ctx.font = `900 ${Math.round(ry * 1.65)}px Nunito, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('♯', headX - rx - 4, headY);
    ctx.restore();
  }

  // Upright label inside notehead
  ctx.save();
  if (!isLightMode) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 4;
  }
  ctx.fillStyle =
    isLightMode && isHollow
      ? rimColor
      : isMissed && !isLightMode
        ? '#FFE4E6'
        : '#FFFFFF';
  ctx.font = `900 ${Math.max(10, Math.round(rx * 0.84))}px Nunito, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, headX, headY + 0.5);
  ctx.restore();

  ctx.restore();
}

export interface DrawStaffBeamParams {
  ctx: CanvasRenderingContext2D;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stemDirection: 'up' | 'down';
  beamCount: 1 | 2;
  color: string;
  glowColor: string;
  thickness?: number;
  alpha?: number;
}

/**
 * Draws 1 or 2 thick rounded beam bars connecting a group of notes.
 */
export function drawStaffBeam({
  ctx,
  x1,
  y1,
  x2,
  y2,
  stemDirection,
  beamCount,
  color,
  glowColor,
  thickness = 5,
  alpha = 1,
}: DrawStaffBeamParams): void {
  const dir = stemDirection === 'up' ? 1 : -1;
  ctx.save();
  if (alpha < 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  }
  ctx.strokeStyle = color;
  if (glowColor !== 'transparent') {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
  }
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';

  for (let b = 0; b < beamCount; b++) {
    const offset = b * (thickness + 3) * dir;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + offset);
    ctx.lineTo(x2, y2 + offset);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a crisp vector Treble Clef (Clave de Sol) centered around the G4 line.
 */
export function drawTrebleClef(
  ctx: CanvasRenderingContext2D,
  x: number,
  gLineY: number,
  stepPx: number,
  color: string,
  glowColor: string
): void {
  const s = stepPx;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  if (glowColor !== 'transparent') {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.2, s * 0.28);

  // Spiral around G4 (gLineY)
  ctx.beginPath();
  ctx.moveTo(x - s * 0.2, gLineY + s * 0.15);
  ctx.bezierCurveTo(
    x + s * 1.15,
    gLineY - s * 0.9,
    x + s * 1.55,
    gLineY + s * 1.45,
    x - s * 0.1,
    gLineY + s * 1.75
  );
  ctx.bezierCurveTo(
    x - s * 1.65,
    gLineY + s * 1.85,
    x - s * 1.65,
    gLineY - s * 0.95,
    x + s * 0.05,
    gLineY - s * 2.55
  );
  // Top loop
  ctx.bezierCurveTo(
    x + s * 1.05,
    gLineY - s * 3.85,
    x + s * 0.85,
    gLineY - s * 5.75,
    x + s * 0.15,
    gLineY - s * 5.85
  );
  ctx.bezierCurveTo(
    x - s * 0.55,
    gLineY - s * 5.75,
    x - s * 0.45,
    gLineY - s * 3.4,
    x - s * 0.05,
    gLineY + s * 3.1
  );
  // Bottom hook & dot
  ctx.bezierCurveTo(
    x + s * 0.15,
    gLineY + s * 4.45,
    x - s * 0.85,
    gLineY + s * 4.65,
    x - s * 1.15,
    gLineY + s * 3.85
  );
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x - s * 1.12, gLineY + s * 3.72, Math.max(2.5, s * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
