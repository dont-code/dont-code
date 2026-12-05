import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AppPanel } from './app-panel';

describe('AppPanel', () => {
  let component: AppPanel;
  let fixture: ComponentFixture<AppPanel>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppPanel]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AppPanel);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('appInfo', {name: 'Demo app', description: 'A demo application'});
    fixture.componentRef.setInput('repository', {
      name: 'default',
      projectApiUrl: 'https://api.example.com/projects/',
      generateApiUrl: 'https://api.example.com/generate/',
      applicationHostUrl: 'https://host.example.com/'
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display the application name', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('mat-card-title')?.textContent).toContain('Demo app');
  });

  it('should build the host url from the repository config', () => {
    expect(component.calculateHostUrl({name: 'My project'})).toBe('https://host.example.com/project=My%20project');
  });

  it('should resolve the default image against the document base URI', () => {
    const expected = new URL('assets/app-default-img.jpg', document.baseURI).toString();
    expect(component.imageUrl({name: 'Demo app'})).toBe(expected);
  });

  it('should resolve the default image under a deployment subpath', () => {
    spyOnProperty(document, 'baseURI', 'get').and.returnValue('https://example.com/dashboard/');
    expect(component.imageUrl({name: 'Demo app'}))
      .toBe('https://example.com/dashboard/assets/app-default-img.jpg');
  });

  it('should keep an absolute application image unchanged', () => {
    expect(component.imageUrl({name: 'Demo app', imgUrl: 'https://cdn.example.com/app.png'}))
      .toBe('https://cdn.example.com/app.png');
  });
});
