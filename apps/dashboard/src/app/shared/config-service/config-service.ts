import {DOCUMENT, inject, Injectable, Injector, resource, runInInjectionContext, signal} from '@angular/core';
import {firstValueFrom, filter, timeout} from 'rxjs';
import {toObservable} from '@angular/core/rxjs-interop';
import {RepositoryConfig} from '../../model/repository-config';

@Injectable({
  providedIn: 'root',
})
export class ConfigService {

  repoName=signal<string|null|undefined>(undefined);
  protected document = inject(DOCUMENT);
  private injector = inject(Injector);

  repository = resource<RepositoryConfig | undefined, string>({
    params: () => this.repoName() ?? 'default',
    loader: ({params}) => this.loadConfig(params)
  });

  protected async loadConfig(configName: string): Promise<RepositoryConfig> {
    const fromApi = await this.loadConfigFromApi(configName);
    const config = fromApi ?? await this.loadConfigFromFile(configName);
    if (config == null) {
      throw new Error('Dashboard config not found for '+configName);
    }
    const base = this.document.baseURI || this.document.defaultView?.location?.href || '';
    // Repository configs in the database are shared with the host, whose base href
    // is <base>/apps/host/. Relative URLs in API configs must be resolved from there.
    const resolved = fromApi != null
      ? this.resolveRepositoryUrls(config, new URL('apps/host/', base).toString())
      : this.resolveRepositoryUrls(config, base);
    if (fromApi != null) {
      if (!resolved.projectApiUrl) {
        resolved.projectApiUrl = this.projectApiUrlFromRepositoryUrl(this.repositoryApiUrl(configName));
      }
      if (!resolved.generateApiUrl) {
        resolved.generateApiUrl = new URL('api/generate', base).toString();
      }
      if (!resolved.applicationHostUrl) {
        resolved.applicationHostUrl =
          new URL('apps/host/?repository='+encodeURIComponent(configName)+'&', base).toString();
      }
    }
    return resolved;
  }

  protected async loadConfigFromFile(configName: string): Promise<RepositoryConfig | undefined> {
    const response = await fetch('assets/config/'+configName+'.json');
    if (!response.ok) return undefined;
    const config = await response.json() as RepositoryConfig;
    console.debug('Dashboard config read from file', config);
    return config;
  }

  protected async loadConfigFromApi(configName: string): Promise<RepositoryConfig | undefined> {
    const repositoryUrl = this.repositoryApiUrl(configName);
    try {
      const response = await fetch(repositoryUrl, {headers: {Accept: 'application/json'}});
      if (response.ok) {
        const config = await response.json() as RepositoryConfig;
        console.debug('Dashboard config read from repository API', config);
        return config;
      }
      if (response.status !== 404) {
        console.debug('Repository API returned', response.status, 'for', configName, '- using local config file');
      }
    } catch (error) {
      console.debug('Repository API unavailable, using local config file', error);
    }
    return undefined;
  }

  protected repositoryApiUrl(configName: string): string {
    const base = this.document.baseURI || this.document.defaultView?.location?.href || '';
    return new URL('api/project/repository/'+encodeURIComponent(configName), base).toString();
  }

  protected projectApiUrlFromRepositoryUrl(repositoryUrl: string): string {
    const url = new URL(repositoryUrl);
    const repositoryIndex = url.pathname.lastIndexOf('/repository/');
    if (repositoryIndex >= 0) {
      url.pathname = url.pathname.substring(0, repositoryIndex);
    }
    return url.toString();
  }

  protected resolveRepositoryUrls(config: RepositoryConfig, base?: string): RepositoryConfig {
    const resolved = {...config} as RepositoryConfig & Record<string, any>;
    for (const field of [
      'projectApiUrl', 'storeApiUrl', 'documentApiUrl',
      'generateApiUrl', 'applicationHostUrl', 'webSocketUrl'
    ]) {
      if (typeof resolved[field] === 'string') {
        resolved[field] = this.resolveUrl(resolved[field], base);
      }
    }
    return resolved as RepositoryConfig;
  }

  updateRepoName(repoName:string|undefined|null):void {
    const oldName = this.repoName();
    if (((oldName!=null) || (repoName!=null)) && (oldName != repoName)) {
      this.repoName.set(repoName);
    } else if (oldName === undefined && repoName != null) {
      this.repoName.set(repoName);
    } else if (oldName === undefined && repoName == null) {
      this.repoName.set('default');
    }
  }

  async ensureLoaded(): Promise<RepositoryConfig> {
    if (this.repository.hasValue()) {
      return this.repository.value()!;
    }
    if (this.repository.error()) {
      throw new Error('Failed to load dashboard config.');
    }
    await runInInjectionContext(this.injector, () =>
      firstValueFrom(
        toObservable(this.repository.status).pipe(
          filter((s) => s === 'resolved' || s === 'error' || this.repository.error() != null),
          timeout(15000),
        ),
      ),
    );
    if (this.repository.error() || !this.repository.hasValue()) {
      throw new Error('Failed to load dashboard config.');
    }
    return this.repository.value()!;
  }

  resolveUrl(url: string | null | undefined, base?: string): string | null {
    if (url == null || url === '') return null;
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url)) return url;

    base = base || this.document.baseURI || this.document.defaultView?.location?.href;
    if (!base) return url;

    try {
      return new URL(url, base).toString();
    } catch {
      return url;
    }
  }

  resolveWebSocketUrl(url: string | null | undefined): string | null {
    const resolved = this.resolveUrl(url);
    if (resolved == null) return null;

    if (resolved.startsWith('https://')) return 'wss://' + resolved.substring('https://'.length);
    if (resolved.startsWith('http://')) return 'ws://' + resolved.substring('http://'.length);
    return resolved;
  }

}
