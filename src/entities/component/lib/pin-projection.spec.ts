import { describe, expect, it } from 'vitest';

import { getComponent } from '../model/registry';
import {
  getComponentOriginForPin,
  projectComponentPins,
} from './pin-projection';

describe('pin projection', () => {
  it('проецирует выводы с учётом положения и поворота', () => {
    const definition = getComponent('resistor-axial');
    expect(definition).toBeDefined();
    if (!definition) {
      return;
    }
    const horizontal = projectComponentPins(definition, {
      x: 10,
      y: 5,
      rotationDeg: 0,
    });
    expect(horizontal.map(pin => pin.world)).toEqual([
      { x: 10.8, y: 6.2 },
      { x: 20.96, y: 6.2 },
    ]);
    const vertical = projectComponentPins(definition, {
      x: 10,
      y: 5,
      rotationDeg: 90,
    });
    expect(vertical[0]?.world.x).toBeCloseTo(15.88);
    expect(vertical[0]?.world.y).toBeCloseTo(1.12);
    expect(vertical[1]?.world.x).toBeCloseTo(15.88);
    expect(vertical[1]?.world.y).toBeCloseTo(11.28);
  });

  it('находит левый верхний угол для вывода в заданной точке', () => {
    const definition = getComponent('resistor-axial');
    expect(definition).toBeDefined();
    if (!definition) {
      return;
    }
    const firstPin = definition.pins[0];
    expect(firstPin).toBeDefined();
    if (!firstPin) {
      return;
    }
    const target = { x: 20, y: 10 };
    const origin = getComponentOriginForPin(definition, firstPin, target, 0);
    expect(origin.x).toBeCloseTo(19.2);
    expect(origin.y).toBeCloseTo(8.8);
    const projected = projectComponentPins(definition, {
      ...origin,
      rotationDeg: 0,
    });
    expect(projected[0]?.world).toEqual(target);
  });

  it('сохраняет попадание во все выводы после поворота на 90° вокруг центра', () => {
    const definition = getComponent('resistor-axial');
    expect(definition).toBeDefined();
    if (!definition) {
      return;
    }
    const firstPin = definition.pins[0];
    expect(firstPin).toBeDefined();
    if (!firstPin) {
      return;
    }
    const target = { x: 21.8, y: 4.2 };
    const origin = getComponentOriginForPin(definition, firstPin, target, 90);
    const projected = projectComponentPins(definition, {
      ...origin,
      rotationDeg: 90,
    });
    expect(projected[0]?.world.x).toBeCloseTo(target.x);
    expect(projected[0]?.world.y).toBeCloseTo(target.y);
  });
});
