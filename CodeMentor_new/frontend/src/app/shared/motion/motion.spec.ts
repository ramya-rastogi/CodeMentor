import { TestBed } from '@angular/core/testing';
import { configureFeatureTest, hostEl } from '../../testing/test-helpers';
import { ThreeScene } from '../three/three-scene.component';
import { CountUp } from './motion';

describe('Motion & 3D primitives', () => {
  it('CountUp renders exact accessible numeric values and destroys cleanly', async () => {
    configureFeatureTest();
    const f = TestBed.createComponent(CountUp);
    f.componentRef.setInput('value', 84.2);
    f.componentRef.setInput('decimals', 1);
    await f.whenStable();
    expect(hostEl(f).textContent).toContain('84.2');
    f.destroy();
  });

  it('ThreeScene renders static C# SVG fallback when WebGL is disabled and cleans up on destroy', async () => {
    configureFeatureTest();
    const f = TestBed.createComponent(ThreeScene);
    f.componentRef.setInput('variant', 'hero');
    await f.whenStable();
    expect(hostEl(f).querySelector('.cm-3d-fallback-svg')?.textContent).toContain('C#');
    f.destroy();
  });
});
