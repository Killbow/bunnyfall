import { DEFAULT_SLICING_BIAS_Y } from '../maps/automap.js';

export { DEFAULT_SLICING_BIAS_Y };

const DEG = Math.PI / 180;

export const SCROLL_LEFT_RIGHT_SPEED = 50.0;
export const SCROLL_FORWARD_BACKWARD_SPEED = 50.0;
export const MOVE_PIVOT_LEFT_RIGHT_SPEED = 10.0;
export const MOVE_PIVOT_FORWARD_BACKWARD_SPEED = 10.0;
export const MOVE_UP_DOWN_SPEED = 25.0;
export const ROTATE_SPEED = 150.0;
export const ROTATE_CAMERA_SPEED = 50.0;
export const ROTATE_YZ_SPEED_3D = 50.0;
export const ZOOM_SPEED = 3.0;
export const ZOOM_SPEED_MOUSE_WHEEL = 0.06;
export const DRAG_SPEED_VIEW_3D = 0.002;
export const DRAG_SPEED_TOP_VIEW = 0.0002;
export const DRAG_ROTATE_SPEED_TOP_VIEW = 5.0;
export const DRAG_ROTATE_SPEED_VIEW_3D = 4.5;
export const DRAG_ROTATE_YZ_SPEED_VIEW_3D = 5.0;
export const CHANGE_SPEED_CAMERA_FOV = 50.0;
export const FIELD_OF_VIEW_2D = 15.0;
export const NEAR_CLIP_2D = 100.0;
export const DEFAULT_FIELD_OF_VIEW_3D = 45.0;
export const NEAR_CLIP_3D = 0.3;
export const MIN_FIELD_OF_VIEW_3D = 15.0;
export const MAX_FIELD_OF_VIEW_3D = 65.0;
export const CAMERA_HEIGHT_VIEW_FROM_TOP = 150.0;
export const CAMERA_HEIGHT_VIEW_3D = 8.0;
export const CAMERA_BACKWARD_DISTANCE = 20.0;
export const CAMERA_NEAR = 0.7;
export const CAMERA_FAR = 5000.0;

export const VIEW_2D = 'View2D';
export const VIEW_3D = 'View3D';
export const FOCUS_OBJECTS = ['Player', 'Entrance', 'RotationAxis'];

export const EXT_SCROLL_LEFT_RIGHT_SPEED = 100.0;
export const EXT_SCROLL_UP_DOWN_SPEED = 100.0;
export const EXT_ROTATE_SPEED = 150.0;
export const EXT_ZOOM_SPEED = 50.0;
export const EXT_ZOOM_SPEED_MOUSE_WHEEL = 2.0;
export const EXT_DRAG_SPEED = 0.00345;
export const EXT_DRAG_ROTATE_SPEED = 5.0;
export const EXT_MAX_ZOOM = 25.0;
export const EXT_MIN_ZOOM = 250.0;
export const EXT_NUM_MAX_BLOCKS = 8;
export const EXT_LAYOUT_MULTIPLIER = 1.0;
export const LOCATION_BORDERS = ['Top', 'Bottom', 'Left', 'Right'];

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const magnitude = (v) => Math.hypot(v[0], v[1], v[2]);
const normalize = (v) => {
  const l = magnitude(v);
  return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0];
};

export function rotateVector(v, axis, deg) {
  const a = normalize(axis);
  const r = deg * DEG;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return add(add(mul(v, c), mul(cross(a, v), s)), mul(a, dot(a, v) * (1 - c)));
}

export const projectOnPlane = (v, n) => sub(v, mul(n, dot(v, n) / dot(n, n)));

export function signedAngle(from, to, axis) {
  const f = normalize(from);
  const t = normalize(to);
  const unsigned = Math.acos(Math.min(1, Math.max(-1, dot(f, t)))) / DEG;
  const sign = Math.sign(dot(axis, cross(f, t)));
  return unsigned * (sign === 0 ? 1 : sign);
}

const cloneTransform = (s) => ({ pos: [...s.pos], right: [...s.right], up: [...s.up], fwd: [...s.fwd] });
const withTransform = (s, t) => ({ ...s, pos: [...t.pos], right: [...t.right], up: [...t.up], fwd: [...t.fwd] });

function rotateAround(s, point, axis, deg) {
  const off = rotateVector(sub(s.pos, point), axis, deg);
  return {
    ...s,
    pos: add(point, off),
    right: rotateVector(s.right, axis, deg),
    up: rotateVector(s.up, axis, deg),
    fwd: rotateVector(s.fwd, axis, deg),
  };
}

function lookAt(s, target) {
  const fwd = normalize(sub(target, s.pos));
  if (magnitude(fwd) === 0) return s;
  let right = normalize(cross([0, 1, 0], fwd));
  if (magnitude(right) === 0) right = [1, 0, 0];
  const up = normalize(cross(fwd, right));
  return { ...s, fwd, right, up };
}

export function createAutomapCamera(mainPos = [0, 0, 0], playerPos = mainPos) {
  let s = {
    viewMode: VIEW_3D,
    pos: [...mainPos],
    right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, 1],
    savedViewFromTop: null,
    savedView3D: null,
    pivot2D: [...playerPos],
    pivot3D: [...playerPos],
    fov3D: DEFAULT_FIELD_OF_VIEW_3D,
    slicingBiasY: DEFAULT_SLICING_BIAS_Y,
    focusIndex: 0,
  };
  s = resetCameraTransformViewFromTop(s, mainPos);
  s = resetCameraTransformView3D(s, mainPos);
  s = withTransform(s, s.savedView3D);
  return s;
}

export const cameraLens = (s) => (s.viewMode === VIEW_2D
  ? { fov: FIELD_OF_VIEW_2D, near: NEAR_CLIP_2D }
  : { fov: s.fov3D, near: NEAR_CLIP_3D });

export const rotationPivot = (s) => (s.viewMode === VIEW_2D ? s.pivot2D : s.pivot3D);

export function resetCameraTransformViewFromTop(s, mainPos) {
  let t = { ...s, pos: add(mainPos, mul([0, 1, 0], CAMERA_HEIGHT_VIEW_FROM_TOP)) };
  t = lookAt(t, mainPos);
  return { ...t, savedViewFromTop: cloneTransform(t) };
}

export function resetCameraTransformView3D(s, mainPos) {
  let t = {
    ...s,
    pos: add(sub(mainPos, mul([0, 0, 1], CAMERA_BACKWARD_DISTANCE)), mul([0, 1, 0], CAMERA_HEIGHT_VIEW_3D)),
  };
  t = lookAt(t, mainPos);
  return { ...t, savedView3D: cloneTransform(t) };
}

export function resetCameraPosition(s, mainPos) {
  return s.viewMode === VIEW_2D
    ? resetCameraTransformViewFromTop(s, mainPos)
    : resetCameraTransformView3D(s, mainPos);
}

export const resetRotationPivotAxisPosition = (s, playerPos) => ({ ...s, pivot2D: [...playerPos], pivot3D: [...playerPos] });

export const saveCameraTransformViewFromTop = (s) => ({ ...s, savedViewFromTop: cloneTransform(s) });
export const saveCameraTransformView3D = (s) => ({ ...s, savedView3D: cloneTransform(s) });
export const restoreCameraTransformViewFromTop = (s) => (s.savedViewFromTop ? withTransform(s, s.savedViewFromTop) : s);
export const restoreCameraTransformView3D = (s) => (s.savedView3D ? withTransform(s, s.savedView3D) : s);

export function cameraYawDeg(s) {
  const f = s.fwd ?? [0, 0, 1];
  const u = s.up ?? [0, 1, 0];
  const deg = Math.abs(f[1]) > 0.9999
    ? Math.atan2(u[0], u[2]) / DEG
    : Math.atan2(f[0], f[2]) / DEG;
  return ((deg % 360) + 360) % 360;
}

export const actionResetRotationPivotAxis = (s, playerPos) => (s.viewMode === VIEW_2D
  ? { ...s, pivot2D: [...playerPos] }
  : { ...s, pivot3D: [...playerPos] });

export const PIVOT_CLICK_Y_OFFSET = 1.0;
export function setRotationPivotAxisToPoint(s, point) {
  const p = [point[0], point[1] + PIVOT_CLICK_Y_OFFSET, point[2]];
  return s.viewMode === VIEW_2D ? { ...s, pivot2D: p } : { ...s, pivot3D: p };
}

export function centerCameraOnPoint(s, point, playerPos) {
  const d = Math.hypot(s.pos[0] - playerPos[0], s.pos[1] - playerPos[1], s.pos[2] - playerPos[2]);
  return {
    ...s,
    pos: [
      point[0] - s.fwd[0] * d,
      point[1] - s.fwd[1] * d,
      point[2] - s.fwd[2] * d,
    ],
  };
}

export const setCameraPosition = (s, pos) => ({ ...s, pos: [...pos] });

export function actionChangeAutomapGridMode(s) {
  const next = s.viewMode === VIEW_2D ? VIEW_3D : VIEW_2D;
  if (next === VIEW_2D) {
    const saved3D = cloneTransform(s);
    const t = { ...s, viewMode: VIEW_2D, savedView3D: saved3D };
    return s.savedViewFromTop ? withTransform(t, s.savedViewFromTop) : t;
  }
  const savedTop = cloneTransform(s);
  const t = { ...s, viewMode: VIEW_3D, savedViewFromTop: savedTop };
  return s.savedView3D ? withTransform(t, s.savedView3D) : t;
}

export function actionResetView(s, mainPos, playerPos) {
  let t = { ...s, slicingBiasY: DEFAULT_SLICING_BIAS_Y };
  t = resetCameraPosition(t, mainPos);
  return s.viewMode === VIEW_2D
    ? { ...t, pivot2D: [...playerPos] }
    : { ...t, pivot3D: [...playerPos], fov3D: t.fov3D };
}

const translate = (s, v) => ({ ...s, pos: add(s.pos, v) });

export function actionMoveForward(s, dt) {
  const v = s.viewMode === VIEW_2D
    ? mul(s.up, SCROLL_FORWARD_BACKWARD_SPEED * dt)
    : [...mul(s.fwd, SCROLL_FORWARD_BACKWARD_SPEED * dt)];
  if (s.viewMode !== VIEW_2D) v[1] = 0;
  return translate(s, v);
}
export function actionMoveBackward(s, dt) {
  const v = s.viewMode === VIEW_2D
    ? mul(s.up, -SCROLL_FORWARD_BACKWARD_SPEED * dt)
    : [...mul(s.fwd, -SCROLL_FORWARD_BACKWARD_SPEED * dt)];
  if (s.viewMode !== VIEW_2D) v[1] = 0;
  return translate(s, v);
}
export function actionMoveLeft(s, dt) {
  const v = mul(s.right, -SCROLL_LEFT_RIGHT_SPEED * dt); v[1] = 0; return translate(s, v);
}
export function actionMoveRight(s, dt) {
  const v = mul(s.right, SCROLL_LEFT_RIGHT_SPEED * dt); v[1] = 0; return translate(s, v);
}

const shiftPivot = (s, v) => (s.viewMode === VIEW_2D
  ? { ...s, pivot2D: add(s.pivot2D, v) }
  : { ...s, pivot3D: add(s.pivot3D, v) });

export function actionMovePivotForward(s, dt) {
  const v = s.viewMode === VIEW_2D
    ? mul(s.up, MOVE_PIVOT_FORWARD_BACKWARD_SPEED * dt)
    : [...mul(s.fwd, MOVE_PIVOT_FORWARD_BACKWARD_SPEED * dt)];
  if (s.viewMode !== VIEW_2D) v[1] = 0;
  return shiftPivot(s, v);
}
export function actionMovePivotBackward(s, dt) {
  const v = s.viewMode === VIEW_2D
    ? mul(s.up, -MOVE_PIVOT_FORWARD_BACKWARD_SPEED * dt)
    : [...mul(s.fwd, -MOVE_PIVOT_FORWARD_BACKWARD_SPEED * dt)];
  if (s.viewMode !== VIEW_2D) v[1] = 0;
  return shiftPivot(s, v);
}
export const actionMovePivotLeft = (s, dt) => shiftPivot(s, mul(s.right, -MOVE_PIVOT_LEFT_RIGHT_SPEED * dt));
export const actionMovePivotRight = (s, dt) => shiftPivot(s, mul(s.right, MOVE_PIVOT_LEFT_RIGHT_SPEED * dt));

export const actionRotate = (s, amount, dt) => rotateAround(s, rotationPivot(s), [0, -1, 0], -amount * dt);
export const actionRotateLeft = (s, dt) => actionRotate(s, +ROTATE_SPEED, dt);
export const actionRotateRight = (s, dt) => actionRotate(s, -ROTATE_SPEED, dt);

export const actionRotateCamera = (s, amount, dt) => rotateAround(s, s.pos, [0, 1, 0], -amount * dt);

export function actionRotateCameraYZ(s, amount, dt) {
  if (s.viewMode !== VIEW_3D) return s;
  const point = s.pivot3D;
  let t = rotateAround(s, point, s.right, -amount * dt);
  const transformedUp = t.up;
  if (transformedUp[1] < 0) {
    const rotateBack = signedAngle(transformedUp, projectOnPlane(transformedUp, [0, 1, 0]), t.right);
    t = rotateAround(t, point, t.right, rotateBack);
  }
  return t;
}

export const actionMoveUpstairs = (s, dt) => translate(s, mul([0, 1, 0], MOVE_UP_DOWN_SPEED * dt));
export const actionMoveDownstairs = (s, dt) => translate(s, mul([0, -1, 0], MOVE_UP_DOWN_SPEED * dt));

export const actionIncreaseSliceLevel = (s, dt) => ({ ...s, slicingBiasY: s.slicingBiasY + MOVE_UP_DOWN_SPEED * dt });
export const actionDecreaseSliceLevel = (s, dt) => ({ ...s, slicingBiasY: s.slicingBiasY - MOVE_UP_DOWN_SPEED * dt });
export const actionMoveSliceLevel = (s, bias, dt) => ({ ...s, slicingBiasY: s.slicingBiasY - bias * dt });

export function actionZoomIn(s, speed, mainPos) {
  const compensated = speed * magnitude(sub(mainPos, s.pos));
  return translate(s, mul(s.fwd, compensated));
}
export function actionZoomOut(s, speed, mainPos) {
  const compensated = speed * magnitude(sub(mainPos, s.pos));
  return translate(s, mul(s.fwd, -compensated));
}

export function actionChangeFieldOfView(s, dir, dt) {
  if (s.viewMode !== VIEW_3D) return s;
  const v = s.fov3D + dir * CHANGE_SPEED_CAMERA_FOV * dt;
  return { ...s, fov3D: Math.max(MIN_FIELD_OF_VIEW_3D, Math.min(MAX_FIELD_OF_VIEW_3D, v)) };
}

export function switchFocusToNextObject(s, { entranceDiscovered = false } = {}) {
  let i = s.focusIndex + 1;
  if (!entranceDiscovered && FOCUS_OBJECTS[i] === 'Entrance') i++;
  if (i > FOCUS_OBJECTS.length - 1) i = 0;
  return { state: { ...s, focusIndex: i }, focus: FOCUS_OBJECTS[i] };
}

export function switchFocusToGameObject(s, targetPos) {
  if (s.viewMode === VIEW_2D) {
    return { ...s, pos: [targetPos[0], s.pos[1], targetPos[2]] };
  }
  const dist = magnitude(sub(s.pos, targetPos));
  return { ...s, pos: sub(targetPos, mul(s.fwd, dist)) };
}

export function dragPan(s, dx, dy, mainPos) {
  const k = (s.viewMode === VIEW_2D ? DRAG_SPEED_TOP_VIEW : DRAG_SPEED_VIEW_3D)
    * magnitude(sub(mainPos, s.pos));
  return translate(s, add(mul(s.right, -k * dx), mul(s.up, k * dy)));
}

export function dragRotate(s, dx, dy, dt) {
  if (dx === 0 && dy === 0) return s;
  if (s.viewMode === VIEW_2D) return actionRotateCamera(s, +DRAG_ROTATE_SPEED_TOP_VIEW * dx, dt);
  let t = actionRotate(s, DRAG_ROTATE_SPEED_VIEW_3D * dx, dt);
  t = actionRotateCameraYZ(t, -DRAG_ROTATE_YZ_SPEED_VIEW_3D * dy, dt);
  return t;
}

export const dragSlice = (s, dy, dt) => actionMoveSliceLevel(s, dy, dt);

export function computeExteriorZoom(startZoomMultiplier) {
  const zoom = startZoomMultiplier * EXT_NUM_MAX_BLOCKS * EXT_LAYOUT_MULTIPLIER;
  return Math.min(EXT_MIN_ZOOM * EXT_LAYOUT_MULTIPLIER, Math.max(EXT_MAX_ZOOM * EXT_LAYOUT_MULTIPLIER, zoom));
}

export function createExteriorCamera(startZoomMultiplier = 8, center = [0, 0, 0]) {
  return { center: [...center], yawDeg: 0, orthoSize: computeExteriorZoom(startZoomMultiplier) };
}

export function exteriorZoom(s, speed) {
  const size = s.orthoSize + speed * EXT_LAYOUT_MULTIPLIER;
  return {
    ...s,
    orthoSize: Math.min(EXT_MIN_ZOOM * EXT_LAYOUT_MULTIPLIER, Math.max(EXT_MAX_ZOOM * EXT_LAYOUT_MULTIPLIER, size)),
  };
}
export const exteriorApplyMinZoom = (s) => ({ ...s, orthoSize: EXT_MIN_ZOOM * EXT_LAYOUT_MULTIPLIER });
export const exteriorApplyMaxZoom = (s) => ({ ...s, orthoSize: EXT_MAX_ZOOM * EXT_LAYOUT_MULTIPLIER });

export const exteriorRotate = (s, amount, dt) => ({ ...s, yawDeg: s.yawDeg + amount * dt });

export function exteriorRotateAroundPlayerPos(s, amount, dt, playerPos) {
  const deg = -amount * dt;
  const off = sub(s.center, playerPos);
  const turned = rotateVector(off, [0, -1, 0], deg);
  return { ...s, center: add(playerPos, turned), yawDeg: s.yawDeg - deg };
}

export function getLocationBorderPos(border, layoutWidth, layoutHeight) {
  const locationWidth = Math.trunc(layoutWidth * EXT_LAYOUT_MULTIPLIER);
  const locationHeight = Math.trunc(layoutHeight * EXT_LAYOUT_MULTIPLIER);
  switch (border) {
    case 'Top': return [0, 0, +locationHeight * 0.5];
    case 'Bottom': return [0, 0, -locationHeight * 0.5];
    case 'Left': return [-locationWidth * 0.5, 0, 0];
    case 'Right': return [+locationWidth * 0.5, 0, 0];
    default: return [0, 0, 0];
  }
}

export function exteriorDragPan(s, dx, dy) {
  const k = EXT_DRAG_SPEED * s.orthoSize;
  const yaw = s.yawDeg * DEG;
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const upXZ = [Math.sin(yaw), 0, Math.cos(yaw)];
  return { ...s, center: add(s.center, add(mul(right, -k * dx), mul(upXZ, k * dy))) };
}
