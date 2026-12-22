import { TestBed } from '@angular/core/testing';

import { ConfigService } from './config-service';

describe('ConfigService', () => {
  let service: ConfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ConfigService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('loads the repository config from the project API first', async () => {
    const repository = {name: 'api-default', projectApiUrl: '../../api/project', generateApiUrl: '../../api/generate'};
    const fetchSpy = spyOn(globalThis, 'fetch').and.resolveTo({
      ok: true,
      status: 200,
      json: async () => repository
    } as unknown as Response);

    const result = await (service as any).loadConfigFromApi('default');

    expect(result).toEqual(repository as any);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.calls.mostRecent().args[0] as string).toContain('/api/project/repository/default');
  });

  it('falls back to the local config when the repository API has no config', async () => {
    spyOn(globalThis, 'fetch').and.resolveTo({
      ok: false,
      status: 404
    } as unknown as Response);

    expect(await (service as any).loadConfigFromApi('default')).toBeUndefined();
  });

  it('resolves relative URLs in an API-loaded config against the host base href', async () => {
    const hostBase = new URL('apps/host/', document.baseURI).toString();
    spyOn(globalThis, 'fetch').and.resolveTo({
      ok: true,
      status: 200,
      json: async () => ({
        name: 'Relative',
        projectApiUrl: '../../api/project',
        generateApiUrl: '../../api/generate',
        applicationHostUrl: '../../apps/host/index.html'
      })
    } as unknown as Response);

    const resolved = await (service as any).loadConfig('default');

    expect(resolved.projectApiUrl).toBe(new URL('../../api/project', hostBase).toString());
    expect(resolved.generateApiUrl).toBe(new URL('../../api/generate', hostBase).toString());
    expect(resolved.applicationHostUrl).toBe(new URL('../../apps/host/index.html', hostBase).toString());
  });

  it('defaults projectApiUrl to the API base when missing from an API-loaded config', async () => {
    spyOn(globalThis, 'fetch').and.resolveTo({
      ok: true,
      status: 200,
      json: async () => ({name: 'No Project URL'})
    } as unknown as Response);

    const resolved = await (service as any).loadConfig('default');

    expect(resolved.projectApiUrl)
      .toBe(new URL('api/project', document.baseURI).toString().replace(/\/$/, ''));
  });

  it('defaults applicationHostUrl and generateApiUrl when missing from an API-loaded config', async () => {
    spyOn(globalThis, 'fetch').and.resolveTo({
      ok: true,
      status: 200,
      json: async () => ({name: 'No Host URL'})
    } as unknown as Response);

    const resolved = await (service as any).loadConfig('default');

    expect(resolved.applicationHostUrl)
      .toBe(new URL('apps/host/?repository=default&', document.baseURI).toString());
    expect(resolved.generateApiUrl)
      .toBe(new URL('api/generate', document.baseURI).toString());
  });

  it('does not infer projectApiUrl when falling back to a local config', async () => {
    spyOn(globalThis, 'fetch').and.callFake(async (input: any) => {
      const url = typeof input === 'string' ? input : input?.url;
      if (url?.includes('/api/project/repository/')) {
        return {ok: false, status: 404} as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({name: 'Local', generateApiUrl: '../../api/generate'})
      } as unknown as Response;
    });

    const resolved = await (service as any).loadConfig('default');

    expect(resolved.projectApiUrl).toBeUndefined();
    expect(resolved.generateApiUrl).toBe(new URL('../../api/generate', document.baseURI).toString());
  });
});
